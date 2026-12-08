/**
 * Deterministic Reason Codes & Status Enums
 * Mapped to ISO/IEC/IEEE 29148:2018 requirement characteristics
 * (unambiguity, completeness, singularity, verifiability).
 */

export const REQUIREMENT_STATUS = Object.freeze({
  CONFIRMED: 'confirmed',
  UNCLEAR: 'unclear',
  MISSING: 'missing',
  USER_CONFIRMED: 'user_confirmed'
});

export const REQUIREMENT_CATEGORIES = Object.freeze([
  'deliverable',
  'feature',
  'constraint',
  'date',
  'responsibility',
  'exclusion',
  'budget',
  'quality'
]);

export const PRIORITY_LEVELS = Object.freeze(['must', 'should', 'could']);

export const PROJECT_DOMAINS = Object.freeze([
  'web',
  'mobile',
  'software_api',
  'design',
  'ai_ml',
  'general'
]);

export const PROJECT_SHAPES = Object.freeze([
  'new_build',
  'redesign',
  'feature_addition',
  'maintenance',
  'unknown'
]);

export const DELIVERY_MODELS = Object.freeze([
  'fixed_scope',
  'iterative',
  'prototype',
  'unknown'
]);

export const REASON_CODES = Object.freeze({
  VERIFIED_STATEMENT: {
    code: 'VERIFIED_STATEMENT',
    label: 'Verified against client text',
    explanation: 'Quotation located in original request, polarity/conditions matched, and semantic entailment confirmed.'
  },
  EXCLUSION_CONFIRMED: {
    code: 'EXCLUSION_CONFIRMED',
    label: 'Explicit exclusion verified',
    explanation: 'Client explicitly stated this item is out of scope.'
  },
  UNLOCATED: {
    code: 'UNLOCATED',
    label: 'Quotation not found in request',
    explanation: 'The cited phrase could not be reliably located in the original client request.'
  },
  NEGATED_OR_QUALIFIED: {
    code: 'NEGATED_OR_QUALIFIED',
    label: 'Polarity or condition mismatch',
    explanation: 'The client text contains a negation, condition, or modality that the claim did not preserve.'
  },
  PARTIAL_SUPPORT: {
    code: 'PARTIAL_SUPPORT',
    label: 'Partially supported by quote',
    explanation: 'The claim adds details or scope beyond what the quoted sentence states.'
  },
  CONTRADICTED_BY_QUOTE: {
    code: 'CONTRADICTED_BY_QUOTE',
    label: 'Contradicted by client text',
    explanation: 'The quoted sentence contradicts the extracted claim.'
  },
  UNSUPPORTED_BY_QUOTE: {
    code: 'UNSUPPORTED_BY_QUOTE',
    label: 'Unsupported by client text',
    explanation: 'The quoted sentence does not semantically entail this claim.'
  },
  MISSING_GROUNDING: {
    code: 'MISSING_GROUNDING',
    label: 'Ungrounded numbers, dates, or actors',
    explanation: 'Specific numbers, dates, actors, or deliverables in the claim do not appear in the client quotation.'
  },
  AMBIGUOUS_QUALIFIER: {
    code: 'AMBIGUOUS_QUALIFIER',
    label: 'Contains vague or unmeasured term',
    explanation: 'Client used a subjective or open-ended term that requires a concrete definition before quoting.'
  },
  OPTIONAL_FEATURE: {
    code: 'OPTIONAL_FEATURE',
    label: 'Described as optional',
    explanation: 'Client framed this as optional or nice-to-have; confirm whether it is in scope.'
  },
  CONFLICTING_REQUIREMENTS: {
    code: 'CONFLICTING_REQUIREMENTS',
    label: 'Conflicts with another statement',
    explanation: 'Two statements in the request appear to conflict and require client disambiguation.'
  },
  DEGRADED_RULE_BASED: {
    code: 'DEGRADED_RULE_BASED',
    label: 'Rule-based verification only',
    explanation: 'AI semantic verification was unavailable; downgraded conservatively to Unclear for human review.'
  },
  MISSING_ESSENTIAL_DECISION: {
    code: 'MISSING_ESSENTIAL_DECISION',
    label: 'Not stated by client',
    explanation: 'Essential project decision is absent from the request and blocks a reliable estimate or definition of done.'
  },
  USER_CONFIRMED: {
    code: 'USER_CONFIRMED',
    label: 'Decided or edited by you',
    explanation: 'Recorded in the Assumption Ledger by the user; not stated verbatim by the client.'
  }
});
