import React from 'react';

interface KpiCardProps {
  label: string;
  value: string;
  subtitle?: string;
  accent?: 'blue' | 'emerald' | 'amber' | 'violet' | 'slate';
  icon?: React.ReactNode;
}

export const KpiCard: React.FC<KpiCardProps> = ({
  label,
  value,
  subtitle,
  accent = 'blue',
  icon,
}) => {
  return (
    <div className={`kpi-card kpi-accent-${accent}`}>
      <div className="kpi-card-header">
        <span className="kpi-label">{label}</span>
        {icon && <span className="kpi-icon">{icon}</span>}
      </div>
      <div className="kpi-value">{value}</div>
      {subtitle && <div className="kpi-subtitle">{subtitle}</div>}
    </div>
  );
};
