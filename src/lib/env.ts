import "server-only";
import { z } from "zod";

/**
 * Servermiljövariabler. Läses bara på servern; importeras de i klientkod
 * stoppar `server-only` bygget.
 */
const serverSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  SUPABASE_SECRET_KEY: z.string().min(1),
  DATA_PROVIDER: z.enum(["eodhd", "fmp"]).default("eodhd"),
  EODHD_API_KEY: z.string().optional(),
  FMP_API_KEY: z.string().optional(),
  /** Max antal anrop mot data-API:et per användare och fönster. */
  RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().default(30),
  RATE_LIMIT_PER_DAY: z.coerce.number().int().positive().default(500),
  CRON_SECRET: z.string().min(16).optional(),
});

export type ServerEnv = z.infer<typeof serverSchema>;

let cached: ServerEnv | undefined;

export function serverEnv(): ServerEnv {
  if (!cached) {
    const parsed = serverSchema.safeParse(process.env);
    if (!parsed.success) {
      const fields = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
      throw new Error(`Saknade eller ogiltiga miljövariabler: ${fields}`);
    }
    cached = parsed.data;
  }
  return cached;
}
