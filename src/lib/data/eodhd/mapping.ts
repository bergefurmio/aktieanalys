/**
 * Översättning från EODHD:s fältnamn till våra kanoniska radposter.
 * Ren funktionalitet utan nätverk, så att den går att testa med sparade svar.
 */
import { num, outflow, str } from "../http";
import type { RawPeriod } from "../normalize";
import type { BalanceItem, CashflowItem, EstimatePeriod, IncomeItem } from "../types";

type Row = Record<string, unknown>;

const absOrNull = (v: unknown) => {
  const n = num(v);
  return n === null ? null : Math.abs(n);
};

const sumOrNull = (...vals: (number | null)[]) =>
  vals.every((v) => v === null) ? null : vals.reduce<number>((s, v) => s + (v ?? 0), 0);

export function mapIncome(r: Row): Partial<Record<IncomeItem, number | null>> {
  const netIncome = num(r.netIncome);
  return {
    revenue: num(r.totalRevenue),
    costOfRevenue: absOrNull(r.costOfRevenue),
    grossProfit: num(r.grossProfit),
    sellingGeneralAdmin: absOrNull(r.sellingGeneralAdministrative),
    researchDevelopment: absOrNull(r.researchDevelopment),
    otherOperatingExpenses: num(r.otherOperatingExpenses),
    depreciationAmortization: absOrNull(r.depreciationAndAmortization ?? r.reconciledDepreciation),
    ebitda: num(r.ebitda),
    // Rörelseresultat = operatingIncome. EODHD:s "ebit" är ibland resultat före skatt + räntor.
    ebit: num(r.operatingIncome) ?? num(r.ebit),
    interestIncome: num(r.interestIncome),
    interestExpense: absOrNull(r.interestExpense),
    pretaxIncome: num(r.incomeBeforeTax),
    incomeTax: num(r.incomeTaxExpense) ?? num(r.taxProvision),
    netIncome,
    netIncomeToParent: num(r.netIncomeApplicableToCommonShares) ?? netIncome,
    minorityInterestIncome: num(r.minorityInterest),
    epsBasic: null,
    epsDiluted: null,
    sharesBasic: null,
    sharesDiluted: null,
  };
}

export function mapBalance(r: Row): Partial<Record<BalanceItem, number | null>> {
  const cash = num(r.cashAndEquivalents) ?? num(r.cash);
  const sti = num(r.shortTermInvestments);
  const equityToParent = num(r.totalStockholderEquity);
  const minority = num(r.noncontrollingInterestInConsolidatedEntity);
  return {
    cashAndEquivalents: cash,
    shortTermInvestments: sti,
    cashAndShortTermInvestments: num(r.cashAndShortTermInvestments) ?? sumOrNull(cash, sti),
    receivables: num(r.netReceivables),
    inventory: num(r.inventory),
    otherCurrentAssets: num(r.otherCurrentAssets),
    totalCurrentAssets: num(r.totalCurrentAssets),
    propertyPlantEquipment: num(r.propertyPlantAndEquipmentNet) ?? num(r.propertyPlantEquipment),
    goodwill: num(r.goodWill),
    intangibleAssets: num(r.intangibleAssets),
    longTermInvestments: num(r.longTermInvestments),
    otherNonCurrentAssets: num(r.nonCurrrentAssetsOther ?? r.nonCurrentAssetsOther),
    totalNonCurrentAssets: num(r.nonCurrentAssetsTotal),
    totalAssets: num(r.totalAssets),
    accountsPayable: num(r.accountsPayable),
    shortTermDebt: num(r.shortTermDebt) ?? num(r.shortLongTermDebt),
    currentLeaseLiabilities: null,
    otherCurrentLiabilities: num(r.otherCurrentLiab),
    totalCurrentLiabilities: num(r.totalCurrentLiabilities),
    longTermDebt: num(r.longTermDebt),
    nonCurrentLeaseLiabilities: null,
    // EODHD delar inte upp leasingskulden i kort/lång del.
    leaseLiabilities: num(r.capitalLeaseObligations),
    otherNonCurrentLiabilities: num(r.nonCurrentLiabilitiesOther),
    totalNonCurrentLiabilities: num(r.nonCurrentLiabilitiesTotal),
    totalLiabilities: num(r.totalLiab),
    equityToParent,
    minorityInterest: minority,
    totalEquity: sumOrNull(equityToParent, minority),
    preferredEquity: num(r.preferredStockTotalEquity),
    sharesOutstanding: num(r.commonStockSharesOutstanding),
  };
}

export function mapCashflow(r: Row): Partial<Record<CashflowItem, number | null>> {
  const salePurchase = num(r.salePurchaseOfStock);
  const capex = outflow(r.capitalExpenditures);
  return {
    netIncome: num(r.netIncome),
    depreciationAmortization: num(r.depreciation),
    stockBasedCompensation: num(r.stockBasedCompensation),
    changeInWorkingCapital: num(r.changeInWorkingCapital),
    operatingCashFlow: num(r.totalCashFromOperatingActivities),
    capexPpe: null,
    capexIntangibles: null,
    capitalExpenditure: capex,
    acquisitions: null,
    investingCashFlow: num(r.totalCashflowsFromInvestingActivities),
    debtIssued: null,
    debtRepaid: null,
    netDebtIssuance: num(r.netBorrowings),
    // EODHD redovisar inte leasingamorteringar separat.
    leasePrincipalPayments: null,
    dividendsPaid: outflow(r.dividendsPaid),
    shareRepurchases: salePurchase !== null && salePurchase < 0 ? salePurchase : null,
    shareIssuance: num(r.issuanceOfCapitalStock),
    financingCashFlow: num(r.totalCashFromFinancingActivities),
    netChangeInCash: num(r.changeInCash),
  };
}

type Section = { yearly?: Record<string, Row>; quarterly?: Record<string, Row> };

export function rawPeriods<K extends string>(
  section: Section | undefined,
  which: "yearly" | "quarterly",
  map: (r: Row) => Partial<Record<K, number | null>>,
): RawPeriod<K>[] {
  const rows = section?.[which] ?? {};
  return Object.entries(rows).map(([key, r]) => ({
    periodEnd: str(r.date) ?? key,
    filingDate: str(r.filing_date),
    currency: str(r.currency_symbol),
    data: map(r),
  }));
}

/**
 * Estimat från Earnings.Trend. Perioderna heter "0y"/"+1y" (innevarande och
 * nästa räkenskapsår) och "0q"/"+1q". EODHD saknar estimat för EBIT/EBITDA.
 */
export function mapTrend(r: Row): Omit<EstimatePeriod, "fiscalYear" | "fiscalQuarter"> | null {
  const period = str(r.period);
  const periodEnd = str(r.date);
  if (!period || !periodEnd) return null;
  const periodType = period.endsWith("y") ? "annual" : period.endsWith("q") ? "quarterly" : null;
  if (!periodType) return null;
  return {
    periodType,
    periodEnd,
    currency: null,
    revenueAvg: num(r.revenueEstimateAvg),
    revenueLow: num(r.revenueEstimateLow),
    revenueHigh: num(r.revenueEstimateHigh),
    revenueAnalysts: num(r.revenueEstimateNumberOfAnalysts),
    ebitAvg: null,
    ebitdaAvg: null,
    netIncomeAvg: null,
    epsAvg: num(r.earningsEstimateAvg),
    epsLow: num(r.earningsEstimateLow),
    epsHigh: num(r.earningsEstimateHigh),
    epsAnalysts: num(r.earningsEstimateNumberOfAnalysts),
    extra: {
      epsTrendCurrent: num(r.epsTrendCurrent),
      epsTrend7daysAgo: num(r.epsTrend7daysAgo),
      epsTrend30daysAgo: num(r.epsTrend30daysAgo),
      epsTrend60daysAgo: num(r.epsTrend60daysAgo),
      epsTrend90daysAgo: num(r.epsTrend90daysAgo),
      epsRevisionsUpLast30days: num(r.epsRevisionsUpLast30days),
      epsRevisionsDownLast30days: num(r.epsRevisionsDownLast30days),
    },
  };
}
