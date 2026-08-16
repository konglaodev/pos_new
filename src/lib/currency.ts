/**
 * Display currency. Amounts are always stored as plain numbers — choosing a
 * currency only changes how they are written, never what they are worth, so
 * there is no conversion anywhere and no rate to keep up to date.
 *
 * Importable from client components: no server-only code here.
 */

export const CURRENCY_CODES = ["LAK", "THB", "USD", "CNY", "VND"] as const;
export type CurrencyCode = (typeof CURRENCY_CODES)[number];

export type CurrencyDef = {
  code: CurrencyCode;
  symbol: string;
  /** Digits shown after the decimal point. */
  decimals: number;
  position: "before" | "after";
  /** Lao name, for the settings picker. */
  label: string;
};

export const CURRENCIES: Record<CurrencyCode, CurrencyDef> = {
  LAK: { code: "LAK", symbol: "₭", decimals: 0, position: "after", label: "ກີບ ລາວ" },
  THB: { code: "THB", symbol: "฿", decimals: 2, position: "before", label: "ບາດ ໄທ" },
  USD: { code: "USD", symbol: "$", decimals: 2, position: "before", label: "ໂດລາ ສະຫະລັດ" },
  CNY: { code: "CNY", symbol: "¥", decimals: 2, position: "before", label: "ຢວນ ຈີນ" },
  VND: { code: "VND", symbol: "₫", decimals: 0, position: "after", label: "ດົງ ຫວຽດນາມ" },
};

export const DEFAULT_CURRENCY: CurrencyCode = "LAK";

export function isCurrencyCode(value: unknown): value is CurrencyCode {
  return typeof value === "string" && (CURRENCY_CODES as readonly string[]).includes(value);
}

export function currencyOf(code: string | null | undefined): CurrencyDef {
  return CURRENCIES[isCurrencyCode(code) ? code : DEFAULT_CURRENCY];
}

// Intl formatters are expensive to build, so keep one per decimal setting.
const formatters = new Map<number, Intl.NumberFormat>();

function formatterFor(decimals: number): Intl.NumberFormat {
  let f = formatters.get(decimals);
  if (!f) {
    f = new Intl.NumberFormat("en-US", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    formatters.set(decimals, f);
  }
  return f;
}

/** Number only, no symbol — for table columns that already have a header. */
export function formatNumber(code: string | null | undefined, value: number | null | undefined) {
  const currency = currencyOf(code);
  return formatterFor(currency.decimals).format(value ?? 0);
}

/** Number with the currency mark in the right place for that currency. */
export function formatMoney(code: string | null | undefined, value: number | null | undefined) {
  const currency = currencyOf(code);
  const text = formatterFor(currency.decimals).format(value ?? 0);
  return currency.position === "before"
    ? `${currency.symbol}${text}`
    : `${text} ${currency.symbol}`;
}

/**
 * Step sizes for the quick-cash buttons. A note worth 100,000 kip and a note
 * worth 100 baht are very different, so the ladder has to follow the currency.
 */
export function cashSteps(code: string | null | undefined): number[] {
  const currency = currencyOf(code);
  if (currency.decimals === 0) return [1000, 5000, 10000, 20000, 50000, 100000];
  return [1, 5, 10, 20, 50, 100];
}
