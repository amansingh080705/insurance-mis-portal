import React, { useEffect, useMemo, useState } from 'react';
import { Download, Mail, MapPin, Phone, Search, User } from 'lucide-react';
import { DataTable, type ColumnDef } from '../../components/shared/DataTable';
import { EmptyState } from '../../components/shared/EmptyState';
import { ErrorBanner } from '../../components/shared/ErrorBanner';
import { groupCustomers, searchCustomers } from '../../services/analyticsService';
import { getCustomerReport } from '../../services/misDatabaseService';
import { exportCustomerPolicyReport } from '../../services/excelExportService';
import type {
  CurrencyConfig,
  CustomerGroup,
  CustomerReportSnapshot,
  GlobalFilters,
  NormalizedMISRecord,
} from '../../types/mis';
import { formatCurrency, formatNumber, formatPercent } from '../../utils/formatters';

interface CustomerPolicyReportPageProps {
  records?: NormalizedMISRecord[];
  allRecordsCount: number;
  filters: GlobalFilters;
  currency: CurrencyConfig;
  onOpenUpload: () => void;
}

export const CustomerPolicyReportPage: React.FC<CustomerPolicyReportPageProps> = ({
  records,
  allRecordsCount,
  filters,
  currency,
  onOpenUpload,
}) => {
  const [customerQuery, setCustomerQuery] = useState('');
  const [selectedGroupKey, setSelectedGroupKey] = useState<string>('');
  const [exportMessage, setExportMessage] = useState<string>('');
  const [report, setReport] = useState<CustomerReportSnapshot | null>(null);
  const [reportError, setReportError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const clientGroups = useMemo(
    () =>
      records
        ? searchCustomers(groupCustomers(records), customerQuery)
        : null,
    [records, customerQuery]
  );

  useEffect(() => {
    if (records) return;
    let isActive = true;
    setIsLoading(true);
    setReport(null);
    setReportError('');
    const timeout = window.setTimeout(() => {
      getCustomerReport(filters, customerQuery)
        .then((result) => {
          if (isActive) setReport(result);
        })
        .catch((err: unknown) => {
          if (isActive) {
            setReportError(err instanceof Error ? err.message : 'Could not load customer data.');
          }
        })
        .finally(() => {
          if (isActive) setIsLoading(false);
        });
    }, 180);
    return () => {
      isActive = false;
      window.clearTimeout(timeout);
    };
  }, [filters, customerQuery, records]);

  const filteredGroups = clientGroups ?? report?.customers ?? [];

  const selectedCustomer: CustomerGroup | null = useMemo(() => {
    if (!filteredGroups.length) return null;
    return (
      filteredGroups.find((g) => g.groupKey === selectedGroupKey) ?? filteredGroups[0]
    );
  }, [filteredGroups, selectedGroupKey]);

  if (allRecordsCount === 0) {
    return (
      <EmptyState
        title="No Customer Data Available"
        description="Upload an MIS Excel workbook to search individual customers and inspect multi-policy histories."
        onUploadClick={onOpenUpload}
      />
    );
  }

  if (!records && (isLoading || !report)) {
    return (
      <div className="page-stack">
        <ErrorBanner message={reportError} />
        <div className="table-empty">
          {reportError || 'Searching customers in SQLite…'}
        </div>
      </div>
    );
  }

  const customerListColumns: ColumnDef<CustomerGroup>[] = [
    {
      key: 'insuredName',
      header: 'Customer',
      sortValue: (g) => g.insuredName,
      render: (g) => (
        <div>
          <strong>{g.insuredName}</strong>
          <div className="sub-line">
            ID: {g.customerId}
            {g.isZeroCustomerId ? ' (Grouped by Name+Contact)' : ''}
          </div>
        </div>
      ),
    },
    {
      key: 'mobile',
      header: 'Mobile / Email',
      sortValue: (g) => g.mobile,
      render: (g) => (
        <div>
          <div>{g.mobile || '—'}</div>
          <div className="sub-line">{g.email || '—'}</div>
        </div>
      ),
    },
    {
      key: 'distinctPolicyCount',
      header: 'Policies',
      align: 'right',
      sortValue: (g) => g.distinctPolicyCount,
      render: (g) => <span className="badge">{formatNumber(g.distinctPolicyCount)}</span>,
    },
    {
      key: 'totalPayoutAmount',
      header: 'Payout',
      align: 'right',
      sortValue: (g) => g.totalPayoutAmount,
      render: (g) => formatCurrency(g.totalPayoutAmount, currency),
    },
  ];

  const policyColumns: ColumnDef<NormalizedMISRecord>[] = [
    {
      key: 'policyNo',
      header: 'Policy Number',
      sortValue: (p) => p.policyNo,
      render: (p) => <span className="mono">{p.policyNo || '—'}</span>,
    },
    {
      key: 'policyName',
      header: 'Policy Name',
      sortValue: (p) => p.policyName,
      render: (p) => p.policyName || '—',
    },
    {
      key: 'insuranceCompany',
      header: 'Insurance Company',
      sortValue: (p) => p.insuranceCompany,
      render: (p) => p.insuranceCompany,
    },
    {
      key: 'lineOfBusiness',
      header: 'Line of Business',
      sortValue: (p) => p.lineOfBusiness,
      render: (p) => <span className="badge">{p.lineOfBusiness}</span>,
    },
    {
      key: 'inceptionDate',
      header: 'Inception',
      sortValue: (p) => p.inceptionDateISO ?? '',
      render: (p) => p.inceptionDateDisplay || '—',
    },
    {
      key: 'expiryDate',
      header: 'Expiry',
      sortValue: (p) => p.expiryDateISO ?? '',
      render: (p) => p.expiryDateDisplay || '—',
    },
    {
      key: 'totalSumInsured',
      header: 'Sum Insured',
      align: 'right',
      sortValue: (p) => p.totalSumInsured ?? 0,
      render: (p) =>
        p.totalSumInsured !== null ? formatCurrency(p.totalSumInsured, currency) : '—',
    },
    {
      key: 'netPremium',
      header: 'Net Premium',
      align: 'right',
      sortValue: (p) => p.netPremium,
      render: (p) => formatCurrency(p.netPremium, currency),
    },
    {
      key: 'grossPremium',
      header: 'Gross Premium',
      align: 'right',
      sortValue: (p) => p.grossPremium,
      render: (p) => formatCurrency(p.grossPremium, currency),
    },
    {
      key: 'payoutPercent',
      header: 'Payout %',
      align: 'right',
      sortValue: (p) => p.payoutPercent,
      render: (p) => formatPercent(p.payoutPercent),
    },
    {
      key: 'payoutAmount',
      header: 'Payout Amount',
      align: 'right',
      sortValue: (p) => p.payoutAmount,
      render: (p) => <strong>{formatCurrency(p.payoutAmount, currency)}</strong>,
    },
    {
      key: 'pospPercent',
      header: 'POSP %',
      align: 'right',
      sortValue: (p) => p.pospPercent,
      render: (p) => formatPercent(p.pospPercent),
    },
    {
      key: 'pospAmount',
      header: 'POSP Amount',
      align: 'right',
      sortValue: (p) => p.pospAmount,
      render: (p) => formatCurrency(p.pospAmount, currency),
    },
    {
      key: 'paymentMode',
      header: 'Payment Mode',
      render: (p) => p.paymentMode || '—',
    },
    {
      key: 'remarks',
      header: 'Remarks / Bank / Cheque',
      render: (p) => {
        const parts = [p.remarks, p.chequeNo ? `Ref: ${p.chequeNo}` : '', p.bankName]
          .filter(Boolean)
          .join(' • ');
        return parts || '—';
      },
    },
  ];

  const handleExport = (scope: 'filtered' | 'selected') => {
    const filename = exportCustomerPolicyReport({
      customers: filteredGroups,
      selectedCustomer,
      scope,
      filters,
      currency,
    });
    setExportMessage(`Downloaded ${filename}`);
  };

  return (
    <div className="page-stack">
      <div className="page-header-row">
        <div>
          <h2>Customer-Based Policy Report</h2>
          <p className="muted-text">
            {formatNumber(filteredGroups.length)} distinct customers detected. Records with
            Customer ID 0 are grouped strictly by Normalized Name + Mobile (Email fallback only if
            Mobile is missing).
          </p>
        </div>

        <div className="customer-search-box">
          <Search size={16} />
          <input
            type="text"
            placeholder="Search Name, Customer ID, Mobile, Email, Policy No, Insurer..."
            value={customerQuery}
            onChange={(e) => setCustomerQuery(e.target.value)}
          />
        </div>
      </div>

      <div className="customer-layout">
        <div className="card customer-list-card">
          <h3>Customer Directory ({formatNumber(filteredGroups.length)})</h3>
          <DataTable
            data={filteredGroups}
            columns={customerListColumns}
            rowKey={(g) => g.groupKey}
            pageSize={10}
            onRowClick={(g) => setSelectedGroupKey(g.groupKey)}
            selectedRowKey={selectedCustomer?.groupKey}
          />
        </div>

        <div className="card customer-detail-card">
          {selectedCustomer ? (
            <>
              <div className="customer-profile-header">
                <div className="avatar-circle">
                  <User size={24} />
                </div>
                <div className="customer-profile-meta">
                  <h3>{selectedCustomer.insuredName}</h3>
                  <div className="profile-tags">
                    <span className="badge">Customer ID: {selectedCustomer.customerId}</span>
                    {selectedCustomer.location && (
                      <span className="tag-item">
                        <MapPin size={14} /> {selectedCustomer.location}
                      </span>
                    )}
                    {selectedCustomer.mobile && (
                      <span className="tag-item">
                        <Phone size={14} /> {selectedCustomer.mobile}
                      </span>
                    )}
                    {selectedCustomer.email && (
                      <span className="tag-item">
                        <Mail size={14} /> {selectedCustomer.email}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="customer-totals-strip">
                <div>
                  <span>Distinct Policies</span>
                  <strong>{formatNumber(selectedCustomer.distinctPolicyCount)}</strong>
                </div>
                <div>
                  <span>Net Premium</span>
                  <strong>{formatCurrency(selectedCustomer.totalNetPremium, currency)}</strong>
                </div>
                <div>
                  <span>Gross Premium</span>
                  <strong>{formatCurrency(selectedCustomer.totalGrossPremium, currency)}</strong>
                </div>
                <div>
                  <span>Payout Amount</span>
                  <strong className="text-emerald">
                    {formatCurrency(selectedCustomer.totalPayoutAmount, currency)}
                  </strong>
                </div>
                <div>
                  <span>POSP Amount</span>
                  <strong>{formatCurrency(selectedCustomer.totalPospAmount, currency)}</strong>
                </div>
              </div>

              <h4>Policies Held by {selectedCustomer.insuredName}</h4>
              <DataTable
                data={selectedCustomer.policies}
                columns={policyColumns}
                rowKey={(p) => `${p.rowNumber}-${p.policyNo}`}
                pageSize={10}
              />
            </>
          ) : (
            <div className="table-empty">No customer matches your search criteria.</div>
          )}
        </div>
      </div>

      <div className="export-footer">
        {exportMessage && <span className="export-toast">{exportMessage}</span>}
        <button
          type="button"
          className="btn btn-secondary"
          disabled={!selectedCustomer}
          onClick={() => handleExport('selected')}
        >
          <Download size={16} />
          <span>Export Selected Customer History (Excel)</span>
        </button>
        <button
          type="button"
          className="btn btn-primary"
          disabled={filteredGroups.length === 0}
          onClick={() => handleExport('filtered')}
        >
          <Download size={16} />
          <span>Download Customer Policy Report (Excel)</span>
        </button>
      </div>
    </div>
  );
};
