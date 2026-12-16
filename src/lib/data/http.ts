import { NotFoundError, ProviderError, type ProviderId } from "./provider";

export type FetchJsonOptions = {
  provider: ProviderId;
  /** Antal nya försök vid 429/5xx/nätverksfel. */
  retries?: number;
  timeoutMs?: number;
  /** Anropas efter varje faktiskt anrop mot källan (för kvotmätning). */
  onCall?: () => void | Promise<void>;
  headers?: Record<string, string>;
};

/**
 * Hämtar JSON från en datakälla med timeout och exponentiell backoff.
 * URL:en kan innehålla API-nyckeln (EODHD kräver det), så felmeddelanden
 * visar bara sökvägen, aldrig hela URL:en.
 */
export async function fetchJson<T>(url: URL, opts: FetchJsonOptions): Promise<T> {
  const { provider, retries = 3, timeoutMs = 20_000, onCall, headers } = opts;
  const safePath = url.pathname;

  for (let attempt = 0; ; attempt++) {
    let res: Response;
    try {
      res = await fetch(url, {
        signal: AbortSignal.timeout(timeoutMs),
        headers: { Accept: "application/json", ...headers },
        cache: "no-store",
      });
    } catch (err) {
      if (attempt < retries) {
        await sleep(backoff(attempt));
        continue;
      }
      throw new ProviderError(
        `Nätverksfel mot ${provider} ${safePath}: ${(err as Error).name}`,
        provider,
      );
    } finally {
      await onCall?.();
    }

    if (res.ok) {
      const text = await res.text();
      try {
        return JSON.parse(text) as T;
      } catch {
        throw new ProviderError(`Ogiltig JSON från ${provider} ${safePath}`, provider, res.status);
      }
    }
    if (res.status === 404) throw new NotFoundError(provider, safePath);
    if ((res.status === 429 || res.status >= 500) && attempt < retries) {
      const retryAfter = Number(res.headers.get("retry-after"));
      await sleep(Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : backoff(attempt));
      continue;
    }
    throw new ProviderError(
      `${provider} svarade ${res.status} på ${safePath}`,
      provider,
      res.status,
    );
  }
}

function backoff(attempt: number) {
  return Math.min(8000, 500 * 2 ** attempt) + Math.random() * 250;
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

/** Tolkar ett tal från källan: hanterar null, "None", tomma strängar och strängtal. */
export function num(v: unknown): number | null {
  if (v === null || v === undefined || v === "" || v === "None" || v === "NA") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

/** Gör ett utflöde negativt oavsett hur källan anger tecknet. */
export function outflow(v: unknown): number | null {
  const n = num(v);
  return n === null ? null : -Math.abs(n);
}

export function str(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const s = v.trim();
  return s === "" || s === "None" || s === "NA" ? null : s;
}
