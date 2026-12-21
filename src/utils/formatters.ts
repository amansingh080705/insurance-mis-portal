import type { CurrencyConfig } from '../types/mis';

export function formatCurrency(amount: number, currency: CurrencyConfig): string {
  const converted = amount * currency.rateFromINR;
  return new Intl.NumberFormat(currency.locale, {
    style: 'currency',
    currency: currency.code,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(converted) ? converted : 0);
}

export function formatCompactCurrency(amount: number, currency: CurrencyConfig): string {
  const converted = amount * currency.rateFromINR;
  if (!Number.isFinite(converted)) return `${currency.symbol}0`;
  return `${currency.symbol}${new Intl.NumberFormat(currency.locale, {
    notation: 'compact',
    maximumFractionDigits: 2,
  }).format(converted)}`;
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-IN').format(Number.isFinite(value) ? value : 0);
}

export function formatPercent(value: number): string {
  return `${(Number.isFinite(value) ? value : 0).toFixed(2)}%`;
}

export function getTodayStamp(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function sanitizeFilenamePart(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'All';
}
