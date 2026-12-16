import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "./database.types";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./public-env";

/**
 * Supabase-klient för serverkomponenter, server actions och route handlers.
 * Kör med den inloggade användarens session, så RLS gäller.
 */
export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // Anropat från en serverkomponent: cookies kan inte skrivas där.
          // proxy.ts förnyar sessionen, så det här kan ignoreras.
        }
      },
    },
  });
}
