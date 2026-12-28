import { NextIntlClientProvider } from "next-intl";
import { getLocale } from "next-intl/server";
import { connection } from "next/server";
import { loadServerDeployment } from "@/config/server-deployment";
import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Bowlby_One, Inter, Paytone_One } from "next/font/google";
import { Footer } from "@/components/layout/Footer";
import { Nav } from "@/components/layout/Nav";
import { WalletProvider } from "@/components/wallet/WalletProvider";
import { localizedMetadata } from "@/i18n/metadata";
import { siteUrl } from "@/lib/seo";
import "./globals.css";
import { ogColors } from "@/design/palette";

const inter = Inter({ variable: "--font-inter", subsets: ["latin", "latin-ext"] });
const comic = Bowlby_One({ variable: "--font-comic", weight: "400", subsets: ["latin"] });
const barlow = Barlow_Condensed({ variable: "--font-barlow", weight: ["600", "700", "800"], subsets: ["latin", "latin-ext"] });
// Bowlby One has no ğ, ı, İ or ş, so Turkish headings use a similar face that does.
const comicTr = Paytone_One({ variable: "--font-comic-tr", weight: "400", subsets: ["latin", "latin-ext"], preload: false });

export async function generateMetadata(): Promise<Metadata> {
  return { metadataBase: siteUrl(), ...(await localizedMetadata("home")) };
}

export const viewport: Viewport = {
  themeColor: ogColors.ocean,
};

// The network selection belongs to the running deployment.
export const instant = false;

export default async function RootLayout({ children }: LayoutProps<"/">) {
  await connection();
  const locale = await getLocale();
  const deployment = loadServerDeployment();
  const publicJson = JSON.stringify(deployment).replaceAll("<", "\\u003c");
  return (
    <html
      lang={locale}
      data-scroll-behavior="smooth"
      data-theme="light"
      data-theme-pref="system"
      suppressHydrationWarning
      className={`${inter.variable} ${comic.variable} ${barlow.variable} ${comicTr.variable}`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              '(function(){try{var p=localStorage.getItem("nema.theme")||"system";var d=p==="dark"||(p!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.dataset.theme=d?"dark":"light";document.documentElement.dataset.themePref=p;}catch(e){document.documentElement.dataset.theme="light";}})();',
          }}
        />
        <script id="nema-deployment" type="application/json" dangerouslySetInnerHTML={{ __html: publicJson }} />
      </head>
      <body className="flex min-h-dvh flex-col">
        <NextIntlClientProvider>
          <WalletProvider>
            <Nav network={deployment.network} />
            <main className="flex-1">{children}</main>
            <Footer />
          </WalletProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
