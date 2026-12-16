/**
 * Svenska tal- och datumformat.
 *
 *  - Tusentalsavgränsare: hårt mellanslag (U+00A0), så att tal inte bryts.
 *  - Decimaltecken: komma.
 *  - Minustecken: vanligt bindestreck "-" (inte U+2212), så att kopiering
 *    till Excel ger ett tal.
 *  - Saknat värde: tankstreck "–".
 *  - Datum: ÅÅÅÅ-MM-DD.
 */

export const NBSP = " ";
export const MISSING = "–";

const nfCache = new Map<string, Intl.NumberFormat>();

function nf(min: number, max: number, style: "decimal" | "percent" = "decimal") {
  const key = `${style}:${min}:${max}`;
  let f = nfCache.get(key);
  if (!f) {
    f = new Intl.NumberFormat("sv-SE", {
      style,
      minimumFractionDigits: min,
      maximumFractionDigits: max,
      useGrouping: true,
    });
    nfCache.set(key, f);
  }
  return f;
}

function clean(s: string) {
  // Intl använder U+2212 som minus och ibland smalt mellanslag (U+202F).
  return s.replace(/−/g, "-").replace(/[   ]/g, NBSP);
}

export function isNum(v: number | null | undefined): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

/** 1234.5 => "1 234,5" (med decimals = 1). */
export function formatNumber(v: number | null | undefined, decimals = 0): string {
  if (!isNum(v)) return MISSING;
  const out = clean(nf(decimals, decimals).format(v));
  return out === `-${zero(decimals)}` ? zero(decimals) : out;
}

function zero(decimals: number) {
  return decimals > 0 ? `0,${"0".repeat(decimals)}` : "0";
}

/** 0.1234 => "12,3 %". */
export function formatPercent(v: number | null | undefined, decimals = 1): string {
  if (!isNum(v)) return MISSING;
  return formatNumber(v * 100, decimals) + `${NBSP}%`;
}

/** Multipel: 15.234 => "15,2x". */
export function formatMultiple(v: number | null | undefined, decimals = 1): string {
  if (!isNum(v)) return MISSING;
  return `${formatNumber(v, decimals)}x`;
}

export type Scale = "units" | "thousands" | "millions" | "billions";
const SCALE_DIVISOR: Record<Scale, number> = { units: 1, thousands: 1e3, millions: 1e6, billions: 1e9 };

/** Belopp i vald skala, t.ex. rapporttabeller i miljoner: 1 234 567 890 => "1 234,6". */
export function formatScaled(v: number | null | undefined, scale: Scale, decimals = 1): string {
  if (!isNum(v)) return MISSING;
  return formatNumber(v / SCALE_DIVISOR[scale], decimals);
}

/** Väljer skala automatiskt för stora belopp i toppanelen: "12,3 md", "456 mn". */
export function formatCompact(v: number | null | undefined, currency?: string): string {
  if (!isNum(v)) return MISSING;
  const a = Math.abs(v);
  let s: string;
  if (a >= 1e12) s = `${formatNumber(v / 1e12, 2)}${NBSP}bn`;
  else if (a >= 1e9) s = `${formatNumber(v / 1e9, a >= 1e11 ? 0 : 1)}${NBSP}md`;
  else if (a >= 1e6) s = `${formatNumber(v / 1e6, a >= 1e8 ? 0 : 1)}${NBSP}mn`;
  else s = formatNumber(v, 0);
  return currency ? `${s}${NBSP}${currency}` : s;
}

/** Kurs med två decimaler: 1234.5 => "1 234,50". */
export function formatPrice(v: number | null | undefined, currency?: string): string {
  if (!isNum(v)) return MISSING;
  const s = formatNumber(v, 2);
  return currency ? `${s}${NBSP}${currency}` : s;
}

/** Förändring med tecken: 0.0123 => "+1,2 %". */
export function formatSignedPercent(v: number | null | undefined, decimals = 1): string {
  if (!isNum(v)) return MISSING;
  const s = formatPercent(v, decimals);
  return v > 0 && s !== formatPercent(0, decimals) ? `+${s}` : s;
}

/** Sant om värdet ska visas i rött. */
export function isNegative(v: number | null | undefined): boolean {
  return isNum(v) && v < 0;
}

// ---------------------------------------------------------------------------
// Datum
// ---------------------------------------------------------------------------

const dateFmt = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Stockholm",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const dateTimeFmt = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Stockholm",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

/**
 * ÅÅÅÅ-MM-DD. Rena datumsträngar ("2025-06-30") returneras oförändrade så
 * att de aldrig förskjuts av tidszoner. Tidpunkter visas i svensk tid.
 */
export function formatDate(v: string | Date | null | undefined): string {
  if (!v) return MISSING;
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  const d = typeof v === "string" ? new Date(v) : v;
  if (Number.isNaN(d.getTime())) return MISSING;
  return dateFmt.format(d);
}

/** ÅÅÅÅ-MM-DD TT:MM i svensk tid. */
export function formatDateTime(v: string | Date | null | undefined): string {
  if (!v) return MISSING;
  const d = typeof v === "string" ? new Date(v) : v;
  if (Number.isNaN(d.getTime())) return MISSING;
  return dateTimeFmt.format(d).replace(",", "");
}
