-- Grundschema: referensdata (bolag, rapporter, kurser, valutor, estimat)
-- och användardata (profiler, bevakningslistor, sparade screenerfilter).
--
-- Principer:
--  * Referensdata skrivs bara av servern (service role, som går förbi RLS).
--    Inloggade användare får läsa. Anonyma får ingenting.
--  * Användardata skyddas med RLS: varje användare ser bara sina egna rader.
--  * Belopp lagras i den valuta som anges på raden (rapportvaluta för
--    rapporter, handelsvaluta för kurser). Omräkning sker i appen.

create extension if not exists pg_trgm with schema extensions;

-- ---------------------------------------------------------------------------
-- Börser
-- ---------------------------------------------------------------------------
create table public.exchanges (
  code        text primary key,            -- MIC, t.ex. XSTO
  name        text not null,
  country     text not null,               -- ISO 3166-1 alpha-2
  currency    text not null,               -- ISO 4217
  timezone    text not null,
  provider_codes jsonb not null default '{}'::jsonb  -- t.ex. {"eodhd":"ST","fmp":"STO"}
);

insert into public.exchanges (code, name, country, currency, timezone, provider_codes) values
  ('XSTO', 'Nasdaq Stockholm',        'SE', 'SEK', 'Europe/Stockholm',  '{"eodhd":"ST","fmp":"STO"}'),
  ('XPAR', 'Euronext Paris',          'FR', 'EUR', 'Europe/Paris',      '{"eodhd":"PA","fmp":"EURONEXT"}'),
  ('XETR', 'Deutsche Börse Xetra',    'DE', 'EUR', 'Europe/Berlin',     '{"eodhd":"XETRA","fmp":"XETRA"}'),
  ('XNYS', 'New York Stock Exchange', 'US', 'USD', 'America/New_York',  '{"eodhd":"US","fmp":"NYSE"}'),
  ('XNAS', 'Nasdaq (USA)',            'US', 'USD', 'America/New_York',  '{"eodhd":"US","fmp":"NASDAQ"}');

-- ---------------------------------------------------------------------------
-- Bolag
-- ---------------------------------------------------------------------------
create table public.companies (
  id                     bigint generated always as identity primary key,
  exchange_code          text not null references public.exchanges(code),
  ticker                 text not null,
  name                   text not null,
  isin                   text,
  trading_currency       text not null,
  reporting_currency     text,
  accounting_standard    text not null default 'UNKNOWN'
                         check (accounting_standard in ('IFRS', 'US_GAAP', 'OTHER', 'UNKNOWN')),
  accounting_standard_source text not null default 'inferred'
                         check (accounting_standard_source in ('reported', 'inferred')),
  fiscal_year_end_month  smallint check (fiscal_year_end_month between 1 and 12),
  sector                 text,
  industry               text,
  country                text,
  description            text,
  ceo                    text,
  employees              integer,
  website                text,
  ir_url                 text,
  provider               text not null,      -- vilken källa raden kom från
  provider_symbol        text not null,      -- källans symbol, t.ex. ATCO-A.ST
  is_active              boolean not null default true,
  profile_updated_at     timestamptz,
  fundamentals_updated_at timestamptz,
  prices_updated_at      timestamptz,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  unique (exchange_code, ticker),
  unique (provider, provider_symbol)
);

create index companies_name_trgm on public.companies using gin (name extensions.gin_trgm_ops);
create index companies_ticker_trgm on public.companies using gin (ticker extensions.gin_trgm_ops);
create index companies_isin on public.companies (isin);

-- ---------------------------------------------------------------------------
-- Finansiella rapporter, en rad per bolag/rapport/period.
-- data = { kanonisk_nyckel: tal } enligt src/lib/data/types.ts (LINE_ITEMS).
-- TTM lagras inte; den räknas fram ur de fyra senaste kvartalen.
-- ---------------------------------------------------------------------------
create table public.financial_statements (
  company_id      bigint not null references public.companies(id) on delete cascade,
  statement       text not null check (statement in ('income', 'balance', 'cashflow')),
  period_type     text not null check (period_type in ('annual', 'quarterly')),
  period_end      date not null,
  fiscal_year     integer not null,           -- räkenskapsåret perioden tillhör
  fiscal_quarter  smallint check (fiscal_quarter between 1 and 4),  -- null för årsdata
  filing_date     date,
  currency        text not null,
  data            jsonb not null,
  source          text not null,
  fetched_at      timestamptz not null default now(),
  primary key (company_id, statement, period_type, period_end),
  check ((period_type = 'annual') = (fiscal_quarter is null))
);

create index financial_statements_lookup
  on public.financial_statements (company_id, period_type, fiscal_year desc);

-- ---------------------------------------------------------------------------
-- Dagliga kurser (handelsvaluta)
-- ---------------------------------------------------------------------------
create table public.prices_daily (
  company_id  bigint not null references public.companies(id) on delete cascade,
  date        date not null,
  open        numeric,
  high        numeric,
  low         numeric,
  close       numeric not null,
  adj_close   numeric,
  volume      bigint,
  primary key (company_id, date)
);

-- ---------------------------------------------------------------------------
-- Valutakurser: 1 base = rate quote
-- ---------------------------------------------------------------------------
create table public.fx_rates (
  date   date not null,
  base   text not null,
  quote  text not null,
  rate   numeric not null check (rate > 0),
  source text not null,
  primary key (date, base, quote)
);

-- ---------------------------------------------------------------------------
-- Analytikerestimat. En rad per bolag/period/ögonblicksbild, så att
-- revideringar kan följas över tid.
-- ---------------------------------------------------------------------------
create table public.estimates (
  company_id        bigint not null references public.companies(id) on delete cascade,
  period_type       text not null check (period_type in ('annual', 'quarterly')),
  period_end        date not null,
  fiscal_year       integer not null,
  fiscal_quarter    smallint check (fiscal_quarter between 1 and 4),
  as_of             date not null,
  currency          text,
  revenue_avg       numeric,
  revenue_low       numeric,
  revenue_high      numeric,
  revenue_analysts  integer,
  ebit_avg          numeric,
  ebitda_avg        numeric,
  net_income_avg    numeric,
  eps_avg           numeric,
  eps_low           numeric,
  eps_high          numeric,
  eps_analysts      integer,
  extra             jsonb not null default '{}'::jsonb,  -- t.ex. källans revideringsdata
  source            text not null,
  fetched_at        timestamptz not null default now(),
  primary key (company_id, period_type, period_end, as_of)
);

-- ---------------------------------------------------------------------------
-- Användardata
-- ---------------------------------------------------------------------------
create table public.profiles (
  id                  uuid primary key references auth.users(id) on delete cascade,
  display_name        text,
  display_currency    text check (display_currency in ('SEK', 'EUR', 'USD')),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create table public.watchlists (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 100),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index watchlists_user on public.watchlists (user_id);

create table public.watchlist_items (
  watchlist_id  uuid not null references public.watchlists(id) on delete cascade,
  company_id    bigint not null references public.companies(id) on delete cascade,
  added_at      timestamptz not null default now(),
  primary key (watchlist_id, company_id)
);

create table public.saved_screens (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 100),
  filters     jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index saved_screens_user on public.saved_screens (user_id);

-- ---------------------------------------------------------------------------
-- Drift: jobblogg och förbrukning av leverantörens kvot
-- ---------------------------------------------------------------------------
create table public.sync_log (
  id           bigint generated always as identity primary key,
  job          text not null,
  status       text not null check (status in ('running', 'ok', 'error')),
  started_at   timestamptz not null default now(),
  finished_at  timestamptz,
  details      jsonb not null default '{}'::jsonb
);

create table public.provider_usage_daily (
  provider  text not null,
  day       date not null default current_date,
  calls     integer not null default 0,
  primary key (provider, day)
);

-- ---------------------------------------------------------------------------
-- updated_at-trigger
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger companies_updated_at before update on public.companies
  for each row execute function public.set_updated_at();
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger watchlists_updated_at before update on public.watchlists
  for each row execute function public.set_updated_at();
create trigger saved_screens_updated_at before update on public.saved_screens
  for each row execute function public.set_updated_at();

-- Skapa profil automatiskt när en användare registreras.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'));
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
