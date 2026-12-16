/**
 * Räkenskapsår och kvartal, inklusive brutna räkenskapsår.
 *
 * Regler (se CLAUDE.md):
 *  - Ett räkenskapsår namnges efter det kalenderår då det SLUTAR.
 *    Microsofts år som slutar 2025-06-30 är räkenskapsår 2025.
 *  - Ett periodslut under de första 7 dagarna i en månad räknas till
 *    föregående månad (52/53-veckorsår, t.ex. 2025-01-03 => december 2024).
 *  - Kvartal räknas från räkenskapsårets start: Q4 slutar i bokslutsmånaden.
 */

export type FiscalPeriod = { fiscalYear: number; fiscalQuarter: number };

/** År och månad (1–12) för ett periodslut, justerat för 52/53-veckorsår. */
export function effectiveYearMonth(periodEnd: string): { year: number; month: number } {
  const [y, m, d] = parseIsoDate(periodEnd);
  if (d <= 7) {
    return m === 1 ? { year: y - 1, month: 12 } : { year: y, month: m - 1 };
  }
  return { year: y, month: m };
}

/**
 * Räknar ut räkenskapsår och kvartal för ett periodslut givet
 * bokslutsmånaden (1–12). Kvartalet blir 1–4; för ett helårsslut 4.
 */
export function deriveFiscalPeriod(periodEnd: string, fyEndMonth: number): FiscalPeriod {
  if (!Number.isInteger(fyEndMonth) || fyEndMonth < 1 || fyEndMonth > 12) {
    throw new RangeError(`Ogiltig bokslutsmånad: ${fyEndMonth}`);
  }
  const { year, month } = effectiveYearMonth(periodEnd);
  // Månader kvar till bokslutet (0–11).
  const monthsToFyEnd = (fyEndMonth - month + 12) % 12;
  const fiscalYear = month <= fyEndMonth ? year : year + 1;
  const fiscalQuarter = 4 - Math.floor(monthsToFyEnd / 3);
  return { fiscalYear, fiscalQuarter: Math.max(1, fiscalQuarter) };
}

/** Bokslutsmånaden som den vanligaste månaden bland årsbokslut. */
export function inferFyEndMonth(annualPeriodEnds: string[]): number | null {
  if (annualPeriodEnds.length === 0) return null;
  const counts = new Map<number, number>();
  for (const p of annualPeriodEnds) {
    const { month } = effectiveYearMonth(p);
    counts.set(month, (counts.get(month) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0][0];
}

/**
 * Etikett för räkenskapsåret: "2025" när året följer kalenderåret,
 * annars "2024/25" (brutet räkenskapsår som slutar 2025).
 */
export function fiscalYearLabel(fiscalYear: number, fyEndMonth: number | null): string {
  if (fyEndMonth === null || fyEndMonth === 12) return String(fiscalYear);
  return `${fiscalYear - 1}/${String(fiscalYear % 100).padStart(2, "0")}`;
}

export function fiscalQuarterLabel(
  fiscalYear: number,
  fiscalQuarter: number,
  fyEndMonth: number | null,
): string {
  return `Q${fiscalQuarter} ${fiscalYearLabel(fiscalYear, fyEndMonth)}`;
}

/** Första och sista dag (ÅÅÅÅ-MM-DD) i ett räkenskapsår, för förklarande text. */
export function fiscalYearRange(fiscalYear: number, fyEndMonth: number): { start: string; end: string } {
  const endYear = fiscalYear;
  const startMonth = (fyEndMonth % 12) + 1;
  const startYear = fyEndMonth === 12 ? endYear : endYear - 1;
  const lastDay = new Date(Date.UTC(endYear, fyEndMonth, 0)).getUTCDate();
  return {
    start: `${startYear}-${pad(startMonth)}-01`,
    end: `${endYear}-${pad(fyEndMonth)}-${pad(lastDay)}`,
  };
}

export function parseIsoDate(s: string): [number, number, number] {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (!m) throw new RangeError(`Ogiltigt datum: ${s}`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

function pad(n: number) {
  return String(n).padStart(2, "0");
}
