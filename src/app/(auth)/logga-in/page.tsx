import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { safeNextPath } from "@/lib/auth-helpers";
import { SignInForm } from "../forms";

export const metadata: Metadata = { title: "Logga in" };

export default function Page({ searchParams }: PageProps<"/logga-in">) {
  return (
    <Suspense>
      <SignIn searchParams={searchParams} />
    </Suspense>
  );
}

async function SignIn({ searchParams }: { searchParams: PageProps<"/logga-in">["searchParams"] }) {
  const sp = await searchParams;
  const t = await getTranslations("auth.errors");
  const fel = typeof sp.fel === "string" ? sp.fel : undefined;
  const initialError = fel === "oauth" ? t("oauthFailed") : fel === "lank" ? t("linkInvalid") : undefined;
  return <SignInForm next={safeNextPath(sp.next)} initialError={initialError} />;
}
