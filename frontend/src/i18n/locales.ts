export const LOCALES = ["en", "tr"] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "en";
/** Set by the language switcher; read on the server for every request. */
export const LOCALE_COOKIE = "NEMA_LOCALE";

export const isLocale = (value: unknown): value is Locale => LOCALES.includes(value as Locale);

/** The visitor's own choice wins, then the browser's first supported language, then English. */
export function resolveLocale(cookie: string | undefined, acceptLanguage: string | null): Locale {
  if (isLocale(cookie)) return cookie;
  const preferred = (acceptLanguage ?? "")
    .split(",")
    .map((entry) => {
      const [tag = "", ...params] = entry.trim().split(";");
      const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
      return { language: tag.toLowerCase().split("-")[0], q: q ? Number(q.slice(2)) : 1 };
    })
    .filter(({ q }) => q > 0)
    .sort((a, b) => b.q - a.q);
  for (const { language } of preferred) if (isLocale(language)) return language;
  return DEFAULT_LOCALE;
}
