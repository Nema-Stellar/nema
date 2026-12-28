import { useTranslations } from "next-intl";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/layout/PageHeader";

export default function NotFound() {
  const t = useTranslations("errors");
  const c = useTranslations("common");
  return (
    <>
      <PageHeader kicker={t("notFoundKicker")} title={t("notFoundTitle")}>
        <p className="label max-w-2xl text-[20px] leading-snug text-paper sm:text-[24px]">
          {t("notFoundLead")}
        </p>
      </PageHeader>
      <div className="mx-auto max-w-3xl px-5 pb-24 pt-10 sm:px-8">
        <Card className="p-6">
          <p className="text-[15px] text-muted">{t("notFoundBody")}</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <ButtonLink href="/">{c("home")}</ButtonLink>
            <ButtonLink href="/app" variant="secondary">
              {c("openVault")}
            </ButtonLink>
          </div>
        </Card>
      </div>
    </>
  );
}
