import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { checkRateLimit, guardAndFreezeInput } from './inputGuard.js';
import { runAnalysisPipeline } from './pipeline.js';
import { hasAnyProviderConfigured, testGeminiConnection } from './aiProvider.js';
import {
  connectDatabase,
  getStorageMode,
  saveBriefRecord,
  listBriefRecordsByUser,
  deleteBriefRecord
} from './db.js';
import { requireAuth, handleRegister, handleLogin, handleMe } from './auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Vercel runs this file from the function bundle root (process.cwd()), while a
// plain `node server/index.js` resolves relative to this file. Check both.
const CLIENT_DIST = [
  path.resolve(process.cwd(), 'client/dist'),
  path.resolve(process.cwd(), 'public'),
  path.resolve(__dirname, '../client/dist'),
  path.resolve(__dirname, '../public')
].find((dir) => fs.existsSync(path.join(dir, 'index.html')));

if (!CLIENT_DIST) {
  console.warn('Built client not found — run "npm run build" to serve the UI.');
}

const asyncHandler = (handler) => (req, res, next) =>
  Promise.resolve(handler(req, res, next)).catch(next);

export const EXAMPLE_REQUEST = `Hi! We need a modern website built quickly for our bakery, Hearth & Crumb.
We definitely need a Home page, Menu page, and Contact page with a contact form.
We do not need a blog or online payments right now.
Our designer will send the logo by Friday, and we want to launch by 15 March if all copy is ready on time.`;

export function createApp() {
  const app = express();

  // Security headers
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; script-src 'self'"
    );
    next();
  });

  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      providerConfigured: hasAnyProviderConfigured(),
      storageMode: getStorageMode(),
      persistence: getStorageMode() === 'mongodb' ? 'mongodb_opt_in' : 'memory_opt_in'
    });
  });

  // Authentication & Authorization routes
  app.post('/api/auth/register', asyncHandler(handleRegister));
  app.post('/api/auth/login', asyncHandler(handleLogin));
  app.get('/api/auth/me', requireAuth, asyncHandler(handleMe));

  // Case-specific Brief persistence routes (MongoDB, user-scoped)
  app.get('/api/briefs', requireAuth, asyncHandler(async (req, res) => {
    const briefs = await listBriefRecordsByUser(req.user.id);
    return res.json({ briefs });
  }));

  app.post('/api/briefs', requireAuth, asyncHandler(async (req, res) => {
    const { rawPrompt, projectTitle } = req.body || {};
    if (!rawPrompt || !projectTitle) {
      return res.status(400).json({ error: 'projectTitle and rawPrompt are required.' });
    }
    const saved = await saveBriefRecord(req.user.id, req.body);
    return res.status(201).json({ brief: saved });
  }));

  app.delete('/api/briefs/:id', requireAuth, asyncHandler(async (req, res) => {
    const deleted = await deleteBriefRecord(req.user.id, req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: 'Saved brief not found.' });
    }
    return res.json({ ok: true });
  }));

  // Settings: test user-supplied Gemini API key before saving
  app.post('/api/settings/test-gemini', requireAuth, async (req, res) => {
    const { apiKey, model } = req.body || {};
    const outcome = await testGeminiConnection({ apiKey, model });
    if (!outcome.ok) {
      return res.status(outcome.status || 400).json({ ok: false, error: outcome.error });
    }
    return res.json(outcome);
  });

  app.get('/api/example', requireAuth, (_req, res) => {
    res.json({
      label: 'Example client message (illustrative)',
      requestText: EXAMPLE_REQUEST
    });
  });

  app.post('/api/analyze', requireAuth, asyncHandler(async (req, res) => {
    const clientIp = req.ip || 'local';
    const rate = checkRateLimit(clientIp);
    if (!rate.allowed) {
      return res.status(429).json({
        error: `Rate limit exceeded. Please wait ${rate.retryAfterSec}s before trying again.`
      });
    }

    const guarded = guardAndFreezeInput(req.body);
    if (!guarded.ok) {
      return res.status(guarded.status).json({ error: guarded.error });
    }

    const customGeminiKey =
      typeof req.headers['x-gemini-api-key'] === 'string' ? req.headers['x-gemini-api-key'].trim() : '';
    const customGeminiModel =
      typeof req.headers['x-gemini-model'] === 'string' ? req.headers['x-gemini-model'].trim() : '';
    const providerConfig = customGeminiKey
      ? { geminiApiKey: customGeminiKey, geminiModel: customGeminiModel }
      : null;

    try {
      const result = await runAnalysisPipeline({ ...guarded, providerConfig });
      return res.json(result);
    } catch (err) {
      // Never echo request text or stack trace to the client
      return res.status(500).json({
        error: 'Analysis could not be completed. Your input was preserved — please retry.'
      });
    }
  }));

  // Serve built React frontend in production
  if (CLIENT_DIST) {
    // Vite emits content-hashed files under /assets, so they can be cached hard.
    app.use(
      '/assets',
      express.static(path.join(CLIENT_DIST, 'assets'), {
        immutable: true,
        maxAge: '1y'
      })
    );
    app.use(express.static(CLIENT_DIST, { index: false, maxAge: '1h' }));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) return next();
      res.setHeader('Cache-Control', 'no-cache');
      return res.sendFile(path.join(CLIENT_DIST, 'index.html'));
    });
  }

  // Safe JSON parse error handler
  app.use((err, _req, res, _next) => {
    if (err && err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Malformed JSON request body.' });
    }
    if (err?.code === 11000 && err?.keyPattern?.email) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }
    console.error(`Request failed (${err?.name || 'Error'}).`);
    return res.status(500).json({ error: 'Unexpected server error.' });
  });

  return app;
}

const isMainModule = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMainModule) {
  const PORT = Number(process.env.API_PORT || process.env.PORT || 3001);
  connectDatabase().then(({ mode }) => {
    const app = createApp();
    app.listen(PORT, () => {
      console.log(`BriefReady server listening on http://localhost:${PORT} (storage: ${mode})`);
    });
  }).catch((err) => {
    console.error(`Startup failed: ${err?.message || 'Database initialization failed.'}`);
    process.exitCode = 1;
  });
}
