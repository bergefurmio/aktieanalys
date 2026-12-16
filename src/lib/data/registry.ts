import "server-only";
import { serverEnv } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { EodhdProvider } from "./eodhd";
import { FmpProvider } from "./fmp";
import type { Capability, FinancialDataProvider, ProviderId } from "./provider";

/**
 * Väljer datakälla per förmåga. Standard är DATA_PROVIDER för allt; enskilda
 * förmågor kan styras om, t.ex. DATA_PROVIDER_ESTIMATES=fmp.
 */
const instances = new Map<ProviderId, FinancialDataProvider>();

export function providerFor(capability: Capability): FinancialDataProvider {
  const env = serverEnv();
  const override = process.env[`DATA_PROVIDER_${capability.toUpperCase()}`];
  const id: ProviderId = override === "eodhd" || override === "fmp" ? override : env.DATA_PROVIDER;
  return getProvider(id);
}

export function getProvider(id: ProviderId): FinancialDataProvider {
  let p = instances.get(id);
  if (!p) {
    const env = serverEnv();
    const onCall = () => recordProviderCall(id);
    p = id === "eodhd" ? new EodhdProvider(env.EODHD_API_KEY ?? "", onCall) : new FmpProvider(env.FMP_API_KEY ?? "", onCall);
    instances.set(id, p);
  }
  return p;
}

/** Räknar anrop mot källan per dag, så att kvotförbrukningen syns. */
async function recordProviderCall(id: ProviderId) {
  try {
    await createAdminClient().rpc("increment_provider_usage", { p_provider: id, p_calls: 1 });
  } catch {
    // Mätningen får aldrig stoppa själva hämtningen.
  }
}
