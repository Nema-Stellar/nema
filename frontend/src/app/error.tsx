"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/layout/PageHeader";

/** Route-level error boundary. Nav and footer stay mounted from the root layout. */
export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations("errors");
  const c = useTranslations("common");
  const locale = useLocale();
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <>
      <PageHeader kicker={t("kicker")} title={t("title")}>
        <p className="label max-w-2xl text-[20px] leading-snug text-paper sm:text-[24px]">
          {t("lead")}
        </p>
      </PageHeader>
      <div className="mx-auto max-w-3xl px-5 pb-24 pt-10 sm:px-8">
        <Card className="p-6">
          <p className="text-[15px] text-muted">
            {/* Error text is English, so other languages get the translated line. */}
            {(locale === "en" && error.message) || t("pageFailed")}
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Button type="button" onClick={reset}>
              {c("tryAgain")}
            </Button>
            <ButtonLink href="/app" variant="secondary">
              {c("openVault")}
            </ButtonLink>
          </div>
        </Card>
      </div>
    </>
  );
}
