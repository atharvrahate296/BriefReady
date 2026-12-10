// Vercel entry point.
// Vercel detects this file as the Express application and runs it as a single
// Vercel Function. Local development still uses `node server/index.js`.
import { createApp } from './server/index.js';
import { connectDatabase } from './server/db.js';

await connectDatabase();

const app = createApp();

export default app;
