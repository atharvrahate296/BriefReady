import { DOMAIN_TEMPLATES, TAXONOMY_VERSION } from '../shared/domainTemplates.js';
import { REASON_CODES, REQUIREMENT_STATUS } from '../shared/reasonCodes.js';

/**
 * IMP-2: Context-Aware Missing Requirement Detection (CAMRD)
 * 1. Select: Union of domain checklists (max 3 domains + general), deduplicated by fieldId
 * 2. Detect absence: Check originalRequest and confirmed items (exclusions count as addressed; delegation -> narrower question)
 * 3. Triage: essential -> Missing section; recommended -> Other considerations; optional -> omitted
 */
export function detectMissingRequirements({ originalRequest, context, classifiedItems }) {
  const rawDomains = Array.isArray(context?.domains) ? context.domains : ['general'];
  const selectedDomains = [...new Set([...rawDomains.slice(0, 3), 'general'])];

  // Union & deduplicate by fieldId
  const fieldMap = new Map();
  for (const domain of selectedDomains) {
    const entries = DOMAIN_TEMPLATES[domain] || [];
    for (const entry of entries) {
      if (!fieldMap.has(entry.fieldId)) {
        fieldMap.set(entry.fieldId, { ...entry, domain });
      }
    }
  }

  const confirmedText = classifiedItems
    .filter((i) => i.status === REQUIREMENT_STATUS.CONFIRMED)
    .map((i) => `${i.description} ${i.evidence?.quote || ''}`)
    .join(' ');

  const searchCorpus = `${originalRequest}\n${confirmedText}`;

  const missingEssentials = [];
  const recommendedConsiderations = [];
  const addressedFields = [];

  for (const field of fieldMap.values()) {
    const isExcluded = (field.exclusionPatterns || []).some((rx) => rx.test(searchCorpus));
    const isPresent = (field.presencePatterns || []).some((rx) => rx.test(searchCorpus));
    const isDelegated = (field.delegationPatterns || []).some((rx) => rx.test(searchCorpus));

    if (isExcluded || isPresent) {
      addressedFields.push(field.fieldId);
      continue;
    }

    const questionText =
      isDelegated && field.delegationQuestionTemplate
        ? field.delegationQuestionTemplate
        : field.questionTemplate;

    const gapItem = {
      id: `GAP-${field.fieldId.toUpperCase()}`,
      fieldId: field.fieldId,
      domain: field.domain,
      label: field.label,
      tier: field.tier,
      status: REQUIREMENT_STATUS.MISSING,
      isDelegated,
      dependsOn: field.dependsOn || null,
      questionText,
      whyItMatters: field.whyItMatters,
      factorScores: field.factorScores,
      reasonCode: REASON_CODES.MISSING_ESSENTIAL_DECISION.code,
      reasonText: isDelegated
        ? 'Client delegated this decision; a narrow confirmation question is recommended.'
        : REASON_CODES.MISSING_ESSENTIAL_DECISION.explanation,
      origin: 'system_gap_check'
    };

    if (field.tier === 'essential') {
      missingEssentials.push(gapItem);
    } else if (field.tier === 'recommended') {
      recommendedConsiderations.push(gapItem);
    }
    // optional items are deliberately omitted
  }

  return {
    taxonomyVersion: TAXONOMY_VERSION,
    selectedDomains,
    addressedFields,
    missingEssentials,
    recommendedConsiderations
  };
}
