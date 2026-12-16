@AGENTS.md

# Aktieanalys – projektbeskrivning för Claude

## Mål

En webbapp för fundamental aktieanalys, inspirerad av fiscal.ai. Varje bolag har en egen sida med en kompakt panel av värderingsmått högst upp och under den finansiell data för djup analys. Hela gränssnittet är på svenska. Flera användare har egna konton, bevakningslistor och sparade screenerfilter.

Marknader: Nasdaq Stockholm (XSTO), Euronext Paris (XPAR), Deutsche Börse Xetra (XETR), NYSE (XNYS), Nasdaq USA (XNAS). Vi identifierar börser med MIC-koder.

## Etapper och status

| Etapp | Innehåll | Status |
|---|---|---|
| 1 | Projektstruktur, databas, inloggning, koppling till data-API | Klar, utom verifiering av datakällan (kräver API-nyckel) |
| 2 | Aktiesidan: toppanel + sektion 1–4 för Atlas Copco och Microsoft | Ej påbörjad |
| 3 | Sektion 5–14, valutaväxling | Ej påbörjad |
| 4 | Import och schemalagd uppdatering av alla bolag på de fem börserna | Ej påbörjad |
| 5 | Sök, bevakningslistor, screener | Ej påbörjad |
| 6 | Excelexport, driftsättning | Ej påbörjad |

Arbetssätt: en etapp i taget, stanna efter varje etapp så att användaren kan testa, committa när etappen är klar. Håll den här filen uppdaterad.

## Stack

- Next.js 16 (App Router, Turbopack, `cacheComponents` på) med TypeScript. Läs `node_modules/next/dist/docs/` innan du använder ett Next-API: versionen skiljer sig från äldre kunskap. Till exempel heter `middleware.ts` nu `src/proxy.ts`, och runtime-data (cookies, searchParams) måste läsas inuti `<Suspense>`.
- Supabase: Postgres, inloggning (e-post/lösenord + Google) och RLS. Klienter i `src/lib/supabase/`.
- Tailwind CSS 4, Recharts (från etapp 2), next-intl för texter, zod för validering, Vitest för tester.
- Driftsättning: Vercel. Tunga jobb (import av alla bolag, daglig uppdatering) körs i GitHub Actions eller Supabase pg_cron, inte i Vercel-funktioner (tidsgräns).

## Struktur

```
src/proxy.ts                 förnyar sessionen, skickar oinloggade till /logga-in
src/app/(auth)/              logga-in, registrera, glomt-losenord (publika)
src/app/(app)/               allt som kräver inloggning
src/app/auth/callback|confirm  OAuth- och e-postlänkar
src/lib/auth.ts              requireUser() – sista försvarslinjen i varje sida
src/lib/auth-actions.ts      server actions för inloggning
src/lib/data/types.ts        vår leverantörsoberoende datamodell och kanoniska radposter
src/lib/data/provider.ts     gränssnittet FinancialDataProvider
src/lib/data/eodhd|fmp/      adaptrar (index.ts = nätverk, mapping.ts = ren översättning)
src/lib/data/registry.ts     väljer källa per förmåga (env)
src/lib/data/store.ts        cache-först: läs databasen, hämta vid behov, spara
src/lib/data/fiscal.ts       räkenskapsår och kvartal (brutna år)
src/lib/metrics/             nyckeltal (rena funktioner, testade)
src/lib/format/              svenska tal- och datumformat
src/lib/rate-limit.ts        kvot per användare mot data-API:et
messages/sv.json             ALLA texter i gränssnittet
supabase/migrations/         schema, RLS och SQL-funktioner
scripts/verify-provider.ts   verifierar datakällans täckning
test/integration/            RLS-tester mot lokal Supabase
```

## Konventioner

### Säkerhet
- Alla anrop till data-API:et går via servern. Filer som pratar med källan börjar med `import "server-only"`. Webbläsaren pratar bara med vår egen server och med Supabase Auth.
- API-nycklar ligger i miljövariabler (`.env.local` lokalt, Vercel i produktion) och committas aldrig. `.env.example` visar vilka som finns.
- `createAdminClient()` (hemlig nyckel, går förbi RLS) används bara för att skriva referensdata och läsa driftstatistik. Aldrig för användardata.
- Referensdata (bolag, rapporter, kurser, valutor, estimat) går att läsa för inloggade och skrivs bara av servern. Användardata (profiler, bevakningslistor, screenerfilter, kvot) skyddas med RLS så att varje användare bara når sina egna rader. Anonyma når ingenting.
- Kvot: `consume_api_quota` räknar per användare och tidsfönster (minut och dygn). Bara cachemissar, alltså faktiska anrop mot källan, räknas. Gränser i `RATE_LIMIT_PER_MINUTE` och `RATE_LIMIT_PER_DAY`.
- `?next=` efter inloggning valideras med `safeNextPath` (inga externa adresser).

### Språk och format
- Ingen text i komponenter. Allt står i `messages/sv.json` och hämtas med `useTranslations`/`getTranslations`. Engelska läggs till som `messages/en.json` med samma nycklar.
- Tal formateras bara med `src/lib/format`: mellanslag (hårt, U+00A0) som tusentalsavgränsare, komma som decimaltecken (1 234,5), vanligt bindestreck som minus, "–" för saknat värde, procent som "12,3 %", multiplar som "15,2x".
- Datum: ÅÅÅÅ-MM-DD. Tidpunkter visas i svensk tid (Europe/Stockholm).
- Svenska termer: resultaträkning, balansräkning, kassaflödesanalys, rörelseresultat, nettoskuld, direktavkastning, soliditet. Vedertagna förkortningar behålls: P/E, EV/EBIT, EV/EBITDA, P/S, P/B, ROE, ROA, ROIC, EBITDA, TTM, CAGR.
- I tabeller: siffror högerjusterade med tabellsiffror (klassen `num`), negativa värden i rött (klassen `neg`, se `isNegative`).
- Visa alltid källa och datum för senaste uppdatering bredvid data.

### Design
- Ren, tät, professionell layout. Ljust och mörkt läge via klassen `.dark` på `<html>` (sätts innan första målningen av `ThemeScript`). Färger som CSS-variabler i `globals.css` (`bg`, `surface`, `border`, `text`, `muted`, `accent`, `negative`, `positive`).

### Datamodell
- Rapporter lagras i `financial_statements` med en rad per bolag, rapport (`income`/`balance`/`cashflow`), periodtyp (`annual`/`quarterly`) och periodslut. Själva värdena ligger i `data` (jsonb) med nycklarna i `INCOME_ITEMS`, `BALANCE_ITEMS` och `CASHFLOW_ITEMS` i `src/lib/data/types.ts`.
- Belopp lagras i rapportvaluta (`currency` på raden). Kurser lagras i handelsvaluta. Omräkning till SEK/EUR/USD görs i appen med `fx_rates`.
- Teckenkonvention: värden som i rapporten. Utflöden i kassaflödesanalysen (capex, utdelningar, återköp, amorteringar) är negativa. Kostnader i resultaträkningen (kostnad sålda varor, räntekostnader osv.) lagras som positiva belopp. Adaptrarna normaliserar detta.
- TTM lagras inte, den räknas fram (`src/lib/metrics/ttm.ts`).
- Redovisningsstandard: källorna anger den inte. Den härleds från hemland (US → US GAAP, EU/EES/UK → IFRS, annars okänd) och märks `accounting_standard_source = 'inferred'`. Visa "härledd" i gränssnittet.

### Räkenskapsår och kvartal (`src/lib/data/fiscal.ts`)
- Ett räkenskapsår namnges efter kalenderåret då det slutar. Microsofts år 2024-07-01 – 2025-06-30 är räkenskapsår 2025 och visas som "2024/25". Kalenderår visas som "2025".
- Ett periodslut under de första 7 dagarna i en månad räknas till föregående månad (52/53-veckorsår).
- Kvartal räknas från räkenskapsårets start: Q4 slutar i bokslutsmånaden. Microsofts kvartal som slutar 2025-09-30 är "Q1 2025/26".
- Bokslutsmånaden härleds ur årsboksluten (vanligaste månaden), annars källans uppgift, annars december.
- Varje siffra i gränssnittet ska kunna kopplas till sin period: visa periodetikett och periodslut (t.ex. i tooltip).

## Definitioner av nyckeltal

Alla belopp i samma valuta innan kvoter räknas (se Datamodell). En multipel med nämnare ≤ 0 visas som "–" (ej meningsfull), inte som ett negativt tal. Funktionerna finns i `src/lib/metrics/` och har tester.

**TTM**: summan av de fyra senaste kvartalen för poster i resultat- och kassaflödesanalysen, bara om kvartalen följer på varandra (80–100 dagar mellan periodsluten) och alla fyra har värdet. För balansposter: senaste kvartalet.

**Toppanelen**
- Börsvärde = senaste kurs × antal utestående aktier (alla aktieslag).
- Total skuld = kortfristiga + långfristiga räntebärande skulder + leasingskulder. Leasingskulder redovisas även separat.
- Kassa och kortfristiga placeringar = likvida medel + kortfristiga placeringar.
- Nettoskuld = total skuld (inkl. leasing) − kassa och kortfristiga placeringar. Negativ = nettokassa.
- Enterprise value (EV) = börsvärde + nettoskuld + minoritetsintressen + preferensaktier.
- P/E (TTM) = börsvärde / resultat hänförligt till moderbolagets aktieägare (TTM).
- Forward P/E = kurs / konsensus för vinst per aktie nästa räkenskapsår (första räkenskapsår efter det senast rapporterade helåret).
- EV/EBIT = EV / rörelseresultat (TTM). EV/EBITDA = EV / EBITDA (TTM).
- EV/Sales = EV / nettoomsättning (TTM). P/S = börsvärde / nettoomsättning (TTM).
- P/B = börsvärde / eget kapital hänförligt till moderbolagets aktieägare (senaste kvartalet).
- Fritt kassaflöde (FCF) = kassaflöde från den löpande verksamheten − investeringar i materiella och immateriella anläggningstillgångar.
- FCF efter leasing = FCF − amortering av leasingskulder. Gör IFRS-bolag (där amorteringen ligger i finansieringsverksamheten enligt IFRS 16) jämförbara med US GAAP-bolag (där operationella leasingbetalningar redan ligger i den löpande verksamheten). Saknas uppgift om leasingamorteringar visas "–", inte FCF.
- FCF yield = FCF (TTM) / börsvärde. Visas även med FCF efter leasing.
- Direktavkastning = utdelning per aktie de senaste tolv månaderna / kurs.
- Nettoskuld/EBITDA = nettoskuld / EBITDA (TTM). "–" om EBITDA ≤ 0.
- Antal aktier (utspädda) = vägt genomsnitt efter utspädning för senaste kvartalet.

**Lönsamhet (etapp 3)**
- Bruttomarginal = bruttoresultat / nettoomsättning. EBITDA-, EBIT- och nettomarginal på samma sätt (nettomarginal med resultat hänförligt till moderbolagets aktieägare).
- ROE = resultat hänförligt till moderbolagets aktieägare / genomsnittligt eget kapital hänförligt till moderbolagets aktieägare (ingående och utgående balans).
- ROA = årets resultat / genomsnittliga totala tillgångar.
- ROIC = rörelseresultat × (1 − skattesats) / genomsnittligt investerat kapital. Skattesats = skatt / resultat före skatt, begränsad till 0–40 %, annars 25 %. Investerat kapital = eget kapital (totalt) + total skuld (inkl. leasing) − kassa och kortfristiga placeringar.

**Tillväxt (etapp 3)**
- Årlig tillväxt = värde / föregående års värde − 1. "–" om föregående värde ≤ 0.
- CAGR över n år = (värde_t / värde_t−n)^(1/n) − 1. "–" om något av värdena ≤ 0.

**Kapitalstruktur (etapp 3)**
- Soliditet = summa eget kapital / summa tillgångar.
- Skuldsättningsgrad = total skuld (inkl. leasing) / summa eget kapital. Nettoskuldsättningsgrad = nettoskuld / summa eget kapital.
- Räntetäckningsgrad = rörelseresultat / räntekostnader.
- Kassalikviditet = (omsättningstillgångar − varulager) / kortfristiga skulder.

**Kapitalallokering (etapp 3)**
- Utdelningsandel = utbetald utdelning / resultat hänförligt till moderbolagets aktieägare.
- Förändring i antal aktier = utspädda aktier / samma mått ett år tidigare − 1.

## Datakälla

- Primär: EODHD (`DATA_PROVIDER=eodhd`). Reserv: Financial Modeling Prep (`fmp`). Valet kan göras per förmåga med `DATA_PROVIDER_<FÖRMÅGA>` (`FUNDAMENTALS`, `PRICES`, `ESTIMATES`, `REFERENCE`, `FX`).
- Ny källa: skapa `src/lib/data/<namn>/` med `mapping.ts` och `index.ts` som implementerar `FinancialDataProvider`, lägg till i `registry.ts`, och skriv mappningstester.
- Kända luckor (från kod och dokumentation, ska bekräftas med verifieringsskriptet):
  - EODHD: inga EBIT/EBITDA-estimat (bara omsättning och vinst per aktie, två år framåt), ingen uppdelning av leasingskuld i kort/lång del, inga leasingamorteringar, inget vägt genomsnitt av utspädda aktier per period. Fundamenta-anropet kostar flera krediter, så svaret återanvänds i 60 s.
  - FMP: har EBIT/EBITDA-estimat och leasingskuld uppdelad. Saknar också leasingamorteringar.
  - Ingen av källorna anger redovisningsstandard eller länk till investerarsidan.
- Verifiering: `npm run verify:provider [eodhd|fmp]` skriver `docs/datakalla-verifiering-<källa>.md`. Krav: minst 10 år årsdata i alla tre rapporter och minst 12 kvartal för ett bolag per börs. Måste vara godkänd innan etapp 2.
- Cache: fundamenta räknas som färska i 7 dagar (`FUNDAMENTALS_MAX_AGE_MS`). Kurser uppdateras dagligen av ett schemalagt jobb (etapp 4).

## Kommandon

```bash
npm run dev                 # utvecklingsserver på http://localhost:3000
npm run db:start            # lokal Supabase i Docker (kör migreringar)
npm run db:reset            # återskapa lokal databas från migreringarna
npm run db:types            # generera src/lib/supabase/database.types.ts
npm test                    # enhetstester (nyckeltal, format, mappning)
npm run test:integration    # RLS- och kvottester mot lokal Supabase
npm run typecheck && npm run lint
npm run verify:provider     # verifiera datakällan
```

Efter en ny migrering: `npm run db:reset && npm run db:types`.

## Fallgropar

- `Intl` på `sv-SE` använder U+2212 som minus och U+00A0/U+202F som mellanslag. Använd alltid `src/lib/format`, aldrig `toLocaleString` direkt.
- Supabase-JWT ska verifieras med `auth.getClaims()`, inte `getSession()`.
- Med `cacheComponents` måste sidor som läser cookies eller searchParams göra det inuti `<Suspense>`.
- Node:s inbyggda `fetch` ignorerar `HTTPS_PROXY`. I miljöer med proxy (t.ex. Claude Code i molnet) körs skript med `NODE_USE_ENV_PROXY=1`.
- EODHD tar API-nyckeln som parameter i URL:en. Logga aldrig hela URL:er från `fetchJson`, bara sökvägen.
