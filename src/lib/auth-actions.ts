"use server";

import { getTranslations } from "next-intl/server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { authErrorKey, MIN_PASSWORD_LENGTH, safeNextPath } from "@/lib/auth-helpers";
import { createClient } from "@/lib/supabase/server";

export type FormState = { error?: string; message?: string; email?: string };

async function siteOrigin(): Promise<string> {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  if (configured) return configured.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`;
}

const emailSchema = z.email();

async function errorText(key: ReturnType<typeof authErrorKey> | "passwordMismatch") {
  const t = await getTranslations("auth.errors");
  return key === "weakPassword" ? t("weakPassword", { min: MIN_PASSWORD_LENGTH }) : t(key);
}

export async function signIn(_prev: FormState, form: FormData): Promise<FormState> {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (!emailSchema.safeParse(email).success) return { error: await errorText("invalidEmail"), email };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: await errorText(authErrorKey(error.code, error.status, error.name)), email };
  redirect(safeNextPath(form.get("next")));
}

export async function signUp(_prev: FormState, form: FormData): Promise<FormState> {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  const repeat = String(form.get("passwordRepeat") ?? "");
  if (!emailSchema.safeParse(email).success) return { error: await errorText("invalidEmail"), email };
  if (password.length < MIN_PASSWORD_LENGTH) return { error: await errorText("weakPassword"), email };
  if (password !== repeat) return { error: await errorText("passwordMismatch"), email };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: `${await siteOrigin()}/auth/confirm?next=/` },
  });
  if (error) return { error: await errorText(authErrorKey(error.code, error.status, error.name)), email };
  // Utan krav på e-postbekräftelse returneras en session direkt.
  if (data.session) redirect("/");
  const t = await getTranslations("auth.signUp");
  return { message: t("checkEmail", { email }), email };
}

export async function signInWithGoogle(form: FormData): Promise<void> {
  const next = safeNextPath(form.get("next"));
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${await siteOrigin()}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error || !data.url) redirect("/logga-in?fel=oauth");
  redirect(data.url);
}

export async function requestPasswordReset(_prev: FormState, form: FormData): Promise<FormState> {
  const email = String(form.get("email") ?? "").trim();
  if (!emailSchema.safeParse(email).success) return { error: await errorText("invalidEmail"), email };
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${await siteOrigin()}/auth/confirm?next=/nytt-losenord`,
  });
  // Avslöja inte om kontot finns; visa bara fel vid hastighetsbegränsning.
  if (error && authErrorKey(error.code, error.status, error.name) === "rateLimited") {
    return { error: await errorText("rateLimited"), email };
  }
  const t = await getTranslations("auth.forgot");
  return { message: t("sent", { email }), email };
}

export async function updatePassword(_prev: FormState, form: FormData): Promise<FormState> {
  const password = String(form.get("password") ?? "");
  const repeat = String(form.get("passwordRepeat") ?? "");
  if (password.length < MIN_PASSWORD_LENGTH) return { error: await errorText("weakPassword") };
  if (password !== repeat) return { error: await errorText("passwordMismatch") };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: await errorText(authErrorKey(error.code, error.status, error.name)) };
  const t = await getTranslations("auth.reset");
  return { message: t("done") };
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/logga-in");
}
