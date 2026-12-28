import { cookies, headers } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import { LOCALE_COOKIE, resolveLocale } from "./locales";
import en from "../../messages/en.json";
import tr from "../../messages/tr.json";

const catalogues = { en, tr };

/** URLs stay the same in both languages; the locale comes from the cookie or the browser. */
export default getRequestConfig(async () => {
  const locale = resolveLocale((await cookies()).get(LOCALE_COOKIE)?.value, (await headers()).get("accept-language"));
  return { locale, messages: catalogues[locale], timeZone: "UTC" };
});
