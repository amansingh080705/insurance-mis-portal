import { existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { createDatabaseBackup, databaseFilePath } from '../server/database.mjs';

const databasePath = databaseFilePath();
if (!existsSync(databasePath)) {
  throw new Error(`SQLite database not found at ${databasePath}. Start the portal before backing it up.`);
}

const database = new DatabaseSync(databasePath);
try {
  database.exec('PRAGMA busy_timeout = 5000;');
  const backupPath = createDatabaseBackup(database, databasePath);
  console.log(`SQLite backup created at ${backupPath}`);
} catch (error) {
  console.error('SQLite backup failed:', error);
  process.exitCode = 1;
} finally {
  database.close();
}
