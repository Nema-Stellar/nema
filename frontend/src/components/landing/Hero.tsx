import { useTranslations } from "next-intl";
import { NemaSquid } from "@/components/illustrations/NemaSquid";
import { ButtonLink } from "@/components/ui/Button";
import { Tape, TornEdge } from "@/components/zine/Torn";

const promises = ["nonCustodial", "withdrawAnyTime", "madeOnStellar"] as const;

export function Hero() {
  const t = useTranslations("hero");
  const c = useTranslations("common");
  const nav = useTranslations("nav");
  return (
    <section className="grain relative bg-ocean">
      <div className="mx-auto grid max-w-7xl items-center gap-6 px-5 pb-16 pt-10 sm:px-8 sm:pb-24 sm:pt-16 lg:grid-cols-[1.25fr_1fr]">
        <div>
          <p className="animate-rise font-display text-[19px] uppercase leading-tight text-paper sm:text-[24px]">
            {t("kicker")}
          </p>

          <h1 className="animate-rise relative mt-4 [animation-delay:80ms] sm:mt-6">
            <Tape className="px-5 pb-3 pt-4 sm:px-8 sm:pb-5 sm:pt-6">
              <span className="block font-display text-[88px] uppercase leading-[0.85] text-ocean sm:text-[160px]">Nema</span>
            </Tape>
            <span className="absolute -bottom-5 right-[8%] rotate-[-4deg] font-display text-[40px] uppercase leading-none text-paper [text-shadow:0_4px_0_var(--tape)] sm:-bottom-8 sm:text-[72px] lg:right-auto lg:left-[52%]">
              {t("vaultWord")}
            </span>
          </h1>

          <p className="label animate-rise mt-12 max-w-xl text-[24px] leading-[1.05] text-paper [animation-delay:160ms] sm:mt-16 sm:text-[30px]">
            {t.rich("pitch", {
              token: (chunks) => <span className="normal-case">{chunks}</span>,
              accent: (chunks) => <span className="text-paper">{chunks}</span>,
            })}
            <br />
            {t("pitchLine2")}
          </p>

          <ul className="label animate-rise mt-6 flex flex-wrap gap-x-5 gap-y-2 text-[17px] text-paper [animation-delay:200ms]">
            {promises.map((p) => (
              <li key={p} className="flex items-center gap-1.5">
                <span className="grid h-4 w-4 place-items-center rounded-full border-2 border-current text-[9px] leading-none">✓</span>
                {t(p)}
              </li>
            ))}
          </ul>

          <div className="animate-rise mt-10 flex flex-wrap items-center gap-5 [animation-delay:240ms]">
            <ButtonLink href="/app" size="lg" variant="ghost" seed={5}>
              {c("openVault")}
            </ButtonLink>
            <ButtonLink href="#how" size="lg" variant="secondary" seed={9} tilt={1.5}>
              {nav("how")}
            </ButtonLink>
          </div>
        </div>

        <div className="relative mx-auto w-[min(78vw,460px)] lg:w-full lg:max-w-[520px]">
          <div className="absolute inset-[12%_6%_4%_10%] -z-10 rounded-full bg-surface/15 blur-2xl" />
          <NemaSquid umbrella title={c("squidTitle")} className="animate-bob w-full drop-shadow-[8px_10px_0_var(--shadow)]" />
        </div>
      </div>

      <TornEdge to="var(--navy)" seed={4} />
    </section>
  );
}
