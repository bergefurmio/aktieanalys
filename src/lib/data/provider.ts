import type {
  CompanyProfile,
  EstimatePeriod,
  ExchangeCode,
  FinancialStatements,
  FxRate,
  Listing,
  PriceBar,
  SymbolSearchResult,
} from "./types";

export type ProviderId = "eodhd" | "fmp";

/**
 * Gränssnittet varje datakälla implementerar. Uppdelat per förmåga, så att
 * olika förmågor kan hämtas från olika källor (t.ex. fundamenta från EODHD
 * och estimat från FMP). Se registry.ts.
 */
export interface FinancialDataProvider {
  readonly id: ProviderId;
  readonly displayName: string;

  /** Översätt vår börs+ticker till källans symbol, t.ex. ATCO-A.ST. */
  toProviderSymbol(listing: Listing): string;

  searchSymbols(query: string, limit?: number): Promise<SymbolSearchResult[]>;
  listSymbols(exchange: ExchangeCode): Promise<SymbolSearchResult[]>;
  getProfile(listing: Listing): Promise<CompanyProfile>;
  getFinancialStatements(listing: Listing): Promise<FinancialStatements>;
  getPriceHistory(listing: Listing, from?: string, to?: string): Promise<PriceBar[]>;
  getEstimates(listing: Listing): Promise<EstimatePeriod[]>;
  getFxRates(base: string, quote: string, from?: string, to?: string): Promise<FxRate[]>;
}

export type Capability = "reference" | "fundamentals" | "prices" | "estimates" | "fx";

export class ProviderError extends Error {
  constructor(
    message: string,
    readonly provider: ProviderId,
    readonly status?: number,
  ) {
    super(message);
    this.name = "ProviderError";
  }
}

export class NotFoundError extends ProviderError {
  constructor(provider: ProviderId, what: string) {
    super(`Hittades inte hos ${provider}: ${what}`, provider, 404);
    this.name = "NotFoundError";
  }
}
