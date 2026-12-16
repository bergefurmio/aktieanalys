import { describe, expect, it } from "vitest";
import { authErrorKey, safeNextPath } from "./auth-helpers";

describe("safeNextPath", () => {
  it("släpper igenom interna sökvägar", () => {
    expect(safeNextPath("/bolag/XSTO/ATCO-A?flik=balans")).toBe("/bolag/XSTO/ATCO-A?flik=balans");
  });
  it("stoppar externa och protokollrelativa adresser", () => {
    expect(safeNextPath("https://ond.example")).toBe("/");
    expect(safeNextPath("//ond.example")).toBe("/");
    expect(safeNextPath("/\\ond.example")).toBe("/");
    expect(safeNextPath("/a\nb")).toBe("/");
    expect(safeNextPath(null)).toBe("/");
    expect(safeNextPath(undefined, "/start")).toBe("/start");
  });
});

describe("authErrorKey", () => {
  it("mappar Supabase-koder", () => {
    expect(authErrorKey("invalid_credentials")).toBe("invalidCredentials");
    expect(authErrorKey("user_already_exists")).toBe("userExists");
    expect(authErrorKey("over_email_send_rate_limit")).toBe("rateLimited");
    expect(authErrorKey(undefined, 429)).toBe("rateLimited");
    expect(authErrorKey("något_annat")).toBe("unknown");
    expect(authErrorKey(undefined, 0, "AuthRetryableFetchError")).toBe("databaseUnavailable");
  });
});
