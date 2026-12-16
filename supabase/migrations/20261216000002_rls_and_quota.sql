-- Row Level Security och kvotfunktioner.

-- ---------------------------------------------------------------------------
-- Slå på RLS överallt i public.
-- ---------------------------------------------------------------------------
alter table public.exchanges             enable row level security;
alter table public.companies             enable row level security;
alter table public.financial_statements  enable row level security;
alter table public.prices_daily          enable row level security;
alter table public.fx_rates              enable row level security;
alter table public.estimates             enable row level security;
alter table public.profiles              enable row level security;
alter table public.watchlists            enable row level security;
alter table public.watchlist_items       enable row level security;
alter table public.saved_screens         enable row level security;
alter table public.sync_log              enable row level security;
alter table public.provider_usage_daily  enable row level security;

-- Anonyma användare får ingenting (bolagssidor kräver inloggning).
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;

-- ---------------------------------------------------------------------------
-- Referensdata: inloggade får läsa, bara servern (service role) får skriva.
-- ---------------------------------------------------------------------------
revoke insert, update, delete, truncate on
  public.exchanges, public.companies, public.financial_statements,
  public.prices_daily, public.fx_rates, public.estimates
  from authenticated;

create policy "Inloggade läser börser"     on public.exchanges            for select to authenticated using (true);
create policy "Inloggade läser bolag"      on public.companies            for select to authenticated using (true);
create policy "Inloggade läser rapporter"  on public.financial_statements for select to authenticated using (true);
create policy "Inloggade läser kurser"     on public.prices_daily         for select to authenticated using (true);
create policy "Inloggade läser valutor"    on public.fx_rates             for select to authenticated using (true);
create policy "Inloggade läser estimat"    on public.estimates            for select to authenticated using (true);

-- Driftstabeller: inga policyer alls => bara service role.
revoke all on public.sync_log, public.provider_usage_daily from authenticated;

-- ---------------------------------------------------------------------------
-- Användardata: bara den egna.
-- ---------------------------------------------------------------------------
revoke insert, delete, truncate on public.profiles from authenticated;

create policy "Egen profil: läsa" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "Egen profil: ändra" on public.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "Egna bevakningslistor" on public.watchlists
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "Poster i egna bevakningslistor" on public.watchlist_items
  for all to authenticated
  using (exists (
    select 1 from public.watchlists w
    where w.id = watchlist_id and w.user_id = (select auth.uid())))
  with check (exists (
    select 1 from public.watchlists w
    where w.id = watchlist_id and w.user_id = (select auth.uid())));

create policy "Egna screenerfilter" on public.saved_screens
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Anropsbegränsning per användare (fast tidsfönster).
-- Servern anropar consume_api_quota med användarens egen session innan den
-- gör ett anrop mot data-API:et. Bara cachemissar räknas.
-- ---------------------------------------------------------------------------
create table public.api_usage (
  user_id       uuid not null references auth.users(id) on delete cascade,
  bucket        text not null,
  window_start  timestamptz not null,
  count         integer not null default 0,
  primary key (user_id, bucket, window_start)
);
alter table public.api_usage enable row level security;
revoke all on public.api_usage from anon, authenticated;
grant select on public.api_usage to authenticated;
create policy "Egen förbrukning: läsa" on public.api_usage
  for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.consume_api_quota(
  p_bucket text,
  p_limit integer,
  p_window_seconds integer
)
returns table (allowed boolean, used integer, reset_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user   uuid := auth.uid();
  v_start  timestamptz;
  v_count  integer;
begin
  if v_user is null then
    raise exception 'Inte inloggad' using errcode = '42501';
  end if;
  if p_limit < 1 or p_window_seconds < 1 or p_window_seconds > 86400
     or char_length(p_bucket) not between 1 and 50 then
    raise exception 'Ogiltiga kvotparametrar' using errcode = '22023';
  end if;

  v_start := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);

  insert into public.api_usage as u (user_id, bucket, window_start, count)
  values (v_user, p_bucket, v_start, 1)
  on conflict (user_id, bucket, window_start)
  do update set count = u.count + 1
  returning u.count into v_count;

  -- Städa bort gamla fönster för den här användaren.
  delete from public.api_usage
  where user_id = v_user and window_start < now() - interval '2 days';

  return query select v_count <= p_limit, v_count, v_start + make_interval(secs => p_window_seconds);
end;
$$;

revoke all on function public.consume_api_quota(text, integer, integer) from public, anon;
grant execute on function public.consume_api_quota(text, integer, integer) to authenticated;

-- Global räknare för anrop mot leverantören (bara servern).
create or replace function public.increment_provider_usage(p_provider text, p_calls integer default 1)
returns integer
language sql
security definer
set search_path = ''
as $$
  insert into public.provider_usage_daily as p (provider, day, calls)
  values (p_provider, current_date, p_calls)
  on conflict (provider, day) do update set calls = p.calls + excluded.calls
  returning calls;
$$;

revoke all on function public.increment_provider_usage(text, integer) from public, anon, authenticated;
grant execute on function public.increment_provider_usage(text, integer) to service_role;

-- Funktioner som triggers använder ska inte gå att anropa via API:et.
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.set_updated_at() from public, anon, authenticated;
