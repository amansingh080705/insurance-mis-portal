/**
 * Normalization helpers tailored to Insurance MIS workbooks.
 * Preserves original raw values alongside standardized canonical representations.
 */

export function cleanText(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/\u00A0/g, ' ')
    .replace(/[\r\n]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Removes '49' placeholder ONLY on optional/non-financial auxiliary fields.
 */
export function cleanOptionalPlaceholder49(value: unknown): string {
  const text = cleanText(value);
  if (text === '49') return '';
  return text;
}

export function cleanIdentifierText(value: unknown): string {
  const text = cleanText(value);
  if (!text) return '';
  // Remove stray leading apostrophe sometimes used in Excel text cells
  return text.replace(/^'+|'+$/g, '').trim();
}

export function normalizePolicyNo(rawPolicyNo: string): {
  cleaned: string;
  normalized: string;
  isValid: boolean;
} {
  const cleaned = cleanIdentifierText(rawPolicyNo)
    .replace(/^[.,;\s]+|[.,;\s]+$/g, '')
    .trim();

  if (
    !cleaned ||
    cleaned === '49' ||
    cleaned === '-' ||
    cleaned.toUpperCase() === 'NA' ||
    cleaned.toUpperCase() === 'N/A'
  ) {
    return { cleaned, normalized: '', isValid: false };
  }

  // Normalize internal spaces and casing ONLY for distinct matching key,
  // while keeping `cleaned` / `rawPolicyNo` intact for display & export.
  const normalized = cleaned.replace(/\s+/g, '').toUpperCase();
  return { cleaned, normalized, isValid: normalized.length > 0 };
}

const KNOWN_COMPANY_SUFFIXES: Array<[RegExp, string]> = [
  [/^TATA AIG GENERAL INSURANCE CO\.?\s*LTD\.?$/i, 'TATA AIG General Insurance Co. Ltd.'],
  [/^ICICI LOMBARD GENERAL INSURANCE CO\.?\s*LTD\.?$/i, 'ICICI Lombard General Insurance Co. Ltd.'],
  [/^GO DIGIT GENERAL INSURANCE LIMITED$/i, 'Go Digit General Insurance Limited'],
  [/^LIBERTY GENERAL INSURANCE LIMITED$/i, 'Liberty General Insurance Limited'],
  [/^SBI GENERAL INSURANCE COMPANY LIMITED$/i, 'SBI General Insurance Company Limited'],
  [
    /^HDFC ERGO GENERAL INSURANCE CO\.?\s*LTD\.?\s*\(IRDA REG\.?\s*NO\.?\s*125\)$/i,
    'HDFC ERGO General Insurance Co. Ltd. (IRDA Reg.No.125)',
  ],
  [/^HDFC ERGO GENERAL INSURANCE CO\.?\s*LTD\.?$/i, 'HDFC ERGO General Insurance Co. Ltd.'],
  [
    /^FUTURE GENERALI INDIA INSURANCE COMPANY LIMITED$/i,
    'Future Generali India Insurance Company Limited',
  ],
  [/^BAJAJ ALLIANZ GENERAL INSURANCE CO\.?\s*LTD\.?$/i, 'Bajaj Allianz General Insurance Co. Ltd.'],
  [/^ZUNO GENERAL INSURANCE LIMITED$/i, 'Zuno General Insurance Limited'],
  [/^INDUSIND GENERAL INSURANCE COMPANY LIMITED$/i, 'IndusInd General Insurance Company Limited'],
  [
    /^ROYAL SUNDARAM ALLIANCE INSURANCE CO\.?\s*LTD\.?$/i,
    'Royal Sundaram Alliance Insurance Co. Ltd.',
  ],
  [/^SHRIRAM GENERAL INSURANCE COMPANY LIMITED$/i, 'Shriram General Insurance Company Limited'],
  [
    /^ZURICH KOTAK GENERAL INSURANCE COMPANY \(INDIA\) LIMITED$/i,
    'Zurich Kotak General Insurance Company (India) Limited',
  ],
  [/^UNIVERSAL SOMPO GENERAL INSURANCE CO\.?\s*LTD\.?$/i, 'Universal Sompo General Insurance Co. Ltd.'],
  [
    /^CHOLAMANDALAM MS GENERAL INSURANCE CO\.?\s*LTD\.?$/i,
    'Cholamandalam MS General Insurance Co. Ltd.',
  ],
];

const ACRONYMS = new Set([
  'TATA',
  'AIG',
  'ICICI',
  'SBI',
  'HDFC',
  'ERGO',
  'MS',
  'IRDA',
  'GO',
  'CO',
]);

export function normalizeInsuranceCompany(raw: unknown): string {
  const cleaned = cleanText(raw);
  if (!cleaned || cleaned === '49') return 'Unspecified Insurer';

  const compact = cleaned.replace(/\s*\.\s*/g, '.').replace(/\s+/g, ' ');
  for (const [pattern, canonical] of KNOWN_COMPANY_SUFFIXES) {
    if (pattern.test(compact)) return canonical;
  }

  // Generic smart-title-case fallback for future insurers
  return compact
    .split(' ')
    .map((word) => {
      const upper = word.toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (ACRONYMS.has(upper)) return word.toUpperCase();
      if (/^CO\.?LTD\.?$/i.test(word)) return 'Co. Ltd.';
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(' ');
}

export function normalizeSector(raw: unknown): string {
  const cleaned = cleanText(raw);
  if (!cleaned || cleaned === '49') return 'Unspecified';
  const lower = cleaned.toLowerCase();
  if (lower === 'motor') return 'Motor';
  if (lower === 'health') return 'Health';
  if (lower === 'fire') return 'Fire';
  if (lower === 'miscellaneous' || lower === 'misc') return 'Miscellaneous';
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1).toLowerCase();
}

export function normalizeTaskType(raw: unknown): string {
  const cleaned = cleanText(raw);
  if (!cleaned || cleaned === '49') return 'Unspecified';
  if (cleaned.toLowerCase() === 'rollover') return 'Rollover';
  if (cleaned.toLowerCase() === 'renewal') return 'Renewal';
  if (cleaned.toLowerCase() === 'new') return 'New';
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1).toLowerCase();
}

export function normalizeInsuredName(raw: unknown): {
  display: string;
  normalized: string;
} {
  const display = cleanText(raw);
  if (!display || display === '49') {
    return { display: 'Unknown Customer', normalized: '' };
  }
  const normalized = display
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return { display, normalized };
}

export function normalizeMobile(raw: unknown): string {
  const cleaned = cleanOptionalPlaceholder49(raw);
  if (!cleaned) return '';
  const digits = cleaned.replace(/\D/g, '');
  if (digits === '49' || digits.length < 7) return '';
  // Normalize 10-digit Indian mobile numbers if prefixed with 91 or 0
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return digits;
}

export function normalizeEmail(raw: unknown): string {
  const cleaned = cleanOptionalPlaceholder49(raw).toLowerCase();
  if (!cleaned || cleaned === '49' || !cleaned.includes('@')) return '';
  return cleaned;
}

export function parseNumberSafe(value: unknown, defaultVal = 0): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : defaultVal;
  const text = cleanText(value).replace(/,/g, '').replace(/%/g, '');
  if (!text) return defaultVal;
  const parsed = Number(text);
  return Number.isFinite(parsed) ? parsed : defaultVal;
}

export function parseOptionalNumber(
  value: unknown,
  treat49AsNull = false
): number | null {
  const text = cleanText(value).replace(/,/g, '');
  if (!text) return null;
  if (treat49AsNull && text === '49') return null;
  const parsed = Number(text);
  return Number.isFinite(parsed) ? parsed : null;
}

export function parseDateDDMMYYYY(raw: unknown): {
  display: string;
  iso: string | null;
} {
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    const d = String(raw.getDate()).padStart(2, '0');
    const m = String(raw.getMonth() + 1).padStart(2, '0');
    const y = raw.getFullYear();
    return { display: `${d}-${m}-${y}`, iso: `${y}-${m}-${d}` };
  }

  const text = cleanText(raw);
  if (!text || text === '49') return { display: '', iso: null };

  // Match DD-MM-YYYY or DD/MM/YYYY with optional time
  const ddmmyyyy = text.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?:\s+.*)?$/);
  if (ddmmyyyy) {
    const day = Number(ddmmyyyy[1]);
    const month = Number(ddmmyyyy[2]);
    const year = Number(ddmmyyyy[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      const dd = String(day).padStart(2, '0');
      const mm = String(month).padStart(2, '0');
      return { display: `${dd}-${mm}-${year}`, iso: `${year}-${mm}-${dd}` };
    }
  }

  // Match ISO YYYY-MM-DD
  const yyyymmdd = text.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:T.*|\s+.*)?$/);
  if (yyyymmdd) {
    const year = Number(yyyymmdd[1]);
    const month = Number(yyyymmdd[2]);
    const day = Number(yyyymmdd[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      const dd = String(day).padStart(2, '0');
      const mm = String(month).padStart(2, '0');
      return { display: `${dd}-${mm}-${year}`, iso: `${year}-${mm}-${dd}` };
    }
  }

  return { display: text, iso: null };
}

/**
 * Customer grouping rule:
 * - Valid non-zero Customer ID => grouped by `id:<customerId>`
 * - Missing or '0' Customer ID => grouped by normalized Insured Name + Mobile;
 *   if Mobile is missing, fallback to normalized Insured Name + Email;
 *   if both Mobile and Email are missing, keep isolated per row (`row:<rowNumber>`).
 */
export function buildCustomerGroupKey(params: {
  customerId: string;
  normalizedName: string;
  mobile: string;
  email: string;
  rowNumber: number;
}): { groupKey: string; isZeroCustomerId: boolean } {
  const cleanId = params.customerId.trim();
  const isZero = !cleanId || cleanId === '0' || cleanId === '49';

  if (!isZero) {
    return { groupKey: `id:${cleanId}`, isZeroCustomerId: false };
  }

  if (params.normalizedName && params.mobile) {
    return {
      groupKey: `nm:${params.normalizedName}|${params.mobile}`,
      isZeroCustomerId: true,
    };
  }

  if (params.normalizedName && params.email) {
    return {
      groupKey: `ne:${params.normalizedName}|${params.email}`,
      isZeroCustomerId: true,
    };
  }

  return {
    groupKey: `row:${params.rowNumber}`,
    isZeroCustomerId: true,
  };
}
