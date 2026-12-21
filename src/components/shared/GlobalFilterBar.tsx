import React from 'react';
import { RotateCcw, Search } from 'lucide-react';
import type { GlobalFilters } from '../../types/mis';

interface GlobalFilterBarProps {
  filters: GlobalFilters;
  options: {
    locations: string[];
    insuranceCompanies: string[];
    sectors: string[];
    taskTypes: string[];
    bookingMonths: string[];
  };
  onChange: (next: GlobalFilters) => void;
  onReset: () => void;
}

export const GlobalFilterBar: React.FC<GlobalFilterBarProps> = ({
  filters,
  options,
  onChange,
  onReset,
}) => {
  const update = (patch: Partial<GlobalFilters>) => onChange({ ...filters, ...patch });

  return (
    <section className="filter-bar" aria-label="Global Filters">
      <div className="filter-search">
        <Search size={16} className="filter-search-icon" />
        <input
          type="text"
          placeholder="Search insured, policy no, mobile, email, insurer..."
          value={filters.search}
          onChange={(e) => update({ search: e.target.value })}
        />
      </div>

      <div className="filter-selects">
        <select
          aria-label="Filter by Location"
          value={filters.location}
          onChange={(e) => update({ location: e.target.value })}
        >
          <option value="ALL">All Locations</option>
          {options.locations.map((loc) => (
            <option key={loc} value={loc}>
              {loc}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by Insurance Company"
          value={filters.insuranceCompany}
          onChange={(e) => update({ insuranceCompany: e.target.value })}
        >
          <option value="ALL">All Insurers</option>
          {options.insuranceCompanies.map((comp) => (
            <option key={comp} value={comp}>
              {comp}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by Line of Business"
          value={filters.lineOfBusiness}
          onChange={(e) => update({ lineOfBusiness: e.target.value })}
        >
          <option value="ALL">All Sectors (LOB)</option>
          {options.sectors.map((sec) => (
            <option key={sec} value={sec}>
              {sec}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by Task Type"
          value={filters.taskType}
          onChange={(e) => update({ taskType: e.target.value })}
        >
          <option value="ALL">All Task Types</option>
          {options.taskTypes.map((tt) => (
            <option key={tt} value={tt}>
              {tt}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by Booking Month"
          value={filters.bookingMonth}
          onChange={(e) => update({ bookingMonth: e.target.value })}
        >
          <option value="ALL">All Booking Months</option>
          {options.bookingMonths.map((bm) => (
            <option key={bm} value={bm}>
              {bm}
            </option>
          ))}
        </select>

        <input
          type="date"
          aria-label="Inception Date From"
          value={filters.dateFrom}
          onChange={(e) => update({ dateFrom: e.target.value })}
          title="Inception Date From"
        />

        <input
          type="date"
          aria-label="Inception Date To"
          value={filters.dateTo}
          onChange={(e) => update({ dateTo: e.target.value })}
          title="Inception Date To"
        />

        <button type="button" className="btn btn-secondary btn-sm" onClick={onReset}>
          <RotateCcw size={14} />
          <span>Reset</span>
        </button>
      </div>
    </section>
  );
};
