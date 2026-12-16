import { describe, expect, it } from "vitest";
import type { StatementPeriod } from "@/lib/data/types";
import {
  debtBreakdown,
  enterpriseValue,
  freeCashFlow,
  freeCashFlowAfterLeases,
  marketCap,
  multiple,
  netDebt,
  netDebtToEbitda,
  ratio,
  sumKnown,
  yieldOf,
} from "./core";
import { areConsecutiveQuarters, ttmBalance, ttmFlow } from "./ttm";

describe("grundfunktioner", () => {
  it("ratio", () => {
    expect(ratio(10, 4)).toBe(2.5);
    expect(ratio(10, 0)).toBeNull();
    expect(ratio(null, 4)).toBeNull();
    expect(ratio(-10, 4)).toBe(-2.5);
  });
  it("multiple är null vid negativ eller noll nämnare", () => {
    expect(multiple(100, 5)).toBe(20);
    expect(multiple(100, -5)).toBeNull();
    expect(multiple(100, 0)).toBeNull();
    expect(multiple(undefined, 5)).toBeNull();
  });
  it("sumKnown", () => {
    expect(sumKnown(1, null, 2)).toBe(3);
    expect(sumKnown(null, undefined)).toBeNull();
  });
});

describe("fritt kassaflöde", () => {
  it("CFO minus capex, capex negativt som i rapporten", () => {
    expect(freeCashFlow(1000, -300)).toBe(700);
  });
  it("positivt capex tolkas också som utflöde", () => {
    expect(freeCashFlow(1000, 300)).toBe(700);
  });
  it("saknat capex räknas som 0, saknat CFO ger null", () => {
    expect(freeCashFlow(1000, null)).toBe(1000);
    expect(freeCashFlow(null, -300)).toBeNull();
  });
  it("efter leasingamorteringar", () => {
    expect(freeCashFlowAfterLeases(700, -120)).toBe(580);
    expect(freeCashFlowAfterLeases(700, 120)).toBe(580);
    expect(freeCashFlowAfterLeases(700, null)).toBeNull();
  });
});

describe("skuld, nettoskuld och EV", () => {
  it("skuld med leasing redovisad separat", () => {
    expect(
      debtBreakdown({ shortTermDebt: 100, longTermDebt: 900, leaseLiabilities: null, currentLeaseLiabilities: 20, nonCurrentLeaseLiabilities: 80 }),
    ).toEqual({ financialDebt: 1000, leaseLiabilities: 100, totalDebt: 1100 });
  });
  it("total leasingskuld används när uppdelning saknas", () => {
    expect(debtBreakdown({ shortTermDebt: null, longTermDebt: 500, leaseLiabilities: 50 })).toEqual({
      financialDebt: 500,
      leaseLiabilities: 50,
      totalDebt: 550,
    });
  });
  it("nettoskuld och nettokassa", () => {
    expect(netDebt(1100, 300)).toBe(800);
    expect(netDebt(100, 300)).toBe(-200);
    expect(netDebt(null, 300)).toBe(-300);
    expect(netDebt(null, null)).toBeNull();
  });
  it("EV = börsvärde + nettoskuld + minoritet + preferens", () => {
    expect(enterpriseValue({ marketCap: 10_000, netDebt: 800, minorityInterest: 50, preferredEquity: 0 })).toBe(10_850);
    expect(enterpriseValue({ marketCap: 10_000, netDebt: -200 })).toBe(9_800);
    expect(enterpriseValue({ marketCap: null, netDebt: 800 })).toBeNull();
  });
  it("börsvärde", () => {
    expect(marketCap(250, 1_000_000)).toBe(250_000_000);
    expect(marketCap(250, 0)).toBeNull();
  });
  it("nettoskuld/EBITDA", () => {
    expect(netDebtToEbitda(800, 400)).toBe(2);
    expect(netDebtToEbitda(-200, 400)).toBe(-0.5);
    expect(netDebtToEbitda(800, -10)).toBeNull();
  });
  it("avkastning (FCF yield)", () => {
    expect(yieldOf(500, 10_000)).toBe(0.05);
    expect(yieldOf(-500, 10_000)).toBe(-0.05);
    expect(yieldOf(500, 0)).toBeNull();
  });
});

const q = (periodEnd: string, revenue: number | null, cash = 0): StatementPeriod<"revenue" | "cash"> => ({
  periodType: "quarterly",
  periodEnd,
  fiscalYear: 2025,
  fiscalQuarter: 1,
  filingDate: null,
  currency: "SEK",
  data: { revenue, cash },
});

describe("TTM", () => {
  const quarters = [q("2025-09-30", 40, 9), q("2025-06-30", 30, 8), q("2025-03-31", 20, 7), q("2024-12-31", 10, 6), q("2024-09-30", 5, 5)];

  it("summerar de fyra senaste kvartalen oavsett ordning", () => {
    const r = ttmFlow([...quarters].reverse(), ["revenue"] as const);
    expect(r?.data.revenue).toBe(100);
    expect(r?.periodEnd).toBe("2025-09-30");
    expect(r?.periods.map((p) => p.periodEnd)).toEqual(["2025-09-30", "2025-06-30", "2025-03-31", "2024-12-31"]);
  });
  it("null om ett kvartal saknar värdet", () => {
    const r = ttmFlow([q("2025-09-30", 40), q("2025-06-30", null), q("2025-03-31", 20), q("2024-12-31", 10)], ["revenue"] as const);
    expect(r?.data.revenue).toBeNull();
  });
  it("null om kvartalen inte följer på varandra", () => {
    expect(ttmFlow([q("2025-09-30", 1), q("2025-06-30", 1), q("2024-12-31", 1), q("2024-09-30", 1)], ["revenue"] as const)).toBeNull();
  });
  it("null med färre än fyra kvartal", () => {
    expect(ttmFlow(quarters.slice(0, 3), ["revenue"] as const)).toBeNull();
  });
  it("balansposter tas från senaste kvartalet", () => {
    expect(ttmBalance(quarters)?.data.cash).toBe(9);
  });
  it("52/53-veckorskvartal räknas som på varandra följande", () => {
    expect(areConsecutiveQuarters(["2025-09-27", "2025-06-28", "2025-03-29", "2024-12-28"])).toBe(true);
  });
});
