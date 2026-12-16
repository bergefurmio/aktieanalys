/**
 * Vår egen, leverantörsoberoende datamodell. Adaptrarna i ./eodhd och ./fmp
 * översätter respektive API till dessa typer. Resten av appen ser aldrig
 * leverantörens råformat.
 *
 * Teckenkonvention: belopp lagras som i rapporten. Kassaflöden som går ut
 * (investeringar, utdelningar, återköp, amorteringar) är NEGATIVA.
 * Skulder och tillgångar i balansräkningen är positiva.
 */

export const EXCHANGES = ["XSTO", "XPAR", "XETR", "XNYS", "XNAS"] as const;
export type ExchangeCode = (typeof EXCHANGES)[number];

export type AccountingStandard = "IFRS" | "US_GAAP" | "OTHER" | "UNKNOWN";
export type PeriodType = "annual" | "quarterly";
export type StatementType = "income" | "balance" | "cashflow";
export type CurrencyCode = string; // ISO 4217

/** Vår identifierare för ett värdepapper: börs + ticker (som på börsen). */
export type Listing = {
  exchange: ExchangeCode;
  ticker: string;
};

// ---------------------------------------------------------------------------
// Kanoniska radposter
// ---------------------------------------------------------------------------

export const INCOME_ITEMS = [
  "revenue",
  "costOfRevenue",
  "grossProfit",
  "sellingGeneralAdmin",
  "researchDevelopment",
  "otherOperatingExpenses",
  "depreciationAmortization",
  "ebitda",
  "ebit",
  "interestIncome",
  "interestExpense",
  "pretaxIncome",
  "incomeTax",
  "netIncome",
  "netIncomeToParent",
  "minorityInterestIncome",
  "epsBasic",
  "epsDiluted",
  "sharesBasic",
  "sharesDiluted",
] as const;

export const BALANCE_ITEMS = [
  "cashAndEquivalents",
  "shortTermInvestments",
  "cashAndShortTermInvestments",
  "receivables",
  "inventory",
  "otherCurrentAssets",
  "totalCurrentAssets",
  "propertyPlantEquipment",
  "goodwill",
  "intangibleAssets",
  "longTermInvestments",
  "otherNonCurrentAssets",
  "totalNonCurrentAssets",
  "totalAssets",
  "accountsPayable",
  "shortTermDebt",
  "currentLeaseLiabilities",
  "otherCurrentLiabilities",
  "totalCurrentLiabilities",
  "longTermDebt",
  "nonCurrentLeaseLiabilities",
  "leaseLiabilities",
  "otherNonCurrentLiabilities",
  "totalNonCurrentLiabilities",
  "totalLiabilities",
  "equityToParent",
  "minorityInterest",
  "totalEquity",
  "preferredEquity",
  "sharesOutstanding",
] as const;

export const CASHFLOW_ITEMS = [
  "netIncome",
  "depreciationAmortization",
  "stockBasedCompensation",
  "changeInWorkingCapital",
  "operatingCashFlow",
  "capexPpe",
  "capexIntangibles",
  "capitalExpenditure",
  "acquisitions",
  "investingCashFlow",
  "debtIssued",
  "debtRepaid",
  "netDebtIssuance",
  "leasePrincipalPayments",
  "dividendsPaid",
  "shareRepurchases",
  "shareIssuance",
  "financingCashFlow",
  "netChangeInCash",
] as const;

export type IncomeItem = (typeof INCOME_ITEMS)[number];
export type BalanceItem = (typeof BALANCE_ITEMS)[number];
export type CashflowItem = (typeof CASHFLOW_ITEMS)[number];

export type StatementData<K extends string> = Partial<Record<K, number | null>>;

export type StatementPeriod<K extends string = string> = {
  periodType: PeriodType;
  /** Periodens sista dag, ÅÅÅÅ-MM-DD. */
  periodEnd: string;
  fiscalYear: number;
  /** 1–4 för kvartal, null för helår. */
  fiscalQuarter: number | null;
  filingDate: string | null;
  currency: CurrencyCode;
  data: StatementData<K>;
};

export type FinancialStatements = {
  income: StatementPeriod<IncomeItem>[];
  balance: StatementPeriod<BalanceItem>[];
  cashflow: StatementPeriod<CashflowItem>[];
};

// ---------------------------------------------------------------------------
// Övriga typer
// ---------------------------------------------------------------------------

export type CompanyProfile = {
  listing: Listing;
  providerSymbol: string;
  name: string;
  isin: string | null;
  tradingCurrency: CurrencyCode;
  reportingCurrency: CurrencyCode | null;
  accountingStandard: AccountingStandard;
  /** "reported" om källan anger standarden, "inferred" om den härletts från land. */
  accountingStandardSource: "reported" | "inferred";
  fiscalYearEndMonth: number | null;
  sector: string | null;
  industry: string | null;
  country: string | null;
  description: string | null;
  ceo: string | null;
  employees: number | null;
  website: string | null;
  irUrl: string | null;
};

export type PriceBar = {
  date: string;
  open: number | null;
  high: number | null;
  low: number | null;
  close: number;
  adjClose: number | null;
  volume: number | null;
};

export type EstimatePeriod = {
  periodType: PeriodType;
  periodEnd: string;
  fiscalYear: number;
  fiscalQuarter: number | null;
  currency: CurrencyCode | null;
  revenueAvg: number | null;
  revenueLow: number | null;
  revenueHigh: number | null;
  revenueAnalysts: number | null;
  ebitAvg: number | null;
  ebitdaAvg: number | null;
  netIncomeAvg: number | null;
  epsAvg: number | null;
  epsLow: number | null;
  epsHigh: number | null;
  epsAnalysts: number | null;
  /** Leverantörsspecifika tillägg, t.ex. EPS-trend 30/60/90 dagar bakåt. */
  extra: Record<string, number | null>;
};

export type SymbolSearchResult = {
  /** null när källan inte anger vilken av de amerikanska börserna det gäller. */
  exchange: ExchangeCode | null;
  ticker: string;
  providerSymbol: string;
  name: string;
  isin: string | null;
  currency: CurrencyCode | null;
  type: string | null;
};

export type FxRate = { date: string; base: CurrencyCode; quote: CurrencyCode; rate: number };
