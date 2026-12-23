import React, { useState } from 'react';
import {
  BarChart3,
  Coins,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Menu,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { MODULE_REGISTRY } from '../../registry/moduleRegistry';
import {
  CURRENCY_PRESETS,
  type CurrencyCode,
  type CurrencyConfig,
  type ImportSummary,
  type ModuleId,
} from '../../types/mis';
import type { AuthenticatedUser } from '../../services/authService';

interface LayoutShellProps {
  activeModule: ModuleId;
  onSelectModule: (id: ModuleId) => void;
  onOpenUpload: () => void;
  importSummary: ImportSummary | null;
  currency: CurrencyConfig;
  onChangeCurrency: (code: CurrencyCode) => void;
  authError?: string;
  user?: AuthenticatedUser;
  onLogout?: () => Promise<void>;
  children: React.ReactNode;
}

const ICONS: Record<ModuleId, React.ReactNode> = {
  dashboard: <LayoutDashboard size={18} />,
  commission: <Coins size={18} />,
  performance: <BarChart3 size={18} />,
  customers: <Users size={18} />,
};

export const LayoutShell: React.FC<LayoutShellProps> = ({
  activeModule,
  onSelectModule,
  onOpenUpload,
  importSummary,
  currency,
  onChangeCurrency,
  authError,
  user,
  onLogout,
  children,
}) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="app-shell">
      <header className="top-header">
        <div className="header-left">
          <button
            type="button"
            className="icon-btn mobile-only"
            onClick={() => setSidebarOpen((v) => !v)}
            aria-label="Toggle navigation menu"
          >
            {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
          <div className="brand">
            <div className="brand-badge">
              <FileSpreadsheet size={20} />
            </div>
            <div>
              <h1 className="brand-title">Insurance MIS Portal</h1>
              <span className="brand-subtitle">Analytics, Commission & Policy Intelligence</span>
            </div>
          </div>
        </div>

        <div className="header-right">
          <div className="upload-pill" title="Current Excel Session Status">
            {importSummary ? (
              <>
                <span className="dot dot-green" />
                <span>
                  {importSummary.fileName} ({importSummary.validRecordCount} rows)
                </span>
              </>
            ) : (
              <>
                <span className="dot dot-amber" />
                <span>No workbook loaded</span>
              </>
            )}
          </div>

          <select
            aria-label="Display Currency"
            className="currency-select"
            value={currency.code}
            onChange={(e) => onChangeCurrency(e.target.value as CurrencyCode)}
          >
            {Object.values(CURRENCY_PRESETS).map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} ({c.symbol})
              </option>
            ))}
          </select>

          {user && onLogout && (
            <div className="account-menu">
              <span className="account-name" title={user.email}>
                {user.fullName}
              </span>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={async () => {
                  try {
                    await onLogout();
                  } catch {
                    return;
                  }
                }}
              >
                <LogOut size={16} />
                <span>Sign out</span>
              </button>
            </div>
          )}

          <button type="button" className="btn btn-primary" onClick={onOpenUpload}>
            <Upload size={16} />
            <span>{importSummary ? 'Upload New Excel' : 'Upload Excel'}</span>
          </button>
        </div>
      </header>

      <div className="app-body">
        <aside className={`sidebar ${sidebarOpen ? 'sidebar-open' : ''}`}>
          <nav aria-label="Primary Navigation">
            <div className="sidebar-section-label">MIS Modules</div>
            {MODULE_REGISTRY.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`nav-item ${activeModule === item.id ? 'nav-item-active' : ''}`}
                onClick={() => {
                  onSelectModule(item.id);
                  setSidebarOpen(false);
                }}
              >
                {ICONS[item.id]}
                <div className="nav-item-text">
                  <span>{item.label}</span>
                  <small>{item.description}</small>
                </div>
              </button>
            ))}
          </nav>

          <div className="sidebar-footer">
            <p>{user ? 'SQLite Storage Active' : 'Session Privacy Active'}</p>
            <small>
              {user
                ? 'Imported policies persist in your authenticated local database.'
                : 'Workbook processing and exports run in your browser.'}
            </small>
          </div>
        </aside>

        {sidebarOpen && (
          <div className="sidebar-backdrop" onClick={() => setSidebarOpen(false)} />
        )}

        <main className="main-content">
          {authError && (
            <p className="auth-error" role="alert">
              {authError}
            </p>
          )}
          {children}
        </main>
      </div>
    </div>
  );
};
