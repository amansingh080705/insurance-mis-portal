import React, { useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, FileSpreadsheet, Upload, X } from 'lucide-react';
import type { ImportSummary } from '../../types/mis';
import { ErrorBanner } from './ErrorBanner';

interface ExcelUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onFileSelected: (file: File) => Promise<void>;
  importSummary: ImportSummary | null;
  isLoading: boolean;
  error: string;
  persistenceEnabled?: boolean;
}

export const ExcelUploadModal: React.FC<ExcelUploadModalProps> = ({
  isOpen,
  onClose,
  onFileSelected,
  importSummary,
  isLoading,
  error,
  persistenceEnabled = true,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  if (!isOpen) return null;

  const handleFiles = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    await onFileSelected(file);
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Upload MIS Excel">
      <div className="modal-card modal-lg">
        <div className="modal-header">
          <div className="modal-title-group">
            <FileSpreadsheet size={20} />
            <h2>Upload Insurance MIS Workbook</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close modal">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <ErrorBanner message={error} />

          <div
            className={`dropzone ${isDragging ? 'dropzone-active' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              void handleFiles(e.dataTransfer.files);
            }}
          >
            <Upload size={30} />
            <p className="dropzone-title">
              {isLoading ? 'Processing Excel workbook...' : 'Drag & drop your .xlsx or .xls file here'}
            </p>
            <p className="dropzone-sub">
              Expected sheet: <strong>MIS Report</strong> (35 standard columns). The workbook is
              {persistenceEnabled
                ? " validated in your browser and saved to this portal's SQLite database."
                : ' validated and processed locally in your browser; it is not uploaded.'}
            </p>
            <input
              ref={inputRef}
              type="file"
              accept=".xlsx,.xls"
              hidden
              onChange={(e) => void handleFiles(e.target.files)}
            />
            <button
              type="button"
              className="btn btn-primary"
              disabled={isLoading}
              onClick={() => inputRef.current?.click()}
            >
              {isLoading ? 'Parsing Workbook...' : 'Select Excel File'}
            </button>
          </div>

          {importSummary && (
            <div className="import-summary-box">
              <div className="import-status-row">
                <CheckCircle2 size={18} className="text-emerald" />
                <span>
                  {persistenceEnabled ? 'Saved' : 'Processed'}{' '}
                  <strong>{importSummary.fileName}</strong>
                  {persistenceEnabled ? ' to SQLite' : ' locally'} (Sheet:{' '}
                  <code>{importSummary.sheetName}</code>) at {importSummary.importedAt}
                </span>
              </div>

              {importSummary.insertedRecordCount !== undefined && (
                <p className="muted-text">
                  {importSummary.insertedRecordCount} new policies,{' '}
                  {importSummary.updatedRecordCount ?? 0} updated, and{' '}
                  {importSummary.duplicateRecordCount ?? 0} repeated policy rows deduplicated.
                </p>
              )}

              <div className="import-stats-grid">
                <div>
                  <span className="stat-label">Raw Rows</span>
                  <strong>{importSummary.totalRawRows}</strong>
                </div>
                <div>
                  <span className="stat-label">Distinct Policies</span>
                  <strong>{importSummary.distinctPolicyCount}</strong>
                </div>
                <div>
                  <span className="stat-label">Grouped Customers</span>
                  <strong>{importSummary.distinctCustomerCount}</strong>
                </div>
                <div>
                  <span className="stat-label">Data Warnings</span>
                  <strong>{importSummary.issues.length}</strong>
                </div>
              </div>

              {importSummary.missingColumns.length > 0 && (
                <div className="warning-box">
                  <AlertTriangle size={16} />
                  <span>
                    Missing expected columns: {importSummary.missingColumns.join(', ')}
                  </span>
                </div>
              )}

              {importSummary.previewRows.length > 0 && (
                <div className="preview-section">
                  <h4>Workbook Preview (First {importSummary.previewRows.length} Rows)</h4>
                  <div className="table-scroll preview-table-wrap">
                    <table className="data-table compact">
                      <thead>
                        <tr>
                          <th>Row</th>
                          <th>Location</th>
                          <th>Customer ID</th>
                          <th>Insured Name</th>
                          <th>Insurance Company</th>
                          <th>Line of Business</th>
                          <th>Policy No</th>
                          <th>Net Premium</th>
                          <th>Payout Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {importSummary.previewRows.map((row) => (
                          <tr key={row.__rowNumber}>
                            <td>{row.__rowNumber}</td>
                            <td>{String(row['Location'] ?? '')}</td>
                            <td>{String(row['Customer ID'] ?? '')}</td>
                            <td>{String(row['Insured Name'] ?? '')}</td>
                            <td>{String(row['Insurance Company'] ?? '')}</td>
                            <td>{String(row['Line of Business'] ?? '')}</td>
                            <td className="mono">{String(row['Policy No'] ?? '')}</td>
                            <td>{String(row['Net Premium'] ?? '')}</td>
                            <td>{String(row['Payout Amount'] ?? '')}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
