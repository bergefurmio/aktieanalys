/**
 * Grundläggande nyckeltal. Alla funktioner är rena och returnerar null när
 * indata saknas eller när kvoten saknar mening (se CLAUDE.md för
 * definitionerna).
 *
 * VALUTA: anroparen ansvarar för att alla belopp är i samma valuta.
 * Börsvärde är i handelsvaluta, rapporter i rapportvaluta; räkna om
 * innan kvoter beräknas.
 *
 * TECKEN: kassaflödesposter följer rapporten, utflöden är negativa
 * (capex, leasingamorteringar, utdelningar).
 */

export type Maybe = number | null | undefined;

const ok = (v: Maybe): v is number => typeof v === "number" && Number.isFinite(v);

/** a / b, null om något saknas eller b = 0. */
export function ratio(a: Maybe, b: Maybe): number | null {
  if (!ok(a) || !ok(b) || b === 0) return null;
  return a / b;
}

/**
 * Värderingsmultipel (P/E, EV/EBIT ...). null om nämnaren är ≤ 0, eftersom en
 * multipel på negativt resultat saknar mening.
 */
export function multiple(value: Maybe, denominator: Maybe): number | null {
  if (!ok(value) || !ok(denominator) || denominator <= 0) return null;
  return value / denominator;
}

/** Summa där null räknas som 0, men bara om minst ett värde finns. */
export function sumKnown(...vals: Maybe[]): number | null {
  const known = vals.filter(ok);
  return known.length === 0 ? null : known.reduce((s, v) => s + v, 0);
}

// ---------------------------------------------------------------------------
// Fritt kassaflöde
// ---------------------------------------------------------------------------

/**
 * Fritt kassaflöde = kassaflöde från löpande verksamhet − investeringar i
 * materiella och immateriella anläggningstillgångar.
 * capex anges med tecken som i rapporten (negativt), men positivt värde
 * tolkas också som ett utflöde.
 */
export function freeCashFlow(operatingCashFlow: Maybe, capex: Maybe): number | null {
  if (!ok(operatingCashFlow)) return null;
  return operatingCashFlow - Math.abs(ok(capex) ? capex : 0);
}

/**
 * Fritt kassaflöde efter leasingamorteringar. Gör IFRS- och US GAAP-bolag
 * jämförbara: under IFRS 16 ligger amorteringen av leasingskulden i
 * finansieringsverksamheten, medan operationella leasingbetalningar under
 * US GAAP redan ligger i den löpande verksamheten.
 * Saknas uppgift om leasingamorteringar blir resultatet null (inte samma som
 * FCF), så att avsaknaden syns.
 */
export function freeCashFlowAfterLeases(fcf: Maybe, leasePrincipalPayments: Maybe): number | null {
  if (!ok(fcf) || !ok(leasePrincipalPayments)) return null;
  return fcf - Math.abs(leasePrincipalPayments);
}

// ---------------------------------------------------------------------------
// Skuld och företagsvärde
// ---------------------------------------------------------------------------

export type DebtInput = {
  shortTermDebt: Maybe;
  longTermDebt: Maybe;
  /** Total leasingskuld. Används om kort/lång del saknas. */
  leaseLiabilities: Maybe;
  currentLeaseLiabilities?: Maybe;
  nonCurrentLeaseLiabilities?: Maybe;
};

export type DebtBreakdown = {
  /** Räntebärande skuld utom leasing. */
  financialDebt: number | null;
  leaseLiabilities: number | null;
  /** financialDebt + leaseLiabilities. */
  totalDebt: number | null;
};

export function debtBreakdown(d: DebtInput): DebtBreakdown {
  const financialDebt = sumKnown(d.shortTermDebt, d.longTermDebt);
  const leases = sumKnown(d.currentLeaseLiabilities, d.nonCurrentLeaseLiabilities) ?? (ok(d.leaseLiabilities) ? d.leaseLiabilities : null);
  return { financialDebt, leaseLiabilities: leases, totalDebt: sumKnown(financialDebt, leases) };
}

/** Nettoskuld = total skuld (inkl. leasing) − kassa och kortfristiga placeringar. Negativ = nettokassa. */
export function netDebt(totalDebt: Maybe, cashAndShortTermInvestments: Maybe): number | null {
  if (!ok(totalDebt) && !ok(cashAndShortTermInvestments)) return null;
  return (ok(totalDebt) ? totalDebt : 0) - (ok(cashAndShortTermInvestments) ? cashAndShortTermInvestments : 0);
}

/**
 * Enterprise value = börsvärde + nettoskuld (inkl. leasing)
 *   + minoritetsintressen + preferensaktier.
 */
export function enterpriseValue(input: {
  marketCap: Maybe;
  netDebt: Maybe;
  minorityInterest?: Maybe;
  preferredEquity?: Maybe;
}): number | null {
  if (!ok(input.marketCap)) return null;
  return input.marketCap + (sumKnown(input.netDebt, input.minorityInterest, input.preferredEquity) ?? 0);
}

/** Börsvärde = kurs × antal aktier. */
export function marketCap(price: Maybe, shares: Maybe): number | null {
  if (!ok(price) || !ok(shares) || shares <= 0) return null;
  return price * shares;
}

/** Nettoskuld/EBITDA. Meningslöst vid EBITDA ≤ 0 => null. Negativ kvot = nettokassa. */
export function netDebtToEbitda(netDebtValue: Maybe, ebitda: Maybe): number | null {
  if (!ok(netDebtValue) || !ok(ebitda) || ebitda <= 0) return null;
  return netDebtValue / ebitda;
}

/** Avkastning (FCF yield, direktavkastning): täljare / nämnare, nämnare måste vara > 0. */
export function yieldOf(numerator: Maybe, denominator: Maybe): number | null {
  if (!ok(numerator) || !ok(denominator) || denominator <= 0) return null;
  return numerator / denominator;
}
