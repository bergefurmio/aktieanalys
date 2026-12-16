"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { Alert, Button, Field } from "@/components/ui";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth-helpers";
import {
  requestPasswordReset,
  signIn,
  signInWithGoogle,
  signUp,
  updatePassword,
  type FormState,
} from "@/lib/auth-actions";

const initial: FormState = {};

function GoogleButton({ next }: { next: string }) {
  const t = useTranslations("auth");
  return (
    <form action={signInWithGoogle}>
      <input type="hidden" name="next" value={next} />
      <Button type="submit" variant="secondary" className="w-full">
        <svg aria-hidden width="16" height="16" viewBox="0 0 48 48">
          <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
          <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
          <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
          <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
        </svg>
        {t("google")}
      </Button>
    </form>
  );
}

function Divider() {
  const t = useTranslations("auth");
  return (
    <div className="my-4 flex items-center gap-3 text-xs text-muted">
      <span className="h-px flex-1 bg-border" />
      {t("or")}
      <span className="h-px flex-1 bg-border" />
    </div>
  );
}

export function SignInForm({ next, initialError }: { next: string; initialError?: string }) {
  const t = useTranslations("auth");
  const [state, action, pending] = useActionState(signIn, initial);
  const error = state.error ?? initialError;
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-base font-semibold">{t("signIn.title")}</h2>
      {error ? <Alert kind="error">{error}</Alert> : null}
      <form action={action} className="flex flex-col gap-3">
        <input type="hidden" name="next" value={next} />
        <Field label={t("email")} name="email" type="email" autoComplete="email" required defaultValue={state.email} />
        <Field label={t("password")} name="password" type="password" autoComplete="current-password" required />
        <Button type="submit" disabled={pending}>{t("signIn.submit")}</Button>
      </form>
      <Divider />
      <GoogleButton next={next} />
      <div className="flex justify-between text-xs">
        <Link href="/glomt-losenord" className="text-accent hover:underline">{t("signIn.forgot")}</Link>
        <span className="text-muted">
          {t("signIn.noAccount")}{" "}
          <Link href="/registrera" className="text-accent hover:underline">{t("signIn.createAccount")}</Link>
        </span>
      </div>
    </div>
  );
}

export function SignUpForm() {
  const t = useTranslations("auth");
  const [state, action, pending] = useActionState(signUp, initial);
  if (state.message) return <Alert kind="info">{state.message}</Alert>;
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-base font-semibold">{t("signUp.title")}</h2>
      {state.error ? <Alert kind="error">{state.error}</Alert> : null}
      <form action={action} className="flex flex-col gap-3">
        <Field label={t("email")} name="email" type="email" autoComplete="email" required defaultValue={state.email} />
        <Field
          label={t("password")}
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={MIN_PASSWORD_LENGTH}
          required
          hint={t("signUp.passwordHint", { min: MIN_PASSWORD_LENGTH })}
        />
        <Field label={t("passwordRepeat")} name="passwordRepeat" type="password" autoComplete="new-password" required />
        <Button type="submit" disabled={pending}>{t("signUp.submit")}</Button>
      </form>
      <Divider />
      <GoogleButton next="/" />
      <p className="text-xs text-muted">
        {t("signUp.haveAccount")}{" "}
        <Link href="/logga-in" className="text-accent hover:underline">{t("signUp.signIn")}</Link>
      </p>
    </div>
  );
}

export function ForgotPasswordForm() {
  const t = useTranslations("auth");
  const [state, action, pending] = useActionState(requestPasswordReset, initial);
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-base font-semibold">{t("forgot.title")}</h2>
      {state.message ? (
        <Alert kind="info">{state.message}</Alert>
      ) : (
        <>
          <p className="text-sm text-muted">{t("forgot.intro")}</p>
          {state.error ? <Alert kind="error">{state.error}</Alert> : null}
          <form action={action} className="flex flex-col gap-3">
            <Field label={t("email")} name="email" type="email" autoComplete="email" required defaultValue={state.email} />
            <Button type="submit" disabled={pending}>{t("forgot.submit")}</Button>
          </form>
        </>
      )}
      <Link href="/logga-in" className="text-xs text-accent hover:underline">{t("forgot.back")}</Link>
    </div>
  );
}

export function NewPasswordForm() {
  const t = useTranslations("auth");
  const [state, action, pending] = useActionState(updatePassword, initial);
  if (state.message) return <Alert kind="info">{state.message}</Alert>;
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-base font-semibold">{t("reset.title")}</h2>
      {state.error ? <Alert kind="error">{state.error}</Alert> : null}
      <form action={action} className="flex flex-col gap-3">
        <Field label={t("newPassword")} name="password" type="password" autoComplete="new-password" minLength={MIN_PASSWORD_LENGTH} required />
        <Field label={t("passwordRepeat")} name="passwordRepeat" type="password" autoComplete="new-password" required />
        <Button type="submit" disabled={pending}>{t("reset.submit")}</Button>
      </form>
    </div>
  );
}
