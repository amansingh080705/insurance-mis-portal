import React, { useEffect, useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { DataTable, type ColumnDef } from '../../components/shared/DataTable';
import { EmptyState } from '../../components/shared/EmptyState';
import { ErrorBanner } from '../../components/shared/ErrorBanner';
import { KpiCard } from '../../components/shared/KpiCard';
import {
  calculateCompanyCommissionSummaries,
  calculateDashboardKPIs,
} from '../../services/analyticsService';
import { getCommissionReport } from '../../services/misDatabaseService';
import { exportCommissionReport } from '../../services/excelExportService';
import type {
  CompanyCommissionSummary,
  CommissionReportSnapshot,
  CurrencyConfig,
  GlobalFilters,
  NormalizedMISRecord,
} from '../../types/mis';
import { formatCurrency, formatNumber, formatPercent } from '../../utils/formatters';

interface CommissionReportPageProps {
  availableCompanies?: string[];
  records?: NormalizedMISRecord[];
  allRecordsCount: number;
  filters: GlobalFilters;
  currency: CurrencyConfig;
  onOpenUpload: () => void;
}

export const CommissionReportPage: React.FC<CommissionReportPageProps> = ({
  availableCompanies,
  records,
  allRecordsCount,
  filters,
  currency,
  onOpenUpload,
}) => {
  const [selectedCompany, setSelectedCompany] = useState<string>('ALL');
  const [exportMessage, setExportMessage] = useState<string>('');
  const [report, setReport] = useState<CommissionReportSnapshot | null>(null);
  const [reportError, setReportError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const clientCompanies = useMemo(
    () =>
      Array.from(new Set((records ?? []).map((record) => record.insuranceCompany))).sort((a, b) =>
        a.localeCompare(b)
      ),
    [records]
  );
  const companyOptions = availableCompanies ?? clientCompanies;
  const effectiveCompany =
    selectedCompany === 'ALL' || companyOptions.includes(selectedCompany)
      ? selectedCompany
      : 'ALL';

  const clientReport = useMemo<CommissionReportSnapshot | null>(() => {
    if (!records) return null;
    const scopedRecords =
      effectiveCompany === 'ALL'
        ? records
        : records.filter((record) => record.insuranceCompany === effectiveCompany);
    return {
      records: scopedRecords,
      allRecordsCount: records.length,
      kpis: calculateDashboardKPIs(scopedRecords),
      companyComparison: calculateCompanyCommissionSummaries(scopedRecords),
    };
  }, [records, effectiveCompany]);

  useEffect(() => {
    if (records) return;
    let isActive = true;
    setIsLoading(true);
    setReportError('');
    getCommissionReport(filters, effectiveCompany)
      .then((result) => {
        if (isActive) setReport(result);
      })
      .catch((err: unknown) => {
        if (isActive) {
          setReportError(err instanceof Error ? err.message : 'Could not load commission data.');
        }
      })
      .finally(() => {
        if (isActive) setIsLoading(false);
      });
    return () => {
      isActive = false;
    };
  }, [filters, effectiveCompany, records]);

  const currentReport = records ? clientReport : report;

  if (allRecordsCount === 0) {
    return (
      <EmptyState
        title="No Data for Commission Report"
        description="Upload an MIS Excel workbook to view company-wise payouts, premiums, and POSP commissions."
        onUploadClick={onOpenUpload}
      />
    );
  }

  if (!records && (isLoading || !currentReport)) {
    return (
      <div className="page-stack">
        <ErrorBanner message={reportError} />
        <div className="table-empty">
          {reportError || 'Loading commission report from SQLite…'}
        </div>
      </div>
    );
  }

  if (!currentReport) return null;

  const { records: scopedRecords, kpis, companyComparison } = currentReport;

  const comparisonColumns: ColumnDef<CompanyCommissionSummary>[] = [
    {
      key: 'insuranceCompany',
      header: 'Insurance Company',
      sortValue: (c) => c.insuranceCompany,
      render: (c) => <strong>{c.insuranceCompany}</strong>,
    },
    {
      key: 'distinctPolicies',
      header: 'Distinct Policies',
      align: 'right',
      sortValue: (c) => c.distinctPolicies,
      render: (c) => formatNumber(c.distinctPolicies),
    },
    {
      key: 'totalPayoutAmount',
      header: 'Total Payout Amount',
      align: 'right',
      sortValue: (c) => c.totalPayoutAmount,
      render: (c) => (
        <strong className="text-emerald">{formatCurrency(c.totalPayoutAmount, currency)}</strong>
      ),
    },
    {
      key: 'totalNetPremium',
      header: 'Total Net Premium',
      align: 'right',
      sortValue: (c) => c.totalNetPremium,
      render: (c) => formatCurrency(c.totalNetPremium, currency),
    },
    {
      key: 'totalGrossPremium',
      header: 'Total Gross Premium',
      align: 'right',
      sortValue: (c) => c.totalGrossPremium,
      render: (c) => formatCurrency(c.totalGrossPremium, currency),
    },
    {
      key: 'totalPospAmount',
      header: 'Total POSP Amount',
      align: 'right',
      sortValue: (c) => c.totalPospAmount,
      render: (c) => formatCurrency(c.totalPospAmount, currency),
    },
    {
      key: 'averagePayoutPerPolicy',
      header: 'Avg Payout / Policy',
      align: 'right',
      sortValue: (c) => c.averagePayoutPerPolicy,
      render: (c) => formatCurrency(c.averagePayoutPerPolicy, currency),
    },
  ];

  const policyColumns: ColumnDef<NormalizedMISRecord>[] = [
    {
      key: 'policyNo',
      header: 'Policy No',
      sortValue: (r) => r.policyNo,
      render: (r) => <span className="mono">{r.policyNo || '—'}</span>,
    },
    {
      key: 'insuredName',
      header: 'Insured Name',
      sortValue: (r) => r.insuredName,
      render: (r) => r.insuredName,
    },
    {
      key: 'insuranceCompany',
      header: 'Insurance Company',
      sortValue: (r) => r.insuranceCompany,
      render: (r) => r.insuranceCompany,
    },
    {
      key: 'lineOfBusiness',
      header: 'Sector',
      sortValue: (r) => r.lineOfBusiness,
      render: (r) => r.lineOfBusiness,
    },
    {
      key: 'netPremium',
      header: 'Net Premium',
      align: 'right',
      sortValue: (r) => r.netPremium,
      render: (r) => formatCurrency(r.netPremium, currency),
    },
    {
      key: 'grossPremium',
      header: 'Gross Premium',
      align: 'right',
      sortValue: (r) => r.grossPremium,
      render: (r) => formatCurrency(r.grossPremium, currency),
    },
    {
      key: 'payoutPercent',
      header: 'Payout %',
      align: 'right',
      sortValue: (r) => r.payoutPercent,
      render: (r) => formatPercent(r.payoutPercent),
    },
    {
      key: 'payoutAmount',
      header: 'Payout Amount',
      align: 'right',
      sortValue: (r) => r.payoutAmount,
      render: (r) => <strong>{formatCurrency(r.payoutAmount, currency)}</strong>,
    },
    {
      key: 'pospAmount',
      header: 'POSP Amount',
      align: 'right',
      sortValue: (r) => r.pospAmount,
      render: (r) => formatCurrency(r.pospAmount, currency),
    },
  ];

  const handleDownload = () => {
    const filename = exportCommissionReport({
      selectedCompany: effectiveCompany,
      kpis,
      companyComparison,
      records: scopedRecords,
      filters,
      currency,
    });
    setExportMessage(`Downloaded ${filename}`);
  };

  return (
    <div className="page-stack">
      <div className="page-header-row">
        <div>
          <h2>Commission Report</h2>
          <p className="muted-text">
            Payout Amount is the primary commission metric. POSP Amount is tracked separately.
          </p>
        </div>

        <div className="control-inline">
          <label htmlFor="commission-company-select" className="control-label">
            Company Scope:
          </label>
          <select
            id="commission-company-select"
            value={effectiveCompany}
            onChange={(e) => setSelectedCompany(e.target.value)}
            className="select-lg"
          >
            <option value="ALL">Overall / All Companies ({companyOptions.length})</option>
            {companyOptions.map((company) => (
              <option key={company} value={company}>
                {company}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="kpi-grid">
        <KpiCard
          label="Distinct Policies Sold"
          value={formatNumber(kpis.distinctPolicies)}
          accent="blue"
        />
        <KpiCard
          label="Total Payout Amount"
          value={formatCurrency(kpis.totalPayoutAmount, currency)}
          accent="emerald"
        />
        <KpiCard
          label="Total Net Premium"
          value={formatCurrency(kpis.totalNetPremium, currency)}
          accent="slate"
        />
        <KpiCard
          label="Total Gross Premium"
          value={formatCurrency(kpis.totalGrossPremium, currency)}
          accent="slate"
        />
        <KpiCard
          label="Total POSP Amount (Separate)"
          value={formatCurrency(kpis.totalPospAmount, currency)}
          accent="violet"
        />
        <KpiCard
          label="Average Payout per Policy"
          value={formatCurrency(kpis.averagePayoutPerPolicy, currency)}
          accent="amber"
        />
      </div>

      <div className="card">
        <h3>Company-Wise Commission Comparison</h3>
        <DataTable
          data={companyComparison}
          columns={comparisonColumns}
          rowKey={(c) => c.insuranceCompany}
          pageSize={15}
        />
      </div>

      <div className="card">
        <h3>Commission Policy Details ({formatNumber(scopedRecords.length)} rows)</h3>
        <DataTable
          data={scopedRecords}
          columns={policyColumns}
          rowKey={(r) => `${r.rowNumber}-${r.policyNo}`}
          pageSize={15}
        />
      </div>

      <div className="export-footer">
        {exportMessage && <span className="export-toast">{exportMessage}</span>}
        <button
          type="button"
          className="btn btn-primary"
          disabled={scopedRecords.length === 0}
          onClick={handleDownload}
        >
          <Download size={16} />
          <span>Download Commission Report (Excel)</span>
        </button>
      </div>
    </div>
  );
};
