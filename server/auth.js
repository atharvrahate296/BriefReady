import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { findUserByEmail, findUserById, createUser } from './db.js';

const configuredSecret = process.env.JWT_SECRET?.trim();
if (!configuredSecret && process.env.NODE_ENV === 'production') {
  throw new Error('JWT_SECRET must be configured in production.');
}
if (!configuredSecret && process.env.NODE_ENV !== 'test') {
  console.warn('JWT_SECRET is unset; sessions will not survive an API restart.');
}
const JWT_SECRET =
  configuredSecret ||
  (process.env.NODE_ENV === 'test'
    ? 'briefready-test-only-secret'
    : crypto.randomBytes(32).toString('hex'));
const TOKEN_TTL = '7d';

function signToken(user) {
  return jwt.sign(
    { sub: String(user._id), email: user.email, role: user.role || 'user', name: user.name },
    JWT_SECRET,
    { algorithm: 'HS256', expiresIn: TOKEN_TTL }
  );
}

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = /^Bearer\s+(.+)$/i.exec(header)?.[1]?.trim() || '';
  if (!token) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }
  try {
    const payload = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
    req.user = {
      id: payload.sub,
      email: payload.email,
      role: payload.role || 'user',
      name: payload.name
    };
    return next();
  } catch {
    return res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
  }
}

export async function handleRegister(req, res) {
  const { name, email, password } = req.body || {};
  if (!name || typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) {
    return res.status(400).json({ error: 'Name must be between 2 and 80 characters.' });
  }
  if (
    !email ||
    typeof email !== 'string' ||
    email.trim().length > 160 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  ) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }
  if (!password || typeof password !== 'string' || password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existing = await findUserByEmail(normalizedEmail);
  if (existing) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await createUser({ name: name.trim(), email: normalizedEmail, passwordHash, role: 'user' });
  const token = signToken(user);

  return res.status(201).json({ token, user });
}

export async function handleLogin(req, res) {
  const { email, password } = req.body || {};
  if (
    typeof email !== 'string' ||
    email.trim().length > 160 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
    typeof password !== 'string' ||
    !password
  ) {
    return res.status(400).json({ error: 'A valid email and password are required.' });
  }

  const user = await findUserByEmail(email.trim().toLowerCase());
  if (!user) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  const match = await bcrypt.compare(password, user.passwordHash);
  if (!match) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  const safeUser = {
    _id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role || 'user'
  };
  const token = signToken(safeUser);
  return res.json({ token, user: safeUser });
}

export async function handleMe(req, res) {
  const user = await findUserById(req.user.id);
  if (!user) {
    return res.status(404).json({ error: 'User account not found.' });
  }
  return res.json({ user: { _id: String(user._id), name: user.name, email: user.email, role: user.role } });
}
