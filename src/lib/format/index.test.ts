import { describe, expect, it } from "vitest";
import {
  formatCompact,
  formatDate,
  formatDateTime,
  formatMultiple,
  formatNumber,
  formatPercent,
  formatPrice,
  formatScaled,
  formatSignedPercent,
  isNegative,
  MISSING,
} from "./index";

// Gör testerna läsbara: hårt mellanslag visas som "␣".
const v = (s: string) => s.replace(/ /g, "␣");

describe("formatNumber", () => {
  it("mellanslag som tusentalsavgränsare och komma som decimaltecken", () => {
    expect(v(formatNumber(1234.5, 1))).toBe("1␣234,5");
    expect(v(formatNumber(1234567.891, 2))).toBe("1␣234␣567,89");
    expect(v(formatNumber(999, 0))).toBe("999");
  });
  it("negativa tal med vanligt bindestreck", () => {
    expect(v(formatNumber(-1234.5, 1))).toBe("-1␣234,5");
    expect(formatNumber(-1234.5, 1)).not.toContain("−");
  });
  it("avrundning till noll ger inte '-0'", () => {
    expect(formatNumber(-0.01, 1)).toBe("0,0");
    expect(formatNumber(-0.4, 0)).toBe("0");
  });
  it("saknade värden", () => {
    expect(formatNumber(null)).toBe(MISSING);
    expect(formatNumber(undefined)).toBe(MISSING);
    expect(formatNumber(NaN)).toBe(MISSING);
    expect(formatNumber(Infinity)).toBe(MISSING);
  });
});

describe("procent, multiplar och belopp", () => {
  it("procent", () => {
    expect(v(formatPercent(0.1234))).toBe("12,3␣%");
    expect(v(formatPercent(-0.05, 2))).toBe("-5,00␣%");
    expect(formatPercent(null)).toBe(MISSING);
  });
  it("förändring med tecken", () => {
    expect(v(formatSignedPercent(0.0123))).toBe("+1,2␣%");
    expect(v(formatSignedPercent(-0.0123))).toBe("-1,2␣%");
    expect(v(formatSignedPercent(0))).toBe("0,0␣%");
    expect(v(formatSignedPercent(0.00001))).toBe("0,0␣%");
  });
  it("multiplar", () => {
    expect(formatMultiple(15.234)).toBe("15,2x");
    expect(formatMultiple(null)).toBe(MISSING);
  });
  it("skalade belopp", () => {
    expect(v(formatScaled(1_234_567_890, "millions"))).toBe("1␣234,6");
    expect(v(formatScaled(-2_500_000, "millions", 0))).toBe("-3");
  });
  it("kompakta belopp", () => {
    expect(v(formatCompact(12_345_000_000, "SEK"))).toBe("12,3␣md␣SEK");
    expect(v(formatCompact(456_000_000_000))).toBe("456␣md");
    expect(v(formatCompact(3_100_000_000_000, "USD"))).toBe("3,10␣bn␣USD");
    expect(v(formatCompact(7_800_000))).toBe("7,8␣mn");
    expect(v(formatCompact(-250_000_000))).toBe("-250␣mn");
    expect(v(formatCompact(1234))).toBe("1␣234");
  });
  it("kurs", () => {
    expect(v(formatPrice(1234.5, "SEK"))).toBe("1␣234,50␣SEK");
  });
  it("rött för negativa", () => {
    expect(isNegative(-1)).toBe(true);
    expect(isNegative(0)).toBe(false);
    expect(isNegative(null)).toBe(false);
  });
});

describe("datum", () => {
  it("ÅÅÅÅ-MM-DD", () => {
    expect(formatDate("2025-06-30")).toBe("2025-06-30");
    expect(formatDate(new Date("2025-03-05T12:00:00Z"))).toBe("2025-03-05");
  });
  it("tidpunkter visas i svensk tid", () => {
    // 23:30 UTC är 00:30 nästa dag i Stockholm (vintertid).
    expect(formatDate("2025-01-14T23:30:00Z")).toBe("2025-01-15");
    expect(formatDateTime("2025-01-14T23:30:00Z")).toBe("2025-01-15 00:30");
  });
  it("ogiltiga datum", () => {
    expect(formatDate(null)).toBe(MISSING);
    expect(formatDate("inte ett datum")).toBe(MISSING);
  });
});
