/**
 * Amounts arrive as integer minor units. TZS, UGX and RWF are handled as zero-decimal
 * currencies by the gateway (whole shillings / francs), the others use two decimals.
 */
const EXPONENT: Record<string, number> = { TZS: 0, UGX: 0, RWF: 0, BIF: 0, KES: 2, USD: 2, EUR: 2 };

export function money(minor: number, currency = "TZS", opts: { compact?: boolean } = {}) {
  const exp = EXPONENT[currency] ?? 2;
  const value = minor / 10 ** exp;
  const num = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: opts.compact ? 0 : exp,
    maximumFractionDigits: opts.compact ? 1 : exp,
    notation: opts.compact ? "compact" : "standard",
  }).format(value);
  return `${currency} ${num}`;
}

export function number(n: number) {
  return new Intl.NumberFormat("en-US").format(n);
}

export function percent(x: number | null | undefined, digits = 1) {
  if (x === null || x === undefined) return "n/a";
  return `${(x * 100).toFixed(digits)}%`;
}

export function dateTime(v: string | number | undefined | null) {
  if (v === undefined || v === null) return "";
  const d = typeof v === "number" ? new Date(v * 1000) : new Date(v);
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(d);
}

export function shortDate(v: string) {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" }).format(new Date(v));
}

export function relative(v: string | number | undefined | null) {
  if (!v) return "Never";
  const d = typeof v === "number" ? v * 1000 : Date.parse(v);
  const s = Math.round((Date.now() - d) / 1000);
  if (s < 60) return "Just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}

export const METHOD_NAMES: Record<string, string> = {
  mpesa_tz: "M-Pesa",
  mixx_by_yas: "Mixx by Yas",
  airtel_money_tz: "Airtel Money",
  halopesa: "HaloPesa",
  tpesa: "T-Pesa",
  azampesa: "AzamPesa",
  card: "Card",
};

export function methodName(key?: string | null) {
  if (!key) return "Not chosen";
  return METHOD_NAMES[key] ?? key.replace(/_/g, " ");
}

export function maskPhone(p?: string | null) {
  if (!p) return "";
  return p.length > 8 ? `${p.slice(0, 7)} ••• ${p.slice(-3)}` : p;
}
