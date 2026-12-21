import { EXPECTED_COLUMNS, type NormalizedMISRecord, type ValidationIssue } from '../types/mis';

export function validateHeaders(headers: string[]): {
  missingColumns: string[];
  extraColumns: string[];
} {
  const headerSet = new Set(headers.map((h) => h.trim()));
  const expectedSet = new Set<string>(EXPECTED_COLUMNS);

  const missingColumns = EXPECTED_COLUMNS.filter((col) => !headerSet.has(col));
  const extraColumns = headers
    .map((h) => h.trim())
    .filter((h) => h.length > 0 && !expectedSet.has(h));

  return { missingColumns, extraColumns };
}

export function validateRecord(record: NormalizedMISRecord): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (!record.isValidPolicyNo) {
    issues.push({
      rowNumber: record.rowNumber,
      field: 'Policy No',
      severity: 'warning',
      message: 'Missing or invalid Policy No; excluded from distinct policy count.',
    });
  }

  if (!record.rawInsuranceCompany.trim()) {
    issues.push({
      rowNumber: record.rowNumber,
      field: 'Insurance Company',
      severity: 'warning',
      message: 'Insurance Company is blank.',
    });
  }

  if (!record.rawLineOfBusiness.trim()) {
    issues.push({
      rowNumber: record.rowNumber,
      field: 'Line of Business',
      severity: 'warning',
      message: 'Line of Business (Sector) is blank.',
    });
  }

  if (
    record.inceptionDateISO &&
    record.expiryDateISO &&
    record.inceptionDateISO > record.expiryDateISO
  ) {
    issues.push({
      rowNumber: record.rowNumber,
      field: 'Inception / Expiry Date',
      severity: 'warning',
      message: `Inception Date (${record.inceptionDateDisplay}) is later than Expiry Date (${record.expiryDateDisplay}).`,
    });
  }

  if (record.payoutAmount < 0 || record.netPremium < 0 || record.grossPremium < 0) {
    issues.push({
      rowNumber: record.rowNumber,
      field: 'Financials',
      severity: 'warning',
      message: 'Negative premium or payout amount detected.',
    });
  }

  return issues;
}
