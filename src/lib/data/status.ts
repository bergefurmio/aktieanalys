import "server-only";
import { serverEnv } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { providerFor } from "./registry";

export type DataStatus = {
  providerName: string;
  companyCount: number;
  lastUpdate: string | null;
  providerCallsToday: number;
  userCallsToday: number;
  userDailyLimit: number;
};

/** Översikt över datakällan för startsidan. */
export async function getDataStatus(): Promise<DataStatus> {
  const env = serverEnv();
  const user = await createClient();
  const admin = createAdminClient();
  const today = new Date().toISOString().slice(0, 10);

  const [companies, latest, usage, quota] = await Promise.all([
    user.from("companies").select("id", { count: "exact", head: true }),
    user.from("companies").select("fundamentals_updated_at").not("fundamentals_updated_at", "is", null)
      .order("fundamentals_updated_at", { ascending: false }).limit(1).maybeSingle(),
    admin.from("provider_usage_daily").select("calls").eq("day", today),
    user.from("api_usage").select("count").eq("bucket", "provider:day")
      .order("window_start", { ascending: false }).limit(1).maybeSingle(),
  ]);

  let providerName = env.DATA_PROVIDER.toUpperCase();
  try {
    providerName = providerFor("fundamentals").displayName;
  } catch {
    // API-nyckel saknas: visa bara id.
  }

  return {
    providerName,
    companyCount: companies.count ?? 0,
    lastUpdate: latest.data?.fundamentals_updated_at ?? null,
    providerCallsToday: (usage.data ?? []).reduce((s, r) => s + r.calls, 0),
    userCallsToday: quota.data?.count ?? 0,
    userDailyLimit: env.RATE_LIMIT_PER_DAY,
  };
}
