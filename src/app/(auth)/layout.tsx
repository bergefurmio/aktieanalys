import { getTranslations } from "next-intl/server";
import { Card } from "@/components/ui";
import { ThemeToggle } from "@/components/theme";

export default async function AuthLayout({ children }: LayoutProps<"/">) {
  const t = await getTranslations("app");
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-lg font-semibold">{t("name")}</h1>
            <p className="text-xs text-muted">{t("tagline")}</p>
          </div>
          <ThemeToggle />
        </div>
        <Card className="p-5">{children}</Card>
      </div>
    </main>
  );
}
