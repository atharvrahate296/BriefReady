import { REASON_CODES, REQUIREMENT_STATUS } from '../shared/reasonCodes.js';

/**
 * Deterministic Conflict Detector (FR-15 Should).
 * Detects numeric/date conflicts within the same requirement category
 * (e.g. "2 weeks" vs "6 weeks", or "3 pages" vs "10 pages").
 */
export function detectConflicts(classifiedItems) {
  const conflicts = [];
  const byCategory = new Map();

  for (const item of classifiedItems) {
    if (item.category === 'exclusion') continue;
    if (!byCategory.has(item.category)) {
      byCategory.set(item.category, []);
    }
    byCategory.get(item.category).push(item);
  }

  for (const [category, items] of byCategory.entries()) {
    if (items.length < 2) continue;

    for (let i = 0; i < items.length; i += 1) {
      for (let j = i + 1; j < items.length; j += 1) {
        const a = items[i];
        const b = items[j];
        const numsA = extractTypedNumbers(`${a.description} ${a.evidence?.quote || ''}`);
        const numsB = extractTypedNumbers(`${b.description} ${b.evidence?.quote || ''}`);

        for (const na of numsA) {
          for (const nb of numsB) {
            if (na.unit === nb.unit && na.value !== nb.value) {
              // Mark both Unclear and record conflict
              a.status = REQUIREMENT_STATUS.UNCLEAR;
              a.reasonCode = REASON_CODES.CONFLICTING_REQUIREMENTS.code;
              a.reasonText = `Conflicts with ${b.id} (${na.raw} vs ${nb.raw}).`;

              b.status = REQUIREMENT_STATUS.UNCLEAR;
              b.reasonCode = REASON_CODES.CONFLICTING_REQUIREMENTS.code;
              b.reasonText = `Conflicts with ${a.id} (${nb.raw} vs ${na.raw}).`;

              conflicts.push({
                id: `CONF-${conflicts.length + 1}`,
                category,
                itemAId: a.id,
                itemBId: b.id,
                detailA: na.raw,
                detailB: nb.raw,
                question: `The request mentions both "${na.raw}" and "${nb.raw}" for ${category}. Which one is the intended target?`
              });
            }
          }
        }
      }
    }
  }

  return conflicts;
}

function extractTypedNumbers(text) {
  const results = [];
  const regex = /\b(\d+(?:[.,]\d+)?)\s*(pages?|weeks?|days?|months?|hours?|users?|screens?|revisions?|usd|inr|eur|\$|₹)?\b/gi;
  let match;
  while ((match = regex.exec(text)) !== null) {
    const value = Number(match[1].replace(',', ''));
    const unit = (match[2] || 'count').toLowerCase().replace(/s$/, '');
    if (!Number.isNaN(value) && unit !== 'count') {
      results.push({ value, unit, raw: match[0].trim() });
    }
  }
  return results;
}
