import React, { useMemo } from 'react';
import {
  Building2,
  Coins,
  FileCheck2,
  Layers,
  ShieldCheck,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { DataTable, type ColumnDef } from '../../components/shared/DataTable';
import { EmptyState } from '../../components/shared/EmptyState';
import { KpiCard } from '../../components/shared/KpiCard';
import {
  calculateCompanyCommissionSummaries,
  calculateDashboardKPIs,
  calculatePerformanceAnalytics,
} from '../../services/analyticsService';
import type { CurrencyConfig, ImportSummary, NormalizedMISRecord } from '../../types/mis';
import { formatCurrency, formatNumber } from '../../utils/formatters';

interface DashboardPageProps {
  records: NormalizedMISRecord[];
  allRecordsCount: number;
  importSummary: ImportSummary | null;
  currency: CurrencyConfig;
  onOpenUpload: () => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  records,
  allRecordsCount,
  importSummary,
  currency,
  onOpenUpload,
}) => {
  const kpis = useMemo(() => calculateDashboardKPIs(records), [records]);
  const topCompanies = useMemo(
    () => calculateCompanyCommissionSummaries(records).slice(0, 5),
    [records]
  );
  const { sectorPerformance } = useMemo(
    () => calculatePerformanceAnalytics(records, 'highestPayout'),
    [records]
  );

  if (allRecordsCount === 0) {
    return (
      <EmptyState
        title="Welcome to Insurance MIS Reporting Portal"
        description="Upload your MIS_Report Excel workbook (.xlsx or .xls) to unlock interactive commission analytics, insurer vs. sector performance charts, customer policy histories, and reconciled Excel exports."
        onUploadClick={onOpenUpload}
      />
    );
  }

  const columns: ColumnDef<NormalizedMISRecord>[] = [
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
      header: 'Sector (LOB)',
      sortValue: (r) => r.lineOfBusiness,
      render: (r) => <span className="badge">{r.lineOfBusiness}</span>,
    },
    {
      key: 'inceptionDate',
      header: 'Inception Date',
      sortValue: (r) => r.inceptionDateISO ?? '',
      render: (r) => r.inceptionDateDisplay || '—',
    },
    {
      key: 'netPremium',
      header: 'Net Premium',
      align: 'right',
      sortValue: (r) => r.netPremium,
      render: (r) => formatCurrency(r.netPremium, currency),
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

  return (
    <div className="page-stack">
      <div className="page-header-row">
        <div>
          <h2>Dashboard Overview</h2>
          <p className="muted-text">
            Showing {records.length} of {allRecordsCount} imported rows
            {importSummary ? ` from ${importSummary.fileName}` : ''}.
          </p>
        </div>
        {importSummary && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={onOpenUpload}>
            View Upload Preview & Diagnostics ({importSummary.issues.length} notes)
          </button>
        )}
      </div>

      <div className="kpi-grid">
        <KpiCard
          label="Total Distinct Policies"
          value={formatNumber(kpis.distinctPolicies)}
          subtitle={`${formatNumber(kpis.totalRecords)} filtered records`}
          accent="blue"
          icon={<FileCheck2 size={18} />}
        />
        <KpiCard
          label="Total Payout Amount"
          value={formatCurrency(kpis.totalPayoutAmount, currency)}
          subtitle={`Avg ${formatCurrency(kpis.averagePayoutPerPolicy, currency)} / policy`}
          accent="emerald"
          icon={<Coins size={18} />}
        />
        <KpiCard
          label="Total Insurers"
          value={formatNumber(kpis.totalInsurers)}
          subtitle="Normalized insurance providers"
          accent="violet"
          icon={<Building2 size={18} />}
        />
        <KpiCard
          label="Total Sectors"
          value={formatNumber(kpis.totalSectors)}
          subtitle="Distinct Lines of Business"
          accent="amber"
          icon={<Layers size={18} />}
        />
        <KpiCard
          label="Total Net Premium"
          value={formatCurrency(kpis.totalNetPremium, currency)}
          accent="slate"
          icon={<TrendingUp size={18} />}
        />
        <KpiCard
          label="Total Gross Premium"
          value={formatCurrency(kpis.totalGrossPremium, currency)}
          accent="slate"
          icon={<ShieldCheck size={18} />}
        />
        <KpiCard
          label="Total POSP Amount"
          value={formatCurrency(kpis.totalPospAmount, currency)}
          subtitle="Tracked separately from Payout Amount"
          accent="violet"
          icon={<Wallet size={18} />}
        />
      </div>

      <div className="two-col-grid">
        <div className="card">
          <h3>Top Insurers by Payout</h3>
          <div className="mini-list">
            {topCompanies.map((c) => (
              <div key={c.insuranceCompany} className="mini-list-row">
                <div>
                  <strong>{c.insuranceCompany}</strong>
                  <small>{formatNumber(c.distinctPolicies)} policies</small>
                </div>
                <span className="text-emerald font-semibold">
                  {formatCurrency(c.totalPayoutAmount, currency)}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <h3>Sectors (Line of Business)</h3>
          <div className="mini-list">
            {sectorPerformance.map((s) => (
              <div key={s.sector} className="mini-list-row">
                <div>
                  <strong>{s.sector}</strong>
                  <small>{formatNumber(s.distinctPolicies)} policies</small>
                </div>
                <span className="font-semibold">
                  {formatCurrency(s.totalPayoutAmount, currency)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="card">
        <h3>Filtered MIS Policy Register</h3>
        <DataTable
          data={records}
          columns={columns}
          rowKey={(r) => `${r.rowNumber}-${r.policyNo}`}
          pageSize={10}
        />
      </div>
    </div>
  );
};
