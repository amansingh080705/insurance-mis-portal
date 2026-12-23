import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { after, describe, it } from 'node:test';
import { createAuthStore } from '../server/auth-store.mjs';
import { createDatabaseBackup } from '../server/database.mjs';
import { createMISStore } from '../server/mis-store.mjs';
import { createAppServer } from '../server/index.mjs';

const tempDirectories = [];

after(() => {
  for (const directory of tempDirectories) rmSync(directory, { recursive: true, force: true });
});

function createTemporaryDirectory() {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'insurance-mis-sqlite-'));
  tempDirectories.push(directory);
  return directory;
}

function createPolicy(overrides = {}) {
  const policyNumber = overrides.policyNo ?? 'POLICY-1';
  return {
    rowNumber: 2,
    location: 'Mumbai',
    rawTaskType: 'New',
    taskType: 'New',
    customerId: 'C-1',
    isZeroCustomerId: false,
    rawInsuredName: 'Ada Test',
    insuredName: 'Ada Test',
    normalizedInsuredName: 'ADA TEST',
    inceptionDateDisplay: '01-01-2026',
    inceptionDateISO: '2026-01-01',
    expiryDateDisplay: '01-01-2027',
    expiryDateISO: '2027-01-01',
    mobile: '9000000001',
    email: 'ada@example.com',
    previousInsuranceCompany: '',
    rawInsuranceCompany: 'Acme General Insurance',
    insuranceCompany: 'Acme General Insurance',
    rawLineOfBusiness: 'Motor',
    lineOfBusiness: 'Motor',
    rawPolicyNo: policyNumber,
    policyNo: policyNumber,
    policyNoNormalized: policyNumber.replaceAll('-', ''),
    isValidPolicyNo: true,
    policyName: 'Motor Cover',
    totalSumInsured: 100000,
    netPremium: 1000,
    grossPremium: 1200,
    targetPremium: null,
    differenceAmount: null,
    totalSource: 0,
    payoutPercent: 10,
    payoutAmount: 100,
    pospPercent: 5,
    pospAmount: 50,
    paymentMode: 'Online',
    chequeNo: '',
    bankName: '',
    bqp: '',
    posp: '',
    remarks: '',
    bookingMonth: 'Jan-2026',
    expiryMonth: 'Jan-2027',
    createdBy: 'Tester',
    createdOn: '',
    checkedBy: '',
    checkedOn: '',
    customerGroupKey: 'customer:C-1',
    validationWarnings: [],
    ...overrides,
  };
}

function createSummary(fileName = 'sample.xlsx', count = 1) {
  return {
    fileName,
    sheetName: 'MIS Report',
    totalRawRows: count,
    validRecordCount: count,
    distinctPolicyCount: count,
    distinctCustomerCount: 1,
    missingColumns: [],
    extraColumns: [],
    issues: [],
    previewRows: [],
  };
}

describe('SQLite MIS schema and data persistence', () => {
  it('migrates the existing auth database without losing users or sessions and backs it up', () => {
    const directory = createTemporaryDirectory();
    const databasePath = path.join(directory, 'existing.sqlite');
    const backupDirectory = path.join(directory, 'backups');
    const oldDatabase = new DatabaseSync(databasePath);
    oldDatabase.exec(`
      CREATE TABLE users (
        id INTEGER PRIMARY KEY,
        full_name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE COLLATE NOCASE,
        password_salt BLOB NOT NULL,
        password_hash BLOB NOT NULL,
        created_at INTEGER NOT NULL
      );
      CREATE TABLE sessions (
        token_hash TEXT PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        expires_at INTEGER NOT NULL
      );
    `);
    oldDatabase
      .prepare(
        'INSERT INTO users (id, full_name, email, password_salt, password_hash, created_at) VALUES (1, ?, ?, ?, ?, ?)'
      )
      .run('Existing User', 'existing@example.com', Buffer.alloc(16, 2), Buffer.alloc(64, 3), 1);
    oldDatabase
      .prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, 1, ?)')
      .run('a'.repeat(64), Date.now() + 60_000);
    oldDatabase.close();

    const store = createAuthStore(databasePath, { backupDirectory });
    try {
      assert.equal(store.database.prepare('PRAGMA user_version').get().user_version, 1);
      assert.equal(store.database.prepare('SELECT COUNT(*) AS count FROM users').get().count, 1);
      assert.equal(store.database.prepare('SELECT COUNT(*) AS count FROM sessions').get().count, 1);
      for (const table of ['customers', 'insurance_companies', 'policies', 'excel_import_history']) {
        assert.ok(
          store.database
            .prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?")
            .get(table)
        );
      }
      assert.ok(store.migrationBackupPath);
      const backup = new DatabaseSync(store.migrationBackupPath, { readOnly: true });
      try {
        assert.equal(backup.prepare('SELECT COUNT(*) AS count FROM users').get().count, 1);
        assert.equal(backup.prepare('SELECT COUNT(*) AS count FROM sessions').get().count, 1);
      } finally {
        backup.close();
      }
      const manualBackup = createDatabaseBackup(
        store.database,
        databasePath,
        path.join(directory, 'manual-backups')
      );
      assert.ok(manualBackup);
    } finally {
      store.close();
    }
  });

  it('deduplicates repeated policy imports and calculates reports with SQL', async () => {
    const store = createAuthStore(':memory:');
    try {
      const user = await store.register({
        fullName: 'Report User',
        email: 'report@example.com',
        password: 'safe-password-1',
        confirmPassword: 'safe-password-1',
      });
      const otherUser = await store.register({
        fullName: 'Other User',
        email: 'other@example.com',
        password: 'safe-password-2',
        confirmPassword: 'safe-password-2',
      });
      const misStore = createMISStore(store.database);
      const records = [
        createPolicy({ payoutAmount: 100, netPremium: 1000 }),
        createPolicy({ rowNumber: 3, policyNo: 'POLICY-2', policyNoNormalized: 'POLICY2', payoutAmount: 200, netPremium: 2000 }),
      ];
      const firstImport = misStore.saveImport(user.id, {
        summary: createSummary('january.xlsx', records.length),
        records,
      });
      assert.equal(firstImport.insertedRecordCount, 2);
      assert.equal(firstImport.duplicateRecordCount, 0);

      const repeatedImport = misStore.saveImport(user.id, {
        summary: createSummary('january-again.xlsx', records.length),
        records,
      });
      assert.equal(repeatedImport.insertedRecordCount, 0);
      assert.equal(repeatedImport.duplicateRecordCount, 2);
      assert.equal(store.database.prepare('SELECT COUNT(*) AS count FROM policies').get().count, 2);
      assert.equal(
        store.database.prepare('SELECT COUNT(*) AS count FROM excel_import_history').get().count,
        2
      );

      const updatedImport = misStore.saveImport(user.id, {
        summary: createSummary('revised.xlsx', records.length),
        records: [createPolicy({ payoutAmount: 150, netPremium: 1100 }), records[1]],
      });
      assert.equal(updatedImport.updatedRecordCount, 1);
      assert.equal(updatedImport.duplicateRecordCount, 2);

      const report = misStore.getReport(user.id, {});
      assert.equal(report.kpis.distinctPolicies, 2);
      assert.equal(report.kpis.totalPayoutAmount, 350);
      assert.equal(report.kpis.totalNetPremium, 3100);
      assert.equal(report.companySummaries[0].recordCount, 2);
      assert.equal(report.companySectorComparison[0].totalPayoutAmount, 350);
      assert.equal(misStore.getReport(user.id, { search: 'POLICY-2' }).records.length, 1);

      const commission = misStore.getCommissionReport(user.id, {}, 'Acme General Insurance');
      assert.equal(commission.kpis.totalPayoutAmount, 350);
      assert.equal(commission.records.length, 2);

      const customerReport = misStore.getCustomerReport(user.id, {}, 'POLICY-1');
      assert.equal(customerReport.customers.length, 1);
      assert.equal(customerReport.customers[0].policies.length, 2);
      assert.equal(misStore.getReport(otherUser.id, {}).allRecordsCount, 0);
      assert.equal(misStore.getLatestImport(user.id).duplicateRecordCount, 2);
      assert.deepEqual(misStore.getFilterOptions(user.id).locations, ['Mumbai']);
    } finally {
      store.close();
    }
  });

  it('retains accounts, sessions, import history, and policies after reopening the database', async () => {
    const directory = createTemporaryDirectory();
    const databasePath = path.join(directory, 'persistent.sqlite');
    const backupDirectory = path.join(directory, 'backups');
    const firstStore = createAuthStore(databasePath, { backupDirectory });
    const user = await firstStore.register({
      fullName: 'Persistent User',
      email: 'persistent@example.com',
      password: 'safe-password-1',
      confirmPassword: 'safe-password-1',
    });
    const sessionToken = firstStore.createSession(user.id);
    createMISStore(firstStore.database).saveImport(user.id, {
      summary: createSummary('persistent.xlsx'),
      records: [createPolicy()],
    });
    firstStore.close();

    const reopenedStore = createAuthStore(databasePath, { backupDirectory });
    try {
      assert.equal(reopenedStore.getSession(sessionToken).email, user.email);
      assert.equal(createMISStore(reopenedStore.database).getReport(user.id, {}).allRecordsCount, 1);
      assert.equal(createMISStore(reopenedStore.database).getLatestImport(user.id).fileName, 'persistent.xlsx');
    } finally {
      reopenedStore.close();
    }
  });

  it('rejects invalid imports without writing a partial import', async () => {
    const store = createAuthStore(':memory:');
    try {
      const user = await store.register({
        fullName: 'Validation User',
        email: 'validation@example.com',
        password: 'safe-password-1',
        confirmPassword: 'safe-password-1',
      });
      const misStore = createMISStore(store.database);
      assert.throws(
        () =>
          misStore.saveImport(user.id, {
            summary: createSummary(),
            records: [createPolicy(), { ...createPolicy(), payoutAmount: Number.NaN }],
          }),
        /must be a finite number/
      );
      assert.equal(store.database.prepare('SELECT COUNT(*) AS count FROM policies').get().count, 0);
      assert.equal(
        store.database.prepare('SELECT COUNT(*) AS count FROM excel_import_history').get().count,
        0
      );
    } finally {
      store.close();
    }
  });

  it('rolls back failed writes and records the import failure', async () => {
    const store = createAuthStore(':memory:');
    try {
      const user = await store.register({
        fullName: 'Failure User',
        email: 'failure@example.com',
        password: 'safe-password-1',
        confirmPassword: 'safe-password-1',
      });
      const misStore = createMISStore(store.database);
      store.database.exec(`
        CREATE TRIGGER force_policy_insert_failure
        BEFORE INSERT ON policies
        BEGIN
          SELECT RAISE(ABORT, 'forced import failure');
        END;
      `);

      assert.throws(
        () => misStore.saveImport(user.id, { summary: createSummary(), records: [createPolicy()] }),
        /forced import failure/
      );
      assert.equal(store.database.prepare('SELECT COUNT(*) AS count FROM customers').get().count, 0);
      assert.equal(store.database.prepare('SELECT COUNT(*) AS count FROM policies').get().count, 0);
      assert.equal(
        store.database.prepare("SELECT status FROM excel_import_history").get().status,
        'failed'
      );
    } finally {
      store.close();
    }
  });

  it('protects the MIS endpoints and persists uploaded rows through the authenticated API', async () => {
    const store = createAuthStore(':memory:');
    const misStore = createMISStore(store.database);
    const user = await store.register({
      fullName: 'API User',
      email: 'api@example.com',
      password: 'safe-password-1',
      confirmPassword: 'safe-password-1',
    });
    const server = createAppServer({ store, misStore });
    try {
      server.listen(0, '127.0.0.1');
      await new Promise((resolve, reject) => {
        server.once('listening', resolve);
        server.once('error', reject);
      });
      const address = server.address();
      assert.ok(address && typeof address === 'object');
      const baseUrl = `http://127.0.0.1:${address.port}`;

      const unauthorized = await fetch(`${baseUrl}/api/mis/report`);
      assert.equal(unauthorized.status, 401);

      const cookie = `mis_session=${store.createSession(user.id)}`;
      const imported = await fetch(`${baseUrl}/api/mis/import`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          summary: createSummary('api-import.xlsx'),
          records: [createPolicy()],
        }),
      });
      assert.equal(imported.status, 201);
      assert.equal((await imported.json()).summary.insertedRecordCount, 1);

      const report = await fetch(`${baseUrl}/api/mis/report`, { headers: { Cookie: cookie } });
      assert.equal(report.status, 200);
      assert.equal((await report.json()).kpis.totalPayoutAmount, 100);
    } finally {
      if (server.listening) {
        await new Promise((resolve, reject) =>
          server.close((error) => (error ? reject(error) : resolve()))
        );
      }
      store.close();
    }
  });
});
