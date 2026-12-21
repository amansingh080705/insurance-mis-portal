import React, { useMemo, useState } from 'react';
import { ErrorBanner } from './components/shared/ErrorBanner';
import { ExcelUploadModal } from './components/shared/ExcelUploadModal';
import { GlobalFilterBar } from './components/shared/GlobalFilterBar';
import { LayoutShell } from './components/shared/LayoutShell';
import { CommissionReportPage } from './modules/commission/CommissionReportPage';
import { CustomerPolicyReportPage } from './modules/customers/CustomerPolicyReportPage';
import { DashboardPage } from './modules/dashboard/DashboardPage';
import { PerformanceReportPage } from './modules/performance/PerformanceReportPage';
import { filterRecords, getFilterOptions } from './services/analyticsService';
import { parseMISWorkbook } from './services/excelImportService';
import {
  CURRENCY_PRESETS,
  DEFAULT_FILTERS,
  type CurrencyCode,
  type GlobalFilters,
  type ImportSummary,
  type ModuleId,
  type NormalizedMISRecord,
} from './types/mis';

export const App: React.FC = () => {
  const [activeModule, setActiveModule] = useState<ModuleId>('dashboard');
  const [records, setRecords] = useState<NormalizedMISRecord[]>([]);
  const [importSummary, setImportSummary] = useState<ImportSummary | null>(null);
  const [filters, setFilters] = useState<GlobalFilters>(DEFAULT_FILTERS);
  const [currencyCode, setCurrencyCode] = useState<CurrencyCode>('INR');
  const [uploadOpen, setUploadOpen] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [uploadError, setUploadError] = useState<string>('');

  const currency = CURRENCY_PRESETS[currencyCode];

  const filterOptions = useMemo(() => getFilterOptions(records), [records]);
  const filteredRecords = useMemo(
    () => filterRecords(records, filters),
    [records, filters]
  );

  const handleFileSelected = async (file: File) => {
    setIsLoading(true);
    setUploadError('');
    try {
      const result = await parseMISWorkbook(file);
      setRecords(result.records);
      setImportSummary(result.summary);
      setFilters(DEFAULT_FILTERS);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to parse the uploaded Excel workbook.';
      setUploadError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <LayoutShell
      activeModule={activeModule}
      onSelectModule={setActiveModule}
      onOpenUpload={() => setUploadOpen(true)}
      importSummary={importSummary}
      currency={currency}
      onChangeCurrency={setCurrencyCode}
    >
      <ErrorBanner message={uploadError} onDismiss={() => setUploadError('')} />

      {records.length > 0 && (
        <GlobalFilterBar
          filters={filters}
          options={filterOptions}
          onChange={setFilters}
          onReset={() => setFilters(DEFAULT_FILTERS)}
        />
      )}

      {activeModule === 'dashboard' && (
        <DashboardPage
          records={filteredRecords}
          allRecordsCount={records.length}
          importSummary={importSummary}
          currency={currency}
          onOpenUpload={() => setUploadOpen(true)}
        />
      )}

      {activeModule === 'commission' && (
        <CommissionReportPage
          records={filteredRecords}
          allRecordsCount={records.length}
          filters={filters}
          currency={currency}
          onOpenUpload={() => setUploadOpen(true)}
        />
      )}

      {activeModule === 'performance' && (
        <PerformanceReportPage
          records={filteredRecords}
          allRecordsCount={records.length}
          filters={filters}
          currency={currency}
          onOpenUpload={() => setUploadOpen(true)}
        />
      )}

      {activeModule === 'customers' && (
        <CustomerPolicyReportPage
          records={filteredRecords}
          allRecordsCount={records.length}
          filters={filters}
          currency={currency}
          onOpenUpload={() => setUploadOpen(true)}
        />
      )}

      <ExcelUploadModal
        isOpen={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onFileSelected={handleFileSelected}
        importSummary={importSummary}
        isLoading={isLoading}
        error={uploadError}
      />
    </LayoutShell>
  );
};

export default App;
