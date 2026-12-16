/** Hjälpfunktioner för inloggning som går att testa utan Next/Supabase. */

export const MIN_PASSWORD_LENGTH = 8;

/**
 * Tillåter bara interna sökvägar som mål efter inloggning, så att
 * ?next=https://ond.example inte kan användas för omdirigering.
 */
export function safeNextPath(next: unknown, fallback = "/"): string {
  if (typeof next !== "string" || next.length === 0 || next.length > 2000) return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  if (/[\u0000-\u001f]/.test(next)) return fallback;
  return next;
}

export type AuthErrorKey =
  | "invalidCredentials"
  | "emailNotConfirmed"
  | "userExists"
  | "weakPassword"
  | "invalidEmail"
  | "rateLimited"
  | "databaseUnavailable"
  | "unknown";

/** Översätter Supabase Auth-felkoder till nycklar i messages/sv.json (auth.errors.*). */
export function authErrorKey(code: string | undefined, status?: number, name?: string): AuthErrorKey {
  // Nätverksfel mot Supabase (t.ex. lokal databas som inte är startad).
  if (name === "AuthRetryableFetchError" || status === 0) return "databaseUnavailable";
  switch (code) {
    case "invalid_credentials":
      return "invalidCredentials";
    case "email_not_confirmed":
      return "emailNotConfirmed";
    case "user_already_exists":
    case "email_exists":
      return "userExists";
    case "weak_password":
      return "weakPassword";
    case "email_address_invalid":
    case "validation_failed":
      return "invalidEmail";
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
      return "rateLimited";
  }
  return status === 429 ? "rateLimited" : "unknown";
}
