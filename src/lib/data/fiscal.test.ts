import { describe, expect, it } from "vitest";
import {
  deriveFiscalPeriod,
  effectiveYearMonth,
  fiscalQuarterLabel,
  fiscalYearLabel,
  fiscalYearRange,
  inferFyEndMonth,
} from "./fiscal";

describe("deriveFiscalPeriod", () => {
  it("kalenderår (Atlas Copco, december)", () => {
    expect(deriveFiscalPeriod("2025-03-31", 12)).toEqual({ fiscalYear: 2025, fiscalQuarter: 1 });
    expect(deriveFiscalPeriod("2025-09-30", 12)).toEqual({ fiscalYear: 2025, fiscalQuarter: 3 });
    expect(deriveFiscalPeriod("2025-12-31", 12)).toEqual({ fiscalYear: 2025, fiscalQuarter: 4 });
  });

  it("brutet år som slutar i juni (Microsoft)", () => {
    expect(deriveFiscalPeriod("2025-06-30", 6)).toEqual({ fiscalYear: 2025, fiscalQuarter: 4 });
    expect(deriveFiscalPeriod("2025-09-30", 6)).toEqual({ fiscalYear: 2026, fiscalQuarter: 1 });
    expect(deriveFiscalPeriod("2025-12-31", 6)).toEqual({ fiscalYear: 2026, fiscalQuarter: 2 });
    expect(deriveFiscalPeriod("2026-03-31", 6)).toEqual({ fiscalYear: 2026, fiscalQuarter: 3 });
  });

  it("52/53-veckorsår (Apple, sista lördagen i september)", () => {
    expect(deriveFiscalPeriod("2025-09-27", 9)).toEqual({ fiscalYear: 2025, fiscalQuarter: 4 });
    expect(deriveFiscalPeriod("2024-12-28", 9)).toEqual({ fiscalYear: 2025, fiscalQuarter: 1 });
  });

  it("periodslut i början av månaden räknas till föregående månad", () => {
    expect(deriveFiscalPeriod("2025-01-03", 12)).toEqual({ fiscalYear: 2024, fiscalQuarter: 4 });
    expect(deriveFiscalPeriod("2025-02-01", 1)).toEqual({ fiscalYear: 2025, fiscalQuarter: 4 });
  });

  it("räkenskapsår som slutar i januari (Walmart-typ)", () => {
    expect(deriveFiscalPeriod("2025-01-31", 1)).toEqual({ fiscalYear: 2025, fiscalQuarter: 4 });
    expect(deriveFiscalPeriod("2025-04-30", 1)).toEqual({ fiscalYear: 2026, fiscalQuarter: 1 });
  });

  it("avvisar ogiltig bokslutsmånad", () => {
    expect(() => deriveFiscalPeriod("2025-01-31", 13)).toThrow(RangeError);
  });
});

describe("effectiveYearMonth", () => {
  it("flyttar tidiga januaridatum till december året innan", () => {
    expect(effectiveYearMonth("2026-01-02")).toEqual({ year: 2025, month: 12 });
    expect(effectiveYearMonth("2026-01-08")).toEqual({ year: 2026, month: 1 });
  });
});

describe("inferFyEndMonth", () => {
  it("tar den vanligaste bokslutsmånaden", () => {
    expect(inferFyEndMonth(["2023-06-30", "2024-06-30", "2025-06-30"])).toBe(6);
    expect(inferFyEndMonth(["2023-09-30", "2024-09-28", "2025-09-27"])).toBe(9);
    expect(inferFyEndMonth([])).toBeNull();
  });
});

describe("etiketter", () => {
  it("kalenderår visas som ett år", () => {
    expect(fiscalYearLabel(2025, 12)).toBe("2025");
    expect(fiscalYearLabel(2025, null)).toBe("2025");
  });
  it("brutet år visas som 2024/25", () => {
    expect(fiscalYearLabel(2025, 6)).toBe("2024/25");
    expect(fiscalYearLabel(2000, 6)).toBe("1999/00");
  });
  it("kvartal", () => {
    expect(fiscalQuarterLabel(2026, 1, 6)).toBe("Q1 2025/26");
    expect(fiscalQuarterLabel(2025, 3, 12)).toBe("Q3 2025");
  });
  it("räkenskapsårets datumintervall", () => {
    expect(fiscalYearRange(2025, 6)).toEqual({ start: "2024-07-01", end: "2025-06-30" });
    expect(fiscalYearRange(2025, 12)).toEqual({ start: "2025-01-01", end: "2025-12-31" });
    expect(fiscalYearRange(2024, 2)).toEqual({ start: "2023-03-01", end: "2024-02-29" });
  });
});
