import { deriveFiscalPeriod, inferFyEndMonth } from "./fiscal";
import type { AccountingStandard, PeriodType, StatementPeriod } from "./types";

/** Länder där börsnoterade koncerner rapporterar enligt IFRS (EU/EES + Storbritannien). */
const IFRS_COUNTRIES = new Set([
  "AT", "BE", "BG", "CY", "CZ", "DE", "DK", "EE", "ES", "FI", "FR", "GR", "HR", "HU",
  "IE", "IS", "IT", "LI", "LT", "LU", "LV", "MT", "NL", "NO", "PL", "PT", "RO", "SE",
  "SI", "SK", "GB",
]);

/**
 * Härleder redovisningsstandard från bolagets hemland när källan inte anger
 * den. Amerikanska bolag => US GAAP, EU/EES/UK => IFRS, övriga => okänd.
 */
export function inferAccountingStandard(countryIso2: string | null): AccountingStandard {
  if (!countryIso2) return "UNKNOWN";
  const c = countryIso2.toUpperCase();
  if (c === "US") return "US_GAAP";
  if (IFRS_COUNTRIES.has(c)) return "IFRS";
  return "UNKNOWN";
}

const COUNTRY_NAME_TO_ISO: Record<string, string> = {
  sweden: "SE", france: "FR", germany: "DE", usa: "US", "united states": "US",
  "united states of america": "US", netherlands: "NL", "united kingdom": "GB",
  finland: "FI", denmark: "DK", norway: "NO", switzerland: "CH", ireland: "IE",
  luxembourg: "LU", belgium: "BE", spain: "ES", italy: "IT", austria: "AT",
};

export function countryToIso2(country: string | null): string | null {
  if (!country) return null;
  const t = country.trim();
  if (/^[A-Za-z]{2}$/.test(t)) return t.toUpperCase();
  return COUNTRY_NAME_TO_ISO[t.toLowerCase()] ?? null;
}

const MONTHS: Record<string, number> = {
  january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7,
  august: 8, september: 9, october: 10, november: 11, december: 12,
};

export function monthNameToNumber(name: string | null): number | null {
  if (!name) return null;
  return MONTHS[name.trim().toLowerCase()] ?? null;
}

export type RawPeriod<K extends string> = {
  periodEnd: string;
  filingDate: string | null;
  currency: string | null;
  data: Partial<Record<K, number | null>>;
};

/**
 * Sätter räkenskapsår/kvartal på rå perioder och sorterar nyast först.
 * Perioder utan några värden tas bort.
 */
export function toStatementPeriods<K extends string>(
  raw: RawPeriod<K>[],
  periodType: PeriodType,
  fyEndMonth: number,
  fallbackCurrency: string,
): StatementPeriod<K>[] {
  return raw
    .filter((r) => Object.values(r.data).some((v) => v !== null && v !== undefined))
    .map((r) => {
      const { fiscalYear, fiscalQuarter } = deriveFiscalPeriod(r.periodEnd, fyEndMonth);
      return {
        periodType,
        periodEnd: r.periodEnd.slice(0, 10),
        fiscalYear,
        fiscalQuarter: periodType === "annual" ? null : fiscalQuarter,
        filingDate: r.filingDate,
        currency: r.currency ?? fallbackCurrency,
        data: r.data,
      };
    })
    .sort((a, b) => b.periodEnd.localeCompare(a.periodEnd));
}

/** Bokslutsmånad: källans uppgift om den finns, annars härledd ur årsboksluten. */
export function resolveFyEndMonth(stated: number | null, annualPeriodEnds: string[]): number {
  return inferFyEndMonth(annualPeriodEnds) ?? stated ?? 12;
}
