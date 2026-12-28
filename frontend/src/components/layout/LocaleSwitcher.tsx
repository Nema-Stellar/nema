"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { LOCALE_COOKIE, LOCALES, type Locale } from "@/i18n/locales";

function remember(locale: Locale) {
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=31536000; samesite=lax`;
}

/** Stores the language in a cookie and re-renders the page in place. */
export function LocaleSwitcher({ className = "" }: { className?: string }) {
  const current = useLocale();
  const t = useTranslations("locale");
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <div
      role="group"
      aria-label={t("label")}
      className={`label flex overflow-hidden rounded-[4px] border-2 border-ink text-[14px] ${className}`}
    >
      {LOCALES.map((locale) => (
        <button
          key={locale}
          type="button"
          lang={locale}
          aria-label={`${locale} - ${t(locale)}`}
          aria-pressed={locale === current}
          disabled={pending}
          onClick={() => {
            if (locale === current) return;
            remember(locale);
            startTransition(() => router.refresh());
          }}
          className={`px-2 py-1 uppercase ${locale === current ? "bg-navy text-paper" : "bg-paper text-ink hover:bg-surface-2"}`}
        >
          {locale}
        </button>
      ))}
    </div>
  );
}
