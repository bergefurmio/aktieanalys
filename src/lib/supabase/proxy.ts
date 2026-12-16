import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./public-env";

/** Sidor som går att nå utan inloggning. Allt annat kräver inloggning. */
export const PUBLIC_PATHS = [
  "/logga-in",
  "/registrera",
  "/glomt-losenord",
  "/auth/callback",
  "/auth/confirm",
] as const;

export function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/**
 * Förnyar Supabase-sessionen (cookies) på varje anrop och skickar
 * oinloggade användare till inloggningssidan.
 */
export async function updateSession(request: NextRequest) {
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) return setupErrorPage();

  let response = NextResponse.next({ request });

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
        Object.entries(headers ?? {}).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });

  // getClaims verifierar JWT:n. Ingen kod mellan createServerClient och detta anrop.
  const { data } = await supabase.auth.getClaims();
  const isLoggedIn = Boolean(data?.claims?.sub);
  const { pathname, search } = request.nextUrl;

  if (!isLoggedIn && !isPublicPath(pathname)) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Inte inloggad" }, { status: 401 });
    }
    const url = request.nextUrl.clone();
    url.pathname = "/logga-in";
    url.search = "";
    if (pathname !== "/") url.searchParams.set("next", `${pathname}${search}`);
    return copyCookies(response, NextResponse.redirect(url));
  }

  if (isLoggedIn && (pathname === "/logga-in" || pathname === "/registrera")) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    return copyCookies(response, NextResponse.redirect(url));
  }

  return response;
}

function copyCookies(from: NextResponse, to: NextResponse) {
  from.cookies.getAll().forEach((c) => to.cookies.set(c));
  return to;
}

/**
 * Visas när .env.local saknas (vanligt första gången). Texten står här och
 * inte i messages/sv.json eftersom next-intl inte är laddat i proxy.ts.
 */
function setupErrorPage() {
  const html = `<!doctype html><html lang="sv"><meta charset="utf-8"><title>Inställningar saknas</title>
<body style="font-family:system-ui,sans-serif;max-width:640px;margin:60px auto;padding:0 20px;line-height:1.5">
<h1 style="font-size:20px">Appen saknar sina inställningar</h1>
<p>Filen <code>.env.local</code> finns inte eller saknar adressen och nyckeln till databasen.</p>
<ol>
<li>Starta Docker Desktop.</li>
<li>Kör <code>npm run db:start</code> i projektmappen.</li>
<li>Kör <code>npm run setup:env</code>.</li>
<li>Stoppa <code>npm run dev</code> (Ctrl+C), starta den igen och ladda om sidan.</li>
</ol>
</body></html>`;
  return new NextResponse(html, { status: 503, headers: { "content-type": "text/html; charset=utf-8" } });
}
