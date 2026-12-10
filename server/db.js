import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { UserModel, BriefRecordModel } from './models.js';

let mongoConnected = false;

// Graceful in-memory fallback when MongoDB URI is unavailable (e.g. offline tests)
const memoryUsers = [];
const memoryBriefs = [];

function getMongoUri() {
  const raw = process.env.MONGODB_URI;
  return typeof raw === 'string' ? raw.trim() : '';
}

// Only fall back to MONGODB_DB_NAME when the URI did not specify a database itself.
function resolveDatabaseName(uri) {
  const configured = (process.env.MONGODB_DB_NAME || '').trim();
  if (!configured) return undefined;
  try {
    const parsed = new URL(uri);
    const pathDb = parsed.pathname.replace(/^\/+/, '').split('/')[0];
    if (pathDb) return undefined;
  } catch {
    // Unparseable URI: let the driver report the problem.
    return undefined;
  }
  return configured;
}

function redactUri(value) {
  return String(value).replace(/(mongodb(?:\+srv)?:\/\/)[^@\s]*@/gi, '$1***@');
}

export function getMongoUriConfigured() {
  return Boolean(getMongoUri());
}

export async function connectDatabase() {
  const uri = getMongoUri();
  if (!uri && process.env.NODE_ENV === 'production') {
    throw new Error('MONGODB_URI must be configured in production.');
  }
  if (!uri || process.env.NODE_ENV === 'test') {
    mongoConnected = false;
    return { connected: false, mode: 'memory_fallback' };
  }

  const dbName = resolveDatabaseName(uri);

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
      ...(dbName ? { dbName } : {})
    });
    await Promise.all([UserModel.init(), BriefRecordModel.init()]);
    mongoConnected = true;
    const activeDb = mongoose.connection?.name;
    console.log(`Connected to MongoDB${activeDb ? ` (database: ${activeDb})` : ''}.`);
    return { connected: true, mode: 'mongodb', database: activeDb };
  } catch (err) {
    mongoConnected = false;
    const reason = redactUri(err?.message || 'unknown connection error');
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
    throw new Error(`MongoDB connection failed: ${reason}`);
  }
}

export function getStorageMode() {
  return mongoConnected ? 'mongodb' : 'memory_fallback';
}

export async function findUserByEmail(email) {
  const clean = email.trim().toLowerCase();
  if (mongoConnected) {
    return UserModel.findOne({ email: clean }).lean();
  }
  return memoryUsers.find((u) => u.email === clean) || null;
}

export async function findUserById(id) {
  if (mongoConnected) {
    return UserModel.findById(id).select('-passwordHash').lean();
  }
  const found = memoryUsers.find((u) => u._id === id);
  if (!found) return null;
  const { passwordHash: _omit, ...safe } = found;
  return safe;
}

export async function createUser({ name, email, passwordHash, role = 'user' }) {
  const cleanEmail = email.trim().toLowerCase();
  if (mongoConnected) {
    const doc = await UserModel.create({ name: name.trim(), email: cleanEmail, passwordHash, role });
    return { _id: String(doc._id), name: doc.name, email: doc.email, role: doc.role };
  }
  if (memoryUsers.some((user) => user.email === cleanEmail)) {
    const duplicateError = new Error('Duplicate user email.');
    duplicateError.code = 11000;
    duplicateError.keyPattern = { email: 1 };
    throw duplicateError;
  }
  const doc = {
    _id: `usr_${crypto.randomUUID().slice(0, 12)}`,
    name: name.trim(),
    email: cleanEmail,
    passwordHash,
    role,
    createdAt: new Date().toISOString()
  };
  memoryUsers.push(doc);
  return { _id: doc._id, name: doc.name, email: doc.email, role: doc.role };
}

export async function saveBriefRecord(userId, payload) {
  const record = {
    userId,
    projectTitle: String(payload.projectTitle || 'Untitled Project Brief').slice(0, 200),
    rawPrompt: String(payload.rawPrompt || '').slice(0, 25000),
    domains: Array.isArray(payload.domains) ? payload.domains.slice(0, 3) : ['general'],
    targetDeadline: String(payload.targetDeadline || 'To be confirmed').slice(0, 160),
    budget: String(payload.budget || 'To be confirmed').slice(0, 160),
    definitionOfDone: String(payload.definitionOfDone || 'To be confirmed').slice(0, 300),
    counts: {
      confirmed: Number(payload.counts?.confirmed || 0),
      unclear: Number(payload.counts?.unclear || 0),
      missing: Number(payload.counts?.missing || 0),
      userConfirmed: Number(payload.counts?.userConfirmed || 0)
    },
    confirmedSummary: Array.isArray(payload.confirmedSummary)
      ? payload.confirmedSummary.slice(0, 30).map(String)
      : [],
    questions: Array.isArray(payload.questions)
      ? payload.questions.slice(0, 8).map(String)
      : [],
    assumptionLedger: Array.isArray(payload.assumptionLedger)
      ? payload.assumptionLedger.slice(0, 30).map((a) => ({
          field: String(a.field || ''),
          value: String(a.value || ''),
          reason: String(a.reason || ''),
          timestamp: String(a.timestamp || '')
        }))
      : []
  };

  if (mongoConnected) {
    const doc = await BriefRecordModel.create(record);
    return doc.toObject();
  }

  const memDoc = {
    _id: `brf_${crypto.randomUUID().slice(0, 12)}`,
    ...record,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  memoryBriefs.unshift(memDoc);
  return memDoc;
}

export async function listBriefRecordsByUser(userId) {
  if (mongoConnected) {
    return BriefRecordModel.find({ userId }).sort({ createdAt: -1 }).limit(30).lean();
  }
  return memoryBriefs.filter((b) => String(b.userId) === String(userId));
}

export async function deleteBriefRecord(userId, briefId) {
  if (mongoConnected) {
    const res = await BriefRecordModel.deleteOne({ _id: briefId, userId });
    return res.deletedCount > 0;
  }
  const idx = memoryBriefs.findIndex(
    (b) => b._id === briefId && String(b.userId) === String(userId)
  );
  if (idx === -1) return false;
  memoryBriefs.splice(idx, 1);
  return true;
}

export function resetMemoryDb() {
  memoryUsers.length = 0;
  memoryBriefs.length = 0;
}
