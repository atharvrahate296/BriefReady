/**
 * Deterministic Linguistic Lexicons for EGRV (L1 & L3) and Ambiguity Detection.
 * Model-free, versioned, and auditable.
 */

export const NEGATION_CUES = [
  'not',
  'no',
  'never',
  'none',
  'neither',
  'nor',
  "don't",
  'do not',
  "doesn't",
  'does not',
  "didn't",
  'did not',
  "won't",
  'will not',
  "can't",
  'cannot',
  'without',
  'exclude',
  'excluding',
  'excluded',
  'skip',
  'avoid',
  'omit',
  'no need for',
  'not needed',
  'out of scope'
];

export const CONDITION_CUES = [
  'if',
  'unless',
  'when',
  'provided that',
  'assuming',
  'depending on',
  'depends on',
  'as long as',
  'only if',
  'in case',
  'subject to',
  'once'
];

export const OPTIONALITY_CUES = [
  'ideally',
  'nice to have',
  'nice-to-have',
  'maybe',
  'possibly',
  'perhaps',
  'optional',
  'optionally',
  'if possible',
  'would be nice',
  'could also',
  'bonus',
  'stretch',
  'later',
  'eventually',
  'phase 2',
  'phase two'
];

export const QUANTIFIER_CUES = [
  'all',
  'every',
  'only',
  'at least',
  'at most',
  'up to',
  'minimum',
  'maximum',
  'exact',
  'exactly',
  'single',
  'multiple',
  'both'
];

/**
 * Vague qualifiers that trigger blocking ambiguity when they qualify a requirement.
 * Each entry explains *what must be decided* so the UI makes "Unclear" actionable.
 */
export const VAGUE_QUALIFIERS = [
  { term: 'modern', prompt: 'What visual style, references, or layout standards define "modern"?' },
  { term: 'simple', prompt: 'Which features or pages should be included vs. excluded to keep it "simple"?' },
  { term: 'quickly', prompt: 'What exact target date or number of weeks does "quickly" mean?' },
  { term: 'fast', prompt: 'Does "fast" refer to delivery timeline, page load performance, or both? Specify targets.' },
  { term: 'asap', prompt: 'What is the hard calendar deadline or launch window for "ASAP"?' },
  { term: 'soon', prompt: 'What exact target date or week does "soon" represent?' },
  { term: 'clean', prompt: 'Are there brand guidelines or example sites illustrating what "clean" looks like?' },
  { term: 'user-friendly', prompt: 'What specific user flows, accessibility standards, or UX benchmarks are expected?' },
  { term: 'user friendly', prompt: 'What specific user flows, accessibility standards, or UX benchmarks are expected?' },
  { term: 'intuitive', prompt: 'Which user personas and key tasks must be effortless without training?' },
  { term: 'scalable', prompt: 'What expected user volume, data size, or traffic peak must the system handle?' },
  { term: 'robust', prompt: 'What uptime, error-handling, or recovery requirements define "robust"?' },
  { term: 'seamless', prompt: 'Which systems or user steps must connect, and what failure handling is expected?' },
  { term: 'flexible', prompt: 'Which parts need to be configurable by the client vs. fixed in code?' },
  { term: 'affordable', prompt: 'What is the approved budget range or ceiling for "affordable"?' },
  { term: 'cheap', prompt: 'What is the target budget range, and which features can be trimmed to fit it?' },
  { term: 'reasonable', prompt: 'What concrete budget or timeline range is considered "reasonable"?' },
  { term: 'standard', prompt: 'Which specific standard or baseline feature set is assumed?' },
  { term: 'professional', prompt: 'Are there reference examples, brand assets, or quality criteria that define "professional"?' },
  { term: 'good', prompt: 'What measurable acceptance criteria define a "good" outcome?' },
  { term: 'nice', prompt: 'What specific visual or functional qualities are expected?' },
  { term: 'etc', prompt: 'What exact items are included under "etc." so scope is bounded?' },
  { term: 'and more', prompt: 'List the exact additional items meant by "and more" to bound scope.' },
  { term: 'basic', prompt: 'List the exact minimum features included in "basic".' },
  { term: 'lightweight', prompt: 'What size, speed, or complexity limits define "lightweight"?' }
];

/**
 * Small reviewed synonym table for L3 Grounding (model-free).
 * Maps canonical tokens to acceptable surface equivalents in the quotation.
 */
export const GROUNDING_SYNONYMS = {
  website: ['site', 'webpage', 'web page', 'web app', 'landing page', 'portal'],
  site: ['website', 'webpage', 'web page', 'portal'],
  application: ['app', 'platform', 'system', 'tool', 'software'],
  app: ['application', 'platform', 'system', 'tool'],
  client: ['customer', 'we', 'us', 'our', 'owner', 'business'],
  developer: ['you', 'builder', 'agency', 'team', 'freelancer', 'engineer'],
  authentication: ['auth', 'login', 'sign in', 'signin', 'signup', 'sign up', 'account'],
  login: ['auth', 'authentication', 'sign in', 'signin', 'account'],
  launch: ['release', 'go live', 'go-live', 'deploy', 'live', 'publish'],
  deadline: ['due', 'by', 'before', 'target date', 'launch'],
  budget: ['cost', 'price', 'spend', 'funding', 'pay'],
  content: ['copy', 'text', 'images', 'photos', 'assets', 'media', 'writeup'],
  ecommerce: ['e-commerce', 'online ordering', 'shop', 'store', 'checkout', 'cart', 'payments'],
  payments: ['checkout', 'stripe', 'paypal', 'billing', 'ecommerce', 'ordering'],
  mobile: ['ios', 'android', 'phone', 'smartphone', 'responsive'],
  api: ['endpoint', 'endpoints', 'backend', 'rest', 'graphql', 'integration']
};

export const ACTOR_TOKENS = [
  'client',
  'customer',
  'user',
  'users',
  'admin',
  'admins',
  'administrator',
  'developer',
  'designer',
  'team',
  'agency',
  'freelancer',
  'we',
  'you',
  'they',
  'our',
  'your',
  'vendor',
  'staff'
];
