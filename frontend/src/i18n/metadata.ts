import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PAGE_PATHS, pageMetadata, type PageKey } from "@/lib/seo";

export async function localizedMetadata(page: PageKey): Promise<Metadata> {
  const t = await getTranslations("seo");
  return pageMetadata({ title: t(`${page}.title`), description: t(`${page}.description`), path: PAGE_PATHS[page] });
}
