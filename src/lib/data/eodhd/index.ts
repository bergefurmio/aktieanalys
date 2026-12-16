import "server-only";
import { fetchJson, num, str } from "../http";
import {
  countryToIso2,
  inferAccountingStandard,
  monthNameToNumber,
  resolveFyEndMonth,
  toStatementPeriods,
} from "../normalize";
import { deriveFiscalPeriod } from "../fiscal";
import type { FinancialDataProvider } from "../provider";
import { NotFoundError, ProviderError } from "../provider";
import type {
  CompanyProfile,
  EstimatePeriod,
  ExchangeCode,
  FinancialStatements,
  FxRate,
  Listing,
  PriceBar,
  SymbolSearchResult,
} from "../types";
import { mapBalance, mapCashflow, mapIncome, mapTrend, rawPeriods } from "./mapping";

const BASE = "https://eodhd.com/api";

const SUFFIX: Record<ExchangeCode, string> = {
  XSTO: "ST",
  XPAR: "PA",
  XETR: "XETRA",
  XNYS: "US",
  XNAS: "US",
};

export function eodhdExchangeToMic(code: string | null): ExchangeCode | null {
  switch (code?.toUpperCase()) {
    case "ST": return "XSTO";
    case "PA": return "XPAR";
    case "XETRA": return "XETR";
    case "NYSE": return "XNYS";
    case "NASDAQ": return "XNAS";
    default: return null;
  }
}

type Fundamentals = {
  General?: Record<string, unknown> & { Officers?: Record<string, { Name?: string; Title?: string }> };
  Financials?: {
    Income_Statement?: { yearly?: Record<string, Record<string, unknown>>; quarterly?: Record<string, Record<string, unknown>> };
    Balance_Sheet?: { yearly?: Record<string, Record<string, unknown>>; quarterly?: Record<string, Record<string, unknown>> };
    Cash_Flow?: { yearly?: Record<string, Record<string, unknown>>; quarterly?: Record<string, Record<string, unknown>> };
  };
  Earnings?: { Trend?: Record<string, Record<string, unknown>> };
  outstandingShares?: {
    annual?: Record<string, { dateFormatted?: string; shares?: number }>;
    quarterly?: Record<string, { dateFormatted?: string; shares?: number }>;
  };
};

export class EodhdProvider implements FinancialDataProvider {
  readonly id = "eodhd" as const;
  readonly displayName = "EODHD";

  /** Fundamenta-anropet kostar flera krediter: återanvänd svaret en kort stund. */
  private memo = new Map<string, { at: number; value: Promise<Fundamentals> }>();

  constructor(
    private readonly apiKey: string,
    private readonly onCall?: () => void | Promise<void>,
  ) {
    if (!apiKey) throw new ProviderError("EODHD_API_KEY saknas", "eodhd");
  }

  toProviderSymbol({ exchange, ticker }: Listing): string {
    return `${ticker.toUpperCase().replace(/\s+/g, "-")}.${SUFFIX[exchange]}`;
  }

  private url(path: string, params: Record<string, string | number | undefined> = {}) {
    const u = new URL(`${BASE}${path}`);
    u.searchParams.set("api_token", this.apiKey);
    u.searchParams.set("fmt", "json");
    for (const [k, v] of Object.entries(params)) if (v !== undefined) u.searchParams.set(k, String(v));
    return u;
  }

  private get<T>(path: string, params?: Record<string, string | number | undefined>) {
    return fetchJson<T>(this.url(path, params), { provider: this.id, onCall: this.onCall });
  }

  private fundamentals(listing: Listing): Promise<Fundamentals> {
    const symbol = this.toProviderSymbol(listing);
    const hit = this.memo.get(symbol);
    if (hit && Date.now() - hit.at < 60_000) return hit.value;
    const value = this.get<Fundamentals>(`/fundamentals/${encodeURIComponent(symbol)}`).then((f) => {
      if (!f || typeof f !== "object" || !f.General) throw new NotFoundError(this.id, symbol);
      return f;
    });
    value.catch(() => this.memo.delete(symbol));
    this.memo.set(symbol, { at: Date.now(), value });
    return value;
  }

  async searchSymbols(query: string, limit = 20): Promise<SymbolSearchResult[]> {
    const rows = await this.get<Record<string, unknown>[]>(`/search/${encodeURIComponent(query)}`, { limit, type: "stock" });
    return rows.map((r) => ({
      exchange: eodhdExchangeToMic(str(r.Exchange)),
      ticker: str(r.Code) ?? "",
      providerSymbol: `${str(r.Code)}.${str(r.Exchange)}`,
      name: str(r.Name) ?? "",
      isin: str(r.ISIN),
      currency: str(r.Currency),
      type: str(r.Type),
    }));
  }

  async listSymbols(exchange: ExchangeCode): Promise<SymbolSearchResult[]> {
    const rows = await this.get<Record<string, unknown>[]>(`/exchange-symbol-list/${SUFFIX[exchange]}`, { type: "stock" });
    return rows
      .map((r) => ({
        exchange: SUFFIX[exchange] === "US" ? eodhdExchangeToMic(str(r.Exchange)) : exchange,
        ticker: str(r.Code) ?? "",
        providerSymbol: `${str(r.Code)}.${SUFFIX[exchange]}`,
        name: str(r.Name) ?? "",
        isin: str(r.Isin),
        currency: str(r.Currency),
        type: str(r.Type),
      }))
      .filter((r) => r.exchange === exchange && r.ticker);
  }

  async getProfile(listing: Listing): Promise<CompanyProfile> {
    const f = await this.fundamentals(listing);
    const g = f.General ?? {};
    const country = countryToIso2(str(g.CountryISO) ?? str(g.CountryName));
    const officers = Object.values(g.Officers ?? {});
    const ceo =
      officers.find((o) => /\b(CEO|chief executive|president & ceo|vd)\b/i.test(o.Title ?? ""))?.Name ?? null;
    const annualDates = Object.keys(f.Financials?.Income_Statement?.yearly ?? {});
    return {
      listing,
      providerSymbol: this.toProviderSymbol(listing),
      name: str(g.Name) ?? listing.ticker,
      isin: str(g.ISIN),
      tradingCurrency: str(g.CurrencyCode) ?? "",
      reportingCurrency: firstCurrency(f.Financials?.Income_Statement?.yearly),
      accountingStandard: inferAccountingStandard(country),
      accountingStandardSource: "inferred",
      fiscalYearEndMonth: resolveFyEndMonth(monthNameToNumber(str(g.FiscalYearEnd)), annualDates),
      sector: str(g.Sector) ?? str(g.GicSector),
      industry: str(g.Industry) ?? str(g.GicIndustry),
      country,
      description: str(g.Description),
      ceo,
      employees: num(g.FullTimeEmployees),
      website: str(g.WebURL),
      irUrl: null,
    };
  }

  async getFinancialStatements(listing: Listing): Promise<FinancialStatements> {
    const f = await this.fundamentals(listing);
    const fin = f.Financials ?? {};
    const annualDates = Object.keys(fin.Income_Statement?.yearly ?? {});
    const fy = resolveFyEndMonth(monthNameToNumber(str(f.General?.FiscalYearEnd)), annualDates);
    const ccy = firstCurrency(fin.Income_Statement?.yearly) ?? str(f.General?.CurrencyCode) ?? "";

    const income = (which: "yearly" | "quarterly") => {
      const periods = rawPeriods(fin.Income_Statement, which, mapIncome);
      // EODHD saknar vägt genomsnitt av utspädda aktier per period. Antal
      // utestående aktier vid periodslut läggs som sharesBasic (approximation,
      // dokumenterad i CLAUDE.md). EPS räknas inte här.
      const shares = which === "yearly" ? f.outstandingShares?.annual : f.outstandingShares?.quarterly;
      const byDate = new Map(Object.values(shares ?? {}).map((s) => [s.dateFormatted, num(s.shares)]));
      for (const p of periods) p.data.sharesBasic = byDate.get(p.periodEnd) ?? null;
      return toStatementPeriods(periods, which === "yearly" ? "annual" : "quarterly", fy, ccy);
    };

    return {
      income: [...income("yearly"), ...income("quarterly")],
      balance: [
        ...toStatementPeriods(rawPeriods(fin.Balance_Sheet, "yearly", mapBalance), "annual", fy, ccy),
        ...toStatementPeriods(rawPeriods(fin.Balance_Sheet, "quarterly", mapBalance), "quarterly", fy, ccy),
      ],
      cashflow: [
        ...toStatementPeriods(rawPeriods(fin.Cash_Flow, "yearly", mapCashflow), "annual", fy, ccy),
        ...toStatementPeriods(rawPeriods(fin.Cash_Flow, "quarterly", mapCashflow), "quarterly", fy, ccy),
      ],
    };
  }

  async getPriceHistory(listing: Listing, from?: string, to?: string): Promise<PriceBar[]> {
    const rows = await this.get<Record<string, unknown>[]>(
      `/eod/${encodeURIComponent(this.toProviderSymbol(listing))}`,
      { from, to, period: "d" },
    );
    return rows.flatMap((r) => {
      const close = num(r.close);
      const date = str(r.date);
      if (close === null || !date) return [];
      return [{
        date,
        open: num(r.open),
        high: num(r.high),
        low: num(r.low),
        close,
        adjClose: num(r.adjusted_close),
        volume: num(r.volume),
      }];
    });
  }

  async getEstimates(listing: Listing): Promise<EstimatePeriod[]> {
    const f = await this.fundamentals(listing);
    const annualDates = Object.keys(f.Financials?.Income_Statement?.yearly ?? {});
    const fy = resolveFyEndMonth(monthNameToNumber(str(f.General?.FiscalYearEnd)), annualDates);
    const ccy = firstCurrency(f.Financials?.Income_Statement?.yearly);
    return Object.values(f.Earnings?.Trend ?? {}).flatMap((r) => {
      const m = mapTrend(r);
      if (!m) return [];
      const { fiscalYear, fiscalQuarter } = deriveFiscalPeriod(m.periodEnd, fy);
      return [{ ...m, currency: ccy, fiscalYear, fiscalQuarter: m.periodType === "annual" ? null : fiscalQuarter }];
    });
  }

  async getFxRates(base: string, quote: string, from?: string, to?: string): Promise<FxRate[]> {
    const rows = await this.get<Record<string, unknown>[]>(`/eod/${base}${quote}.FOREX`, { from, to, period: "d" });
    return rows.flatMap((r) => {
      const rate = num(r.close);
      const date = str(r.date);
      return rate && date ? [{ date, base, quote, rate }] : [];
    });
  }
}

function firstCurrency(rows: Record<string, Record<string, unknown>> | undefined): string | null {
  for (const r of Object.values(rows ?? {})) {
    const c = str(r.currency_symbol);
    if (c) return c;
  }
  return null;
}
