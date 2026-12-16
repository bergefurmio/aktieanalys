/**
 * Verifierar att datakällan har tillräcklig historik och täckning för ett
 * referensbolag per börs, och skriver en rapport till docs/.
 *
 *   npm run verify:provider              # källan i DATA_PROVIDER
 *   npm run verify:provider -- fmp       # en viss källa
 *
 * Kräver API-nyckeln i .env.local. Skriptet skriver inget till databasen.
 */
import { config } from "dotenv";
import { mkdirSync, writeFileSync } from "node:fs";
import { EodhdProvider } from "../src/lib/data/eodhd";
import { FmpProvider } from "../src/lib/data/fmp";
import type { FinancialDataProvider, ProviderId } from "../src/lib/data/provider";
import type { BalanceItem, CashflowItem, IncomeItem, Listing, StatementPeriod } from "../src/lib/data/types";

config({ path: ".env.local", quiet: true });

const REFERENCE: (Listing & { label: string })[] = [
  { exchange: "XSTO", ticker: "ATCO-A", label: "Atlas Copco (Nasdaq Stockholm)" },
  { exchange: "XPAR", ticker: "MC", label: "LVMH (Euronext Paris)" },
  { exchange: "XETR", ticker: "SAP", label: "SAP (Xetra)" },
  { exchange: "XNYS", ticker: "KO", label: "Coca-Cola (NYSE)" },
  { exchange: "XNAS", ticker: "MSFT", label: "Microsoft (Nasdaq)" },
];

const REQUIRED_YEARS = 10;
const REQUIRED_QUARTERS = 12;

const INCOME_KEYS: IncomeItem[] = ["revenue", "grossProfit", "ebitda", "ebit", "interestExpense", "netIncomeToParent", "epsDiluted", "sharesDiluted"];
const BALANCE_KEYS: BalanceItem[] = ["cashAndShortTermInvestments", "shortTermDebt", "longTermDebt", "leaseLiabilities", "currentLeaseLiabilities", "totalEquity", "totalAssets", "minorityInterest"];
const CASHFLOW_KEYS: CashflowItem[] = ["operatingCashFlow", "capitalExpenditure", "capexIntangibles", "leasePrincipalPayments", "dividendsPaid", "shareRepurchases"];

type Row = {
  label: string;
  symbol: string;
  ok: boolean;
  error?: string;
  reportingCurrency?: string | null;
  standard?: string;
  fyEnd?: number | null;
  annualYears?: number;
  annualRange?: string;
  quarters?: number;
  balanceYears?: number;
  cashflowYears?: number;
  pricesFrom?: string;
  estimatesAnnual?: number;
  estimateYears?: string;
  hasEbitEstimate?: boolean;
  coverage?: Record<string, number>;
};

function provider(id: ProviderId, onCall: () => void): FinancialDataProvider {
  if (id === "eodhd") return new EodhdProvider(process.env.EODHD_API_KEY ?? "", onCall);
  return new FmpProvider(process.env.FMP_API_KEY ?? "", onCall);
}

function coverage<K extends string>(periods: StatementPeriod<K>[], keys: K[], n: number): Record<string, number> {
  const recent = periods.filter((p) => p.periodType === "annual").slice(0, n);
  const out: Record<string, number> = {};
  for (const k of keys) {
    const have = recent.filter((p) => typeof p.data[k] === "number").length;
    out[k] = recent.length ? have / recent.length : 0;
  }
  return out;
}

async function verifyOne(p: FinancialDataProvider, l: Listing & { label: string }): Promise<Row> {
  const symbol = p.toProviderSymbol(l);
  try {
    const tenYearsAgo = new Date(Date.now() - 10.5 * 365.25 * 86_400_000).toISOString().slice(0, 10);
    const [profile, st, prices, est] = await Promise.all([
      p.getProfile(l),
      p.getFinancialStatements(l),
      p.getPriceHistory(l, tenYearsAgo),
      p.getEstimates(l).catch(() => []),
    ]);
    const annual = st.income.filter((x) => x.periodType === "annual");
    const quarters = st.income.filter((x) => x.periodType === "quarterly");
    const annualEst = est.filter((e) => e.periodType === "annual");
    const lastActual = annual[0]?.periodEnd ?? "";
    const forward = annualEst.filter((e) => e.periodEnd > lastActual);
    const row: Row = {
      label: l.label,
      symbol,
      ok: false,
      reportingCurrency: profile.reportingCurrency,
      standard: `${profile.accountingStandard} (${profile.accountingStandardSource === "inferred" ? "härledd" : "rapporterad"})`,
      fyEnd: profile.fiscalYearEndMonth,
      annualYears: annual.length,
      annualRange: annual.length ? `${annual.at(-1)!.periodEnd} – ${annual[0].periodEnd}` : "–",
      quarters: quarters.length,
      balanceYears: st.balance.filter((x) => x.periodType === "annual").length,
      cashflowYears: st.cashflow.filter((x) => x.periodType === "annual").length,
      pricesFrom: prices.map((b) => b.date).sort()[0] ?? "–",
      estimatesAnnual: forward.length,
      estimateYears: forward.map((e) => e.fiscalYear).sort().join(", ") || "–",
      hasEbitEstimate: forward.some((e) => e.ebitAvg !== null),
      coverage: {
        ...coverage(st.income, INCOME_KEYS, REQUIRED_YEARS),
        ...coverage(st.balance, BALANCE_KEYS, REQUIRED_YEARS),
        ...coverage(st.cashflow, CASHFLOW_KEYS, REQUIRED_YEARS),
      },
    };
    row.ok =
      (row.annualYears ?? 0) >= REQUIRED_YEARS &&
      (row.balanceYears ?? 0) >= REQUIRED_YEARS &&
      (row.cashflowYears ?? 0) >= REQUIRED_YEARS &&
      (row.quarters ?? 0) >= REQUIRED_QUARTERS;
    return row;
  } catch (err) {
    return { label: l.label, symbol, ok: false, error: (err as Error).message };
  }
}

const pct = (v: number | undefined) => (v === undefined ? "–" : `${Math.round(v * 100)} %`);
const yn = (b: boolean | undefined) => (b === undefined ? "–" : b ? "ja" : "nej");

async function main() {
  const arg = process.argv[2];
  const id = (arg === "eodhd" || arg === "fmp" ? arg : process.env.DATA_PROVIDER ?? "eodhd") as ProviderId;
  let calls = 0;
  const p = provider(id, () => void calls++);
  console.log(`Verifierar ${p.displayName} …`);

  const rows: Row[] = [];
  for (const l of REFERENCE) {
    process.stdout.write(`  ${l.label} … `);
    const r = await verifyOne(p, l);
    rows.push(r);
    console.log(r.error ? `FEL: ${r.error}` : `${r.annualYears} år, ${r.quarters} kvartal ${r.ok ? "OK" : "UNDERKÄND"}`);
  }

  const today = new Date().toISOString().slice(0, 10);
  const allOk = rows.every((r) => r.ok);
  const keys = [...INCOME_KEYS, ...BALANCE_KEYS, ...CASHFLOW_KEYS];
  const md = [
    `# Verifiering av datakälla: ${p.displayName}`,
    "",
    `Körd ${today}. Krav: minst ${REQUIRED_YEARS} års årsdata i alla tre rapporter och minst ${REQUIRED_QUARTERS} kvartal, för ett bolag per börs.`,
    `Anrop mot källan under körningen: ${calls}.`,
    "",
    `**Resultat: ${allOk ? "GODKÄND – alla fem börser uppfyller kravet" : "UNDERKÄND – se tabellen"}**`,
    "",
    "## Historik",
    "",
    "| Bolag | Symbol | Rapportvaluta | Standard | Bokslutsmånad | År (RR) | Period | Kvartal | År (BR) | År (KF) | Kurser från | Estimat (år framåt) | EBIT-estimat | Krav |",
    "|---|---|---|---|---:|---:|---|---:|---:|---:|---|---|---|---|",
    ...rows.map((r) =>
      r.error
        ? `| ${r.label} | ${r.symbol} | – | – | – | – | – | – | – | – | – | – | – | FEL: ${r.error.replace(/\|/g, "/")} |`
        : `| ${r.label} | ${r.symbol} | ${r.reportingCurrency ?? "–"} | ${r.standard} | ${r.fyEnd ?? "–"} | ${r.annualYears} | ${r.annualRange} | ${r.quarters} | ${r.balanceYears} | ${r.cashflowYears} | ${r.pricesFrom} | ${r.estimatesAnnual} (${r.estimateYears}) | ${yn(r.hasEbitEstimate)} | ${r.ok ? "OK" : "underkänd"} |`,
    ),
    "",
    `## Fälttäckning (andel av de senaste ${REQUIRED_YEARS} årsboksluten där fältet har ett värde)`,
    "",
    `| Fält | ${rows.map((r) => r.symbol).join(" | ")} |`,
    `|---|${rows.map(() => "---:").join("|")}|`,
    ...keys.map((k) => `| ${k} | ${rows.map((r) => pct(r.coverage?.[k])).join(" | ")} |`),
    "",
    "## Att notera",
    "",
    "- Redovisningsstandard anges inte av källan utan härleds från bolagets hemland (US → US GAAP, EU/EES/UK → IFRS).",
    "- Fält med låg täckning (t.ex. leasingamorteringar) gör att vissa nyckeltal visas som \"–\" med en förklaring i stället för en gissning.",
    "",
  ].join("\n");

  mkdirSync("docs", { recursive: true });
  const file = `docs/datakalla-verifiering-${id}.md`;
  writeFileSync(file, md);
  console.log(`\n${allOk ? "GODKÄND" : "UNDERKÄND"}. Rapport: ${file}`);
  process.exitCode = allOk ? 0 : 1;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
