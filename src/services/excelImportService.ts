import * as XLSX from 'xlsx';
import {
  EXPECTED_COLUMNS,
  type ImportSummary,
  type NormalizedMISRecord,
  type RawMISRow,
  type ValidationIssue,
} from '../types/mis';
import {
  buildCustomerGroupKey,
  cleanIdentifierText,
  cleanOptionalPlaceholder49,
  cleanText,
  normalizeEmail,
  normalizeInsuranceCompany,
  normalizeInsuredName,
  normalizeMobile,
  normalizePolicyNo,
  normalizeSector,
  normalizeTaskType,
  parseDateDDMMYYYY,
  parseNumberSafe,
  parseOptionalNumber,
} from './dataNormalization';
import { validateHeaders, validateRecord } from './dataValidation';

const TEXT_IDENTIFIER_HEADERS = new Set([
  'Policy No',
  'Customer ID',
  'Mobile',
  'Cheque No',
]);

const DATE_HEADERS = new Set(['Inception Date', 'Expiry Date']);

function extractCellValue(cell: XLSX.CellObject | undefined, header: string): unknown {
  if (!cell) return '';

  // Handle Excel serial dates or Date objects
  if (DATE_HEADERS.has(header)) {
    if (cell.t === 'd' && cell.v instanceof Date) return cell.v;
    if (cell.t === 'n' && typeof cell.v === 'number') {
      const parsed = XLSX.SSF.parse_date_code(cell.v);
      if (parsed && parsed.y && parsed.m && parsed.d) {
        const dd = String(parsed.d).padStart(2, '0');
        const mm = String(parsed.m).padStart(2, '0');
        return `${dd}-${mm}-${parsed.y}`;
      }
    }
    return cell.w ?? String(cell.v ?? '');
  }

  // Preserve Policy No, Customer ID, Mobile, Cheque No as text without scientific notation or lost leading zeros
  if (TEXT_IDENTIFIER_HEADERS.has(header)) {
    if (cell.t === 's') return String(cell.v ?? '');
    if (cell.w && /^0\d+/.test(cell.w.trim())) return cell.w.trim();
    if (cell.t === 'n' && typeof cell.v === 'number') {
      // Avoid comma formatting from cell.w while keeping integer precision
      return Number.isInteger(cell.v) ? cell.v.toFixed(0) : String(cell.v);
    }
    return cell.w ?? String(cell.v ?? '');
  }

  if (cell.t === 'n') return cell.v;
  return cell.w ?? cell.v ?? '';
}

export async function parseMISWorkbook(file: File): Promise<{
  records: NormalizedMISRecord[];
  summary: ImportSummary;
}> {
  const lowerName = file.name.toLowerCase();
  if (!lowerName.endsWith('.xlsx') && !lowerName.endsWith('.xls')) {
    throw new Error('Unsupported file format. Please upload an .xlsx or .xls Excel workbook.');
  }

  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, {
    type: 'array',
    cellDates: false,
    cellText: true,
    cellNF: true,
  });

  if (!workbook.SheetNames.length) {
    throw new Error('The uploaded workbook contains no worksheets.');
  }

  const targetSheetName =
    workbook.SheetNames.find((s) => s.trim().toLowerCase() === 'mis report') ??
    workbook.SheetNames[0];

  const sheet = workbook.Sheets[targetSheetName];
  if (!sheet || !sheet['!ref']) {
    throw new Error(`Worksheet "${targetSheetName}" is empty.`);
  }

  const range = XLSX.utils.decode_range(sheet['!ref']);
  const headers: string[] = [];
  for (let c = range.s.c; c <= range.e.c; c++) {
    const addr = XLSX.utils.encode_cell({ r: range.s.r, c });
    const headerCell = sheet[addr];
    headers.push(cleanText(headerCell?.w ?? headerCell?.v ?? ''));
  }

  const { missingColumns, extraColumns } = validateHeaders(headers);
  if (missingColumns.length === EXPECTED_COLUMNS.length) {
    throw new Error(
      'None of the expected MIS Report columns were found. Please verify the uploaded template.'
    );
  }

  const rawRows: RawMISRow[] = [];
  const records: NormalizedMISRecord[] = [];
  const issues: ValidationIssue[] = [];

  if (targetSheetName !== 'MIS Report') {
    issues.push({
      rowNumber: 1,
      field: 'Worksheet',
      severity: 'warning',
      message: `Sheet "MIS Report" not found; imported "${targetSheetName}" instead.`,
    });
  }

  for (let r = range.s.r + 1; r <= range.e.r; r++) {
    const rawRow: RawMISRow = { __rowNumber: r + 1 };
    let hasContent = false;

    for (let c = range.s.c; c <= range.e.c; c++) {
      const header = headers[c - range.s.c];
      if (!header) continue;
      const addr = XLSX.utils.encode_cell({ r, c });
      const val = extractCellValue(sheet[addr], header);
      if (cleanText(val) !== '') hasContent = true;
      rawRow[header] = val;
    }

    if (!hasContent) continue;
    rawRows.push(rawRow);

    const customerId = cleanIdentifierText(rawRow['Customer ID']);
    const { display: insuredName, normalized: normalizedInsuredName } = normalizeInsuredName(
      rawRow['Insured Name']
    );
    const mobile = normalizeMobile(rawRow['Mobile']);
    const email = normalizeEmail(rawRow['Email']);
    const rawPolicyNo = cleanIdentifierText(rawRow['Policy No']);
    const policyParsed = normalizePolicyNo(rawPolicyNo);
    const inception = parseDateDDMMYYYY(rawRow['Inception Date']);
    const expiry = parseDateDDMMYYYY(rawRow['Expiry Date']);

    const { groupKey, isZeroCustomerId } = buildCustomerGroupKey({
      customerId,
      normalizedName: normalizedInsuredName,
      mobile,
      email,
      rowNumber: r + 1,
    });

    const rawCompany = cleanText(rawRow['Insurance Company']);
    const rawSector = cleanText(rawRow['Line of Business']);
    const rawTaskType = cleanText(rawRow['Task Type']);

    const record: NormalizedMISRecord = {
      rowNumber: r + 1,
      location: cleanOptionalPlaceholder49(rawRow['Location']),
      rawTaskType,
      taskType: normalizeTaskType(rawTaskType),
      customerId: customerId || '0',
      isZeroCustomerId,
      rawInsuredName: cleanText(rawRow['Insured Name']),
      insuredName,
      normalizedInsuredName,
      inceptionDateDisplay: inception.display,
      inceptionDateISO: inception.iso,
      expiryDateDisplay: expiry.display,
      expiryDateISO: expiry.iso,
      mobile,
      email,
      previousInsuranceCompany: cleanOptionalPlaceholder49(rawRow['Previous Insurance Company']),
      rawInsuranceCompany: rawCompany,
      insuranceCompany: normalizeInsuranceCompany(rawCompany),
      rawLineOfBusiness: rawSector,
      lineOfBusiness: normalizeSector(rawSector),
      rawPolicyNo,
      policyNo: policyParsed.cleaned,
      policyNoNormalized: policyParsed.normalized,
      isValidPolicyNo: policyParsed.isValid,
      policyName: cleanOptionalPlaceholder49(rawRow['Policy Name']),
      totalSumInsured: parseOptionalNumber(rawRow['Total Sum Insured'], true),
      netPremium: parseNumberSafe(rawRow['Net Premium']),
      grossPremium: parseNumberSafe(rawRow['Gross Premium']),
      targetPremium: parseOptionalNumber(rawRow['Target Premium'], true),
      differenceAmount: parseOptionalNumber(rawRow['Difference Amount'], true),
      totalSource: parseNumberSafe(rawRow['Total Source']),
      payoutPercent: parseNumberSafe(rawRow['Payout %']),
      payoutAmount: parseNumberSafe(rawRow['Payout Amount']),
      pospPercent: parseNumberSafe(rawRow['POSP %']),
      pospAmount: parseNumberSafe(rawRow['POSP Amount']),
      paymentMode: cleanOptionalPlaceholder49(rawRow['Payment Mode']),
      chequeNo: cleanOptionalPlaceholder49(cleanIdentifierText(rawRow['Cheque No'])),
      bankName: cleanOptionalPlaceholder49(rawRow['Bank Name']),
      bqp: cleanOptionalPlaceholder49(rawRow['BQP']),
      posp: cleanOptionalPlaceholder49(rawRow['POSP']),
      remarks: cleanOptionalPlaceholder49(rawRow['Remarks']),
      bookingMonth: cleanOptionalPlaceholder49(rawRow['Booking Month']),
      expiryMonth: cleanOptionalPlaceholder49(rawRow['Expiry Month']),
      createdBy: cleanOptionalPlaceholder49(rawRow['Created By']),
      createdOn: cleanOptionalPlaceholder49(rawRow['Created On']),
      checkedBy: cleanOptionalPlaceholder49(rawRow['Checked By']),
      checkedOn: cleanOptionalPlaceholder49(rawRow['Checked On']),
      customerGroupKey: groupKey,
      validationWarnings: [],
    };

    const rowIssues = validateRecord(record);
    record.validationWarnings = rowIssues.map((i) => i.message);
    issues.push(...rowIssues);
    records.push(record);
  }

  const distinctPolicies = new Set(
    records.filter((r) => r.isValidPolicyNo).map((r) => r.policyNoNormalized)
  );
  const distinctCustomers = new Set(records.map((r) => r.customerGroupKey));

  return {
    records,
    summary: {
      fileName: file.name,
      sheetName: targetSheetName,
      totalRawRows: rawRows.length,
      validRecordCount: records.length,
      distinctPolicyCount: distinctPolicies.size,
      distinctCustomerCount: distinctCustomers.size,
      missingColumns,
      extraColumns,
      issues,
      previewRows: rawRows.slice(0, 10),
      importedAt: new Date().toLocaleString(),
    },
  };
}
