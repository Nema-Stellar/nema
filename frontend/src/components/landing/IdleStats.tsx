"use client";

import { useTranslations } from "next-intl";
import { useFormat } from "@/i18n/useFormat";
import { SectionHeading, Skeleton } from "@/components/ui/Card";
import { TornEdge, tornClip } from "@/components/zine/Torn";
import { type Usdt0Stats, useApi } from "@/lib/api";
import { CountUp } from "@/components/motion/CountUp";
import { Reveal, Stagger } from "@/components/motion/Reveal";

export function IdleStats() {
  const t = useTranslations("idle");
  const format = useFormat();
  const asInt = (n: number) => format.int(Math.round(n));
  const asPct = (n: number) => format.pct(n, 1);
  const asUsd = (n: number) => format.usd(n, true);
  const { data } = useApi<Usdt0Stats>("/api/mainnet/usdt0", 600_000);

  const notes = [
    { label: t("trustlines"), value: data && <CountUp value={data.trustlines} format={asInt} />, tilt: -2 },
    {
      label: t("holding"),
      value: data && <CountUp value={data.fundedAccounts} format={asInt} />,
      tilt: 1.5,
      accent: true,
    },
    { label: t("empty"), value: data && <CountUp value={data.idleShare * 100} format={asPct} />, tilt: -1 },
    { label: t("supply"), value: data && <CountUp value={data.supply} format={asUsd} />, tilt: 2 },
  ];

  return (
    <section className="bg-navy">
      <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28">
        <Reveal>
          <SectionHeading
            eyebrow={t("eyebrow")}
            title={t.rich("title", { accent: (chunks) => <span className="text-clown">{chunks}</span> })}
            dark
          >
            {t("body")}
          </SectionHeading>
        </Reveal>

        <Stagger className="mt-14 grid grid-cols-2 gap-x-4 gap-y-6 sm:gap-6 lg:grid-cols-4">
          {notes.map((note, i) => (
            <div
              key={note.label}
              className="drop-shadow-[6px_6px_0_var(--tape)]"
              style={{ transform: `rotate(${note.tilt}deg)` }}
            >
              <div className="bg-surface px-5 pb-6 pt-5 text-ink sm:px-7" style={{ clipPath: tornClip(30 + i, 5, 20) }}>
                <div
                  className={`tabular font-display text-[34px] leading-none sm:text-[52px] ${note.accent ? "text-clown-text" : ""}`}
                >
                  {note.value ?? <Skeleton className="h-10 w-24" />}
                </div>
                <div className="label mt-3 text-[16px] leading-tight text-ink/70 sm:text-[18px]">{note.label}</div>
              </div>
            </div>
          ))}
        </Stagger>

        <p className="label mt-10 flex items-center gap-2 text-[16px] text-paper/60">
          <span className="h-2.5 w-2.5 rounded-full bg-gain-bright" />
          {t("source")}
        </p>
      </div>
      <TornEdge to="var(--paper)" seed={8} fringe={false} grain />
    </section>
  );
}
