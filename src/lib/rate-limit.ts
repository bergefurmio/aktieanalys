import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { serverEnv } from "@/lib/env";
import type { Database } from "@/lib/supabase/database.types";

export class RateLimitError extends Error {
  constructor(readonly resetAt: Date) {
    super("För många anrop");
    this.name = "RateLimitError";
  }
}

/**
 * Förbrukar en enhet av användarens kvot för anrop mot data-API:et.
 * Anropas bara vid cachemiss, alltså när servern faktiskt måste hämta från
 * källan. Ska köras med användarens egen Supabase-klient (inte admin),
 * eftersom funktionen räknar på auth.uid().
 */
export async function consumeProviderQuota(supabase: SupabaseClient<Database>): Promise<void> {
  const env = serverEnv();
  const windows = [
    { bucket: "provider:minute", limit: env.RATE_LIMIT_PER_MINUTE, seconds: 60 },
    { bucket: "provider:day", limit: env.RATE_LIMIT_PER_DAY, seconds: 86_400 },
  ];
  for (const w of windows) {
    const { data, error } = await supabase.rpc("consume_api_quota", {
      p_bucket: w.bucket,
      p_limit: w.limit,
      p_window_seconds: w.seconds,
    });
    if (error) throw new Error(`Kvotkontroll misslyckades: ${error.message}`);
    const row = data?.[0];
    if (!row?.allowed) throw new RateLimitError(new Date(row?.reset_at ?? Date.now() + w.seconds * 1000));
  }
}
