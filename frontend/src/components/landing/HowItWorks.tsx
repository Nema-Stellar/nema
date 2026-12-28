import { useTranslations } from "next-intl";
import { Card, SectionHeading } from "@/components/ui/Card";
import { TornEdge } from "@/components/zine/Torn";
import { Reveal, Stagger } from "@/components/motion/Reveal";
import { StepDepositArt, StepHoldArt, StepWithdrawArt, ValueGrowth } from "./HowItWorksArt";

const steps = [
  { Art: StepDepositArt, title: "depositTitle", line: "depositLine" },
  { Art: StepHoldArt, title: "holdTitle", line: "holdLine" },
  { Art: StepWithdrawArt, title: "withdrawTitle", line: "withdrawLine" },
] as const;

export function HowItWorks() {
  const t = useTranslations("how");
  return (
    <section id="how" className="grain scroll-mt-4 bg-surface">
      <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28">
        <Reveal>
          <SectionHeading eyebrow={t("eyebrow")} title={t("title")} />
        </Reveal>

        <Stagger className="mt-12 grid gap-6 md:grid-cols-3">
          {steps.map(({ Art, title, line }, i) => (
            <Card key={title} className="overflow-hidden">
              <div className="border-b-2 border-ink bg-surface-2/60 px-4 pt-4">
                <Art />
              </div>
              <div className="flex items-baseline gap-3 p-6">
                <span className="font-display text-[40px] leading-none text-ocean-deep [text-shadow:2px_2px_0_var(--ink)]">
                  0{i + 1}
                </span>
                <div>
                  <h3 className="font-display text-[22px] uppercase leading-tight">{t(title)}</h3>
                  <p className="mt-1 text-[15px] text-muted">{t(line)}</p>
                </div>
              </div>
            </Card>
          ))}
        </Stagger>

        <Reveal>
          <div className="paper-card mt-8 grid items-center gap-8 !bg-navy p-7 text-paper sm:p-10 md:grid-cols-[1fr_1.1fr] [&>*]:min-w-0">
            <h3 className="font-display text-[28px] uppercase leading-tight sm:text-[38px]">
              {t.rich("growth", {
                token: (chunks) => <span className="normal-case">{chunks}</span>,
                accent: (chunks) => <span className="text-clown">{chunks}</span>,
              })}
            </h3>
            <ValueGrowth />
          </div>
        </Reveal>
      </div>
      <TornEdge to="var(--ocean)" seed={14} fringe={false} grain />
    </section>
  );
}
