import { REQUIREMENT_STATUS } from '../shared/reasonCodes.js';

/**
 * Deterministic Brief & Deliverables Checklist Compiler (ADR-07).
 * Guarantees no model-invented prose in the brief:
 * - Confirmed items render with verbatim client quotes
 * - Unresolved essential gaps render as "To be confirmed"
 * - User-confirmed items render in a distinct section ("You decided this")
 */
export function compileBrief({
  context,
  classifiedItems,
  missingEssentials,
  questions,
  assumptionLedger = []
}) {
  const confirmed = classifiedItems.filter(
    (i) => i.status === REQUIREMENT_STATUS.CONFIRMED && !i.isExclusion && i.category !== 'exclusion'
  );
  const exclusions = classifiedItems.filter(
    (i) => i.status === REQUIREMENT_STATUS.CONFIRMED && (i.isExclusion || i.category === 'exclusion')
  );
  const unclear = classifiedItems.filter((i) => i.status === REQUIREMENT_STATUS.UNCLEAR);
  const userConfirmed = classifiedItems.filter(
    (i) => i.status === REQUIREMENT_STATUS.USER_CONFIRMED
  );

  // Build structured brief fields
  const deadlineItem = confirmed.find((i) => i.category === 'date');
  const budgetItem = confirmed.find((i) => i.category === 'budget');
  const responsibilityItems = confirmed.filter((i) => i.category === 'responsibility');

  const briefSections = {
    overview: {
      domains: context?.domains || ['general'],
      projectShape: context?.projectShape || 'unknown',
      deliveryModel: context?.deliveryModel || 'unknown',
      targetDeadline: deadlineItem
        ? { value: deadlineItem.description, quote: deadlineItem.evidence?.quote, status: 'confirmed' }
        : { value: 'To be confirmed', quote: null, status: 'tbc' },
      budget: budgetItem
        ? { value: budgetItem.description, quote: budgetItem.evidence?.quote, status: 'confirmed' }
        : { value: 'To be confirmed', quote: null, status: 'tbc' },
      responsibilities:
        responsibilityItems.length > 0
          ? responsibilityItems.map((r) => ({ value: r.description, quote: r.evidence?.quote, status: 'confirmed' }))
          : [{ value: 'To be confirmed', quote: null, status: 'tbc' }]
    },
    confirmedRequirements: confirmed.map((i) => ({
      id: i.id,
      category: i.category,
      text: i.description,
      quote: i.evidence?.quote || '',
      origin: 'client_request'
    })),
    confirmedExclusions: exclusions.map((i) => ({
      id: i.id,
      text: i.description,
      quote: i.evidence?.quote || '',
      origin: 'client_request'
    })),
    needsClarification: unclear.map((i) => ({
      id: i.id,
      category: i.category,
      text: i.description,
      reasonText: i.reasonText,
      quote: i.hideQuote ? null : i.evidence?.quote || null
    })),
    missingDecisions: missingEssentials.map((g) => ({
      id: g.id,
      fieldId: g.fieldId,
      label: g.label,
      value: 'To be confirmed',
      whyItMatters: g.whyItMatters
    })),
    userDecisions: userConfirmed.map((u) => ({
      id: u.id,
      text: u.description,
      origin: 'user_decision'
    })),
    assumptionLedger
  };

  // Deliverables checklist: confirmed deliverables vs provisional (unclear deliverables)
  const confirmedDeliverables = confirmed
    .filter((i) => i.category === 'deliverable' || i.category === 'feature')
    .map((i) => ({
      id: i.id,
      text: i.description,
      quote: i.evidence?.quote || '',
      status: 'confirmed'
    }));

  const provisionalDeliverables = unclear
    .filter((i) => i.category === 'deliverable' || i.category === 'feature')
    .map((i) => ({
      id: i.id,
      text: `${i.description} (To be confirmed)`,
      reasonText: i.reasonText,
      status: 'provisional'
    }));

  return {
    briefSections,
    deliverablesChecklist: {
      confirmed: confirmedDeliverables,
      provisional: provisionalDeliverables
    },
    markdown: renderBriefMarkdown(briefSections, { confirmed: confirmedDeliverables, provisional: provisionalDeliverables }, questions)
  };
}

export function renderBriefMarkdown(briefSections, checklist, questions) {
  const lines = [];
  lines.push('# Project Brief (Draft for Review)');
  lines.push('');
  lines.push(`- **Domains:** ${briefSections.overview.domains.join(', ')}`);
  lines.push(`- **Target Deadline:** ${briefSections.overview.targetDeadline.value}`);
  lines.push(`- **Budget:** ${briefSections.overview.budget.value}`);
  lines.push('');

  lines.push('## Confirmed Requirements (Client Wrote)');
  if (briefSections.confirmedRequirements.length === 0) {
    lines.push('- *None confirmed verbatim yet — see open questions below.*');
  } else {
    for (const req of briefSections.confirmedRequirements) {
      lines.push(`- [${req.id}] ${req.text} *(Client wrote: "${req.quote}")*`);
    }
  }
  lines.push('');

  if (briefSections.confirmedExclusions.length > 0) {
    lines.push('## Confirmed Exclusions (Out of Scope)');
    for (const ex of briefSections.confirmedExclusions) {
      lines.push(`- [${ex.id}] ${ex.text} *(Client wrote: "${ex.quote}")*`);
    }
    lines.push('');
  }

  lines.push('## Deliverables Checklist');
  if (checklist.confirmed.length === 0 && checklist.provisional.length === 0) {
    lines.push('- [ ] To be confirmed with client');
  } else {
    for (const d of checklist.confirmed) {
      lines.push(`- [x] ${d.text} *(Confirmed: "${d.quote}")*`);
    }
    for (const p of checklist.provisional) {
      lines.push(`- [ ] ${p.text}`);
    }
  }
  lines.push('');

  lines.push('## Unresolved / Missing Decisions (To Be Confirmed)');
  if (briefSections.needsClarification.length === 0 && briefSections.missingDecisions.length === 0) {
    lines.push('- *No open gaps detected.*');
  } else {
    for (const u of briefSections.needsClarification) {
      lines.push(`- [Unclear] ${u.text} — *${u.reasonText}*`);
    }
    for (const m of briefSections.missingDecisions) {
      lines.push(`- [Missing] ${m.label}: **To be confirmed**`);
    }
  }
  lines.push('');

  if (questions && questions.length > 0) {
    lines.push('## Questions for the Client');
    for (const q of questions) {
      lines.push(`${q.rank}. ${q.question} *(${q.whyItMatters})*`);
    }
    lines.push('');
  }

  if (briefSections.assumptionLedger && briefSections.assumptionLedger.length > 0) {
    lines.push('## Assumption Ledger (You Decided This)');
    for (const entry of briefSections.assumptionLedger) {
      lines.push(`- **${entry.field}:** ${entry.value} *(Reason: ${entry.reason} | ${entry.timestamp})*`);
    }
    lines.push('');
  }

  return lines.join('\n');
}
