"use client";

import { useSyncExternalStore } from "react";
import { DEFAULT_LOCALE, LOCALE_COOKIE, resolveLocale, type Locale } from "@/i18n/locales";
import en from "../../messages/en.json";
import tr from "../../messages/tr.json";

const catalogues = { en, tr };
const subscribe = () => () => undefined;

/** The layout, and with it the translation provider, is gone here, so read the cookie directly. */
function browserLocale(): Locale {
  const cookie = document.cookie.match(new RegExp(`(?:^|; )${LOCALE_COOKIE}=([^;]*)`))?.[1];
  return resolveLocale(cookie, navigator.language);
}

/** Last-resort boundary when the root layout itself fails. Must define html and body. */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const locale = useSyncExternalStore(subscribe, browserLocale, () => DEFAULT_LOCALE);
  const { common, errors } = catalogues[locale];
  return (
    <html lang={locale}>
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", background: "#fff4e0", color: "#0b1e4a" }}>
        <main style={{ maxWidth: 640, margin: "0 auto", padding: "48px 20px" }}>
          <h1 style={{ fontSize: 32, textTransform: "uppercase" }}>{errors.title}</h1>
          <p>{(locale === "en" && error.message) || errors.appFailed}</p>
          <button type="button" onClick={reset} style={{ marginTop: 16, padding: "10px 16px" }}>
            {common.tryAgain}
          </button>
        </main>
      </body>
    </html>
  );
}
