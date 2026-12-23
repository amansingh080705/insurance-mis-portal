import React, { useEffect, useState } from 'react';
import { AuthPage } from './components/auth/AuthPage';
import { ErrorBanner } from './components/shared/ErrorBanner';
import { ExcelUploadModal } from './components/shared/ExcelUploadModal';
import { GlobalFilterBar } from './components/shared/GlobalFilterBar';
import { LayoutShell } from './components/shared/LayoutShell';
import { CommissionReportPage } from './modules/commission/CommissionReportPage';
import { CustomerPolicyReportPage } from './modules/customers/CustomerPolicyReportPage';
import { DashboardPage } from './modules/dashboard/DashboardPage';
import { PerformanceReportPage } from './modules/performance/PerformanceReportPage';
import { parseMISWorkbook } from './services/excelImportService';
import {
  getMISFilterOptions,
  getMISReport,
  saveMISImport,
} from './services/misDatabaseService';
import {
  getCurrentUser,
  registerAccount,
  signIn,
  signOut,
  type AuthenticatedUser,
} from './services/authService';
import {
  CURRENCY_PRESETS,
  DEFAULT_FILTERS,
  type CurrencyCode,
  type MISFilterOptions,
  type MISReportSnapshot,
  type GlobalFilters,
  type ModuleId,
} from './types/mis';

export const App: React.FC = () => {
  const [user, setUser] = useState<AuthenticatedUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState('');
  const [activeModule, setActiveModule] = useState<ModuleId>('dashboard');
  const [report, setReport] = useState<MISReportSnapshot | null>(null);
  const [filterOptions, setFilterOptions] = useState<MISFilterOptions>({
    locations: [],
    insuranceCompanies: [],
    sectors: [],
    taskTypes: [],
    bookingMonths: [],
  });
  const [filters, setFilters] = useState<GlobalFilters>(DEFAULT_FILTERS);
  const [currencyCode, setCurrencyCode] = useState<CurrencyCode>('INR');
  const [uploadOpen, setUploadOpen] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [uploadError, setUploadError] = useState<string>('');
  const [reportError, setReportError] = useState<string>('');
  const [isReportLoading, setIsReportLoading] = useState<boolean>(false);

  const currency = CURRENCY_PRESETS[currencyCode];

  useEffect(() => {
    getCurrentUser()
      .then(setUser)
      .catch((err: unknown) => {
        setAuthError(
          err instanceof Error
            ? err.message
            : 'Authentication service could not be reached. Please try again.'
        );
      })
      .finally(() => setAuthReady(true));
  }, []);

  useEffect(() => {
    if (!user) return;
    let isActive = true;
    setIsReportLoading(true);
    setReportError('');
    getMISReport(filters)
      .then((result) => {
        if (isActive) setReport(result);
      })
      .catch((err: unknown) => {
        if (isActive) {
          setReportError(err instanceof Error ? err.message : 'Could not load saved MIS data.');
        }
      })
      .finally(() => {
        if (isActive) setIsReportLoading(false);
      });
    return () => {
      isActive = false;
    };
  }, [user, filters]);

  useEffect(() => {
    if (!user) return;
    let isActive = true;
    getMISFilterOptions()
      .then((options) => {
        if (isActive) setFilterOptions(options);
      })
      .catch((err: unknown) => {
        if (isActive) {
          setReportError(err instanceof Error ? err.message : 'Could not load database filters.');
        }
      });
    return () => {
      isActive = false;
    };
  }, [user]);

  const handleFileSelected = async (file: File) => {
    setIsLoading(true);
    setUploadError('');
    try {
      const result = await parseMISWorkbook(file);
      await saveMISImport(result.records, result.summary);
      setFilters(DEFAULT_FILTERS);
      setReport(await getMISReport(DEFAULT_FILTERS));
      setFilterOptions(await getMISFilterOptions());
      setReportError('');
      setUploadError('');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to validate and save the Excel workbook.';
      setUploadError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut();
      setUser(null);
      setReport(null);
      setFilterOptions({ locations: [], insuranceCompanies: [], sectors: [], taskTypes: [], bookingMonths: [] });
      setFilters(DEFAULT_FILTERS);
      setCurrencyCode('INR');
      setActiveModule('dashboard');
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'You could not be signed out. Please try again.'
      );
      throw err;
    }
  };

  if (!authReady) {
    return (
      <main className="auth-loading" aria-live="polite">
        <span className="auth-loading-mark" />
        <p>Loading your secure workspace…</p>
      </main>
    );
  }

  if (!user) {
    return (
      <AuthPage
        initialError={authError}
        onAuthenticated={(authenticatedUser) => {
          setUser(authenticatedUser);
          setAuthError('');
        }}
        onRegister={registerAccount}
        onSignIn={signIn}
      />
    );
  }

  if (isReportLoading || !report) {
    return (
      <main className="auth-loading" aria-live="polite">
        <span className="auth-loading-mark" />
        <p>{reportError || 'Loading saved insurance records from SQLite…'}</p>
        {reportError && (
          <button
            className="btn btn-secondary"
            onClick={() => {
              setReportError('');
              setIsReportLoading(true);
              getMISReport(filters)
                .then(setReport)
                .catch((err: unknown) =>
                  setReportError(err instanceof Error ? err.message : 'Could not load saved MIS data.')
                )
                .finally(() => setIsReportLoading(false));
            }}
            type="button"
          >
            Retry database connection
          </button>
        )}
      </main>
    );
  }

  return (
    <LayoutShell
      activeModule={activeModule}
      onSelectModule={setActiveModule}
      onOpenUpload={() => setUploadOpen(true)}
      importSummary={report.importSummary}
      authError={authError}
      currency={currency}
      onChangeCurrency={setCurrencyCode}
      user={user}
      onLogout={handleLogout}
    >
      <ErrorBanner message={reportError} onDismiss={() => setReportError('')} />
      <ErrorBanner message={uploadError} onDismiss={() => setUploadError('')} />

      {report.allRecordsCount > 0 && (
        <GlobalFilterBar
          filters={filters}
          options={filterOptions}
          onChange={setFilters}
          onReset={() => setFilters(DEFAULT_FILTERS)}
        />
      )}

      {activeModule === 'dashboard' && (
        <DashboardPage
          records={report.records}
          allRecordsCount={report.allRecordsCount}
          importSummary={report.importSummary}
          kpis={report.kpis}
          topCompanies={report.topCompanies}
          sectorPerformance={report.sectorPerformance}
          currency={currency}
          onOpenUpload={() => setUploadOpen(true)}
        />
      )}

      {activeModule === 'commission' && (
        <CommissionReportPage
          availableCompanies={filterOptions.insuranceCompanies}
          allRecordsCount={report.allRecordsCount}
          filters={filters}
          currency={currency}
          onOpenUpload={() => setUploadOpen(true)}
        />
      )}

      {activeModule === 'performance' && (
        <PerformanceReportPage
          companySectorComparison={report.companySectorComparison}
          allRecordsCount={report.allRecordsCount}
          filters={filters}
          currency={currency}
          onOpenUpload={() => setUploadOpen(true)}
        />
      )}

      {activeModule === 'customers' && (
        <CustomerPolicyReportPage
          allRecordsCount={report.allRecordsCount}
          filters={filters}
          currency={currency}
          onOpenUpload={() => setUploadOpen(true)}
        />
      )}

      <ExcelUploadModal
        isOpen={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onFileSelected={handleFileSelected}
        importSummary={report.importSummary}
        isLoading={isLoading}
        error={uploadError}
      />
    </LayoutShell>
  );
};

export default App;
