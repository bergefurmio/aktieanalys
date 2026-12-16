import "server-only";
import { deriveFiscalPeriod } from "../fiscal";
import { fetchJson, num, str } from "../http";
import { countryToIso2, inferAccountingStandard, resolveFyEndMonth, toStatementPeriods } from "../normalize";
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
import { mapBalance, mapCashflow, mapEstimate, mapIncome, rawPeriods } from "./mapping";

const BASE = "https://financialmodelingprep.com/stable";

const SUFFIX: Record<ExchangeCode, string> = {
  XSTO: ".ST",
  XPAR: ".PA",
  XETR: ".DE",
  XNYS: "",
  XNAS: "",
};

/** FMP:s börskoder i listor och sökresultat. */
const FMP_EXCHANGE: Record<ExchangeCode, string> = {
  XSTO: "STO",
  XPAR: "EURONEXT",
  XETR: "XETRA",
  XNYS: "NYSE",
  XNAS: "NASDAQ",
};

export function fmpExchangeToMic(code: string | null, symbol?: string | null): ExchangeCode | null {
  const c = code?.toUpperCase();
  if (c === "STO") return "XSTO";
  if (c === "XETRA") return "XETR";
  if (c === "NYSE") return "XNYS";
  if (c === "NASDAQ") return "XNAS";
  // Euronext omfattar flera länder; bara Paris (.PA) ingår.
  if (c === "EURONEXT" && symbol?.endsWith(".PA")) return "XPAR";
  return null;
}

const ANNUAL_LIMIT = 15;
const QUARTER_LIMIT = 16;

export class FmpProvider implements FinancialDataProvider {
  readonly id = "fmp" as const;
  readonly displayName = "Financial Modeling Prep";

  constructor(
    private readonly apiKey: string,
    private readonly onCall?: () => void | Promise<void>,
  ) {
    if (!apiKey) throw new ProviderError("FMP_API_KEY saknas", "fmp");
  }

  toProviderSymbol({ exchange, ticker }: Listing): string {
    return `${ticker.toUpperCase().replace(/\s+/g, "-")}${SUFFIX[exchange]}`;
  }

  private get<T>(path: string, params: Record<string, string | number | undefined> = {}) {
    const u = new URL(`${BASE}${path}`);
    for (const [k, v] of Object.entries(params)) if (v !== undefined) u.searchParams.set(k, String(v));
    // Nyckeln skickas i en header (inte i URL:en) så att den aldrig hamnar i loggar.
    return fetchJson<T>(u, { provider: this.id, onCall: this.onCall, headers: { apikey: this.apiKey } });
  }

  async searchSymbols(query: string, limit = 20): Promise<SymbolSearchResult[]> {
    const rows = await this.get<Record<string, unknown>[]>("/search-symbol", { query, limit });
    return rows.map((r) => this.toSearchResult(r));
  }

  async listSymbols(exchange: ExchangeCode): Promise<SymbolSearchResult[]> {
    const rows = await this.get<Record<string, unknown>[]>("/company-screener", {
      exchange: FMP_EXCHANGE[exchange],
      isEtf: "false",
      isFund: "false",
      isActivelyTrading: "true",
      limit: 10000,
    });
    return rows.map((r) => this.toSearchResult(r)).filter((r) => r.exchange === exchange);
  }

  private toSearchResult(r: Record<string, unknown>): SymbolSearchResult {
    const symbol = str(r.symbol) ?? "";
    const exchange = fmpExchangeToMic(str(r.exchangeShortName) ?? str(r.exchange), symbol);
    return {
      exchange,
      ticker: exchange ? symbol.slice(0, symbol.length - SUFFIX[exchange].length) : symbol,
      providerSymbol: symbol,
      name: str(r.companyName) ?? str(r.name) ?? "",
      isin: str(r.isin),
      currency: str(r.currency),
      type: null,
    };
  }

  async getProfile(listing: Listing): Promise<CompanyProfile> {
    const symbol = this.toProviderSymbol(listing);
    const [rows, annual] = await Promise.all([
      this.get<Record<string, unknown>[]>("/profile", { symbol }),
      this.get<Record<string, unknown>[]>("/income-statement", { symbol, period: "annual", limit: 5 }),
    ]);
    const p = rows[0];
    if (!p) throw new NotFoundError(this.id, symbol);
    const country = countryToIso2(str(p.country));
    return {
      listing,
      providerSymbol: symbol,
      name: str(p.companyName) ?? listing.ticker,
      isin: str(p.isin),
      tradingCurrency: str(p.currency) ?? "",
      reportingCurrency: str(annual[0]?.reportedCurrency),
      accountingStandard: inferAccountingStandard(country),
      accountingStandardSource: "inferred",
      fiscalYearEndMonth: resolveFyEndMonth(null, annual.map((a) => str(a.date)).filter((d): d is string => !!d)),
      sector: str(p.sector),
      industry: str(p.industry),
      country,
      description: str(p.description),
      ceo: str(p.ceo),
      employees: num(p.fullTimeEmployees),
      website: str(p.website),
      irUrl: null,
    };
  }

  async getFinancialStatements(listing: Listing): Promise<FinancialStatements> {
    const symbol = this.toProviderSymbol(listing);
    const q = (path: string, period: "annual" | "quarter") =>
      this.get<Record<string, unknown>[]>(path, { symbol, period, limit: period === "annual" ? ANNUAL_LIMIT : QUARTER_LIMIT });
    const [ia, iq, ba, bq, ca, cq] = await Promise.all([
      q("/income-statement", "annual"),
      q("/income-statement", "quarter"),
      q("/balance-sheet-statement", "annual"),
      q("/balance-sheet-statement", "quarter"),
      q("/cash-flow-statement", "annual"),
      q("/cash-flow-statement", "quarter"),
    ]);
    if (ia.length === 0 && iq.length === 0) throw new NotFoundError(this.id, symbol);
    const fy = resolveFyEndMonth(null, ia.map((r) => str(r.date)).filter((d): d is string => !!d));
    const ccy = str(ia[0]?.reportedCurrency) ?? "";
    return {
      income: [
        ...toStatementPeriods(rawPeriods(ia, mapIncome), "annual", fy, ccy),
        ...toStatementPeriods(rawPeriods(iq, mapIncome), "quarterly", fy, ccy),
      ],
      balance: [
        ...toStatementPeriods(rawPeriods(ba, mapBalance), "annual", fy, ccy),
        ...toStatementPeriods(rawPeriods(bq, mapBalance), "quarterly", fy, ccy),
      ],
      cashflow: [
        ...toStatementPeriods(rawPeriods(ca, mapCashflow), "annual", fy, ccy),
        ...toStatementPeriods(rawPeriods(cq, mapCashflow), "quarterly", fy, ccy),
      ],
    };
  }

  async getPriceHistory(listing: Listing, from?: string, to?: string): Promise<PriceBar[]> {
    const rows = await this.get<Record<string, unknown>[]>("/historical-price-eod/full", {
      symbol: this.toProviderSymbol(listing),
      from,
      to,
    });
    return toBars(rows);
  }

  async getEstimates(listing: Listing): Promise<EstimatePeriod[]> {
    const symbol = this.toProviderSymbol(listing);
    const [rows, annual] = await Promise.all([
      this.get<Record<string, unknown>[]>("/analyst-estimates", { symbol, period: "annual", page: 0, limit: 10 }),
      this.get<Record<string, unknown>[]>("/income-statement", { symbol, period: "annual", limit: 5 }),
    ]);
    const fy = resolveFyEndMonth(null, annual.map((r) => str(r.date)).filter((d): d is string => !!d));
    const ccy = str(annual[0]?.reportedCurrency);
    return rows.flatMap((r) => {
      const m = mapEstimate(r);
      if (!m) return [];
      return [{ ...m, currency: ccy, fiscalYear: deriveFiscalPeriod(m.periodEnd, fy).fiscalYear, fiscalQuarter: null }];
    });
  }

  async getFxRates(base: string, quote: string, from?: string, to?: string): Promise<FxRate[]> {
    const rows = await this.get<Record<string, unknown>[]>("/historical-price-eod/full", {
      symbol: `${base}${quote}`,
      from,
      to,
    });
    return toBars(rows).map((b) => ({ date: b.date, base, quote, rate: b.close }));
  }
}

function toBars(rows: Record<string, unknown>[]): PriceBar[] {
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
      adjClose: num(r.adjClose),
      volume: num(r.volume),
    }];
  });
}
