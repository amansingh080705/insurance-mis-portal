import { policyDedupeKey } from './database.mjs';

const FILTER_KEYS = [
  'search',
  'location',
  'insuranceCompany',
  'lineOfBusiness',
  'taskType',
  'bookingMonth',
  'dateFrom',
  'dateTo',
];

const RECORD_COLUMNS = [
  'source_row_number',
  'location',
  'raw_task_type',
  'task_type',
  'external_customer_id',
  'is_zero_customer_id',
  'raw_insured_name',
  'insured_name',
  'normalized_insured_name',
  'inception_date_display',
  'inception_date_iso',
  'expiry_date_display',
  'expiry_date_iso',
  'mobile',
  'email',
  'previous_insurance_company',
  'raw_insurance_company',
  'insurance_company',
  'raw_line_of_business',
  'line_of_business',
  'raw_policy_no',
  'policy_no',
  'policy_no_normalized',
  'is_valid_policy_no',
  'policy_name',
  'total_sum_insured',
  'net_premium',
  'gross_premium',
  'target_premium',
  'difference_amount',
  'total_source',
  'payout_percent',
  'payout_amount',
  'posp_percent',
  'posp_amount',
  'payment_mode',
  'cheque_no',
  'bank_name',
  'bqp',
  'posp',
  'remarks',
  'booking_month',
  'expiry_month',
  'created_by',
  'created_on',
  'checked_by',
  'checked_on',
  'validation_warnings_json',
];

const STRING_FIELDS = [
  'location',
  'rawTaskType',
  'taskType',
  'customerId',
  'rawInsuredName',
  'insuredName',
  'normalizedInsuredName',
  'inceptionDateDisplay',
  'expiryDateDisplay',
  'mobile',
  'email',
  'previousInsuranceCompany',
  'rawInsuranceCompany',
  'insuranceCompany',
  'rawLineOfBusiness',
  'lineOfBusiness',
  'rawPolicyNo',
  'policyNo',
  'policyNoNormalized',
  'policyName',
  'paymentMode',
  'chequeNo',
  'bankName',
  'bqp',
  'posp',
  'remarks',
  'bookingMonth',
  'expiryMonth',
  'createdBy',
  'createdOn',
  'checkedBy',
  'checkedOn',
  'customerGroupKey',
];

const NUMERIC_FIELDS = [
  'netPremium',
  'grossPremium',
  'totalSource',
  'payoutPercent',
  'payoutAmount',
  'pospPercent',
  'pospAmount',
];
const NULLABLE_NUMERIC_FIELDS = ['totalSumInsured', 'targetPremium', 'differenceAmount'];
const FROM_POLICY = `
  FROM policies p
  JOIN customers c ON c.id = p.customer_id
  LEFT JOIN insurance_companies ic ON ic.id = p.insurance_company_id
`;

export class MISStoreError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function expectString(value, label, maxLength = 2000) {
  if (typeof value !== 'string' || value.length > maxLength) {
    throw new MISStoreError(`${label} must be a string of at most ${maxLength} characters.`);
  }
  return value;
}

function validateRecord(record, index) {
  if (!isObject(record)) throw new MISStoreError(`Record ${index + 1} must be an object.`);
  for (const field of STRING_FIELDS) {
    expectString(record[field], `Record ${index + 1} field ${field}`);
  }
  if (!Number.isSafeInteger(record.rowNumber) || record.rowNumber < 1) {
    throw new MISStoreError(`Record ${index + 1} has an invalid source row number.`);
  }
  for (const field of NUMERIC_FIELDS) {
    if (typeof record[field] !== 'number' || !Number.isFinite(record[field])) {
      throw new MISStoreError(`Record ${index + 1} field ${field} must be a finite number.`);
    }
  }
  for (const field of NULLABLE_NUMERIC_FIELDS) {
    if (record[field] !== null && (typeof record[field] !== 'number' || !Number.isFinite(record[field]))) {
      throw new MISStoreError(`Record ${index + 1} field ${field} must be a number or null.`);
    }
  }
  for (const field of ['isZeroCustomerId', 'isValidPolicyNo']) {
    if (typeof record[field] !== 'boolean') {
      throw new MISStoreError(`Record ${index + 1} field ${field} must be a boolean.`);
    }
  }
  if (
    !Array.isArray(record.validationWarnings) ||
    record.validationWarnings.some((warning) => typeof warning !== 'string')
  ) {
    throw new MISStoreError(`Record ${index + 1} has invalid validation warnings.`);
  }
  if (record.inceptionDateISO !== null && !/^\d{4}-\d{2}-\d{2}$/.test(record.inceptionDateISO)) {
    throw new MISStoreError(`Record ${index + 1} has an invalid inception date.`);
  }
  if (record.expiryDateISO !== null && !/^\d{4}-\d{2}-\d{2}$/.test(record.expiryDateISO)) {
    throw new MISStoreError(`Record ${index + 1} has an invalid expiry date.`);
  }
}

function validateImportPayload(payload) {
  if (!isObject(payload) || !isObject(payload.summary) || !Array.isArray(payload.records)) {
    throw new MISStoreError('The import request is incomplete.');
  }
  if (payload.records.length > 100_000) {
    throw new MISStoreError('A workbook cannot contain more than 100,000 records.', 413);
  }
  const summary = payload.summary;
  const fileName = expectString(summary.fileName, 'File name', 255).split(/[\\/]/).pop();
  const sheetName = expectString(summary.sheetName, 'Worksheet name', 128);
  if (!fileName || !sheetName) throw new MISStoreError('File name and worksheet name are required.');
  if (!Array.isArray(summary.issues) || !Array.isArray(summary.previewRows)) {
    throw new MISStoreError('Import diagnostics are incomplete.');
  }
  if (!Array.isArray(summary.missingColumns) || !Array.isArray(summary.extraColumns)) {
    throw new MISStoreError('Import column information is incomplete.');
  }
  payload.records.forEach(validateRecord);

  return {
    fileName,
    sheetName,
    records: payload.records,
    totalRawRows: payload.records.length,
    validRecordCount: Number.isSafeInteger(summary.validRecordCount)
      ? summary.validRecordCount
      : payload.records.length,
    distinctPolicyCount: Number.isSafeInteger(summary.distinctPolicyCount)
      ? summary.distinctPolicyCount
      : 0,
    distinctCustomerCount: Number.isSafeInteger(summary.distinctCustomerCount)
      ? summary.distinctCustomerCount
      : 0,
    missingColumns: summary.missingColumns.map((value) => expectString(value, 'Missing column', 255)),
    extraColumns: summary.extraColumns.map((value) => expectString(value, 'Extra column', 255)),
    issues: summary.issues,
    previewRows: summary.previewRows.slice(0, 10),
  };
}

export function normalizeReportFilters(input = {}) {
  const result = {};
  for (const key of FILTER_KEYS) {
    const value = input[key] ?? (key === 'search' || key === 'dateFrom' || key === 'dateTo' ? '' : 'ALL');
    if (typeof value !== 'string' || value.length > 200) {
      throw new MISStoreError(`Invalid report filter: ${key}.`);
    }
    result[key] = value.trim();
  }
  for (const key of ['dateFrom', 'dateTo']) {
    if (result[key] && !/^\d{4}-\d{2}-\d{2}$/.test(result[key])) {
      throw new MISStoreError(`Invalid report filter: ${key}.`);
    }
  }
  return result;
}

function buildSearchClause(search, policyAlias = 'p', customerAlias = 'c') {
  const columns = [
    `${customerAlias}.insured_name`,
    `${customerAlias}.external_customer_id`,
    `${policyAlias}.mobile`,
    `${policyAlias}.email`,
    `${policyAlias}.policy_no`,
    `${policyAlias}.raw_policy_no`,
    `${policyAlias}.insurance_company`,
    `${policyAlias}.line_of_business`,
    `${policyAlias}.policy_name`,
    `${policyAlias}.location`,
  ];
  return {
    sql: `(${columns.map((column) => `instr(lower(COALESCE(${column}, '')), lower(?)) > 0`).join(' OR ')})`,
    params: columns.map(() => search),
  };
}

function buildFilterWhere(userId, filters, alias = 'p', customerAlias = 'c') {
  const clauses = [`${alias}.owner_user_id = ?`];
  const params = [userId];
  const exactFields = [
    ['location', 'location'],
    ['lineOfBusiness', 'line_of_business'],
    ['taskType', 'task_type'],
    ['bookingMonth', 'booking_month'],
  ];
  for (const [filterKey, column] of exactFields) {
    if (filters[filterKey] !== 'ALL') {
      clauses.push(`${alias}.${column} = ?`);
      params.push(filters[filterKey]);
    }
  }
  if (filters.insuranceCompany !== 'ALL') {
    clauses.push(
      `${alias}.insurance_company_id = (SELECT id FROM insurance_companies WHERE name = ?)`
    );
    params.push(filters.insuranceCompany);
  }
  if (filters.dateFrom) {
    clauses.push(`${alias}.inception_date_iso >= ?`);
    params.push(filters.dateFrom);
  }
  if (filters.dateTo) {
    clauses.push(`${alias}.inception_date_iso <= ?`);
    params.push(filters.dateTo);
  }
  if (filters.search) {
    const search = buildSearchClause(filters.search, alias, customerAlias);
    clauses.push(search.sql);
    params.push(...search.params);
  }
  return { sql: clauses.join(' AND '), params };
}

function numeric(value) {
  return Number(value ?? 0);
}

function dashboardKpis(row) {
  return {
    distinctPolicies: numeric(row.distinctPolicies),
    totalRecords: numeric(row.totalRecords),
    totalPayoutAmount: numeric(row.totalPayoutAmount),
    totalInsurers: numeric(row.totalInsurers),
    totalSectors: numeric(row.totalSectors),
    totalNetPremium: numeric(row.totalNetPremium),
    totalGrossPremium: numeric(row.totalGrossPremium),
    totalPospAmount: numeric(row.totalPospAmount),
    averagePayoutPerPolicy: numeric(row.averagePayoutPerPolicy),
  };
}

function mapPolicy(row) {
  return {
    rowNumber: numeric(row.source_row_number),
    location: row.location,
    rawTaskType: row.raw_task_type,
    taskType: row.task_type,
    customerId: row.external_customer_id,
    isZeroCustomerId: row.is_zero_customer_id === 1,
    rawInsuredName: row.raw_insured_name,
    insuredName: row.insured_name,
    normalizedInsuredName: row.normalized_insured_name,
    inceptionDateDisplay: row.inception_date_display,
    inceptionDateISO: row.inception_date_iso,
    expiryDateDisplay: row.expiry_date_display,
    expiryDateISO: row.expiry_date_iso,
    mobile: row.mobile,
    email: row.email,
    previousInsuranceCompany: row.previous_insurance_company,
    rawInsuranceCompany: row.raw_insurance_company,
    insuranceCompany: row.insurance_company,
    rawLineOfBusiness: row.raw_line_of_business,
    lineOfBusiness: row.line_of_business,
    rawPolicyNo: row.raw_policy_no,
    policyNo: row.policy_no,
    policyNoNormalized: row.policy_no_normalized,
    isValidPolicyNo: row.is_valid_policy_no === 1,
    policyName: row.policy_name,
    totalSumInsured: row.total_sum_insured,
    netPremium: numeric(row.net_premium),
    grossPremium: numeric(row.gross_premium),
    targetPremium: row.target_premium,
    differenceAmount: row.difference_amount,
    totalSource: numeric(row.total_source),
    payoutPercent: numeric(row.payout_percent),
    payoutAmount: numeric(row.payout_amount),
    pospPercent: numeric(row.posp_percent),
    pospAmount: numeric(row.posp_amount),
    paymentMode: row.payment_mode,
    chequeNo: row.cheque_no,
    bankName: row.bank_name,
    bqp: row.bqp,
    posp: row.posp,
    remarks: row.remarks,
    bookingMonth: row.booking_month,
    expiryMonth: row.expiry_month,
    createdBy: row.created_by,
    createdOn: row.created_on,
    checkedBy: row.checked_by,
    checkedOn: row.checked_on,
    customerGroupKey: row.customer_group_key,
    validationWarnings: JSON.parse(row.validation_warnings_json),
  };
}

function mapCompanySummary(row) {
  return {
    insuranceCompany: row.insuranceCompany,
    distinctPolicies: numeric(row.distinctPolicies),
    recordCount: numeric(row.recordCount),
    totalPayoutAmount: numeric(row.totalPayoutAmount),
    totalNetPremium: numeric(row.totalNetPremium),
    totalGrossPremium: numeric(row.totalGrossPremium),
    totalPospAmount: numeric(row.totalPospAmount),
    averagePayoutPerPolicy: numeric(row.averagePayoutPerPolicy),
  };
}

const sumStatsSql = `
  SELECT
    COUNT(*) AS totalRecords,
    COUNT(DISTINCT CASE WHEN p.is_valid_policy_no = 1 THEN p.policy_no_normalized END) AS distinctPolicies,
    COALESCE(SUM(p.payout_amount), 0) AS totalPayoutAmount,
    COUNT(DISTINCT NULLIF(p.insurance_company, '')) AS totalInsurers,
    COUNT(DISTINCT NULLIF(p.line_of_business, '')) AS totalSectors,
    COALESCE(SUM(p.net_premium), 0) AS totalNetPremium,
    COALESCE(SUM(p.gross_premium), 0) AS totalGrossPremium,
    COALESCE(SUM(p.posp_amount), 0) AS totalPospAmount,
    CASE
      WHEN COUNT(DISTINCT CASE WHEN p.is_valid_policy_no = 1 THEN p.policy_no_normalized END) = 0 THEN 0
      ELSE COALESCE(SUM(p.payout_amount), 0) /
        COUNT(DISTINCT CASE WHEN p.is_valid_policy_no = 1 THEN p.policy_no_normalized END)
    END AS averagePayoutPerPolicy
  ${FROM_POLICY}
  WHERE %s
`;

const companyGroupSql = `
  SELECT
    p.insurance_company AS insuranceCompany,
    COUNT(DISTINCT CASE WHEN p.is_valid_policy_no = 1 THEN p.policy_no_normalized END) AS distinctPolicies,
    COUNT(*) AS recordCount,
    COALESCE(SUM(p.payout_amount), 0) AS totalPayoutAmount,
    COALESCE(SUM(p.net_premium), 0) AS totalNetPremium,
    COALESCE(SUM(p.gross_premium), 0) AS totalGrossPremium,
    COALESCE(SUM(p.posp_amount), 0) AS totalPospAmount,
    CASE
      WHEN COUNT(DISTINCT CASE WHEN p.is_valid_policy_no = 1 THEN p.policy_no_normalized END) = 0 THEN 0
      ELSE COALESCE(SUM(p.payout_amount), 0) /
        COUNT(DISTINCT CASE WHEN p.is_valid_policy_no = 1 THEN p.policy_no_normalized END)
    END AS averagePayoutPerPolicy
  ${FROM_POLICY}
  WHERE %s
  GROUP BY p.insurance_company
  ORDER BY totalPayoutAmount DESC, p.insurance_company
`;

const sectorGroupSql = `
  SELECT
    p.line_of_business AS sector,
    COUNT(DISTINCT CASE WHEN p.is_valid_policy_no = 1 THEN p.policy_no_normalized END) AS distinctPolicies,
    COUNT(*) AS recordCount,
    COALESCE(SUM(p.payout_amount), 0) AS totalPayoutAmount,
    COALESCE(SUM(p.net_premium), 0) AS totalNetPremium,
    COALESCE(SUM(p.gross_premium), 0) AS totalGrossPremium,
    COALESCE(SUM(p.posp_amount), 0) AS totalPospAmount,
    CASE
      WHEN COUNT(DISTINCT CASE WHEN p.is_valid_policy_no = 1 THEN p.policy_no_normalized END) = 0 THEN 0
      ELSE COALESCE(SUM(p.payout_amount), 0) /
        COUNT(DISTINCT CASE WHEN p.is_valid_policy_no = 1 THEN p.policy_no_normalized END)
    END AS averagePayoutPerPolicy
  ${FROM_POLICY}
  WHERE %s
  GROUP BY p.line_of_business
  ORDER BY totalPayoutAmount DESC, p.line_of_business
`;

export function createMISStore(database) {
  const insertHistory = database.prepare(`
    INSERT INTO excel_import_history (
      owner_user_id, file_name, sheet_name, status, imported_at,
      total_raw_rows, valid_record_count, distinct_policy_count, distinct_customer_count,
      missing_columns_json, extra_columns_json, issues_json, preview_rows_json
    ) VALUES (?, ?, ?, 'processing', ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const upsertCustomer = database.prepare(`
    INSERT INTO customers (
      owner_user_id, external_customer_id, group_key, is_zero_customer_id,
      insured_name, normalized_insured_name, mobile, email, location, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(owner_user_id, group_key) DO UPDATE SET
      external_customer_id = excluded.external_customer_id,
      is_zero_customer_id = excluded.is_zero_customer_id,
      insured_name = CASE WHEN excluded.insured_name != '' THEN excluded.insured_name ELSE customers.insured_name END,
      normalized_insured_name = CASE WHEN excluded.normalized_insured_name != '' THEN excluded.normalized_insured_name ELSE customers.normalized_insured_name END,
      mobile = CASE WHEN excluded.mobile != '' THEN excluded.mobile ELSE customers.mobile END,
      email = CASE WHEN excluded.email != '' THEN excluded.email ELSE customers.email END,
      location = CASE WHEN excluded.location != '' THEN excluded.location ELSE customers.location END,
      updated_at = excluded.updated_at
  `);
  const findCustomer = database.prepare(
    'SELECT id FROM customers WHERE owner_user_id = ? AND group_key = ?'
  );
  const upsertCompany = database.prepare(`
    INSERT INTO insurance_companies (name, normalized_name, created_at)
    VALUES (?, ?, ?)
    ON CONFLICT(normalized_name) DO NOTHING
  `);
  const findCompany = database.prepare(
    'SELECT id FROM insurance_companies WHERE normalized_name = ?'
  );
  const insertColumns = [
    'owner_user_id',
    'customer_id',
    'insurance_company_id',
    'created_import_id',
    'last_import_id',
    'dedupe_key',
    ...RECORD_COLUMNS,
    'imported_at',
  ];
  const updateColumns = insertColumns.filter(
    (column) => !['owner_user_id', 'created_import_id', 'dedupe_key'].includes(column)
  );
  const upsertPolicy = database.prepare(`
    INSERT INTO policies (${insertColumns.join(', ')})
    VALUES (${insertColumns.map(() => '?').join(', ')})
    ON CONFLICT(owner_user_id, dedupe_key) DO UPDATE SET
      ${updateColumns.map((column) => `${column} = excluded.${column}`).join(', ')}
  `);
  const findPolicy = database.prepare(
    `SELECT ${RECORD_COLUMNS.join(', ')} FROM policies WHERE owner_user_id = ? AND dedupe_key = ?`
  );

  function getLatestImport(userId) {
    const row = database
      .prepare(
        `SELECT * FROM excel_import_history
         WHERE owner_user_id = ? AND status = 'completed'
         ORDER BY id DESC LIMIT 1`
      )
      .get(userId);
    return row ? mapImportHistory(row) : null;
  }

  function mapImportHistory(row) {
    return {
      importId: numeric(row.id),
      fileName: row.file_name,
      sheetName: row.sheet_name,
      totalRawRows: numeric(row.total_raw_rows),
      validRecordCount: numeric(row.valid_record_count),
      distinctPolicyCount: numeric(row.distinct_policy_count),
      distinctCustomerCount: numeric(row.distinct_customer_count),
      missingColumns: JSON.parse(row.missing_columns_json),
      extraColumns: JSON.parse(row.extra_columns_json),
      issues: JSON.parse(row.issues_json),
      previewRows: JSON.parse(row.preview_rows_json),
      importedAt: row.imported_at,
      insertedRecordCount: numeric(row.inserted_count),
      updatedRecordCount: numeric(row.updated_count),
      duplicateRecordCount: numeric(row.duplicate_count),
    };
  }

  function getFilterOptions(userId) {
    const values = (column) =>
      database
        .prepare(
          `SELECT DISTINCT ${column} AS value FROM policies
           WHERE owner_user_id = ? AND ${column} != '' ORDER BY value COLLATE NOCASE`
        )
        .all(userId)
        .map((row) => row.value);
    return {
      locations: values('location'),
      insuranceCompanies: values('insurance_company'),
      sectors: values('line_of_business'),
      taskTypes: values('task_type'),
      bookingMonths: values('booking_month'),
    };
  }

  function getAllRecordsCount(userId) {
    return numeric(
      database.prepare('SELECT COUNT(*) AS count FROM policies WHERE owner_user_id = ?').get(userId).count
    );
  }

  function getReport(userId, rawFilters) {
    const filters = normalizeReportFilters(rawFilters);
    const { sql, params } = buildFilterWhere(userId, filters);
    const statRow = database.prepare(sumStatsSql.replace('%s', sql)).get(...params);
    const records = database
      .prepare(
        `SELECT p.*, c.group_key AS customer_group_key
         ${FROM_POLICY}
         WHERE ${sql}
         ORDER BY p.source_row_number, p.id`
      )
      .all(...params)
      .map(mapPolicy);
    const companySummaries = database
      .prepare(companyGroupSql.replace('%s', sql))
      .all(...params)
      .map(mapCompanySummary);
    const sectorPerformance = database
      .prepare(sectorGroupSql.replace('%s', sql))
      .all(...params)
      .map((row) => ({
        sector: row.sector,
        distinctPolicies: numeric(row.distinctPolicies),
        recordCount: numeric(row.recordCount),
        totalPayoutAmount: numeric(row.totalPayoutAmount),
        totalNetPremium: numeric(row.totalNetPremium),
        totalGrossPremium: numeric(row.totalGrossPremium),
        totalPospAmount: numeric(row.totalPospAmount),
        averagePayoutPerPolicy: numeric(row.averagePayoutPerPolicy),
      }));
    const companySectorComparison = database
      .prepare(
        `SELECT p.insurance_company AS insuranceCompany,
                p.line_of_business AS sector,
                COUNT(DISTINCT CASE WHEN p.is_valid_policy_no = 1 THEN p.policy_no_normalized END) AS distinctPolicies,
                COALESCE(SUM(p.payout_amount), 0) AS totalPayoutAmount,
                COALESCE(SUM(p.net_premium), 0) AS totalNetPremium,
                COALESCE(SUM(p.gross_premium), 0) AS totalGrossPremium,
                COALESCE(SUM(p.posp_amount), 0) AS totalPospAmount,
                CASE
                  WHEN COUNT(DISTINCT CASE WHEN p.is_valid_policy_no = 1 THEN p.policy_no_normalized END) = 0 THEN 0
                  ELSE COALESCE(SUM(p.payout_amount), 0) /
                    COUNT(DISTINCT CASE WHEN p.is_valid_policy_no = 1 THEN p.policy_no_normalized END)
                END AS averagePayoutPerPolicy
         ${FROM_POLICY}
         WHERE ${sql}
         GROUP BY p.insurance_company, p.line_of_business
         ORDER BY distinctPolicies DESC, totalPayoutAmount DESC`
      )
      .all(...params)
      .map((row) => ({
        insuranceCompany: row.insuranceCompany,
        sector: row.sector,
        distinctPolicies: numeric(row.distinctPolicies),
        totalPayoutAmount: numeric(row.totalPayoutAmount),
        totalNetPremium: numeric(row.totalNetPremium),
        totalGrossPremium: numeric(row.totalGrossPremium),
        totalPospAmount: numeric(row.totalPospAmount),
        averagePayoutPerPolicy: numeric(row.averagePayoutPerPolicy),
      }));

    return {
      records,
      allRecordsCount: getAllRecordsCount(userId),
      kpis: dashboardKpis(statRow),
      companySummaries,
      topCompanies: companySummaries.slice(0, 5),
      sectorPerformance,
      companySectorComparison,
      importSummary: getLatestImport(userId),
    };
  }

  function getCommissionReport(userId, rawFilters, requestedCompany = 'ALL') {
    const filters = normalizeReportFilters(rawFilters);
    if (typeof requestedCompany !== 'string' || requestedCompany.length > 200) {
      throw new MISStoreError('Invalid insurance company filter.');
    }
    const { sql, params } = buildFilterWhere(userId, filters);
    const where = requestedCompany && requestedCompany !== 'ALL'
      ? { sql: `${sql} AND p.insurance_company = ?`, params: [...params, requestedCompany] }
      : { sql, params };
    const stats = database.prepare(sumStatsSql.replace('%s', where.sql)).get(...where.params);
    const records = database
      .prepare(
        `SELECT p.*, c.group_key AS customer_group_key ${FROM_POLICY}
         WHERE ${where.sql} ORDER BY p.source_row_number, p.id`
      )
      .all(...where.params)
      .map(mapPolicy);
    const companyComparison = database
      .prepare(companyGroupSql.replace('%s', where.sql))
      .all(...where.params)
      .map(mapCompanySummary);
    return {
      records,
      allRecordsCount: getAllRecordsCount(userId),
      kpis: dashboardKpis(stats),
      companyComparison,
    };
  }

  function getCustomerReport(userId, rawFilters, rawSearch = '') {
    const filters = normalizeReportFilters(rawFilters);
    if (typeof rawSearch !== 'string' || rawSearch.length > 200) {
      throw new MISStoreError('Customer search must be at most 200 characters.');
    }
    const search = rawSearch.trim();
    const { sql: policyWhere, params: policyParams } = buildFilterWhere(userId, filters);
    const customerSearchColumns = [
      'c.insured_name',
      'c.external_customer_id',
      'c.mobile',
      'c.email',
    ];
    let searchClause = '';
    let searchParams = [];
    if (search) {
      const matchCustomer = customerSearchColumns
        .map((column) => `instr(lower(COALESCE(${column}, '')), lower(?)) > 0`)
        .join(' OR ');
      const matchPolicy = buildSearchClause(search, 'sp', 'sc');
      const subqueryWhere = buildFilterWhere(userId, filters, 'sp', 'sc');
      searchClause = ` AND ((${matchCustomer}) OR EXISTS (
        SELECT 1 FROM policies sp
        JOIN customers sc ON sc.id = sp.customer_id
        LEFT JOIN insurance_companies sic ON sic.id = sp.insurance_company_id
        WHERE ${subqueryWhere.sql} AND sc.id = c.id AND ${matchPolicy.sql}
      ))`;
      searchParams = [
        ...customerSearchColumns.map(() => search),
        ...subqueryWhere.params,
        ...matchPolicy.params,
      ];
    }

    const groupRows = database
      .prepare(
        `SELECT c.id, c.group_key AS groupKey,
                c.external_customer_id AS customerId,
                c.is_zero_customer_id AS isZeroCustomerId,
                c.insured_name AS insuredName,
                c.mobile, c.email, c.location,
                COUNT(DISTINCT CASE WHEN p.is_valid_policy_no = 1 THEN p.policy_no_normalized END) AS distinctPolicyCount,
                COALESCE(SUM(p.net_premium), 0) AS totalNetPremium,
                COALESCE(SUM(p.gross_premium), 0) AS totalGrossPremium,
                COALESCE(SUM(p.payout_amount), 0) AS totalPayoutAmount,
                COALESCE(SUM(p.posp_amount), 0) AS totalPospAmount
         FROM customers c JOIN policies p ON p.customer_id = c.id
         LEFT JOIN insurance_companies ic ON ic.id = p.insurance_company_id
         WHERE ${policyWhere}${searchClause}
         GROUP BY c.id
         ORDER BY totalPayoutAmount DESC, c.insured_name COLLATE NOCASE`
      )
      .all(...policyParams, ...searchParams);

    const detailRows = [];
    for (let offset = 0; offset < groupRows.length; offset += 500) {
      const groupIds = groupRows.slice(offset, offset + 500).map((row) => row.id);
      const placeholders = groupIds.map(() => '?').join(', ');
      const rows = database
        .prepare(
          `SELECT p.*, c.group_key AS customer_group_key
           ${FROM_POLICY}
           WHERE ${policyWhere} AND c.id IN (${placeholders})
           ORDER BY p.source_row_number, p.id`
        )
        .all(...policyParams, ...groupIds)
        .map(mapPolicy);
      detailRows.push(...rows);
    }

    const policiesByGroup = new Map();
    for (const policy of detailRows) {
      const existing = policiesByGroup.get(policy.customerGroupKey) ?? [];
      existing.push(policy);
      policiesByGroup.set(policy.customerGroupKey, existing);
    }
    const customers = groupRows.map((row) => ({
      groupKey: row.groupKey,
      customerId: row.customerId,
      isZeroCustomerId: row.isZeroCustomerId === 1,
      insuredName: row.insuredName,
      mobile: row.mobile,
      email: row.email,
      location: row.location,
      distinctPolicyCount: numeric(row.distinctPolicyCount),
      totalNetPremium: numeric(row.totalNetPremium),
      totalGrossPremium: numeric(row.totalGrossPremium),
      totalPayoutAmount: numeric(row.totalPayoutAmount),
      totalPospAmount: numeric(row.totalPospAmount),
      policies: policiesByGroup.get(row.groupKey) ?? [],
    }));
    return { customers, allRecordsCount: getAllRecordsCount(userId) };
  }

  function saveImport(userId, payload) {
    const validated = validateImportPayload(payload);
    const importedAt = new Date().toISOString();
    const history = insertHistory.run(
      userId,
      validated.fileName,
      validated.sheetName,
      importedAt,
      validated.totalRawRows,
      validated.validRecordCount,
      validated.distinctPolicyCount,
      validated.distinctCustomerCount,
      JSON.stringify(validated.missingColumns),
      JSON.stringify(validated.extraColumns),
      JSON.stringify(validated.issues),
      JSON.stringify(validated.previewRows)
    );
    const importId = Number(history.lastInsertRowid);
    let inserted = 0;
    let updated = 0;
    let duplicates = 0;

    try {
      database.exec('BEGIN IMMEDIATE');
      for (const record of validated.records) {
        const now = new Date().toISOString();
        upsertCustomer.run(
          userId,
          record.customerId,
          record.customerGroupKey,
          Number(record.isZeroCustomerId),
          record.insuredName,
          record.normalizedInsuredName,
          record.mobile,
          record.email,
          record.location,
          now,
          now
        );
        const customerId = findCustomer.get(userId, record.customerGroupKey).id;
        let insuranceCompanyId = null;
        if (record.insuranceCompany) {
          const normalizedName = record.insuranceCompany.toLocaleLowerCase('en');
          upsertCompany.run(record.insuranceCompany, normalizedName, now);
          insuranceCompanyId = findCompany.get(normalizedName).id;
        }

        const dedupeKey = policyDedupeKey(record);
        const existing = findPolicy.get(userId, dedupeKey);
        if (existing) {
          duplicates += 1;
          const currentValues = recordValues(record);
          if (RECORD_COLUMNS.some((column, index) => !databaseValueEquals(existing[column], currentValues[index]))) {
            updated += 1;
          }
        } else {
          inserted += 1;
        }
        const recordValuesList = recordValues(record);
        const values = [
          userId,
          customerId,
          insuranceCompanyId,
          importId,
          importId,
          dedupeKey,
          ...recordValuesList,
          now,
        ];
        upsertPolicy.run(...values);
      }

      database
        .prepare(
          `UPDATE excel_import_history
           SET status = 'completed', inserted_count = ?, updated_count = ?, duplicate_count = ?
           WHERE id = ? AND owner_user_id = ?`
        )
        .run(inserted, updated, duplicates, importId, userId);
      database.exec('COMMIT');
    } catch (error) {
      try {
        database.exec('ROLLBACK');
      } catch (rollbackError) {
        console.error('Could not roll back failed SQLite import:', rollbackError);
      }
      try {
        database
          .prepare(
            `UPDATE excel_import_history SET status = 'failed', error_message = ?
             WHERE id = ? AND owner_user_id = ?`
          )
          .run(error instanceof Error ? error.message.slice(0, 1000) : 'Database import failed.', importId, userId);
      } catch (historyError) {
        console.error('Could not record failed import history:', historyError);
      }
      throw error;
    }

    return {
      importId,
      fileName: validated.fileName,
      sheetName: validated.sheetName,
      totalRawRows: validated.totalRawRows,
      validRecordCount: validated.validRecordCount,
      distinctPolicyCount: validated.distinctPolicyCount,
      distinctCustomerCount: validated.distinctCustomerCount,
      missingColumns: validated.missingColumns,
      extraColumns: validated.extraColumns,
      issues: validated.issues,
      previewRows: validated.previewRows,
      importedAt,
      insertedRecordCount: inserted,
      updatedRecordCount: updated,
      duplicateRecordCount: duplicates,
    };
  }

  function recordValues(record) {
    return [
      record.rowNumber,
      record.location,
      record.rawTaskType,
      record.taskType,
      record.customerId,
      Number(record.isZeroCustomerId),
      record.rawInsuredName,
      record.insuredName,
      record.normalizedInsuredName,
      record.inceptionDateDisplay,
      record.inceptionDateISO,
      record.expiryDateDisplay,
      record.expiryDateISO,
      record.mobile,
      record.email,
      record.previousInsuranceCompany,
      record.rawInsuranceCompany,
      record.insuranceCompany,
      record.rawLineOfBusiness,
      record.lineOfBusiness,
      record.rawPolicyNo,
      record.policyNo,
      record.policyNoNormalized,
      Number(record.isValidPolicyNo),
      record.policyName,
      record.totalSumInsured,
      record.netPremium,
      record.grossPremium,
      record.targetPremium,
      record.differenceAmount,
      record.totalSource,
      record.payoutPercent,
      record.payoutAmount,
      record.pospPercent,
      record.pospAmount,
      record.paymentMode,
      record.chequeNo,
      record.bankName,
      record.bqp,
      record.posp,
      record.remarks,
      record.bookingMonth,
      record.expiryMonth,
      record.createdBy,
      record.createdOn,
      record.checkedBy,
      record.checkedOn,
      JSON.stringify(record.validationWarnings),
    ];
  }

  return {
    saveImport,
    getLatestImport,
    getFilterOptions,
    getReport,
    getCommissionReport,
    getCustomerReport,
  };
}

function databaseValueEquals(left, right) {
  return left === right;
}
