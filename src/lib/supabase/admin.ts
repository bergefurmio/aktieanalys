import "server-only";
import { createClient } from "@supabase/supabase-js";
import { serverEnv } from "@/lib/env";
import type { Database } from "./database.types";

let admin: ReturnType<typeof createClient<Database>> | undefined;

/**
 * Klient med hemlig nyckel (service role). Går förbi RLS och används bara
 * för att skriva referensdata (bolag, rapporter, kurser). Får aldrig
 * användas för att läsa eller skriva användardata på uppdrag av en användare.
 */
export function createAdminClient() {
  if (!admin) {
    const env = serverEnv();
    admin = createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return admin;
}
