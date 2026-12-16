/** Översättning från Financial Modeling Prep (stable-API:t) till kanoniska radposter. */
import { num, outflow, str } from "../http";
import type { RawPeriod } from "../normalize";
import type { BalanceItem, CashflowItem, EstimatePeriod, IncomeItem } from "../types";

type Row = Record<string, unknown>;

const abs = (v: unknown) => {
  const n = num(v);
  return n === null ? null : Math.abs(n);
};
const sumOrNull = (...vals: (number | null)[]) =>
  vals.every((v) => v === null) ? null : vals.reduce<number>((s, v) => s + (v ?? 0), 0);

export function mapIncome(r: Row): Partial<Record<IncomeItem, number | null>> {
  const netIncome = num(r.netIncome);
  return {
    revenue: num(r.revenue),
    costOfRevenue: abs(r.costOfRevenue),
    grossProfit: num(r.grossProfit),
    sellingGeneralAdmin: abs(r.sellingGeneralAndAdministrativeExpenses),
    researchDevelopment: abs(r.researchAndDevelopmentExpenses),
    otherOperatingExpenses: num(r.otherExpenses),
    depreciationAmortization: abs(r.depreciationAndAmortization),
    ebitda: num(r.ebitda),
    ebit: num(r.operatingIncome) ?? num(r.ebit),
    interestIncome: num(r.interestIncome),
    interestExpense: abs(r.interestExpense),
    pretaxIncome: num(r.incomeBeforeTax),
    incomeTax: num(r.incomeTaxExpense),
    netIncome: num(r.bottomLineNetIncome) ?? netIncome,
    netIncomeToParent: netIncome,
    minorityInterestIncome: null,
    epsBasic: num(r.eps),
    epsDiluted: num(r.epsDiluted ?? r.epsdiluted),
    sharesBasic: num(r.weightedAverageShsOut),
    sharesDiluted: num(r.weightedAverageShsOutDil),
  };
}

export function mapBalance(r: Row): Partial<Record<BalanceItem, number | null>> {
  const cash = num(r.cashAndCashEquivalents);
  const sti = num(r.shortTermInvestments);
  const leaseCur = num(r.capitalLeaseObligationsCurrent);
  const leaseNonCur = num(r.capitalLeaseObligationsNonCurrent);
  const minority = num(r.minorityInterest);
  return {
    cashAndEquivalents: cash,
    shortTermInvestments: sti,
    cashAndShortTermInvestments: num(r.cashAndShortTermInvestments) ?? sumOrNull(cash, sti),
    receivables: num(r.netReceivables),
    inventory: num(r.inventory),
    otherCurrentAssets: num(r.otherCurrentAssets),
    totalCurrentAssets: num(r.totalCurrentAssets),
    propertyPlantEquipment: num(r.propertyPlantEquipmentNet),
    goodwill: num(r.goodwill),
    intangibleAssets: num(r.intangibleAssets),
    longTermInvestments: num(r.longTermInvestments),
    otherNonCurrentAssets: num(r.otherNonCurrentAssets),
    totalNonCurrentAssets: num(r.totalNonCurrentAssets),
    totalAssets: num(r.totalAssets),
    accountsPayable: num(r.accountPayables),
    shortTermDebt: num(r.shortTermDebt),
    currentLeaseLiabilities: leaseCur,
    otherCurrentLiabilities: num(r.otherCurrentLiabilities),
    totalCurrentLiabilities: num(r.totalCurrentLiabilities),
    longTermDebt: num(r.longTermDebt),
    nonCurrentLeaseLiabilities: leaseNonCur,
    leaseLiabilities: num(r.capitalLeaseObligations) ?? sumOrNull(leaseCur, leaseNonCur),
    otherNonCurrentLiabilities: num(r.otherNonCurrentLiabilities),
    totalNonCurrentLiabilities: num(r.totalNonCurrentLiabilities),
    totalLiabilities: num(r.totalLiabilities),
    equityToParent: num(r.totalStockholdersEquity),
    minorityInterest: minority,
    totalEquity: num(r.totalEquity),
    preferredEquity: num(r.preferredStock),
    sharesOutstanding: null,
  };
}

export function mapCashflow(r: Row): Partial<Record<CashflowItem, number | null>> {
  const capex = outflow(r.capitalExpenditure ?? r.investmentsInPropertyPlantAndEquipment);
  return {
    netIncome: num(r.netIncome),
    depreciationAmortization: num(r.depreciationAndAmortization),
    stockBasedCompensation: num(r.stockBasedCompensation),
    changeInWorkingCapital: num(r.changeInWorkingCapital),
    operatingCashFlow: num(r.netCashProvidedByOperatingActivities ?? r.operatingCashFlow),
    capexPpe: outflow(r.investmentsInPropertyPlantAndEquipment),
    capexIntangibles: null,
    capitalExpenditure: capex,
    acquisitions: num(r.acquisitionsNet),
    investingCashFlow: num(r.netCashProvidedByInvestingActivities),
    debtIssued: null,
    debtRepaid: null,
    netDebtIssuance: num(r.netDebtIssuance),
    leasePrincipalPayments: null,
    dividendsPaid: outflow(r.commonDividendsPaid ?? r.netDividendsPaid),
    shareRepurchases: outflow(r.commonStockRepurchased),
    shareIssuance: num(r.commonStockIssuance),
    financingCashFlow: num(r.netCashProvidedByFinancingActivities),
    netChangeInCash: num(r.netChangeInCash),
  };
}

export function rawPeriods<K extends string>(
  rows: Row[],
  map: (r: Row) => Partial<Record<K, number | null>>,
): RawPeriod<K>[] {
  return rows.flatMap((r) => {
    const periodEnd = str(r.date);
    if (!periodEnd) return [];
    return [{ periodEnd, filingDate: str(r.filingDate), currency: str(r.reportedCurrency), data: map(r) }];
  });
}

export function mapEstimate(r: Row): Omit<EstimatePeriod, "fiscalYear" | "fiscalQuarter"> | null {
  const periodEnd = str(r.date);
  if (!periodEnd) return null;
  return {
    periodType: "annual",
    periodEnd,
    currency: null,
    revenueAvg: num(r.revenueAvg),
    revenueLow: num(r.revenueLow),
    revenueHigh: num(r.revenueHigh),
    revenueAnalysts: num(r.numAnalystsRevenue),
    ebitAvg: num(r.ebitAvg),
    ebitdaAvg: num(r.ebitdaAvg),
    netIncomeAvg: num(r.netIncomeAvg),
    epsAvg: num(r.epsAvg),
    epsLow: num(r.epsLow),
    epsHigh: num(r.epsHigh),
    epsAnalysts: num(r.numAnalystsEps),
    extra: {},
  };
}
