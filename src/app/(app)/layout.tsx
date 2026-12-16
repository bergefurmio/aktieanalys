import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { ThemeToggle } from "@/components/theme";
import { requireUser } from "@/lib/auth";
import { signOut } from "@/lib/auth-actions";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const t = await getTranslations();
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex h-11 max-w-7xl items-center gap-6 px-4">
          <Link href="/" className="text-sm font-semibold">{t("app.name")}</Link>
          <nav className="flex gap-4 text-sm text-muted">
            <Link href="/" className="hover:text-text">{t("nav.home")}</Link>
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <Suspense fallback={<span className="h-4 w-32" />}>
              <UserMenu label={t("nav.signOut")} />
            </Suspense>
            <ThemeToggle />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6">
        <Suspense>{children}</Suspense>
      </main>
    </div>
  );
}

async function UserMenu({ label }: { label: string }) {
  const user = await requireUser();
  return (
    <form action={signOut} className="flex items-center gap-3 text-xs text-muted">
      <span className="hidden sm:inline">{user.email}</span>
      <button type="submit" className="rounded border border-border px-2 py-1 hover:text-text">{label}</button>
    </form>
  );
}
