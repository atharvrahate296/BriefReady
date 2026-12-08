import { ICQP_FACTOR_WEIGHTS, ICQP_FACTOR_LABELS } from '../shared/domainTemplates.js';
import { REQUIREMENT_STATUS } from '../shared/reasonCodes.js';

function tokenise(str) {
  return (str || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

function jaccardSimilarity(a, b) {
  const setA = new Set(tokenise(a));
  const setB = new Set(tokenise(b));
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  for (const t of setA) {
    if (setB.has(t)) intersection += 1;
  }
  const union = new Set([...setA, ...setB]).size;
  return union > 0 ? intersection / union : 0;
}

function scoreFactors(factorScores) {
  let total = 0;
  let dominantKey = 'scope';
  let maxContribution = -1;

  for (const [factor, weight] of Object.entries(ICQP_FACTOR_WEIGHTS)) {
    const raw = Number(factorScores?.[factor] ?? 1);
    const contribution = raw * weight;
    total += contribution;
    if (contribution > maxContribution) {
      maxContribution = contribution;
      dominantKey = factor;
    }
  }

  return {
    score: Number(total.toFixed(2)),
    dominantFactor: ICQP_FACTOR_LABELS[dominantKey] || dominantKey,
    dominantFactorKey: dominantKey
  };
}

function getPriorityBand(score, isEssential) {
  if (isEssential && score >= 15) return 'P0 Critical';
  if (score >= 12 || isEssential) return 'P1 High';
  return 'P2 Medium';
}

/**
 * IMP-3: Intelligent Client Question Prioritisation (ICQP)
 * - 7 explicit factors scored 0-3 with explicit weights
 * - Dedupe by canonical fieldId and token Jaccard >= 0.75
 * - Suppress against confirmed items
 * - Dependency ordering (prerequisite first, dependent marked conditional)
 * - Cap at <= 8 questions (essentials guaranteed inclusion)
 */
export function prioritiseQuestions({
  unclearItems = [],
  missingEssentials = [],
  conflicts = [],
  contextualisedMap = new Map(),
  confirmedItems = []
}) {
  const rawQuestions = [];

  // 1. Questions from Missing Essentials (CAMRD)
  for (const gap of missingEssentials) {
    const customText = contextualisedMap.get(gap.fieldId);
    const { score, dominantFactor, dominantFactorKey } = scoreFactors(gap.factorScores);
    rawQuestions.push({
      id: gap.id,
      fieldId: gap.fieldId,
      isEssential: true,
      dependsOn: gap.dependsOn || null,
      conditional: false,
      question: customText || gap.questionText,
      whyItMatters: gap.whyItMatters,
      linkedItemIds: [gap.id],
      score,
      dominantFactor,
      dominantFactorKey,
      priorityBand: getPriorityBand(score, true),
      source: 'missing_gap'
    });
  }

  // 2. Questions from Conflicting Requirements
  for (const conf of conflicts) {
    const factors = { scope: 3, deliveryDependency: 2, acceptance: 3, reworkRisk: 3, budget: 2, deadline: 2, implementationUncertainty: 2 };
    const { score, dominantFactor, dominantFactorKey } = scoreFactors(factors);
    rawQuestions.push({
      id: conf.id,
      fieldId: `conflict_${conf.category}`,
      isEssential: true,
      dependsOn: null,
      conditional: false,
      question: conf.question,
      whyItMatters: 'Client statements conflict; proceeding without clarification guarantees rework.',
      linkedItemIds: [conf.itemAId, conf.itemBId],
      score: score + 2, // Conflicts rank highest
      dominantFactor,
      dominantFactorKey,
      priorityBand: 'P0 Critical',
      source: 'conflict'
    });
  }

  // 3. Questions from Unclear Items (vague terms, optional features, unverified claims)
  for (const item of unclearItems) {
    if (item.reasonCode === 'CONFLICTING_REQUIREMENTS') continue; // Already covered by conflict card

    let question = `Could you clarify what is required for "${item.description}"?`;
    let whyItMatters = item.reasonText || 'This requirement is currently underspecified.';

    if (item.ambiguousTerms && item.ambiguousTerms.length > 0) {
      const firstVague = item.ambiguousTerms[0];
      question = `You mentioned "${firstVague.term}" regarding ${item.description} — ${firstVague.prompt}`;
      whyItMatters = `Vague term "${firstVague.term}" leaves scope and acceptance criteria open to interpretation.`;
    } else if (item.reasonCode === 'OPTIONAL_FEATURE') {
      question = `Should "${item.description}" be included in the initial scope, or deferred to a later phase?`;
      whyItMatters = 'Client framed this as optional; confirming scope prevents unquoted work.';
    } else if (item.reasonCode === 'NEGATED_OR_QUALIFIED') {
      question = `Please confirm the exact condition or boundary for "${item.description}".`;
    }

    const factors = {
      scope: item.priority === 'must' ? 3 : 2,
      deliveryDependency: item.category === 'responsibility' || item.category === 'date' ? 3 : 1,
      acceptance: 2,
      reworkRisk: 2,
      budget: item.category === 'budget' ? 3 : 1,
      deadline: item.category === 'date' ? 3 : 1,
      implementationUncertainty: 2
    };
    const { score, dominantFactor, dominantFactorKey } = scoreFactors(factors);

    rawQuestions.push({
      id: `Q-ITEM-${item.id}`,
      fieldId: `item_${item.category}_${item.id}`,
      isEssential: item.priority === 'must',
      dependsOn: null,
      conditional: false,
      question,
      whyItMatters,
      linkedItemIds: [item.id],
      score,
      dominantFactor,
      dominantFactorKey,
      priorityBand: getPriorityBand(score, item.priority === 'must'),
      source: 'unclear_item'
    });
  }

  // Suppression: remove any question whose answer is already confirmed
  const confirmedDescriptions = confirmedItems
    .filter((c) => c.status === REQUIREMENT_STATUS.CONFIRMED)
    .map((c) => `${c.description} ${c.evidence?.quote || ''}`);

  const unsuppressed = rawQuestions.filter((q) => {
    for (const confText of confirmedDescriptions) {
      if (jaccardSimilarity(q.question, confText) >= 0.75) {
        return false;
      }
    }
    return true;
  });

  // Deduplication: by canonical fieldId or token Jaccard >= 0.75
  const deduped = [];
  for (const q of unsuppressed) {
    const existing = deduped.find(
      (d) => d.fieldId === q.fieldId || jaccardSimilarity(d.question, q.question) >= 0.75
    );
    if (existing) {
      if (q.score > existing.score) {
        existing.score = q.score;
        existing.question = q.question;
        existing.priorityBand = q.priorityBand;
      }
      existing.isEssential = existing.isEssential || q.isEssential;
      existing.linkedItemIds = [...new Set([...existing.linkedItemIds, ...q.linkedItemIds])];
    } else {
      deduped.push({ ...q });
    }
  }

  // Sort by score descending, essentials prioritized
  deduped.sort((a, b) => {
    if (a.score !== b.score) return b.score - a.score;
    if (a.isEssential !== b.isEssential) return a.isEssential ? -1 : 1;
    return a.id.localeCompare(b.id);
  });

  // Cap at 8 questions, guaranteeing essential inclusion
  const essentials = deduped.filter((q) => q.isEssential);
  const nonEssentials = deduped.filter((q) => !q.isEssential);
  const capped = [...essentials.slice(0, 8), ...nonEssentials].slice(0, 8);

  // Dependency ordering: place prerequisite before dependent and mark dependent conditional
  const presentIds = new Set(capped.map((q) => q.fieldId));
  const ordered = [];
  const added = new Set();

  for (const q of capped) {
    if (q.dependsOn && presentIds.has(q.dependsOn) && !added.has(q.dependsOn)) {
      const prereq = capped.find((p) => p.fieldId === q.dependsOn);
      if (prereq) {
        ordered.push(prereq);
        added.add(prereq.fieldId);
      }
    }
    if (!added.has(q.fieldId)) {
      if (q.dependsOn && presentIds.has(q.dependsOn)) {
        q.conditional = true;
      }
      ordered.push(q);
      added.add(q.fieldId);
    }
  }

  return ordered.map((q, idx) => ({
    ...q,
    rank: idx + 1,
    displayId: `Q-${String(idx + 1).padStart(2, '0')}`
  }));
}
