import type {
  CommissionReportSnapshot,
  CustomerReportSnapshot,
  GlobalFilters,
  ImportSummary,
  MISFilterOptions,
  MISReportSnapshot,
  NormalizedMISRecord,
  ImportSummary as ParsedImportSummary,
} from '../types/mis';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    credentials: 'same-origin',
    ...options,
  });
  let result: T & { error?: string };
  try {
    result = (await response.json()) as T & { error?: string };
  } catch {
    throw new Error('The SQLite data service returned an unreadable response.');
  }
  if (!response.ok) {
    throw new Error(result.error || 'The SQLite data request could not be completed.');
  }
  return result;
}

function filterQuery(filters: GlobalFilters): string {
  return new URLSearchParams({
    search: filters.search,
    location: filters.location,
    insuranceCompany: filters.insuranceCompany,
    lineOfBusiness: filters.lineOfBusiness,
    taskType: filters.taskType,
    bookingMonth: filters.bookingMonth,
    dateFrom: filters.dateFrom,
    dateTo: filters.dateTo,
  }).toString();
}

export function getMISFilterOptions(): Promise<MISFilterOptions> {
  return request('/api/mis/filters');
}

export function getMISReport(filters: GlobalFilters): Promise<MISReportSnapshot> {
  return request(`/api/mis/report?${filterQuery(filters)}`);
}

export function getCommissionReport(
  filters: GlobalFilters,
  company: string
): Promise<CommissionReportSnapshot> {
  const query = new URLSearchParams(filterQuery(filters));
  query.set('company', company);
  return request(`/api/mis/commission?${query}`);
}

export function getCustomerReport(
  filters: GlobalFilters,
  customerSearch: string
): Promise<CustomerReportSnapshot> {
  const query = new URLSearchParams(filterQuery(filters));
  query.set('customerSearch', customerSearch);
  return request(`/api/mis/customers?${query}`);
}

export function saveMISImport(
  records: NormalizedMISRecord[],
  summary: ParsedImportSummary
): Promise<{ summary: ImportSummary }> {
  return request('/api/mis/import', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ records, summary }),
  });
}
