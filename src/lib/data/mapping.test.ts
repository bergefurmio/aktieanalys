import { describe, expect, it } from "vitest";
import * as eod from "./eodhd/mapping";
import * as fmp from "./fmp/mapping";
import { num, outflow } from "./http";
import { countryToIso2, inferAccountingStandard, resolveFyEndMonth, toStatementPeriods } from "./normalize";

describe("talparsning", () => {
  it("num hanterar strängar, null och 'None'", () => {
    expect(num("123.5")).toBe(123.5);
    expect(num(null)).toBeNull();
    expect(num("None")).toBeNull();
    expect(num("")).toBeNull();
    expect(num("abc")).toBeNull();
  });
  it("outflow gör alltid negativt", () => {
    expect(outflow("300")).toBe(-300);
    expect(outflow(-300)).toBe(-300);
    expect(outflow(null)).toBeNull();
  });
});

describe("redovisningsstandard", () => {
  it("härleds från land", () => {
    expect(inferAccountingStandard("SE")).toBe("IFRS");
    expect(inferAccountingStandard("US")).toBe("US_GAAP");
    expect(inferAccountingStandard("JP")).toBe("UNKNOWN");
    expect(inferAccountingStandard(null)).toBe("UNKNOWN");
  });
  it("landsnamn till ISO-kod", () => {
    expect(countryToIso2("Sweden")).toBe("SE");
    expect(countryToIso2("USA")).toBe("US");
    expect(countryToIso2("de")).toBe("DE");
  });
});

describe("EODHD-mappning", () => {
  it("resultaträkning: rörelseresultat från operatingIncome, kostnader positiva", () => {
    const m = eod.mapIncome({
      totalRevenue: "1000",
      costOfRevenue: "-600",
      operatingIncome: "200",
      ebit: "180",
      interestExpense: "-15",
      netIncome: "120",
      netIncomeApplicableToCommonShares: "118",
    });
    expect(m.revenue).toBe(1000);
    expect(m.costOfRevenue).toBe(600);
    expect(m.ebit).toBe(200);
    expect(m.interestExpense).toBe(15);
    expect(m.netIncomeToParent).toBe(118);
  });
  it("kassaflöde: capex och utdelningar blir negativa", () => {
    const m = eod.mapCashflow({
      totalCashFromOperatingActivities: "500",
      capitalExpenditures: "120",
      dividendsPaid: "80",
      salePurchaseOfStock: "-50",
    });
    expect(m.operatingCashFlow).toBe(500);
    expect(m.capitalExpenditure).toBe(-120);
    expect(m.dividendsPaid).toBe(-80);
    expect(m.shareRepurchases).toBe(-50);
    expect(m.leasePrincipalPayments).toBeNull();
  });
  it("balansräkning: kassa + kortfristiga placeringar summeras om totalen saknas", () => {
    const m = eod.mapBalance({ cash: "100", shortTermInvestments: "50", totalStockholderEquity: "900", noncontrollingInterestInConsolidatedEntity: "10" });
    expect(m.cashAndShortTermInvestments).toBe(150);
    expect(m.totalEquity).toBe(910);
  });
  it("estimat från Trend", () => {
    const e = eod.mapTrend({ period: "+1y", date: "2026-12-31", earningsEstimateAvg: "7.5", revenueEstimateAvg: "1.2e11", earningsEstimateNumberOfAnalysts: "18" });
    expect(e?.periodType).toBe("annual");
    expect(e?.epsAvg).toBe(7.5);
    expect(e?.epsAnalysts).toBe(18);
    expect(e?.ebitAvg).toBeNull();
  });
});

describe("FMP-mappning", () => {
  it("leasingskuld delas upp i kort och lång del", () => {
    const m = fmp.mapBalance({ capitalLeaseObligationsCurrent: 20, capitalLeaseObligationsNonCurrent: 80 });
    expect(m.currentLeaseLiabilities).toBe(20);
    expect(m.leaseLiabilities).toBe(100);
  });
  it("utspädd vinst per aktie och antal aktier", () => {
    const m = fmp.mapIncome({ epsDiluted: 12.4, weightedAverageShsOutDil: 7_460_000_000 });
    expect(m.epsDiluted).toBe(12.4);
    expect(m.sharesDiluted).toBe(7_460_000_000);
  });
  it("återköp blir negativa", () => {
    expect(fmp.mapCashflow({ commonStockRepurchased: 1000 }).shareRepurchases).toBe(-1000);
  });
});

describe("perioder", () => {
  it("brutet år får rätt räkenskapsår och kvartal, nyast först", () => {
    const fy = resolveFyEndMonth(null, ["2024-06-30", "2025-06-30"]);
    expect(fy).toBe(6);
    const out = toStatementPeriods(
      [
        { periodEnd: "2025-06-30", filingDate: null, currency: "USD", data: { revenue: 1 } },
        { periodEnd: "2025-09-30", filingDate: null, currency: null, data: { revenue: 2 } },
        { periodEnd: "2025-12-31", filingDate: null, currency: "USD", data: { revenue: null } },
      ],
      "quarterly",
      fy,
      "USD",
    );
    expect(out.map((p) => [p.periodEnd, p.fiscalYear, p.fiscalQuarter, p.currency])).toEqual([
      ["2025-09-30", 2026, 1, "USD"],
      ["2025-06-30", 2025, 4, "USD"],
    ]);
  });
});
