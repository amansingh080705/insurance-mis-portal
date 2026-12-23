export type ModuleId = 'dashboard' | 'commission' | 'performance' | 'customers';

export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP';

export interface CurrencyConfig {
  code: CurrencyCode;
  symbol: string;
  locale: string;
  rateFromINR: number;
}

export const CURRENCY_PRESETS: Record<CurrencyCode, CurrencyConfig> = {
  INR: { code: 'INR', symbol: '₹', locale: 'en-IN', rateFromINR: 1 },
  USD: { code: 'USD', symbol: '$', locale: 'en-US', rateFromINR: 0.012 },
  EUR: { code: 'EUR', symbol: '€', locale: 'en-IE', rateFromINR: 0.011 },
  GBP: { code: 'GBP', symbol: '£', locale: 'en-GB', rateFromINR: 0.0095 },
};

export const EXPECTED_COLUMNS = [
  'Location',
  'Task Type',
  'Customer ID',
  'Insured Name',
  'Inception Date',
  'Expiry Date',
  'Mobile',
  'Email',
  'Previous Insurance Company',
  'Insurance Company',
  'Line of Business',
  'Policy No',
  'Policy Name',
  'Total Sum Insured',
  'Net Premium',
  'Gross Premium',
  'Target Premium',
  'Difference Amount',
  'Total Source',
  'Payout %',
  'Payout Amount',
  'POSP %',
  'POSP Amount',
  'Payment Mode',
  'Cheque No',
  'Bank Name',
  'BQP',
  'POSP',
  'Remarks',
  'Booking Month',
  'Expiry Month',
  'Created By',
  'Created On',
  'Checked By',
  'Checked On',
] as const;

export type ExpectedColumn = (typeof EXPECTED_COLUMNS)[number];

export interface RawMISRow {
  __rowNumber: number;
  [key: string]: unknown;
}

export interface NormalizedMISRecord {
  rowNumber: number;
  location: string;
  rawTaskType: string;
  taskType: string;
  customerId: string;
  isZeroCustomerId: boolean;
  rawInsuredName: string;
  insuredName: string;
  normalizedInsuredName: string;
  inceptionDateDisplay: string;
  inceptionDateISO: string | null;
  expiryDateDisplay: string;
  expiryDateISO: string | null;
  mobile: string;
  email: string;
  previousInsuranceCompany: string;
  rawInsuranceCompany: string;
  insuranceCompany: string;
  rawLineOfBusiness: string;
  lineOfBusiness: string;
  rawPolicyNo: string;
  policyNo: string;
  policyNoNormalized: string;
  isValidPolicyNo: boolean;
  policyName: string;
  totalSumInsured: number | null;
  netPremium: number;
  grossPremium: number;
  targetPremium: number | null;
  differenceAmount: number | null;
  totalSource: number;
  payoutPercent: number;
  payoutAmount: number;
  pospPercent: number;
  pospAmount: number;
  paymentMode: string;
  chequeNo: string;
  bankName: string;
  bqp: string;
  posp: string;
  remarks: string;
  bookingMonth: string;
  expiryMonth: string;
  createdBy: string;
  createdOn: string;
  checkedBy: string;
  checkedOn: string;
  customerGroupKey: string;
  validationWarnings: string[];
}

export interface ValidationIssue {
  rowNumber: number;
  field: string;
  severity: 'error' | 'warning';
  message: string;
}

export interface ImportSummary {
  fileName: string;
  sheetName: string;
  totalRawRows: number;
  validRecordCount: number;
  distinctPolicyCount: number;
  distinctCustomerCount: number;
  missingColumns: string[];
  extraColumns: string[];
  issues: ValidationIssue[];
  previewRows: RawMISRow[];
  importedAt: string;
  importId?: number;
  insertedRecordCount?: number;
  updatedRecordCount?: number;
  duplicateRecordCount?: number;
}

export interface GlobalFilters {
  search: string;
  location: string;
  insuranceCompany: string;
  lineOfBusiness: string;
  taskType: string;
  bookingMonth: string;
  dateFrom: string;
  dateTo: string;
}

export const DEFAULT_FILTERS: GlobalFilters = {
  search: '',
  location: 'ALL',
  insuranceCompany: 'ALL',
  lineOfBusiness: 'ALL',
  taskType: 'ALL',
  bookingMonth: 'ALL',
  dateFrom: '',
  dateTo: '',
};

export interface DashboardKPIs {
  distinctPolicies: number;
  totalRecords: number;
  totalPayoutAmount: number;
  totalInsurers: number;
  totalSectors: number;
  totalNetPremium: number;
  totalGrossPremium: number;
  totalPospAmount: number;
  averagePayoutPerPolicy: number;
}

export interface CompanyCommissionSummary {
  insuranceCompany: string;
  distinctPolicies: number;
  recordCount: number;
  totalPayoutAmount: number;
  totalNetPremium: number;
  totalGrossPremium: number;
  totalPospAmount: number;
  averagePayoutPerPolicy: number;
}

export type RankingMetric = 'highestPayout' | 'highestPolicies';

export interface SectorPerformanceSummary {
  sector: string;
  distinctPolicies: number;
  recordCount: number;
  totalPayoutAmount: number;
  totalNetPremium: number;
  totalGrossPremium: number;
  totalPospAmount: number;
  averagePayoutPerPolicy: number;
}

export interface CompanySectorComparisonRow {
  insuranceCompany: string;
  sector: string;
  distinctPolicies: number;
  totalPayoutAmount: number;
  totalNetPremium: number;
  totalGrossPremium: number;
  totalPospAmount: number;
  averagePayoutPerPolicy: number;
}

export interface CustomerGroup {
  groupKey: string;
  customerId: string;
  isZeroCustomerId: boolean;
  insuredName: string;
  mobile: string;
  email: string;
  location: string;
  distinctPolicyCount: number;
  totalNetPremium: number;
  totalGrossPremium: number;
  totalPayoutAmount: number;
  totalPospAmount: number;
  policies: NormalizedMISRecord[];
}

export interface MISFilterOptions {
  locations: string[];
  insuranceCompanies: string[];
  sectors: string[];
  taskTypes: string[];
  bookingMonths: string[];
}

export interface MISReportSnapshot {
  records: NormalizedMISRecord[];
  allRecordsCount: number;
  kpis: DashboardKPIs;
  companySummaries: CompanyCommissionSummary[];
  topCompanies: CompanyCommissionSummary[];
  sectorPerformance: SectorPerformanceSummary[];
  companySectorComparison: CompanySectorComparisonRow[];
  importSummary: ImportSummary | null;
}

export interface CommissionReportSnapshot {
  records: NormalizedMISRecord[];
  allRecordsCount: number;
  kpis: DashboardKPIs;
  companyComparison: CompanyCommissionSummary[];
}

export interface CustomerReportSnapshot {
  customers: CustomerGroup[];
  allRecordsCount: number;
}
