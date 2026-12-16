import { getTranslations } from "next-intl/server";
import { Card } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { getDataStatus } from "@/lib/data/status";
import { formatDateTime, formatNumber } from "@/lib/format";

export default async function HomePage() {
  const user = await requireUser();
  const t = await getTranslations("home");
  const status = await getDataStatus();

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold">{t("title")}</h1>
        <p className="text-sm text-muted">{t("signedInAs", { email: user.email ?? "" })}</p>
      </div>
      <p className="text-sm">{t("comingSoon")}</p>

      <Card className="max-w-lg">
        <h2 className="border-b border-border px-4 py-2 text-sm font-semibold">{t("dataStatus")}</h2>
        <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-1.5 px-4 py-3 text-sm">
          <dt className="text-muted">{t("dataSource")}</dt>
          <dd className="num">{status.providerName}</dd>
          <dt className="text-muted">{t("companies")}</dt>
          <dd className="num">{formatNumber(status.companyCount)}</dd>
          <dt className="text-muted">{t("lastUpdate")}</dt>
          <dd className="num">{formatDateTime(status.lastUpdate)}</dd>
          <dt className="text-muted">{t("providerCallsToday")}</dt>
          <dd className="num">{formatNumber(status.providerCallsToday)}</dd>
          <dt className="text-muted">{t("yourQuota")}</dt>
          <dd className="num">
            {t("quotaValue", { used: formatNumber(status.userCallsToday), limit: formatNumber(status.userDailyLimit) })}
          </dd>
        </dl>
      </Card>
    </div>
  );
}
