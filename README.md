# Aktieanalys

Webbapp för fundamental aktieanalys av bolag på Nasdaq Stockholm, Euronext Paris, Xetra, NYSE och Nasdaq. Gränssnittet är på svenska. Mål, konventioner och definitioner av nyckeltal finns i [CLAUDE.md](CLAUDE.md).

## Kom igång lokalt

Krav: Node 22+ och Docker (för lokal Supabase).

```bash
npm install
```

```bash
npm run db:start
```

`db:start` startar Supabase i Docker och kör migreringarna. Hämta sedan nycklarna:

```bash
npx supabase status -o env
```

Kopiera `.env.example` till `.env.local` och fyll i `NEXT_PUBLIC_SUPABASE_URL` (API_URL), `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (PUBLISHABLE_KEY), `SUPABASE_SECRET_KEY` (SECRET_KEY) och din API-nyckel för datakällan (`EODHD_API_KEY` eller `FMP_API_KEY`).

```bash
npm run dev
```

Öppna http://localhost:3000. Lokalt krävs ingen e-postbekräftelse; mejl som skickas (t.ex. lösenordsåterställning) syns i Mailpit på http://127.0.0.1:54324.

## Testa etapp 1

1. Skapa två konton på `/registrera`, logga ut och in igen. Försök med fel lösenord.
2. Besök `/` eller `/bolag/XSTO/ATCO-A` utloggad: du ska skickas till inloggningen.
3. Glömt lösenord: begär en länk, öppna mejlet i Mailpit, välj nytt lösenord.
4. Växla ljust/mörkt läge med knappen uppe till höger.
5. Kör testerna:

```bash
npm test
```

```bash
npm run test:integration
```

6. Verifiera datakällan (kräver API-nyckel i `.env.local`):

```bash
npm run verify:provider
```

Rapporten hamnar i `docs/datakalla-verifiering-<källa>.md`.

## Google-inloggning

1. Google Cloud Console → APIs & Services → Credentials → Create credentials → OAuth client ID, typ "Web application".
2. Authorized redirect URI:
   - Lokalt: `http://127.0.0.1:54321/auth/v1/callback`
   - Produktion: `https://<projekt-ref>.supabase.co/auth/v1/callback`
3. Lokalt: lägg klient-id och hemlighet i miljön innan `npm run db:start`:
   `SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID` och `SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET` (läses av `supabase/config.jsonc`).
4. Produktion: Supabase Dashboard → Authentication → Providers → Google, fyll i samma värden.

## Supabase i molnet

1. Skapa ett projekt på supabase.com (region t.ex. eu-north-1 Stockholm).
2. Koppla och kör migreringarna:

```bash
npx supabase link --project-ref <projekt-ref>
```

```bash
npx supabase db push
```

3. Authentication → URL Configuration: sätt Site URL till appens adress och lägg till `<adress>/auth/callback` och `<adress>/auth/confirm` som Redirect URLs.
4. Authentication → Providers → Email: slå på "Confirm email" och sätt minsta lösenordslängd till 8.
5. Lägg nycklarna (Project Settings → API Keys) i Vercels miljövariabler.
