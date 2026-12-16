/**
 * Integrationstester för Row Level Security och kvotfunktionen.
 * Kräver lokal Supabase: `npx supabase start`, sedan `npm run test:integration`.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { config } from "dotenv";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/lib/supabase/database.types";

config({ path: ".env.local", quiet: true });

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const PUBLISHABLE = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
const SECRET = process.env.SUPABASE_SECRET_KEY!;

if (!URL?.includes("127.0.0.1") && !URL?.includes("localhost")) {
  throw new Error("Integrationstesterna får bara köras mot lokal Supabase.");
}

type Client = SupabaseClient<Database>;
const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const admin: Client = createClient<Database>(URL, SECRET, opts);
const anon: Client = createClient<Database>(URL, PUBLISHABLE, opts);

const stamp = Date.now();
const password = "Testlösen-123";
let a: Client, b: Client;
let aId: string, bId: string;
let companyId: number;

async function userClient(email: string): Promise<[Client, string]> {
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  const c = createClient<Database>(URL, PUBLISHABLE, opts);
  const { error: e2 } = await c.auth.signInWithPassword({ email, password });
  if (e2) throw e2;
  return [c, data.user.id];
}

beforeAll(async () => {
  [a, aId] = await userClient(`a${stamp}@exempel.se`);
  [b, bId] = await userClient(`b${stamp}@exempel.se`);
  const { data, error } = await admin
    .from("companies")
    .upsert(
      { exchange_code: "XSTO", ticker: `TEST${stamp}`, name: "Testbolag AB", trading_currency: "SEK", provider: "test", provider_symbol: `TEST${stamp}.ST` },
      { onConflict: "exchange_code,ticker" },
    )
    .select("id")
    .single();
  if (error) throw error;
  companyId = data.id;
});

afterAll(async () => {
  await admin.from("companies").delete().eq("id", companyId);
  await admin.auth.admin.deleteUser(aId);
  await admin.auth.admin.deleteUser(bId);
});

describe("referensdata", () => {
  it("inloggade kan läsa bolag och börser", async () => {
    const { data, error } = await a.from("companies").select("id").eq("id", companyId);
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    const ex = await a.from("exchanges").select("code");
    expect(ex.data?.map((r) => r.code).sort()).toEqual(["XETR", "XNAS", "XNYS", "XPAR", "XSTO"]);
  });

  it("anonyma kan inte läsa något", async () => {
    const { data, error } = await anon.from("companies").select("id");
    expect(data ?? []).toHaveLength(0);
    expect(error).not.toBeNull();
  });

  it("inloggade kan inte skriva referensdata", async () => {
    const ins = await a.from("companies").insert({ exchange_code: "XSTO", ticker: "HACK", name: "x", trading_currency: "SEK", provider: "x", provider_symbol: "x" });
    expect(ins.error).not.toBeNull();
    await a.from("companies").update({ name: "Hackad" }).eq("id", companyId);
    const { data } = await admin.from("companies").select("name").eq("id", companyId).single();
    expect(data?.name).toBe("Testbolag AB");
  });

  it("driftstabeller är stängda för användare", async () => {
    expect((await a.from("sync_log").select("id")).error).not.toBeNull();
    expect((await a.from("provider_usage_daily").select("calls")).error).not.toBeNull();
    expect((await a.rpc("increment_provider_usage", { p_provider: "eodhd", p_calls: 1 })).error).not.toBeNull();
  });
});

describe("profiler", () => {
  it("skapas automatiskt och syns bara för ägaren", async () => {
    const own = await a.from("profiles").select("id");
    expect(own.data?.map((r) => r.id)).toEqual([aId]);
    const other = await a.from("profiles").select("id").eq("id", bId);
    expect(other.data).toHaveLength(0);
  });
});

describe("bevakningslistor", () => {
  let listId: string;

  it("användare A skapar en lista", async () => {
    const { data, error } = await a.from("watchlists").insert({ name: "Favoriter" }).select("id, user_id").single();
    expect(error).toBeNull();
    expect(data?.user_id).toBe(aId);
    listId = data!.id;
    const item = await a.from("watchlist_items").insert({ watchlist_id: listId, company_id: companyId });
    expect(item.error).toBeNull();
  });

  it("användare B ser inte A:s lista eller poster", async () => {
    expect((await b.from("watchlists").select("id").eq("id", listId)).data).toHaveLength(0);
    expect((await b.from("watchlist_items").select("company_id").eq("watchlist_id", listId)).data).toHaveLength(0);
  });

  it("användare B kan inte ändra, radera eller lägga till i A:s lista", async () => {
    await b.from("watchlists").update({ name: "Kapad" }).eq("id", listId);
    await b.from("watchlists").delete().eq("id", listId);
    const add = await b.from("watchlist_items").insert({ watchlist_id: listId, company_id: companyId });
    expect(add.error).not.toBeNull();
    const { data } = await admin.from("watchlists").select("name").eq("id", listId).single();
    expect(data?.name).toBe("Favoriter");
  });

  it("användare B kan inte skapa en lista i A:s namn", async () => {
    const { error } = await b.from("watchlists").insert({ name: "Falsk", user_id: aId });
    expect(error).not.toBeNull();
  });
});

describe("sparade screenerfilter", () => {
  it("syns bara för ägaren", async () => {
    const { data } = await a.from("saved_screens").insert({ name: "Billiga", filters: { pe: { max: 12 } } }).select("id").single();
    expect((await b.from("saved_screens").select("id").eq("id", data!.id)).data).toHaveLength(0);
    expect((await a.from("saved_screens").select("id").eq("id", data!.id)).data).toHaveLength(1);
  });
});

describe("kvot per användare", () => {
  const bucket = `test:${stamp}`;
  const consume = (c: Client) => c.rpc("consume_api_quota", { p_bucket: bucket, p_limit: 2, p_window_seconds: 60 });

  it("tillåter upp till gränsen och stoppar sedan", async () => {
    expect((await consume(a)).data?.[0].allowed).toBe(true);
    expect((await consume(a)).data?.[0].allowed).toBe(true);
    const third = (await consume(a)).data?.[0];
    expect(third?.allowed).toBe(false);
    expect(third?.used).toBe(3);
  });

  it("kvoten är per användare", async () => {
    expect((await consume(b)).data?.[0].allowed).toBe(true);
  });

  it("användare ser bara sin egen förbrukning", async () => {
    const rows = (await a.from("api_usage").select("user_id").eq("bucket", bucket)).data ?? [];
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => r.user_id === aId)).toBe(true);
  });

  it("anonyma kan inte förbruka kvot", async () => {
    expect((await consume(anon)).error).not.toBeNull();
  });

  it("ogiltiga parametrar avvisas", async () => {
    const { error } = await a.rpc("consume_api_quota", { p_bucket: bucket, p_limit: 0, p_window_seconds: 60 });
    expect(error).not.toBeNull();
  });
});
