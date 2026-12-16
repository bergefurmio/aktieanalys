import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type CurrentUser = {
  id: string;
  email: string | null;
};

/**
 * Den inloggade användaren, verifierad mot JWT:n. Skickar till
 * inloggningssidan om ingen är inloggad. proxy.ts gör samma kontroll,
 * men den här är sista försvarslinjen i varje sida och server action.
 */
export async function requireUser(): Promise<CurrentUser> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) redirect("/logga-in");
  return { id: claims.sub, email: typeof claims.email === "string" ? claims.email : null };
}
