import type { Locale } from "@/i18n/locales";
import { DECIMALS } from "./config";

/** BCP 47 tag for each UI locale. */
const TAGS: Record<Locale, string> = { en: "en-US", tr: "tr-TR" };

const separators = (locale: Locale) => (locale === "tr" ? { group: ".", decimal: "," } : { group: ",", decimal: "." });

/**
 * "12.5" or "12,5" -> 125000000n. Returns null for anything that is not a valid amount.
 * In Turkish a dot groups thousands, so "1.000" is refused instead of being read as 1.
 */
export function parseAmount(input: string, locale: Locale = "en"): bigint | null {
  const raw = input.trim();
  if (locale === "tr" && /^\d{1,3}(\.\d{3})+(,\d*)?$/.test(raw)) return null;
  const value = raw.replace(",", ".");
  if (!/^\d+(\.\d*)?$|^\.\d+$/.test(value)) return null;
  const [whole = "0", fraction = ""] = value.split(".");
  if (fraction.length > DECIMALS) return null;
  return BigInt(whole || "0") * 10n ** BigInt(DECIMALS) + BigInt(fraction.padEnd(DECIMALS, "0") || "0");
}

/** 125000000n -> "12.5" (trailing zeros trimmed, up to `maxDecimals`). */
export function formatAmount(stroops: bigint | string, maxDecimals = 2, minDecimals = 0, locale: Locale = "en"): string {
  const value = BigInt(stroops);
  const negative = value < 0n;
  const abs = negative ? -value : value;
  const base = 10n ** BigInt(DECIMALS);
  const whole = abs / base;
  let fraction = (abs % base).toString().padStart(DECIMALS, "0").slice(0, maxDecimals);
  fraction = fraction.replace(/0+$/, "").padEnd(minDecimals, "0");
  const wholeStr = whole.toLocaleString(TAGS[locale]);
  return `${negative ? "-" : ""}${wholeStr}${fraction ? `${separators(locale).decimal}${fraction}` : ""}`;
}

/** The exact amount as text for the amount field: no thousands separators, and `parseAmount` reads it back. */
export const amountInput = (stroops: bigint, locale: Locale = "en") =>
  formatAmount(stroops, DECIMALS, 0, locale).replaceAll(separators(locale).group, "");

export const toNumber = (stroops: bigint | string) => Number(BigInt(stroops)) / 10 ** DECIMALS;

export const formatUsd = (value: number, compact = false, locale: Locale = "en") =>
  new Intl.NumberFormat(TAGS[locale], {
    style: "currency",
    currency: "USD",
    notation: compact ? "compact" : "standard",
    maximumFractionDigits: compact ? 2 : 0,
  }).format(value);

export const formatNumber = (value: number, maxDecimals = 2, locale: Locale = "en") =>
  new Intl.NumberFormat(TAGS[locale], { maximumFractionDigits: maxDecimals }).format(value);

export const formatInt = (value: number, locale: Locale = "en") => new Intl.NumberFormat(TAGS[locale]).format(value);

/** Fixed number of decimals, no thousands separators. */
export const formatDecimal = (value: number, digits: number, locale: Locale = "en") =>
  value.toFixed(digits).replace(".", separators(locale).decimal);

/** 5 -> "5.00%" in English and "%5,00" in Turkish. */
export const formatPct = (value: number, digits = 2, locale: Locale = "en", minDigits = digits) =>
  new Intl.NumberFormat(TAGS[locale], {
    style: "percent",
    useGrouping: false,
    minimumFractionDigits: minDigits,
    maximumFractionDigits: digits,
  }).format(value / 100);

export const shortAddress = (address: string) => `${address.slice(0, 4)}…${address.slice(-4)}`;

/** A UTC calendar day such as "2026-12-23". */
export const formatDay = (iso: string, locale: Locale = "en") =>
  new Intl.DateTimeFormat(TAGS[locale], { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${iso.slice(0, 10)}T00:00:00Z`),
  );

/** A moment in the visitor's own time zone. */
export const formatMoment = (t: number, withTime: boolean, locale: Locale = "en") =>
  new Date(t).toLocaleString(
    TAGS[locale],
    withTime
      ? { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }
      : { month: "short", day: "numeric" },
  );

export function formatAgo(seconds: number, locale: Locale = "en"): string {
  const [count, unit] =
    seconds < 60
      ? [seconds, "second" as const]
      : seconds < 3600
        ? [seconds / 60, "minute" as const]
        : seconds < 86_400
          ? [seconds / 3600, "hour" as const]
          : [seconds / 86_400, "day" as const];
  return new Intl.RelativeTimeFormat(TAGS[locale], { style: "narrow" }).format(-Math.floor(count), unit);
}

export function timeAgo(iso: string, locale: Locale = "en", justNow = "just now"): string {
  const seconds = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  return seconds < 60 ? justNow : formatAgo(seconds, locale);
}
