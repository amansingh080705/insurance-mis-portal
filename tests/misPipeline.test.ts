import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import {
  calculateCompanyCommissionSummaries,
  calculateDashboardKPIs,
  calculatePerformanceAnalytics,
  groupCustomers,
  searchCustomers,
} from '../src/services/analyticsService';
import {
  buildCustomerGroupKey,
  cleanOptionalPlaceholder49,
  normalizeInsuranceCompany,
  normalizePolicyNo,
  parseDateDDMMYYYY,
} from '../src/services/dataNormalization';
import { parseMISWorkbook } from '../src/services/excelImportService';
import { EXPECTED_COLUMNS } from '../src/types/mis';

function createWorkbookFile(rows: unknown[][]): File {
  const ws = XLSX.utils.aoa_to_sheet([EXPECTED_COLUMNS as unknown as string[], ...rows]);
  // Ensure Policy No column (index 11) is stored as text
  const range = XLSX.utils.decode_range(ws['!ref']!);
  for (let r = 1; r <= range.e.r; r++) {
    const addr = XLSX.utils.encode_cell({ r, c: 11 });
    if (ws[addr]) {
      ws[addr].t = 's';
      ws[addr].v = String(ws[addr].v);
      ws[addr].z = '@';
    }
  }
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'MIS Report');
  const bytes = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  const file = new File([bytes], 'test_mis.xlsx', {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  Object.defineProperty(file, 'arrayBuffer', {
    value: async () => bytes,
  });
  return file;
}

describe('Data Normalization & Customer Grouping', () => {
  it('normalizes insurance company capitalization without losing meaning', () => {
    expect(normalizeInsuranceCompany('TATA AIG GENERAL INSURANCE CO.LTD.')).toBe(
      'TATA AIG General Insurance Co. Ltd.'
    );
    expect(normalizeInsuranceCompany('TATA AIG General Insurance Co.Ltd.')).toBe(
      'TATA AIG General Insurance Co. Ltd.'
    );
    expect(normalizeInsuranceCompany('ICICI LOMBARD GENERAL INSURANCE CO.LTD.')).toBe(
      'ICICI Lombard General Insurance Co. Ltd.'
    );
  });

  it('preserves long policy numbers and leading zeros as text', () => {
    const p1 = normalizePolicyNo('0176448661');
    expect(p1.cleaned).toBe('0176448661');
    expect(p1.isValid).toBe(true);

    const p2 = normalizePolicyNo('202540020426790087600000');
    expect(p2.cleaned).toBe('202540020426790087600000');
    expect(p2.isValid).toBe(true);

    const p3 = normalizePolicyNo('. 3005/O/461206039/00/000');
    expect(p3.cleaned).toBe('3005/O/461206039/00/000');
    expect(p3.isValid).toBe(true);
  });

  it('handles 49 placeholder only in optional fields', () => {
    expect(cleanOptionalPlaceholder49('49')).toBe('');
    expect(cleanOptionalPlaceholder49('Valid Remark')).toBe('Valid Remark');
  });

  it('parses DD-MM-YYYY dates accurately', () => {
    const parsed = parseDateDDMMYYYY('06-11-2026');
    expect(parsed.display).toBe('06-11-2026');
    expect(parsed.iso).toBe('2026-11-06');
  });

  it('does not merge unrelated customers with Customer ID 0 even when sharing an aggregator email', () => {
    const c1 = buildCustomerGroupKey({
      customerId: '0',
      normalizedName: 'PRABHATBHAI',
      mobile: '6355864221',
      email: 'smart.pintu174@gmail.com',
      rowNumber: 30,
    });
    const c2 = buildCustomerGroupKey({
      customerId: '0',
      normalizedName: 'BILALAHEMAD ABUBAKAR BLOCH',
      mobile: '7359047192',
      email: 'smart.pintu174@gmail.com',
      rowNumber: 90,
    });
    expect(c1.groupKey).not.toBe(c2.groupKey);
  });

  it('groups multiple policies for the same Customer ID 0 customer by normalized Name + Mobile', () => {
    const a = buildCustomerGroupKey({
      customerId: '0',
      normalizedName: 'OM SATYA EXIM PVT LTD',
      mobile: '9429537390',
      email: 'omsatyaeximpvtltd@gmail.com',
      rowNumber: 141,
    });
    const b = buildCustomerGroupKey({
      customerId: '0',
      normalizedName: 'OM SATYA EXIM PVT LTD',
      mobile: '9429537390',
      email: 'omsatyaeximpvtltd@gmail.com',
      rowNumber: 403,
    });
    expect(a.groupKey).toBe(b.groupKey);
  });
});

describe('Excel Import & Analytics Reconciliation', () => {
  it('imports MIS Report sheet, keeps POSP separate, and reconciles company vs overall totals', async () => {
    const makeRow = (overrides: Partial<Record<(typeof EXPECTED_COLUMNS)[number], unknown>>) => {
      const base: Record<string, unknown> = Object.fromEntries(EXPECTED_COLUMNS.map((c) => [c, '']));
      Object.assign(base, overrides);
      return EXPECTED_COLUMNS.map((c) => base[c]);
    };

    const file = createWorkbookFile([
      makeRow({
        Location: 'Tirupati',
        'Task Type': 'Rollover',
        'Customer ID': '1200',
        'Insured Name': 'KESHAVA EDUCATIONAL SOCIETY',
        'Inception Date': '30-10-2026',
        'Expiry Date': '29-10-2027',
        Mobile: '9000001339',
        'Insurance Company': 'TATA AIG General Insurance Co.Ltd.',
        'Line of Business': 'Motor',
        'Policy No': '0176448661',
        'Net Premium': 16611,
        'Gross Premium': 17515,
        'Payout %': 50,
        'Payout Amount': 8306,
        'POSP %': 45,
        'POSP Amount': 7475,
        Remarks: '49',
      }),
      makeRow({
        Location: 'Vadodara',
        'Task Type': 'RollOver',
        'Customer ID': '0',
        'Insured Name': 'KALPESHKUMAR PATEL',
        'Inception Date': '14-11-2026',
        'Expiry Date': '13-11-2027',
        Mobile: '9925228685',
        'Insurance Company': 'LIBERTY GENERAL INSURANCE LIMITED',
        'Line of Business': 'Motor',
        'Policy No': '202540020426790088100000',
        'Net Premium': 8857,
        'Gross Premium': 10451,
        'Payout %': 22.5,
        'Payout Amount': 1993,
        'POSP %': 0,
        'POSP Amount': 0,
      }),
      makeRow({
        Location: 'Vadodara',
        'Task Type': 'Rollover',
        'Customer ID': '20',
        'Insured Name': 'EMBRO XPRESS',
        'Inception Date': '04-11-2026',
        'Expiry Date': '09-10-2027',
        Mobile: '9904002217',
        'Insurance Company': 'ICICI Lombard General Insurance Co.Ltd.',
        'Line of Business': 'Health',
        'Policy No': '1001009519004016',
        'Net Premium': 375000,
        'Gross Premium': 442501,
        'Payout %': 7.5,
        'Payout Amount': 28125,
        'POSP %': 0,
        'POSP Amount': 0,
      }),
    ]);

    const { records, summary } = await parseMISWorkbook(file);
    expect(summary.distinctPolicyCount).toBe(3);
    expect(records[0].remarks).toBe('');
    expect(records[0].policyNo).toBe('0176448661');
    expect(records[1].policyNo).toBe('202540020426790088100000');

    const kpis = calculateDashboardKPIs(records);
    const companies = calculateCompanyCommissionSummaries(records);
    const sumCompanyPayout = companies.reduce((acc, c) => acc + c.totalPayoutAmount, 0);
    const sumCompanyPosp = companies.reduce((acc, c) => acc + c.totalPospAmount, 0);

    expect(kpis.totalPayoutAmount).toBe(8306 + 1993 + 28125);
    expect(kpis.totalPospAmount).toBe(7475);
    expect(sumCompanyPayout).toBe(kpis.totalPayoutAmount);
    expect(sumCompanyPosp).toBe(kpis.totalPospAmount);

    const perf = calculatePerformanceAnalytics(records, 'highestPolicies');
    expect(perf.bestSector?.sector).toBe('Motor');

    const customers = groupCustomers(records);
    expect(customers.length).toBe(3);
    expect(searchCustomers(customers, '202540020426790088100000').length).toBe(1);
  });
});
