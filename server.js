
import express from 'express';
import { createApp } from './server/index.js';
import { connectDatabase } from './server/db.js';

await connectDatabase();

const app = createApp();

export default app;
