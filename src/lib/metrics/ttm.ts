import type { StatementData, StatementPeriod } from "@/lib/data/types";

/**
 * TTM (rullande tolv månader).
 *
 *  - Flödesposter (resultat- och kassaflödesanalys): summan av de fyra
 *    senaste kvartalen, men bara om de är fyra på varandra följande kvartal
 *    (periodsluten ligger 80–100 dagar isär). Annars null.
 *  - Balansposter: senaste kvartalets värde (en balansräkning är en
 *    ögonblicksbild).
 *  - En post blir null i TTM om något av de fyra kvartalen saknar värdet.
 */

const DAY = 86_400_000;

export function areConsecutiveQuarters(periodEndsNewestFirst: string[]): boolean {
  for (let i = 0; i < periodEndsNewestFirst.length - 1; i++) {
    const gap = (Date.parse(periodEndsNewestFirst[i]) - Date.parse(periodEndsNewestFirst[i + 1])) / DAY;
    if (gap < 80 || gap > 100) return false;
  }
  return true;
}

export type TtmResult<K extends string> = {
  data: StatementData<K>;
  /** Kvartalen som ingår, nyast först. */
  periods: StatementPeriod<K>[];
  periodEnd: string;
};

/** Summerar de fyra senaste kvartalen för flödesposter. */
export function ttmFlow<K extends string>(quarters: StatementPeriod<K>[], keys: readonly K[]): TtmResult<K> | null {
  const q = quarters
    .filter((p) => p.periodType === "quarterly")
    .sort((a, b) => b.periodEnd.localeCompare(a.periodEnd))
    .slice(0, 4);
  if (q.length < 4 || !areConsecutiveQuarters(q.map((p) => p.periodEnd))) return null;

  const data: StatementData<K> = {};
  for (const k of keys) {
    const vals = q.map((p) => p.data[k]);
    data[k] = vals.every((x): x is number => typeof x === "number" && Number.isFinite(x))
      ? vals.reduce((s, x) => s + x, 0)
      : null;
  }
  return { data, periods: q, periodEnd: q[0].periodEnd };
}

/** Senaste kvartalets balansräkning. */
export function ttmBalance<K extends string>(quarters: StatementPeriod<K>[]): TtmResult<K> | null {
  const latest = quarters
    .filter((p) => p.periodType === "quarterly")
    .sort((a, b) => b.periodEnd.localeCompare(a.periodEnd))[0];
  return latest ? { data: { ...latest.data }, periods: [latest], periodEnd: latest.periodEnd } : null;
}
