import type { ModuleId } from '../types/mis';

export interface ModuleRegistryItem {
  id: ModuleId;
  label: string;
  shortLabel: string;
  description: string;
  badge?: string;
}

/**
 * Central feature & navigation registry.
 * New modules can be appended independently without modifying existing features.
 */
export const MODULE_REGISTRY: ModuleRegistryItem[] = [
  {
    id: 'dashboard',
    label: 'Dashboard Overview',
    shortLabel: 'Overview',
    description: 'Executive KPIs, upload status, and recent MIS policy activity.',
  },
  {
    id: 'commission',
    label: 'Commission Report',
    shortLabel: 'Commission',
    description: 'Company-wise payout, POSP separation, premiums, and Excel export.',
  },
  {
    id: 'performance',
    label: 'Performance Report',
    shortLabel: 'Performance',
    description: 'Insurer vs. sector rankings, interactive charts, and Excel export.',
  },
  {
    id: 'customers',
    label: 'Customer Policy Report',
    shortLabel: 'Customers',
    description: 'Safe customer grouping (including ID 0) and full policy histories.',
  },
];
