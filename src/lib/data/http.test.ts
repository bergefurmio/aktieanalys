import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchJson } from "./http";
import { NotFoundError, ProviderError } from "./provider";

afterEach(() => vi.unstubAllGlobals());

const url = () => new URL("https://eodhd.com/api/fundamentals/MSFT.US?api_token=HEMLIG");

describe("fetchJson", () => {
  it("försöker igen vid 429 och räknar varje anrop", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("", { status: 429, headers: { "retry-after": "0.01" } }))
      .mockResolvedValueOnce(new Response('{"ok":true}', { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const onCall = vi.fn();
    await expect(fetchJson(url(), { provider: "eodhd", onCall })).resolves.toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(onCall).toHaveBeenCalledTimes(2);
  });

  it("404 ger NotFoundError utan nyckeln i meddelandet", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("", { status: 404 })));
    const err = await fetchJson<never>(url(), { provider: "eodhd" }).catch((e: ProviderError) => e);
    expect(err).toBeInstanceOf(NotFoundError);
    expect(String(err.message)).not.toContain("HEMLIG");
  });

  it("401 ger ProviderError direkt utan nya försök", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("", { status: 401 }));
    vi.stubGlobal("fetch", fetchMock);
    const err = await fetchJson<never>(url(), { provider: "eodhd" }).catch((e: ProviderError) => e);
    expect(err).toBeInstanceOf(ProviderError);
    expect(err.status).toBe(401);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(err.message)).not.toContain("HEMLIG");
  });

  it("skickar extra headers (FMP-nyckeln)", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("[]", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await fetchJson(new URL("https://financialmodelingprep.com/stable/profile?symbol=MSFT"), {
      provider: "fmp",
      headers: { apikey: "k" },
    });
    expect(fetchMock.mock.calls[0][1].headers).toMatchObject({ apikey: "k" });
    expect(String(fetchMock.mock.calls[0][0])).not.toContain("apikey");
  });
});
