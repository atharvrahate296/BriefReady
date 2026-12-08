import Ajv from 'ajv';
import {
  REQUIREMENT_CATEGORIES,
  PRIORITY_LEVELS,
  PROJECT_DOMAINS,
  PROJECT_SHAPES,
  DELIVERY_MODELS
} from './reasonCodes.js';

const ajv = new Ajv({ allErrors: true, strict: false });

export const AnalysisInputSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['requestText'],
  properties: {
    requestText: {
      type: 'string',
      minLength: 1,
      maxLength: 25000
    },
    forceDegraded: {
      type: 'boolean'
    },
    idempotencyKey: {
      type: 'string',
      maxLength: 128
    }
  }
};

export const Call1ExtractionSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['isProjectRequest', 'context', 'candidates'],
  properties: {
    isProjectRequest: { type: 'boolean' },
    nonProjectReason: { type: 'string', maxLength: 300 },
    context: {
      type: 'object',
      additionalProperties: false,
      required: ['domains', 'projectShape', 'deliveryModel', 'confidence'],
      properties: {
        domains: {
          type: 'array',
          minItems: 1,
          maxItems: 3,
          items: { type: 'string', enum: PROJECT_DOMAINS }
        },
        projectShape: { type: 'string', enum: PROJECT_SHAPES },
        deliveryModel: { type: 'string', enum: DELIVERY_MODELS },
        confidence: { type: 'number', minimum: 0, maximum: 1 }
      }
    },
    candidates: {
      type: 'array',
      maxItems: 40,
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['id', 'category', 'description', 'priority', 'evidence'],
        properties: {
          id: { type: 'string', minLength: 2, maxLength: 32 },
          category: { type: 'string', enum: REQUIREMENT_CATEGORIES },
          description: { type: 'string', minLength: 4, maxLength: 500 },
          priority: { type: 'string', enum: PRIORITY_LEVELS },
          evidence: {
            type: 'object',
            additionalProperties: false,
            required: ['quote', 'start', 'end'],
            properties: {
              quote: { type: 'string', minLength: 4, maxLength: 1000 },
              start: { type: 'integer', minimum: 0 },
              end: { type: 'integer', minimum: 1 }
            }
          }
        }
      }
    }
  }
};

export const Call2VerdictSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['verdicts'],
  properties: {
    verdicts: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['id', 'verdict', 'addedContent', 'reasoning'],
        properties: {
          id: { type: 'string', minLength: 2, maxLength: 32 },
          verdict: {
            type: 'string',
            enum: ['entails', 'partial', 'contradicts', 'unsupported']
          },
          addedContent: {
            type: 'array',
            items: { type: 'string', maxLength: 200 }
          },
          reasoning: { type: 'string', maxLength: 400 }
        }
      }
    }
  }
};

export const Call3GapContextSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['contextualisedQuestions', 'suggestions'],
  properties: {
    contextualisedQuestions: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['fieldId', 'question'],
        properties: {
          fieldId: { type: 'string', minLength: 2, maxLength: 64 },
          question: { type: 'string', minLength: 8, maxLength: 400 }
        }
      }
    },
    suggestions: {
      type: 'array',
      maxItems: 3,
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['title', 'question', 'whyItMatters'],
        properties: {
          title: { type: 'string', minLength: 3, maxLength: 120 },
          question: { type: 'string', minLength: 8, maxLength: 300 },
          whyItMatters: { type: 'string', minLength: 5, maxLength: 250 }
        }
      }
    }
  }
};

export const validateAnalysisInput = ajv.compile(AnalysisInputSchema);
export const validateCall1Extraction = ajv.compile(Call1ExtractionSchema);
export const validateCall2Verdict = ajv.compile(Call2VerdictSchema);
export const validateCall3GapContext = ajv.compile(Call3GapContextSchema);

export function formatAjvErrors(errors = []) {
  return (errors || []).map((e) => `${e.instancePath || '/'} ${e.message}`).join('; ');
}
