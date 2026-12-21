import * as XLSX from 'xlsx';
import type {
  CompanyCommissionSummary,
  CompanySectorComparisonRow,
  CurrencyConfig,
  CustomerGroup,
  DashboardKPIs,
  GlobalFilters,
  NormalizedMISRecord,
  RankingMetric,
  SectorPerformanceSummary,
} from '../types/mis';
import { getTodayStamp, sanitizeFilenamePart } from '../utils/formatters';

const TEXT_COLUMN_HEADERS = new Set([
  'Policy No',
  'Original Policy No',
  'Customer ID',
  'Mobile',
  'Cheque No',
]);

function applyTextAndNumberFormatting(
  ws: XLSX.WorkSheet,
  headers: string[],
  headerRowIndex: number
) {
  if (!ws['!ref']) return;
  const range = XLSX.utils.decode_range(ws['!ref']);
  const colWidths = headers.map((h) => ({ wch: Math.max(h.length + 4, 14) }));

  for (let r = range.s.r; r <= range.e.r; r++) {
    for (let c = range.s.c; c <= range.e.c; c++) {
      const addr = XLSX.utils.encode_cell({ r, c });
      const cell = ws[addr];
      if (!cell) continue;

      const header = headers[c] ?? '';
      const valStr = String(cell.v ?? '');
      if (colWidths[c]) {
        colWidths[c].wch = Math.min(Math.max(colWidths[c].wch, valStr.length + 3), 42);
      }

      if (r > headerRowIndex && TEXT_COLUMN_HEADERS.has(header)) {
        cell.t = 's';
        cell.v = valStr;
        cell.z = '@';
      } else if (r > headerRowIndex && cell.t === 'n') {
        if (header.includes('%')) {
          cell.z = '0.00';
        } else if (
          header.includes('Amount') ||
          header.includes('Premium') ||
          header.includes('Payout') ||
          header.includes('Sum Insured') ||
          header.includes('Source')
        ) {
          cell.z = '#,##0.00';
        }
      }
    }
  }

  ws['!cols'] = colWidths;
}

function buildMetadataRows(
  reportTitle: string,
  filters: GlobalFilters,
  currency: CurrencyConfig,
  extraMeta: Array<[string, string | number]> = []
): unknown[][] {
  const generatedOn = new Date().toLocaleString();
  return [
    [reportTitle],
    ['Generated On', generatedOn],
    ['Currency', `${currency.code} (${currency.symbol})`],
    [
      'Active Filters',
      `Location=${filters.location}, Company=${filters.insuranceCompany}, Sector=${filters.lineOfBusiness}, TaskType=${filters.taskType}, BookingMonth=${filters.bookingMonth}, Search="${filters.search || 'None'}"`,
    ],
    ...extraMeta,
    [],
  ];
}

function mapPolicyDetailRow(r: NormalizedMISRecord, currency: CurrencyConfig): unknown[] {
  const rate = currency.rateFromINR;
  return [
    r.rowNumber,
    r.location,
    r.taskType,
    r.customerId,
    r.insuredName,
    r.mobile,
    r.email,
    r.insuranceCompany,
    r.rawInsuranceCompany,
    r.lineOfBusiness,
    r.policyNo,
    r.policyName,
    r.inceptionDateDisplay,
    r.expiryDateDisplay,
    r.totalSumInsured !== null ? Number((r.totalSumInsured * rate).toFixed(2)) : '',
    Number((r.netPremium * rate).toFixed(2)),
    Number((r.grossPremium * rate).toFixed(2)),
    Number(r.payoutPercent.toFixed(2)),
    Number((r.payoutAmount * rate).toFixed(2)),
    Number(r.pospPercent.toFixed(2)),
    Number((r.pospAmount * rate).toFixed(2)),
    r.paymentMode,
    r.chequeNo,
    r.bankName,
    r.bookingMonth,
    r.expiryMonth,
    r.remarks,
  ];
}

const POLICY_DETAIL_HEADERS = [
  'Source Row',
  'Location',
  'Task Type',
  'Customer ID',
  'Insured Name',
  'Mobile',
  'Email',
  'Insurance Company',
  'Original Insurance Company',
  'Line of Business',
  'Policy No',
  'Policy Name',
  'Inception Date',
  'Expiry Date',
  'Total Sum Insured',
  'Net Premium',
  'Gross Premium',
  'Payout %',
  'Payout Amount',
  'POSP %',
  'POSP Amount',
  'Payment Mode',
  'Cheque No',
  'Bank Name',
  'Booking Month',
  'Expiry Month',
  'Remarks',
];

export function exportCommissionReport(params: {
  selectedCompany: string;
  kpis: DashboardKPIs;
  companyComparison: CompanyCommissionSummary[];
  records: NormalizedMISRecord[];
  filters: GlobalFilters;
  currency: CurrencyConfig;
}): string {
  const { selectedCompany, kpis, companyComparison, records, filters, currency } = params;
  const rate = currency.rateFromINR;
  const wb = XLSX.utils.book_new();

  // Sheet 1: Summary & Company Comparison
  const meta = buildMetadataRows('Insurance MIS - Commission Report', filters, currency, [
    ['Selected Company Scope', selectedCompany === 'ALL' ? 'Overall / All Companies' : selectedCompany],
  ]);

  const kpiBlock: unknown[][] = [
    ['Summary Metric', 'Value'],
    ['Distinct Policies Sold', kpis.distinctPolicies],
    ['Total Records', kpis.totalRecords],
    ['Total Payout Amount', Number((kpis.totalPayoutAmount * rate).toFixed(2))],
    ['Total Net Premium', Number((kpis.totalNetPremium * rate).toFixed(2))],
    ['Total Gross Premium', Number((kpis.totalGrossPremium * rate).toFixed(2))],
    ['Total POSP Amount (Separate)', Number((kpis.totalPospAmount * rate).toFixed(2))],
    ['Average Payout per Policy', Number((kpis.averagePayoutPerPolicy * rate).toFixed(2))],
    [],
  ];

  const compHeaders = [
    'Insurance Company',
    'Distinct Policies',
    'Records',
    'Total Payout Amount',
    'Total Net Premium',
    'Total Gross Premium',
    'Total POSP Amount',
    'Avg Payout / Policy',
  ];

  const compRows = companyComparison.map((c) => [
    c.insuranceCompany,
    c.distinctPolicies,
    c.recordCount,
    Number((c.totalPayoutAmount * rate).toFixed(2)),
    Number((c.totalNetPremium * rate).toFixed(2)),
    Number((c.totalGrossPremium * rate).toFixed(2)),
    Number((c.totalPospAmount * rate).toFixed(2)),
    Number((c.averagePayoutPerPolicy * rate).toFixed(2)),
  ]);

  const summaryAOA = [...meta, ...kpiBlock, compHeaders, ...compRows];
  const wsSummary = XLSX.utils.aoa_to_sheet(summaryAOA);
  applyTextAndNumberFormatting(wsSummary, compHeaders, meta.length + kpiBlock.length);
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Commission Summary');

  // Sheet 2: Policy Details
  const detailHeaderIdx = meta.length;
  const detailAOA = [
    ...meta,
    POLICY_DETAIL_HEADERS,
    ...records.map((r) => mapPolicyDetailRow(r, currency)),
  ];
  const wsDetails = XLSX.utils.aoa_to_sheet(detailAOA);
  applyTextAndNumberFormatting(wsDetails, POLICY_DETAIL_HEADERS, detailHeaderIdx);
  XLSX.utils.book_append_sheet(wb, wsDetails, 'Policy Details');

  const filename = `Commission_Report_${getTodayStamp()}.xlsx`;
  XLSX.writeFile(wb, filename);
  return filename;
}

export function exportPerformanceReport(params: {
  ranking: RankingMetric;
  kpis: DashboardKPIs;
  companyPerformance: CompanyCommissionSummary[];
  sectorPerformance: SectorPerformanceSummary[];
  companySectorComparison: CompanySectorComparisonRow[];
  records: NormalizedMISRecord[];
  filters: GlobalFilters;
  currency: CurrencyConfig;
}): string {
  const {
    ranking,
    kpis,
    companyPerformance,
    sectorPerformance,
    companySectorComparison,
    records,
    filters,
    currency,
  } = params;
  const rate = currency.rateFromINR;
  const wb = XLSX.utils.book_new();

  const rankingLabel =
    ranking === 'highestPayout' ? 'Highest Payout Amount' : 'Highest Policy Count';
  const bestSector = sectorPerformance[0];
  const meta = buildMetadataRows('Insurance MIS - Performance Report', filters, currency, [
    ['Ranking Metric', rankingLabel],
    [
      'Best-Performing Sector',
      bestSector
        ? `${bestSector.sector} (${bestSector.distinctPolicies} policies, Payout ${(
            bestSector.totalPayoutAmount * rate
          ).toFixed(2)})`
        : 'N/A',
    ],
  ]);

  // Sheet 1: Insurer Performance
  const insurerHeaders = [
    'Rank',
    'Insurance Company',
    'Distinct Policies',
    'Total Payout Amount',
    'Avg Payout / Policy',
    'Total Net Premium',
    'Total Gross Premium',
    'Total POSP Amount',
  ];
  const insurerRows = companyPerformance.map((c, idx) => [
    idx + 1,
    c.insuranceCompany,
    c.distinctPolicies,
    Number((c.totalPayoutAmount * rate).toFixed(2)),
    Number((c.averagePayoutPerPolicy * rate).toFixed(2)),
    Number((c.totalNetPremium * rate).toFixed(2)),
    Number((c.totalGrossPremium * rate).toFixed(2)),
    Number((c.totalPospAmount * rate).toFixed(2)),
  ]);
  const totalsRow = [
    '',
    'TOTAL',
    kpis.distinctPolicies,
    Number((kpis.totalPayoutAmount * rate).toFixed(2)),
    Number((kpis.averagePayoutPerPolicy * rate).toFixed(2)),
    Number((kpis.totalNetPremium * rate).toFixed(2)),
    Number((kpis.totalGrossPremium * rate).toFixed(2)),
    Number((kpis.totalPospAmount * rate).toFixed(2)),
  ];
  const wsInsurer = XLSX.utils.aoa_to_sheet([...meta, insurerHeaders, ...insurerRows, totalsRow]);
  applyTextAndNumberFormatting(wsInsurer, insurerHeaders, meta.length);
  XLSX.utils.book_append_sheet(wb, wsInsurer, 'Insurer Performance');

  // Sheet 2: Sector Performance
  const sectorHeaders = [
    'Rank',
    'Sector (Line of Business)',
    'Distinct Policies',
    'Total Payout Amount',
    'Avg Payout / Policy',
    'Total Net Premium',
    'Total Gross Premium',
    'Total POSP Amount',
  ];
  const sectorRows = sectorPerformance.map((s, idx) => [
    idx + 1,
    s.sector,
    s.distinctPolicies,
    Number((s.totalPayoutAmount * rate).toFixed(2)),
    Number((s.averagePayoutPerPolicy * rate).toFixed(2)),
    Number((s.totalNetPremium * rate).toFixed(2)),
    Number((s.totalGrossPremium * rate).toFixed(2)),
    Number((s.totalPospAmount * rate).toFixed(2)),
  ]);
  const wsSector = XLSX.utils.aoa_to_sheet([...meta, sectorHeaders, ...sectorRows]);
  applyTextAndNumberFormatting(wsSector, sectorHeaders, meta.length);
  XLSX.utils.book_append_sheet(wb, wsSector, 'Sector Performance');

  // Sheet 3: Company vs Sector Matrix
  const matrixHeaders = [
    'Insurance Company',
    'Sector (Line of Business)',
    'Distinct Policies',
    'Total Payout Amount',
    'Avg Payout / Policy',
    'Total Net Premium',
    'Total Gross Premium',
    'Total POSP Amount',
  ];
  const matrixRows = companySectorComparison.map((m) => [
    m.insuranceCompany,
    m.sector,
    m.distinctPolicies,
    Number((m.totalPayoutAmount * rate).toFixed(2)),
    Number((m.averagePayoutPerPolicy * rate).toFixed(2)),
    Number((m.totalNetPremium * rate).toFixed(2)),
    Number((m.totalGrossPremium * rate).toFixed(2)),
    Number((m.totalPospAmount * rate).toFixed(2)),
  ]);
  const wsMatrix = XLSX.utils.aoa_to_sheet([...meta, matrixHeaders, ...matrixRows]);
  applyTextAndNumberFormatting(wsMatrix, matrixHeaders, meta.length);
  XLSX.utils.book_append_sheet(wb, wsMatrix, 'Company vs Sector');

  // Sheet 4: Policy Details
  const wsDetails = XLSX.utils.aoa_to_sheet([
    ...meta,
    POLICY_DETAIL_HEADERS,
    ...records.map((r) => mapPolicyDetailRow(r, currency)),
  ]);
  applyTextAndNumberFormatting(wsDetails, POLICY_DETAIL_HEADERS, meta.length);
  XLSX.utils.book_append_sheet(wb, wsDetails, 'Policy Details');

  const filename = `Performance_Report_${getTodayStamp()}.xlsx`;
  XLSX.writeFile(wb, filename);
  return filename;
}

export function exportCustomerPolicyReport(params: {
  customers: CustomerGroup[];
  selectedCustomer: CustomerGroup | null;
  scope: 'filtered' | 'selected';
  filters: GlobalFilters;
  currency: CurrencyConfig;
}): string {
  const { customers, selectedCustomer, scope, filters, currency } = params;
  const rate = currency.rateFromINR;
  const targetCustomers =
    scope === 'selected' && selectedCustomer ? [selectedCustomer] : customers;

  const wb = XLSX.utils.book_new();
  const meta = buildMetadataRows(
    'Insurance MIS - Customer Policy Report',
    filters,
    currency,
    [
      [
        'Export Scope',
        scope === 'selected' && selectedCustomer
          ? `Individual Customer: ${selectedCustomer.insuredName}`
          : `Filtered Customer Directory (${targetCustomers.length} customers)`,
      ],
    ]
  );

  // Sheet 1: Customer Summary
  const custHeaders = [
    'Customer ID',
    'Insured Name',
    'Mobile',
    'Email',
    'Location',
    'Distinct Policies',
    'Total Net Premium',
    'Total Gross Premium',
    'Total Payout Amount',
    'Total POSP Amount',
  ];
  const custRows = targetCustomers.map((c) => [
    c.customerId,
    c.insuredName,
    c.mobile,
    c.email,
    c.location,
    c.distinctPolicyCount,
    Number((c.totalNetPremium * rate).toFixed(2)),
    Number((c.totalGrossPremium * rate).toFixed(2)),
    Number((c.totalPayoutAmount * rate).toFixed(2)),
    Number((c.totalPospAmount * rate).toFixed(2)),
  ]);
  const wsSummary = XLSX.utils.aoa_to_sheet([...meta, custHeaders, ...custRows]);
  applyTextAndNumberFormatting(wsSummary, custHeaders, meta.length);
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Customer Summary');

  // Sheet 2: Policy History Details
  const allPolicies = targetCustomers.flatMap((c) => c.policies);
  const wsPolicies = XLSX.utils.aoa_to_sheet([
    ...meta,
    POLICY_DETAIL_HEADERS,
    ...allPolicies.map((p) => mapPolicyDetailRow(p, currency)),
  ]);
  applyTextAndNumberFormatting(wsPolicies, POLICY_DETAIL_HEADERS, meta.length);
  XLSX.utils.book_append_sheet(wb, wsPolicies, 'Policy History');

  const suffix =
    scope === 'selected' && selectedCustomer
      ? `_${sanitizeFilenamePart(selectedCustomer.insuredName)}`
      : '';
  const filename = `Customer_Policy_Report${suffix}_${getTodayStamp()}.xlsx`;
  XLSX.writeFile(wb, filename);
  return filename;
}
