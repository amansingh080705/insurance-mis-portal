import React, { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { DataTable, type ColumnDef } from '../../components/shared/DataTable';
import { EmptyState } from '../../components/shared/EmptyState';
import { calculatePerformanceAnalytics } from '../../services/analyticsService';
import { exportPerformanceReport } from '../../services/excelExportService';
import type {
  CompanySectorComparisonRow,
  CurrencyConfig,
  GlobalFilters,
  NormalizedMISRecord,
} from '../../types/mis';
import { formatCurrency, formatNumber } from '../../utils/formatters';

interface PerformanceReportPageProps {
  records: NormalizedMISRecord[];
  allRecordsCount: number;
  filters: GlobalFilters;
  currency: CurrencyConfig;
  onOpenUpload: () => void;
}

export const PerformanceReportPage: React.FC<PerformanceReportPageProps> = ({
  records,
  allRecordsCount,
  filters,
  currency,
  onOpenUpload,
}) => {
  const [exportMessage, setExportMessage] = useState('');
  const companySectorComparison = useMemo(
    () => calculatePerformanceAnalytics(records, 'highestPolicies').companySectorComparison,
    [records]
  );

  if (allRecordsCount === 0) {
    return (
      <EmptyState
        title="No Data for Performance Report"
        description="Upload an MIS Excel workbook to view policy counts and net premium by insurer and line of business."
        onUploadClick={onOpenUpload}
      />
    );
  }

  const comparisonColumns: ColumnDef<CompanySectorComparisonRow>[] = [
    {
      key: 'insuranceCompany',
      header: 'Insurance Company',
      sortValue: (row) => row.insuranceCompany,
      render: (row) => <strong>{row.insuranceCompany}</strong>,
    },
    {
      key: 'sector',
      header: 'Line of Business',
      sortValue: (row) => row.sector,
      render: (row) => <span className="badge">{row.sector}</span>,
    },
    {
      key: 'distinctPolicies',
      header: 'Number of Policies',
      align: 'right',
      sortValue: (row) => row.distinctPolicies,
      render: (row) => formatNumber(row.distinctPolicies),
    },
    {
      key: 'totalNetPremium',
      header: 'Total Net Premium',
      align: 'right',
      sortValue: (row) => row.totalNetPremium,
      render: (row) => <strong>{formatCurrency(row.totalNetPremium, currency)}</strong>,
    },
  ];

  const handleDownload = () => {
    const filename = exportPerformanceReport({
      companySectorComparison,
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
            Policy count and net premium by insurance company and line of business.
          </p>
        </div>
      </div>

      <div className="card">
        <h3>Insurance Company by Line of Business</h3>
        <DataTable
          data={companySectorComparison}
          columns={comparisonColumns}
          rowKey={(row) => `${row.insuranceCompany}-${row.sector}`}
          pageSize={20}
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
