import type { Locale } from "./locales";
import type messages from "../../messages/en.json";

// Makes every translation key and the locale type-checked.
declare module "next-intl" {
  interface AppConfig {
    Locale: Locale;
    Messages: typeof messages;
  }
}
