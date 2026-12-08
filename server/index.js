import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { checkRateLimit, guardAndFreezeInput } from './inputGuard.js';
import { runAnalysisPipeline } from './pipeline.js';
import { hasAnyProviderConfigured } from './aiProvider.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLIENT_DIST = path.resolve(__dirname, '../client/dist');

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
      persistence: 'none'
    });
  });

  app.get('/api/example', (_req, res) => {
    res.json({
      label: 'Example client message (illustrative)',
      requestText: EXAMPLE_REQUEST
    });
  });

  app.post('/api/analyze', async (req, res) => {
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

    try {
      const result = await runAnalysisPipeline(guarded);
      return res.json(result);
    } catch (err) {
      // Never echo request text or stack trace to the client
      return res.status(500).json({
        error: 'Analysis could not be completed. Your input was preserved — please retry.'
      });
    }
  });

  // Serve built React frontend in production
  if (fs.existsSync(CLIENT_DIST)) {
    app.use(express.static(CLIENT_DIST));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) return next();
      return res.sendFile(path.join(CLIENT_DIST, 'index.html'));
    });
  }

  // Safe JSON parse error handler
  app.use((err, _req, res, _next) => {
    if (err && err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Malformed JSON request body.' });
    }
    return res.status(500).json({ error: 'Unexpected server error.' });
  });

  return app;
}

const isMainModule = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMainModule) {
  const PORT = Number(process.env.PORT || 3001);
  const app = createApp();
  app.listen(PORT, () => {
    console.log(`BriefReady server listening on http://localhost:${PORT}`);
  });
}
