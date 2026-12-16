import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { consumeProviderQuota } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database, Json } from "@/lib/supabase/database.types";
import type { FinancialDataProvider } from "./provider";
import { providerFor } from "./registry";
import type {
  CompanyProfile,
  EstimatePeriod,
  FinancialStatements,
  FxRate,
  Listing,
  PriceBar,
  StatementPeriod,
  StatementType,
} from "./types";

/** Hur länge cachade fundamenta räknas som färska innan de hämtas på nytt. */
export const FUNDAMENTALS_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

type UserClient = SupabaseClient<Database>;
type CompanyRow = Database["public"]["Tables"]["companies"]["Row"];

/**
 * Hämtar ett bolag ur databasen. Saknas det, eller är fundamenta äldre än
 * FUNDAMENTALS_MAX_AGE_MS, hämtas profil och rapporter från källan (vilket
 * förbrukar användarens kvot) och sparas.
 */
export async function getOrFetchCompany(user: UserClient, listing: Listing): Promise<CompanyRow> {
  const { data: existing, error } = await user
    .from("companies")
    .select("*")
    .eq("exchange_code", listing.exchange)
    .eq("ticker", listing.ticker)
    .maybeSingle();
  if (error) throw error;

  const fresh =
    existing?.fundamentals_updated_at &&
    Date.now() - new Date(existing.fundamentals_updated_at).getTime() < FUNDAMENTALS_MAX_AGE_MS;
  if (existing && fresh) return existing;

  await consumeProviderQuota(user);
  return refreshCompany(listing);
}

/** Hämtar profil och rapporter från källan och skriver dem (service role). */
export async function refreshCompany(listing: Listing, provider: FinancialDataProvider = providerFor("fundamentals")) {
  const [profile, statements] = await Promise.all([
    provider.getProfile(listing),
    provider.getFinancialStatements(listing),
  ]);
  const company = await upsertCompany(profile, provider.id);
  await saveStatements(company.id, statements, provider.id);
  const { data, error } = await createAdminClient()
    .from("companies")
    .update({ fundamentals_updated_at: new Date().toISOString() })
    .eq("id", company.id)
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

export async function upsertCompany(p: CompanyProfile, source: string): Promise<CompanyRow> {
  const { data, error } = await createAdminClient()
    .from("companies")
    .upsert(
      {
        exchange_code: p.listing.exchange,
        ticker: p.listing.ticker,
        name: p.name,
        isin: p.isin,
        trading_currency: p.tradingCurrency,
        reporting_currency: p.reportingCurrency,
        accounting_standard: p.accountingStandard,
        accounting_standard_source: p.accountingStandardSource,
        fiscal_year_end_month: p.fiscalYearEndMonth,
        sector: p.sector,
        industry: p.industry,
        country: p.country,
        description: p.description,
        ceo: p.ceo,
        employees: p.employees,
        website: p.website,
        ir_url: p.irUrl,
        provider: source,
        provider_symbol: p.providerSymbol,
        profile_updated_at: new Date().toISOString(),
      },
      { onConflict: "exchange_code,ticker" },
    )
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

export async function saveStatements(companyId: number, s: FinancialStatements, source: string) {
  const rows = (Object.entries(s) as [StatementType, StatementPeriod[]][]).flatMap(([statement, periods]) =>
    periods.map((p) => ({
      company_id: companyId,
      statement,
      period_type: p.periodType,
      period_end: p.periodEnd,
      fiscal_year: p.fiscalYear,
      fiscal_quarter: p.fiscalQuarter,
      filing_date: p.filingDate,
      currency: p.currency,
      data: p.data as NonNullable<Json>,
      source,
      fetched_at: new Date().toISOString(),
    })),
  );
  if (rows.length === 0) return;
  const { error } = await createAdminClient()
    .from("financial_statements")
    .upsert(rows, { onConflict: "company_id,statement,period_type,period_end" });
  if (error) throw error;
}

export async function savePrices(companyId: number, bars: PriceBar[]) {
  const admin = createAdminClient();
  for (let i = 0; i < bars.length; i += 1000) {
    const chunk = bars.slice(i, i + 1000).map((b) => ({
      company_id: companyId,
      date: b.date,
      open: b.open,
      high: b.high,
      low: b.low,
      close: b.close,
      adj_close: b.adjClose,
      volume: b.volume === null ? null : Math.round(b.volume),
    }));
    const { error } = await admin.from("prices_daily").upsert(chunk, { onConflict: "company_id,date" });
    if (error) throw error;
  }
  await admin.from("companies").update({ prices_updated_at: new Date().toISOString() }).eq("id", companyId);
}

export async function saveEstimates(companyId: number, estimates: EstimatePeriod[], source: string, asOf: string) {
  if (estimates.length === 0) return;
  const { error } = await createAdminClient()
    .from("estimates")
    .upsert(
      estimates.map((e) => ({
        company_id: companyId,
        period_type: e.periodType,
        period_end: e.periodEnd,
        fiscal_year: e.fiscalYear,
        fiscal_quarter: e.fiscalQuarter,
        as_of: asOf,
        currency: e.currency,
        revenue_avg: e.revenueAvg,
        revenue_low: e.revenueLow,
        revenue_high: e.revenueHigh,
        revenue_analysts: e.revenueAnalysts,
        ebit_avg: e.ebitAvg,
        ebitda_avg: e.ebitdaAvg,
        net_income_avg: e.netIncomeAvg,
        eps_avg: e.epsAvg,
        eps_low: e.epsLow,
        eps_high: e.epsHigh,
        eps_analysts: e.epsAnalysts,
        extra: e.extra as NonNullable<Json>,
        source,
      })),
      { onConflict: "company_id,period_type,period_end,as_of" },
    );
  if (error) throw error;
}

export async function saveFxRates(rates: FxRate[], source: string) {
  if (rates.length === 0) return;
  const { error } = await createAdminClient()
    .from("fx_rates")
    .upsert(rates.map((r) => ({ ...r, source })), { onConflict: "date,base,quote" });
  if (error) throw error;
}
