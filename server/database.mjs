import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCHEMA_VERSION = 1;
const SCHEMA_SQL = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8');

export function createDatabaseBackup(database, databasePath, backupDirectory = path.resolve('data', 'backups')) {
  if (databasePath === ':memory:' || !existsSync(databasePath)) {
    throw new Error('A persistent SQLite database is required to create a backup.');
  }

  mkdirSync(backupDirectory, { recursive: true, mode: 0o700 });
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `${path.basename(databasePath, path.extname(databasePath))}-${timestamp}.sqlite`;
  const destination = path.resolve(backupDirectory, filename);
  const escapedDestination = destination.replace(/'/g, "''");
  database.exec(`VACUUM INTO '${escapedDestination}'`);
  return destination;
}

export function initializeDatabase(database, databasePath, backupDirectory) {
  database.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
  const currentVersion = Number(database.prepare('PRAGMA user_version').get().user_version);

  if (currentVersion > SCHEMA_VERSION) {
    throw new Error(
      `Database schema version ${currentVersion} is newer than this application supports (${SCHEMA_VERSION}).`
    );
  }
  if (currentVersion === SCHEMA_VERSION) return null;

  let backupPath = null;
  const hasExistingTables = database
    .prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' LIMIT 1")
    .get();
  if (
    databasePath !== ':memory:' &&
    existsSync(databasePath) &&
    statSync(databasePath).size > 0 &&
    hasExistingTables
  ) {
    backupPath = createDatabaseBackup(database, databasePath, backupDirectory);
  }

  database.exec('BEGIN EXCLUSIVE');
  try {
    const lockedVersion = Number(database.prepare('PRAGMA user_version').get().user_version);
    if (lockedVersion > SCHEMA_VERSION) {
      throw new Error(`Database schema version ${lockedVersion} is not supported.`);
    }
    if (lockedVersion < SCHEMA_VERSION) {
      database.exec(SCHEMA_SQL);
      database.exec(`PRAGMA user_version = ${SCHEMA_VERSION}`);
    }
    database.exec('COMMIT');
  } catch (error) {
    database.exec('ROLLBACK');
    throw error;
  }
  return backupPath;
}

export function policyDedupeKey(record) {
  if (record.isValidPolicyNo) return `policy:${record.policyNoNormalized}`;
  const { rowNumber, customerGroupKey, validationWarnings, ...identity } = record;
  const fingerprint = createHash('sha256').update(JSON.stringify(identity)).digest('hex');
  return `row:${fingerprint}`;
}

export function databaseFilePath() {
  return path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'data', 'insurance-mis.sqlite');
}
