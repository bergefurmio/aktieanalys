// Skapar .env.local med nycklarna från den lokala Supabase-databasen.
// Kör efter `npm run db:start`. Befintliga värden för datakällan behålls.
import { execSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

let status;
try {
  status = execSync("npx supabase status -o env", { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
} catch {
  console.error("Hittar ingen lokal Supabase. Starta Docker och kör först: npm run db:start");
  process.exit(1);
}
const sb = Object.fromEntries(
  [...status.matchAll(/^([A-Z_]+)="?([^"\n]*)"?$/gm)].map((m) => [m[1], m[2]]),
);
const old = existsSync(".env.local") ? readFileSync(".env.local", "utf8") : "";
const keep = (k, d = "") => old.match(new RegExp(`^${k}=(.*)$`, "m"))?.[1] ?? d;

writeFileSync(
  ".env.local",
  [
    "# Skapad av npm run setup:env. Committas aldrig.",
    `NEXT_PUBLIC_SUPABASE_URL=${sb.API_URL}`,
    `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=${sb.PUBLISHABLE_KEY}`,
    `SUPABASE_SECRET_KEY=${sb.SECRET_KEY}`,
    `DATA_PROVIDER=${keep("DATA_PROVIDER", "eodhd")}`,
    `EODHD_API_KEY=${keep("EODHD_API_KEY")}`,
    `FMP_API_KEY=${keep("FMP_API_KEY")}`,
    "",
  ].join("\n"),
);
console.log(".env.local är skapad. Lägg in din API-nyckel (EODHD_API_KEY) i filen för att verifiera datakällan.");
