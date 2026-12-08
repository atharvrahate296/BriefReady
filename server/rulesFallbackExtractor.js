import { NEGATION_CUES } from '../shared/lexicons.js';

const DOMAIN_KEYWORDS = {
  web: /\b(website|web\s+app|landing\s+page|pages?|wordpress|shopify|seo|blog|cms|ecommerce|e-commerce|checkout|cart|browser|html|css|react|nextjs)\b/i,
  mobile: /\b(mobile\s+app|ios|android|iphone|ipad|flutter|react\s+native|app\s+store|play\s+store)\b/i,
  software_api: /\b(api|backend|endpoint|database|postgres|mongodb|webhook|microservice|cli|sdk|server|integration|auth|jwt|oauth)\b/i,
  design: /\b(figma|wireframe|prototype|ui\/ux|ui\s+design|ux\s+design|branding|logo|mockups?|design\s+system)\b/i,
  ai_ml: /\b(ai|llm|gpt|gemini|machine\s+learning|rag|embeddings?|chatbot|classifier|model|prompt)\b/i
};

const NON_PROJECT_SIGNALS = [
  /\b(preheat\s+oven|tablespoons?|teaspoons?|bake\s+for|ingredients)\b/i,
  /\b(once\s+upon\s+a\s+time|chapter\s+\d+)\b/i
];

const PROJECT_ACTION_SIGNALS =
  /\b(build|create|develop|design|redesign|make|need|want|looking\s+for|website|app|platform|system|api|dashboard|portal|landing\s+page|feature|deliver|launch|quote|estimate|budget|deadline|page|pages)\b/i;

export function detectProjectContextRules(text) {
  const domains = [];
  for (const [domain, rx] of Object.entries(DOMAIN_KEYWORDS)) {
    if (rx.test(text)) domains.push(domain);
  }
  if (domains.length === 0) domains.push('general');

  const isNonProject =
    NON_PROJECT_SIGNALS.some((rx) => rx.test(text)) && !PROJECT_ACTION_SIGNALS.test(text);

  let projectShape = 'unknown';
  if (/\bredesign|revamp|refresh|overhaul\b/i.test(text)) projectShape = 'redesign';
  else if (/\badd\s+(a\s+)?feature|extend|existing\b/i.test(text)) projectShape = 'feature_addition';
  else if (/\bfix|maintain|bug|support|update\b/i.test(text)) projectShape = 'maintenance';
  else if (/\bbuild|create|new|from\s+scratch|launch\b/i.test(text)) projectShape = 'new_build';

  return {
    isProjectRequest: !isNonProject,
    nonProjectReason: isNonProject
      ? 'This text does not appear to describe a software, web, or design project request.'
      : undefined,
    context: {
      domains: domains.slice(0, 3),
      projectShape,
      deliveryModel: /\bmvp|phase|iterative\b/i.test(text) ? 'iterative' : 'unknown',
      confidence: isNonProject ? 0.2 : 0.72
    }
  };
}

function classifySentenceCategory(sentence) {
  const lower = sentence.toLowerCase();
  const hasNeg = NEGATION_CUES.some((c) => new RegExp(`\\b${c}\\b`, 'i').test(lower));
  if (hasNeg && /\b(no\s+need|don't\s+need|do\s+not\s+need|without|exclude|no\s+blog|no\s+cms)\b/i.test(lower)) {
    return 'exclusion';
  }
  if (/[\$₹€£]\s*\d+|\bbudget\b|\bcost\b|\bprice\b/i.test(lower)) return 'budget';
  if (/\b(by\s+|deadline|launch|due|weeks?|days?|months?|asap|soon|quickly|march|april|may|june|july|august|september|october|november|december|january|february)\b/i.test(lower)) {
    return 'date';
  }
  if (/\b(we\s+will|client\s+will|you\s+will|our\s+team|provide|supply|send|write\s+the)\b/i.test(lower)) {
    return 'responsibility';
  }
  if (/\b(must\s+not|only|limit|max|maximum|minimum|responsive|mobile|wcag|gdpr|hipaa)\b/i.test(lower)) {
    return 'constraint';
  }
  if (/\b(page|pages|dashboard|portal|site|website|app|api|endpoint|logo|figma|report)\b/i.test(lower)) {
    return 'deliverable';
  }
  if (/\b(modern|simple|clean|fast|intuitive|professional)\b/i.test(lower)) {
    return 'quality';
  }
  return 'feature';
}

/**
 * Deterministic sentence-based extractor used in Degraded Rules-Only Mode.
 */
export function extractCandidatesRulesOnly(originalRequest) {
  const ctxResult = detectProjectContextRules(originalRequest);
  const candidates = [];
  const regex = /[^.!?\n]+(?:[.!?]+|\n|$)/g;
  let match;
  let idx = 1;

  while ((match = regex.exec(originalRequest)) !== null) {
    const raw = match[0];
    const trimmed = raw.trim();
    if (trimmed.length < 4) continue;
    const leadingSpaces = raw.indexOf(trimmed[0]);
    const start = match.index + (leadingSpaces >= 0 ? leadingSpaces : 0);
    const end = start + trimmed.length;
    const category = classifySentenceCategory(trimmed);

    candidates.push({
      id: `REQ-${String(idx).padStart(3, '0')}`,
      category,
      description: trimmed,
      priority: /\b(must|need|required|essential)\b/i.test(trimmed) ? 'must' : 'should',
      evidence: {
        quote: trimmed,
        start,
        end
      }
    });
    idx += 1;
    if (candidates.length >= 25) break;
  }

  return {
    ...ctxResult,
    candidates
  };
}
