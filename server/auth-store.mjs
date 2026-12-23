import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { promisify } from 'node:util';
import { databaseFilePath, initializeDatabase } from './database.mjs';

const scryptAsync = promisify(scrypt);
const HASH_BYTES = 64;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const DUMMY_SALT = Buffer.alloc(16, 1);
const DUMMY_HASH = Buffer.alloc(HASH_BYTES, 1);

export class AuthError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

export function validateRegistration({ fullName, email, password, confirmPassword }) {
  const normalizedName = typeof fullName === 'string' ? fullName.trim() : '';
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';

  if (normalizedName.length < 2 || normalizedName.length > 100) {
    throw new AuthError('Enter a full name between 2 and 100 characters.', 400);
  }
  if (normalizedEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw new AuthError('Enter a valid email address.', 400);
  }
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    throw new AuthError('Password must be between 8 and 128 characters.', 400);
  }
  if (password !== confirmPassword) {
    throw new AuthError('Passwords do not match.', 400);
  }

  return { fullName: normalizedName, email: normalizedEmail, password };
}

export function validateLogin({ email, password }) {
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (normalizedEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw new AuthError('Enter a valid email address.', 400);
  }
  if (typeof password !== 'string' || password.length === 0 || password.length > 128) {
    throw new AuthError('Enter your password.', 400);
  }
  return { email: normalizedEmail, password };
}

function hashPassword(password, salt) {
  return scryptAsync(password, salt, HASH_BYTES, { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
}

function hashSessionToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

export function createAuthStore(
  databasePath = databaseFilePath(),
  { backupDirectory = path.join(path.dirname(databasePath), 'backups') } = {}
) {
  if (databasePath !== ':memory:') {
    mkdirSync(path.dirname(databasePath), { recursive: true, mode: 0o700 });
  }

  const database = new DatabaseSync(databasePath);
  database.exec('PRAGMA journal_mode = WAL;');
  const migrationBackupPath = initializeDatabase(database, databasePath, backupDirectory);

  const findUser = database.prepare(
    'SELECT id, full_name, email, password_salt, password_hash FROM users WHERE email = ?'
  );
  const publicUser = (user) => ({ id: user.id, fullName: user.full_name, email: user.email });

  return {
    database,
    migrationBackupPath,
    async register(input) {
      const { fullName, email, password } = validateRegistration(input);
      const salt = randomBytes(16);
      const passwordHash = await hashPassword(password, salt);

      try {
        const result = database
          .prepare(
            'INSERT INTO users (full_name, email, password_salt, password_hash, created_at) VALUES (?, ?, ?, ?, ?)'
          )
          .run(fullName, email, salt, passwordHash, Date.now());
        return { id: Number(result.lastInsertRowid), fullName, email };
      } catch (error) {
        if (error && typeof error === 'object' && 'code' in error && error.code === 'ERR_SQLITE_ERROR') {
          const existing = findUser.get(email);
          if (existing) throw new AuthError('An account with this email already exists.', 409);
        }
        throw error;
      }
    },

    async authenticate(input) {
      const { email, password } = validateLogin(input);
      const user = findUser.get(email);
      const salt = user ? user.password_salt : DUMMY_SALT;
      const expectedHash = user ? user.password_hash : DUMMY_HASH;
      const actualHash = await hashPassword(password, salt);
      if (!user || !timingSafeEqual(expectedHash, actualHash)) {
        throw new AuthError('Email or password is incorrect.', 401);
      }
      return publicUser(user);
    },

    createSession(userId) {
      const token = randomBytes(32).toString('hex');
      const now = Date.now();
      database.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now);
      database
        .prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)')
        .run(hashSessionToken(token), userId, now + SESSION_TTL_MS);
      return token;
    },

    getSession(token) {
      if (!/^[a-f0-9]{64}$/.test(token)) return null;
      const now = Date.now();
      database.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now);
      const user = database
        .prepare(
          `SELECT users.id, users.full_name, users.email
           FROM sessions JOIN users ON users.id = sessions.user_id
           WHERE sessions.token_hash = ? AND sessions.expires_at > ?`
        )
        .get(hashSessionToken(token), now);
      return user ? publicUser(user) : null;
    },

    revokeSession(token) {
      if (/^[a-f0-9]{64}$/.test(token)) {
        database.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashSessionToken(token));
      }
    },

    close() {
      database.close();
    },
  };
}
