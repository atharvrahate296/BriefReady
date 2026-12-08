import crypto from 'node:crypto';
import { validateAnalysisInput, formatAjvErrors } from '../shared/schemas.js';

const MAX_CHARS = Number(process.env.MAX_REQUEST_CHARS || 25000);
const WINDOW_MS = Number(process.env.RATE_LIMIT_WINDOW_MS || 60000);
const MAX_REQUESTS = Number(process.env.RATE_LIMIT_MAX_REQUESTS || 30);

const rateBuckets = new Map();

export function resetRateLimits() {
  rateBuckets.clear();
}

export function checkRateLimit(clientKey = 'local') {
  const now = Date.now();
  const entry = rateBuckets.get(clientKey);
  if (!entry || now - entry.windowStart > WINDOW_MS) {
    rateBuckets.set(clientKey, { windowStart: now, count: 1 });
    return { allowed: true, remaining: MAX_REQUESTS - 1 };
  }
  if (entry.count >= MAX_REQUESTS) {
    const retryAfterSec = Math.ceil((WINDOW_MS - (now - entry.windowStart)) / 1000);
    return { allowed: false, retryAfterSec };
  }
  entry.count += 1;
  return { allowed: true, remaining: MAX_REQUESTS - entry.count };
}

/**
 * Validates and freezes the original request.
 * Never logs or persists the request text; returns only a non-identifying hash + analysisId.
 */
export function guardAndFreezeInput(body) {
  if (!body || typeof body !== 'object') {
    return { ok: false, status: 400, error: 'Request body must be a JSON object.' };
  }

  const valid = validateAnalysisInput(body);
  if (!valid) {
    return {
      ok: false,
      status: 400,
      error: `Invalid input: ${formatAjvErrors(validateAnalysisInput.errors)}`
    };
  }

  const raw = body.requestText;
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      ok: false,
      status: 400,
      error: 'Please paste a client project request before analyzing.'
    };
  }

  if (raw.length > MAX_CHARS) {
    return {
      ok: false,
      status: 413,
      error: `Request exceeds the ${MAX_CHARS.toLocaleString()} character limit.`
    };
  }

  // Reject binary/control garbage (allow \n, \r, \t)
  if (/[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(raw)) {
    return {
      ok: false,
      status: 400,
      error: 'Request contains unsupported control characters.'
    };
  }

  const originalRequest = Object.freeze({ text: raw });
  const requestHash = crypto.createHash('sha256').update(raw, 'utf8').digest('hex').slice(0, 16);
  const analysisId = `an_${crypto.randomUUID().slice(0, 12)}`;

  return {
    ok: true,
    analysisId,
    requestHash,
    originalRequest: originalRequest.text,
    forceDegraded: Boolean(body.forceDegraded),
    idempotencyKey: body.idempotencyKey || null
  };
}
