"use client";

import { useLocale, useTranslations } from "next-intl";
import { useMemo } from "react";
import { apiFailureMessage } from "@/lib/apiMessage";
import * as f from "@/lib/format";

/** The helpers in `lib/format.ts`, bound to the visitor's locale. */
export function useFormat() {
  const locale = useLocale();
  const t = useTranslations("time");
  return useMemo(
    () => ({
      locale,
      amount: (stroops: bigint | string, max?: number, min?: number) => f.formatAmount(stroops, max, min, locale),
      decimal: (value: number, digits: number) => f.formatDecimal(value, digits, locale),
      number: (value: number, max?: number) => f.formatNumber(value, max, locale),
      usd: (value: number, compact?: boolean) => f.formatUsd(value, compact, locale),
      int: (value: number) => f.formatInt(value, locale),
      pct: (value: number, digits?: number, min?: number) => f.formatPct(value, digits, locale, min),
      signedPct: (value: number, digits: number) => `${value >= 0 ? "+" : ""}${f.formatPct(value, digits, locale)}`,
      day: (iso: string) => f.formatDay(iso, locale),
      timeAgo: (iso: string) => f.timeAgo(iso, locale, t("justNow")),
      ago: (ms: number | null) => (ms === null ? t("never") : f.formatAgo(ms / 1000, locale)),
    }),
    [locale, t],
  );
}

/** Localised copy for a failed API read. Raw server text is English, so other locales get the fallback. */
export function useApiFailure() {
  const locale = useLocale();
  const t = useTranslations("errors");
  return (error: Error | undefined, fallback: string) =>
    apiFailureMessage(error, fallback, { upstream: t("upstream"), showServerText: locale === "en" });
}
