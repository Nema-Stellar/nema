import { useTranslations } from "next-intl";
import Link from "next/link";
import { NemaSquid } from "@/components/illustrations/NemaSquid";
import { networkKey } from "@/config/network.mts";
import { LocaleSwitcher } from "./LocaleSwitcher";
import { MobileMenu } from "./MobileMenu";
import { NavAction } from "./NavAction";
import { ThemeToggle } from "./ThemeToggle";

const NAV_LINKS = [
  { href: "/app", label: "vault" },
  { href: "/#how", label: "how" },
  { href: "/transparency", label: "transparency" },
] as const;

export function Nav({ network }: { network: string }) {
  const t = useTranslations("nav");
  const c = useTranslations("common");
  const links = NAV_LINKS.map(({ href, label }) => ({ href, label: t(label) }));
  return (
    <header className="grain relative z-40 bg-ocean">
      <nav className="mx-auto flex h-20 max-w-7xl items-center gap-8 px-5 sm:px-8">
        <Link href="/" className="flex items-center gap-2" aria-label={t("homeLabel")}>
          <NemaSquid className="h-11 w-10" title="" />
          <span className="font-display text-[26px] uppercase leading-none text-paper [text-shadow:0_3px_0_var(--tape)]">
            Nema
          </span>
        </Link>
        <div className="ml-auto hidden items-center gap-7 md:flex">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="label text-[17px] text-paper transition hover:text-cream">
              {l.label}
            </Link>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-3 md:ml-0">
          <LocaleSwitcher className="max-sm:hidden" />
          <span className="rounded border border-paper/50 px-2 py-1 text-xs text-paper">
            {c(networkKey(network))}
          </span>
          <ThemeToggle />
          <NavAction />
          <MobileMenu links={links} />
        </div>
      </nav>
    </header>
  );
}
