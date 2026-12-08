import {
  NEGATION_CUES,
  CONDITION_CUES,
  OPTIONALITY_CUES,
  QUANTIFIER_CUES,
  VAGUE_QUALIFIERS,
  GROUNDING_SYNONYMS,
  ACTOR_TOKENS
} from '../../shared/lexicons.js';
import { REASON_CODES, REQUIREMENT_STATUS } from '../../shared/reasonCodes.js';

/**
 * Build a normalised string and a map from each normalised character index
 * back to its original UTF-16 offset in `originalRequest`.
 */
function buildNormalisedWithIndexMap(str) {
  const normChars = [];
  const indexMap = [];
  let inWhitespace = false;

  for (let i = 0; i < str.length; i += 1) {
    let ch = str[i];
    // Normalise curly quotes & dashes
    if (ch === '\u2018' || ch === '\u2019') ch = "'";
    else if (ch === '\u201C' || ch === '\u201D') ch = '"';
    else if (ch === '\u2013' || ch === '\u2014') ch = '-';

    if (/\s/.test(ch)) {
      if (!inWhitespace && normChars.length > 0) {
        normChars.push(' ');
        indexMap.push(i);
        inWhitespace = true;
      }
    } else {
      normChars.push(ch.toLowerCase());
      indexMap.push(i);
      inWhitespace = false;
    }
  }

  if (normChars.length > 0 && normChars[normChars.length - 1] === ' ') {
    normChars.pop();
    indexMap.pop();
  }

  return { norm: normChars.join(''), indexMap };
}

function normaliseSimple(str) {
  return str
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function tokenise(str) {
  return normaliseSimple(str)
    .replace(/[^a-z0-9\s'-]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

function splitSentencesWithOffsets(text) {
  const sentences = [];
  const regex = /[^.!?\n]+(?:[.!?]+|\n|$)/g;
  let match;
  while ((match = regex.exec(text)) !== null) {
    const raw = match[0];
    const trimmed = raw.trim();
    if (trimmed.length > 0) {
      const leadingSpaces = raw.indexOf(trimmed[0]);
      const start = match.index + (leadingSpaces >= 0 ? leadingSpaces : 0);
      const end = start + trimmed.length;
      sentences.push({ text: trimmed, start, end });
    }
  }
  return sentences;
}

/**
 * L0: Span Resolution against immutable originalRequest.
 * Order:
 *  1. Exact match at claimed offset
 *  2. Document-wide exact match
 *  3. Whitespace/Unicode-normalised search with index map
 *  4. Token-anchored fuzzy alignment (>= 0.90 similarity, >= 6 tokens, sentence-aligned)
 *  5. Else UNLOCATED
 */
export function resolveSpanL0(originalRequest, quote, claimedStart = 0, claimedEnd = 0) {
  if (!quote || typeof quote !== 'string' || quote.trim().length < 4) {
    return { verified: false, matchType: 'unlocated', start: -1, end: -1, matchedQuote: null };
  }

  // 1. Exact match at claimed offset
  if (
    Number.isInteger(claimedStart) &&
    Number.isInteger(claimedEnd) &&
    claimedStart >= 0 &&
    claimedEnd <= originalRequest.length &&
    claimedStart < claimedEnd
  ) {
    if (originalRequest.slice(claimedStart, claimedEnd) === quote) {
      return {
        verified: true,
        matchType: 'exact_offset',
        start: claimedStart,
        end: claimedEnd,
        matchedQuote: quote
      };
    }
  }

  // 2. Document-wide exact match
  const exactIdx = originalRequest.indexOf(quote);
  if (exactIdx !== -1) {
    return {
      verified: true,
      matchType: 'exact_document',
      start: exactIdx,
      end: exactIdx + quote.length,
      matchedQuote: quote
    };
  }

  // 3. Whitespace/Unicode-normalised search with index map
  const { norm: docNorm, indexMap } = buildNormalisedWithIndexMap(originalRequest);
  const quoteNorm = normaliseSimple(quote);
  if (quoteNorm.length >= 4) {
    const normIdx = docNorm.indexOf(quoteNorm);
    if (normIdx !== -1) {
      const origStart = indexMap[normIdx];
      const lastNormIdx = normIdx + quoteNorm.length - 1;
      const origEnd = indexMap[lastNormIdx] + 1;
      return {
        verified: true,
        matchType: 'normalised',
        start: origStart,
        end: origEnd,
        matchedQuote: originalRequest.slice(origStart, origEnd)
      };
    }
  }

  // 4. Token-anchored fuzzy alignment (>= 0.90 similarity, >= 6 tokens, sentence-aligned)
  const quoteTokens = tokenise(quote);
  if (quoteTokens.length >= 6) {
    const quoteSet = new Set(quoteTokens);
    const sentences = splitSentencesWithOffsets(originalRequest);
    let best = null;

    for (const sent of sentences) {
      const sentTokens = tokenise(sent.text);
      if (sentTokens.length < 6) continue;
      const sentSet = new Set(sentTokens);
      let intersection = 0;
      for (const t of quoteSet) {
        if (sentSet.has(t)) intersection += 1;
      }
      const union = new Set([...quoteSet, ...sentSet]).size;
      const jaccard = union > 0 ? intersection / union : 0;

      if (jaccard >= 0.90 && (!best || jaccard > best.similarity)) {
        best = {
          verified: true,
          matchType: 'fuzzy_sentence',
          start: sent.start,
          end: sent.end,
          matchedQuote: sent.text,
          similarity: jaccard
        };
      }
    }

    if (best) return best;
  }

  return { verified: false, matchType: 'unlocated', start: -1, end: -1, matchedQuote: null };
}

function extractCues(text, cueList) {
  const lower = normaliseSimple(text);
  const found = [];
  for (const cue of cueList) {
    const escaped = cue.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`\\b${escaped}\\b`, 'i');
    if (regex.test(lower)) {
      found.push(cue);
    }
  }
  return found;
}

/**
 * L1: Deterministic Polarity, Condition, Optionality & Quantifier Check.
 */
export function checkPolarityL1(quote, claim, category = '') {
  const qNeg = extractCues(quote, NEGATION_CUES);
  const cNeg = extractCues(claim, NEGATION_CUES);

  const qCond = extractCues(quote, CONDITION_CUES);
  const cCond = extractCues(claim, CONDITION_CUES);

  const qOpt = extractCues(quote, OPTIONALITY_CUES);
  const cOpt = extractCues(claim, OPTIONALITY_CUES);

  const qQuant = extractCues(quote, QUANTIFIER_CUES);
  const cQuant = extractCues(claim, QUANTIFIER_CUES);

  const quoteHasNeg = qNeg.length > 0;
  const claimHasNeg = cNeg.length > 0;

  // Negation mismatch: quote negates something, claim states it positively (or vice versa)
  if (quoteHasNeg !== claimHasNeg) {
    return {
      passed: false,
      isExclusion: false,
      isOptional: qOpt.length > 0,
      hasCondition: qCond.length > 0,
      conditionCues: qCond,
      reasonCode: REASON_CODES.NEGATED_OR_QUALIFIED.code,
      detail: `Negation mismatch (quote: [${qNeg.join(', ') || 'none'}], claim: [${cNeg.join(', ') || 'none'}]).`
    };
  }

  // Both negated -> valid confirmed exclusion!
  const isExclusion = quoteHasNeg && claimHasNeg && (category === 'exclusion' || cNeg.length > 0);

  // Condition dropped: quote has a condition (if/unless/when/provided that) not preserved in claim
  if (qCond.length > 0 && cCond.length === 0) {
    return {
      passed: false,
      isExclusion,
      isOptional: qOpt.length > 0,
      hasCondition: true,
      conditionCues: qCond,
      reasonCode: REASON_CODES.NEGATED_OR_QUALIFIED.code,
      detail: `Quote includes condition (${qCond.join(', ')}) omitted from the claim.`
    };
  }

  // Optionality: if quote marks it optional/nice-to-have, downgrade to Unclear (OPTIONAL_FEATURE)
  if (qOpt.length > 0 || cOpt.length > 0) {
    return {
      passed: false,
      isExclusion,
      isOptional: true,
      hasCondition: qCond.length > 0,
      conditionCues: qCond,
      reasonCode: REASON_CODES.OPTIONAL_FEATURE.code,
      detail: `Described as optional (${[...new Set([...qOpt, ...cOpt])].join(', ')}).`
    };
  }

  // Quantifier mismatch (e.g. "at least 5" vs "5")
  for (const quant of qQuant) {
    if (!cQuant.includes(quant)) {
      return {
        passed: false,
        isExclusion,
        isOptional: false,
        hasCondition: qCond.length > 0,
        conditionCues: qCond,
        reasonCode: REASON_CODES.NEGATED_OR_QUALIFIED.code,
        detail: `Quantifier "${quant}" in quote was not preserved in claim.`
      };
    }
  }

  return {
    passed: true,
    isExclusion,
    isOptional: false,
    hasCondition: qCond.length > 0,
    conditionCues: qCond,
    reasonCode: null,
    detail: null
  };
}

/**
 * L3: Deterministic Grounding of Numbers, Dates, and Actors.
 */
export function checkGroundingL3(quote, claim) {
  const qNorm = normaliseSimple(quote);
  const cNorm = normaliseSimple(claim);
  const qTokens = new Set(tokenise(quote));

  const missing = [];

  // 1. Numbers in claim must appear in quote
  const claimNumbers = cNorm.match(/\b\d+(?:[.,]\d+)?\b/g) || [];
  for (const num of claimNumbers) {
    if (!qNorm.includes(num)) {
      missing.push(`number "${num}"`);
    }
  }

  // 2. Month names / weekday names in claim must appear in quote
  const dateTerms =
    cNorm.match(
      /\b(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|oct|nov|dec|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/gi
    ) || [];
  for (const dt of dateTerms) {
    if (!qNorm.includes(dt.toLowerCase())) {
      missing.push(`date term "${dt}"`);
    }
  }

  // 3. Actor tokens in claim must appear in quote or synonym table
  const claimTokens = tokenise(claim);
  for (const tok of claimTokens) {
    if (ACTOR_TOKENS.includes(tok)) {
      const synonyms = GROUNDING_SYNONYMS[tok] || [];
      const foundDirect = qTokens.has(tok);
      const foundSyn = synonyms.some((s) => qNorm.includes(s));
      if (!foundDirect && !foundSyn) {
        missing.push(`actor "${tok}"`);
      }
    }
  }

  if (missing.length > 0) {
    return {
      passed: false,
      missing,
      reasonCode: REASON_CODES.MISSING_GROUNDING.code,
      detail: `Claim introduces ungrounded details not in quote: ${missing.join(', ')}.`
    };
  }

  return { passed: true, missing: [], reasonCode: null, detail: null };
}

/**
 * Deterministic Ambiguity Detector (FR-06).
 */
export function detectAmbiguity(quote, claim) {
  const combined = `${normaliseSimple(quote)} ${normaliseSimple(claim)}`;
  const matches = [];
  for (const item of VAGUE_QUALIFIERS) {
    const escaped = item.term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`\\b${escaped}\\b`, 'i');
    if (regex.test(combined)) {
      matches.push(item);
    }
  }
  return matches;
}

/**
 * Deterministic Rule Table: computes final status & reasonCode.
 * No stage may promote an item to Confirmed without passing all 4 gates.
 */
export function classifyCandidate({
  candidate,
  l0,
  l1,
  l2Verdict,
  l3,
  ambiguities,
  degradedMode = false
}) {
  // Gate B: L0 Span Resolution
  if (!l0 || !l0.verified) {
    return {
      status: REQUIREMENT_STATUS.UNCLEAR,
      reasonCode: REASON_CODES.UNLOCATED.code,
      reasonText: REASON_CODES.UNLOCATED.explanation,
      ambiguousTerms: ambiguities,
      hideQuote: true
    };
  }

  // Gate C: L1 Polarity, Condition, Optionality
  if (!l1.passed) {
    const rc = REASON_CODES[l1.reasonCode] || REASON_CODES.NEGATED_OR_QUALIFIED;
    return {
      status: REQUIREMENT_STATUS.UNCLEAR,
      reasonCode: rc.code,
      reasonText: l1.detail || rc.explanation,
      ambiguousTerms: ambiguities,
      hideQuote: false
    };
  }

  // Degraded Rules-Only Mode: cannot claim L2 semantic entailment
  if (degradedMode || !l2Verdict) {
    return {
      status: REQUIREMENT_STATUS.UNCLEAR,
      reasonCode: REASON_CODES.DEGRADED_RULE_BASED.code,
      reasonText: REASON_CODES.DEGRADED_RULE_BASED.explanation,
      ambiguousTerms: ambiguities,
      hideQuote: false
    };
  }

  // Call 2: L2 Adversarial Semantic Verdict
  const hasAddedContent = Array.isArray(l2Verdict.addedContent) && l2Verdict.addedContent.length > 0;
  if (l2Verdict.verdict === 'contradicts') {
    return {
      status: REQUIREMENT_STATUS.UNCLEAR,
      reasonCode: REASON_CODES.CONTRADICTED_BY_QUOTE.code,
      reasonText: l2Verdict.reasoning || REASON_CODES.CONTRADICTED_BY_QUOTE.explanation,
      ambiguousTerms: ambiguities,
      hideQuote: false
    };
  }
  if (l2Verdict.verdict === 'partial' || (l2Verdict.verdict === 'entails' && hasAddedContent)) {
    return {
      status: REQUIREMENT_STATUS.UNCLEAR,
      reasonCode: REASON_CODES.PARTIAL_SUPPORT.code,
      reasonText: hasAddedContent
        ? `Claim adds details not in quote: ${l2Verdict.addedContent.join(', ')}.`
        : REASON_CODES.PARTIAL_SUPPORT.explanation,
      ambiguousTerms: ambiguities,
      hideQuote: false
    };
  }
  if (l2Verdict.verdict !== 'entails') {
    return {
      status: REQUIREMENT_STATUS.UNCLEAR,
      reasonCode: REASON_CODES.UNSUPPORTED_BY_QUOTE.code,
      reasonText: l2Verdict.reasoning || REASON_CODES.UNSUPPORTED_BY_QUOTE.explanation,
      ambiguousTerms: ambiguities,
      hideQuote: false
    };
  }

  // Gate D: L3 Grounding
  if (!l3.passed) {
    return {
      status: REQUIREMENT_STATUS.UNCLEAR,
      reasonCode: REASON_CODES.MISSING_GROUNDING.code,
      reasonText: l3.detail || REASON_CODES.MISSING_GROUNDING.explanation,
      ambiguousTerms: ambiguities,
      hideQuote: false
    };
  }

  // Blocking ambiguity downgrades to Unclear
  if (ambiguities && ambiguities.length > 0) {
    return {
      status: REQUIREMENT_STATUS.UNCLEAR,
      reasonCode: REASON_CODES.AMBIGUOUS_QUALIFIER.code,
      reasonText: `Contains vague term(s): ${ambiguities.map((a) => `"${a.term}"`).join(', ')}.`,
      ambiguousTerms: ambiguities,
      hideQuote: false
    };
  }

  // All 4 gates passed!
  if (l1.isExclusion || candidate.category === 'exclusion') {
    return {
      status: REQUIREMENT_STATUS.CONFIRMED,
      reasonCode: REASON_CODES.EXCLUSION_CONFIRMED.code,
      reasonText: REASON_CODES.EXCLUSION_CONFIRMED.explanation,
      ambiguousTerms: [],
      hideQuote: false,
      isExclusion: true
    };
  }

  return {
    status: REQUIREMENT_STATUS.CONFIRMED,
    reasonCode: REASON_CODES.VERIFIED_STATEMENT.code,
    reasonText: REASON_CODES.VERIFIED_STATEMENT.explanation,
    ambiguousTerms: [],
    hideQuote: false,
    isExclusion: false
  };
}
