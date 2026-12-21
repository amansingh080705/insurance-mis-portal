import React, { useMemo, useState } from 'react';
import { Award, Download } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DataTable, type ColumnDef } from '../../components/shared/DataTable';
import { EmptyState } from '../../components/shared/EmptyState';
import {
  calculateDashboardKPIs,
  calculatePerformanceAnalytics,
} from '../../services/analyticsService';
import { exportPerformanceReport } from '../../services/excelExportService';
import type {
  CompanyCommissionSummary,
  CompanySectorComparisonRow,
  CurrencyConfig,
  GlobalFilters,
  NormalizedMISRecord,
  RankingMetric,
  SectorPerformanceSummary,
} from '../../types/mis';
import {
  formatCompactCurrency,
  formatCurrency,
  formatNumber,
} from '../../utils/formatters';

interface PerformanceReportPageProps {
  records: NormalizedMISRecord[];
  allRecordsCount: number;
  filters: GlobalFilters;
  currency: CurrencyConfig;
  onOpenUpload: () => void;
}

const CHART_COLORS = ['#1e40af', '#059669', '#d97706', '#7c3aed', '#0284c7', '#db2777'];

function shortenLabel(name: string, maxLen = 18): string {
  if (name.length <= maxLen) return name;
  return `${name.slice(0, maxLen - 1)}…`;
}

export const PerformanceReportPage: React.FC<PerformanceReportPageProps> = ({
  records,
  allRecordsCount,
  filters,
  currency,
  onOpenUpload,
}) => {
  const [ranking, setRanking] = useState<RankingMetric>('highestPayout');
  const [exportMessage, setExportMessage] = useState<string>('');

  const kpis = useMemo(() => calculateDashboardKPIs(records), [records]);
  const {
    companyPerformance,
    sectorPerformance,
    companySectorComparison,
    bestSector,
  } = useMemo(() => calculatePerformanceAnalytics(records, ranking), [records, ranking]);

  if (allRecordsCount === 0) {
    return (
      <EmptyState
        title="No Data for Performance Report"
        description="Upload an MIS Excel workbook to analyze insurer and sector (Line of Business) performance."
        onUploadClick={onOpenUpload}
      />
    );
  }

  const companyChartData = companyPerformance.map((c) => ({
    name: shortenLabel(c.insuranceCompany, 20),
    fullName: c.insuranceCompany,
    distinctPolicies: c.distinctPolicies,
    payoutConverted: Number((c.totalPayoutAmount * currency.rateFromINR).toFixed(2)),
    rawPayoutINR: c.totalPayoutAmount,
  }));

  const sectorChartData = sectorPerformance.map((s) => ({
    name: s.sector,
    distinctPolicies: s.distinctPolicies,
    payoutConverted: Number((s.totalPayoutAmount * currency.rateFromINR).toFixed(2)),
    rawPayoutINR: s.totalPayoutAmount,
  }));

  const companyColumns: ColumnDef<CompanyCommissionSummary>[] = [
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
      header: 'Total Payout',
      align: 'right',
      sortValue: (c) => c.totalPayoutAmount,
      render: (c) => (
        <strong className="text-emerald">{formatCurrency(c.totalPayoutAmount, currency)}</strong>
      ),
    },
    {
      key: 'averagePayoutPerPolicy',
      header: 'Avg Payout / Policy',
      align: 'right',
      sortValue: (c) => c.averagePayoutPerPolicy,
      render: (c) => formatCurrency(c.averagePayoutPerPolicy, currency),
    },
    {
      key: 'totalNetPremium',
      header: 'Net Premium',
      align: 'right',
      sortValue: (c) => c.totalNetPremium,
      render: (c) => formatCurrency(c.totalNetPremium, currency),
    },
    {
      key: 'totalGrossPremium',
      header: 'Gross Premium',
      align: 'right',
      sortValue: (c) => c.totalGrossPremium,
      render: (c) => formatCurrency(c.totalGrossPremium, currency),
    },
  ];

  const sectorColumns: ColumnDef<SectorPerformanceSummary>[] = [
    {
      key: 'sector',
      header: 'Sector (Line of Business)',
      sortValue: (s) => s.sector,
      render: (s) => <strong>{s.sector}</strong>,
    },
    {
      key: 'distinctPolicies',
      header: 'Distinct Policies',
      align: 'right',
      sortValue: (s) => s.distinctPolicies,
      render: (s) => formatNumber(s.distinctPolicies),
    },
    {
      key: 'totalPayoutAmount',
      header: 'Total Payout',
      align: 'right',
      sortValue: (s) => s.totalPayoutAmount,
      render: (s) => (
        <strong className="text-emerald">{formatCurrency(s.totalPayoutAmount, currency)}</strong>
      ),
    },
    {
      key: 'averagePayoutPerPolicy',
      header: 'Avg Payout / Policy',
      align: 'right',
      sortValue: (s) => s.averagePayoutPerPolicy,
      render: (s) => formatCurrency(s.averagePayoutPerPolicy, currency),
    },
    {
      key: 'totalNetPremium',
      header: 'Net Premium',
      align: 'right',
      sortValue: (s) => s.totalNetPremium,
      render: (s) => formatCurrency(s.totalNetPremium, currency),
    },
    {
      key: 'totalGrossPremium',
      header: 'Gross Premium',
      align: 'right',
      sortValue: (s) => s.totalGrossPremium,
      render: (s) => formatCurrency(s.totalGrossPremium, currency),
    },
  ];

  const comparisonColumns: ColumnDef<CompanySectorComparisonRow>[] = [
    {
      key: 'insuranceCompany',
      header: 'Insurance Company',
      sortValue: (m) => m.insuranceCompany,
      render: (m) => m.insuranceCompany,
    },
    {
      key: 'sector',
      header: 'Sector (LOB)',
      sortValue: (m) => m.sector,
      render: (m) => <span className="badge">{m.sector}</span>,
    },
    {
      key: 'distinctPolicies',
      header: 'Policies',
      align: 'right',
      sortValue: (m) => m.distinctPolicies,
      render: (m) => formatNumber(m.distinctPolicies),
    },
    {
      key: 'totalPayoutAmount',
      header: 'Payout Amount',
      align: 'right',
      sortValue: (m) => m.totalPayoutAmount,
      render: (m) => <strong>{formatCurrency(m.totalPayoutAmount, currency)}</strong>,
    },
    {
      key: 'averagePayoutPerPolicy',
      header: 'Avg Payout / Policy',
      align: 'right',
      sortValue: (m) => m.averagePayoutPerPolicy,
      render: (m) => formatCurrency(m.averagePayoutPerPolicy, currency),
    },
    {
      key: 'totalNetPremium',
      header: 'Net Premium',
      align: 'right',
      sortValue: (m) => m.totalNetPremium,
      render: (m) => formatCurrency(m.totalNetPremium, currency),
    },
    {
      key: 'totalGrossPremium',
      header: 'Gross Premium',
      align: 'right',
      sortValue: (m) => m.totalGrossPremium,
      render: (m) => formatCurrency(m.totalGrossPremium, currency),
    },
  ];

  const handleDownload = () => {
    const filename = exportPerformanceReport({
      ranking,
      kpis,
      companyPerformance,
      sectorPerformance,
      companySectorComparison,
      records,
      filters,
      currency,
    });
    setExportMessage(`Downloaded ${filename}`);
  };

  return (
    <div className="page-stack">
      <div className="page-header-row">
        <div>
          <h2>Performance Report</h2>
          <p className="muted-text">
            Insurer and sector performance using <strong>Line of Business</strong> as sector.
          </p>
        </div>

        <div className="control-inline">
          <label htmlFor="ranking-metric-select" className="control-label">
            Rank By:
          </label>
          <select
            id="ranking-metric-select"
            value={ranking}
            onChange={(e) => setRanking(e.target.value as RankingMetric)}
            className="select-lg"
          >
            <option value="highestPayout">Highest Payout Amount</option>
            <option value="highestPolicies">Highest Policy Count</option>
          </select>
        </div>
      </div>

      {bestSector && (
        <div className="info-banner">
          <Award size={20} />
          <div>
            <strong>Best-Performing Sector: {bestSector.sector}</strong>
            <p>
              {ranking === 'highestPayout'
                ? `Ranked by Highest Total Payout Amount (${currency.code}): ${bestSector.sector} leads with ${formatCurrency(
                    bestSector.totalPayoutAmount,
                    currency
                  )} across ${formatNumber(bestSector.distinctPolicies)} distinct policies.`
                : `Ranked by Highest Policy Count: ${bestSector.sector} leads with ${formatNumber(
                    bestSector.distinctPolicies
                  )} distinct policies generating ${formatCurrency(
                    bestSector.totalPayoutAmount,
                    currency
                  )} in payout.`}
            </p>
          </div>
        </div>
      )}

      <div className="charts-grid">
        <div className="card chart-card">
          <h3>1. Policies Sold by Insurance Company</h3>
          <div className="chart-box">
            <ResponsiveContainer width="100%" height={290}>
              <BarChart data={companyChartData} margin={{ top: 10, right: 16, left: 0, bottom: 55 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" angle={-28} textAnchor="end" interval={0} height={70} fontSize={11} />
                <YAxis fontSize={11} />
                <Tooltip
                  formatter={(value: number) => [formatNumber(value), 'Distinct Policies']}
                  labelFormatter={(_, payload) => payload?.[0]?.payload?.fullName ?? ''}
                />
                <Bar dataKey="distinctPolicies" fill="#1e40af" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card chart-card">
          <h3>2. Payout by Insurance Company ({currency.symbol})</h3>
          <div className="chart-box">
            <ResponsiveContainer width="100%" height={290}>
              <BarChart data={companyChartData} margin={{ top: 10, right: 16, left: 10, bottom: 55 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" angle={-28} textAnchor="end" interval={0} height={70} fontSize={11} />
                <YAxis
                  fontSize={11}
                  tickFormatter={(v: number) => formatCompactCurrency(v / currency.rateFromINR, currency)}
                />
                <Tooltip
                  formatter={(value) => [
                    formatCurrency(Number(value) * currency.rateFromINR, currency),
                    'Payout Amount',
                  ]}
                  labelFormatter={(_, payload) => payload?.[0]?.payload?.fullName ?? ''}
                />
                <Bar dataKey="payoutConverted" fill="#059669" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card chart-card">
          <h3>3. Policies Sold by Sector</h3>
          <div className="chart-box">
            <ResponsiveContainer width="100%" height={270}>
              <BarChart data={sectorChartData} margin={{ top: 10, right: 16, left: 0, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" fontSize={12} />
                <YAxis fontSize={11} />
                <Tooltip formatter={(value: number) => [formatNumber(value), 'Distinct Policies']} />
                <Bar dataKey="distinctPolicies" radius={[4, 4, 0, 0]}>
                  {sectorChartData.map((_, idx) => (
                    <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card chart-card">
          <h3>4. Payout by Sector ({currency.symbol})</h3>
          <div className="chart-box">
            <ResponsiveContainer width="100%" height={270}>
              <BarChart data={sectorChartData} margin={{ top: 10, right: 16, left: 10, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" fontSize={12} />
                <YAxis
                  fontSize={11}
                  tickFormatter={(v: number) => formatCompactCurrency(v / currency.rateFromINR, currency)}
                />
                <Tooltip
                  formatter={(_, __, item) => [
                    formatCurrency(item?.payload?.rawPayoutINR ?? 0, currency),
                    'Payout Amount',
                  ]}
                />
                <Bar dataKey="payoutConverted" radius={[4, 4, 0, 0]}>
                  {sectorChartData.map((_, idx) => (
                    <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="card">
        <h3>Insurer Performance Ranking</h3>
        <DataTable
          data={companyPerformance}
          columns={companyColumns}
          rowKey={(c) => c.insuranceCompany}
          pageSize={10}
        />
      </div>

      <div className="card">
        <h3>Sector Performance Ranking (Line of Business)</h3>
        <DataTable
          data={sectorPerformance}
          columns={sectorColumns}
          rowKey={(s) => s.sector}
          pageSize={10}
        />
      </div>

      <div className="card">
        <h3>Company vs. Sector Performance Comparison</h3>
        <DataTable
          data={companySectorComparison}
          columns={comparisonColumns}
          rowKey={(m) => `${m.insuranceCompany}-${m.sector}`}
          pageSize={12}
        />
      </div>

      <div className="export-footer">
        {exportMessage && <span className="export-toast">{exportMessage}</span>}
        <button
          type="button"
          className="btn btn-primary"
          disabled={records.length === 0}
          onClick={handleDownload}
        >
          <Download size={16} />
          <span>Download Performance Report (Excel)</span>
        </button>
      </div>
    </div>
  );
};
