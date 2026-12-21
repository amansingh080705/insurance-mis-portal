import React from 'react';
import { FileSpreadsheet, Upload } from 'lucide-react';

interface EmptyStateProps {
  title: string;
  description: string;
  onUploadClick?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  onUploadClick,
}) => {
  return (
    <div className="empty-state">
      <div className="empty-state-icon">
        <FileSpreadsheet size={36} />
      </div>
      <h3>{title}</h3>
      <p>{description}</p>
      {onUploadClick && (
        <button type="button" className="btn btn-primary" onClick={onUploadClick}>
          <Upload size={16} />
          <span>Upload MIS Excel Workbook</span>
        </button>
      )}
    </div>
  );
};
