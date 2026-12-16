/**
 * Publika värden som får finnas i webbläsaren. Next ersätter
 * `process.env.NEXT_PUBLIC_*` vid byggtid, därför måste de skrivas ut
 * bokstavligt här.
 */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_PUBLISHABLE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
