"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

/** Inline failure for one card: the rest of the page can keep working. */
export function Degraded({
  title,
  message,
  onRetry,
}: {
  title: string;
  message: string;
  onRetry: () => void;
}) {
  const t = useTranslations("common");
  return (
    <div role="alert" className="rounded-[4px] border-2 border-dashed border-ink/40 bg-surface p-4">
      <p className="label text-[16px] text-ink">{title}</p>
      <p className="mt-1 text-[14px] text-muted">{message}</p>
      <div className="mt-3">
        <Button type="button" variant="secondary" onClick={onRetry}>
          {t("retry")}
        </Button>
      </div>
    </div>
  );
}

/** Card shell used when the whole card has nothing safe to show. */
export function DegradedCard({
  heading,
  title,
  message,
  onRetry,
}: {
  heading: string;
  title: string;
  message: string;
  onRetry: () => void;
}) {
  return (
    <Card className="p-6">
      <h3 className="font-display text-[22px] uppercase leading-tight">{heading}</h3>
      <div className="mt-4">
        <Degraded title={title} message={message} onRetry={onRetry} />
      </div>
    </Card>
  );
}
