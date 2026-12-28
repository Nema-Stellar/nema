import { useTranslations } from "next-intl";
import { NemaSquid } from "@/components/illustrations/NemaSquid";
import { ButtonLink } from "@/components/ui/Button";
import { SectionHeading } from "@/components/ui/Card";
import { Tape, TornEdge } from "@/components/zine/Torn";
import { Reveal, Stagger } from "@/components/motion/Reveal";
import { CapsTimelockArt, NonCustodialArt, PegGuardArt, WithdrawalsOpenArt } from "./SafetyArt";

const guarantees = [
  { Art: NonCustodialArt, title: "nonCustodialTitle", line: "nonCustodialLine" },
  { Art: WithdrawalsOpenArt, title: "withdrawableTitle", line: "withdrawableLine" },
  { Art: PegGuardArt, title: "pegTitle", line: "pegLine" },
  { Art: CapsTimelockArt, title: "capsTitle", line: "capsLine" },
] as const;

const adminCan = ["canPause", "canTune"] as const;
const adminCannot = ["cannotMove", "cannotStop", "cannotMint", "cannotChange"] as const;

export function Safety() {
  const t = useTranslations("safety");
  return (
    <section className="bg-navy">
      <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28">
        <Reveal>
          <SectionHeading
            eyebrow={t("eyebrow")}
            title={t.rich("title", { accent: (chunks) => <span className="text-clown">{chunks}</span> })}
            dark
          />
        </Reveal>

        <Stagger className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {guarantees.map(({ Art, title, line }) => (
            <div key={title} className="h-full overflow-hidden rounded-[6px] border-2 border-paper/20 bg-tape/60">
              <div className="border-b-2 border-paper/15 px-4 pt-4">
                <Art />
              </div>
              <div className="p-5">
                <h3 className="font-display text-[20px] uppercase leading-tight text-paper">{t(title)}</h3>
                <p className="mt-2 text-[15px] leading-snug text-paper/65">{t(line)}</p>
              </div>
            </div>
          ))}
        </Stagger>

        <Reveal>
          <div className="mt-8 flex flex-col gap-4 rounded-[6px] border-2 border-paper/20 p-5 sm:flex-row sm:items-center sm:gap-6">
            <span className="label shrink-0 text-[16px] text-paper/60">{t("admin")}</span>
            <ul className="flex flex-wrap gap-2">
              {adminCan.map((item) => (
                <li
                  key={item}
                  className="label flex items-center gap-1.5 rounded-[3px] bg-gain-soft px-2.5 py-1 text-[14px] text-gain"
                >
                  <span aria-hidden>✓</span> {t(item)}
                </li>
              ))}
              {adminCannot.map((item) => (
                <li
                  key={item}
                  className="label flex items-center gap-1.5 rounded-[3px] bg-loss-soft px-2.5 py-1 text-[14px] text-loss"
                >
                  <span aria-hidden>✕</span> <span className="sr-only">{t("cannot")}</span> {t(item)}
                </li>
              ))}
            </ul>
          </div>
        </Reveal>
      </div>
      <TornEdge to="var(--clown)" seed={23} grain />
    </section>
  );
}

export function FinalCta({ testNetwork }: { testNetwork?: string }) {
  const t = useTranslations("cta");
  const c = useTranslations("common");
  return (
    <section className="grain bg-clown">
      <div className="mx-auto flex max-w-7xl flex-col items-center gap-10 px-5 py-20 sm:px-8 sm:py-24 lg:flex-row">
        <Reveal className="flex-1">
          <p className="font-display text-[22px] uppercase text-on-clown sm:text-[28px]">{testNetwork ? t("testnetKicker") : t("mainnetKicker")}</p>
          <h2 className="mt-4">
            <Tape seed={41} tilt={-1}>
              <span className="block px-5 py-3 font-display text-[48px] uppercase leading-[0.9] text-clown sm:px-8 sm:py-5 sm:text-[92px]">
                {t("titleLine1")}
                <br />
                {t("titleLine2")}
              </span>
            </Tape>
          </h2>
          <p className="label mt-8 max-w-lg text-[22px] leading-tight text-on-clown">
            {testNetwork ? t("testnetBody") : t("mainnetBody")}
          </p>
          <ButtonLink href="/app" size="lg" variant="secondary" seed={13} className="mt-8">
            {c("openVault")}
          </ButtonLink>
        </Reveal>
        <Reveal delay={0.15}>
          <NemaSquid className="animate-bob w-[min(60vw,300px)] drop-shadow-[8px_10px_0_var(--shadow)]" title="" />
        </Reveal>
      </div>
      <TornEdge to="var(--tape)" seed={27} fringe={false} />
    </section>
  );
}
