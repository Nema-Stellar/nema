"use client";

import { useTranslations } from "next-intl";
import { useFormat } from "@/i18n/useFormat";
import { Skeleton } from "@/components/ui/Card";
import type { WithdrawPlan } from "@/lib/withdrawPlan";

export type WithdrawPreviewState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; plan: WithdrawPlan };

/** Shows, before signing, which part of a withdrawal comes from the idle buffer and which from strategies. */
export function WithdrawPreview({ state }: { state: WithdrawPreviewState }) {
  const t = useTranslations("withdrawPreview");
  return (
    <section
      aria-label={t("label")}
      aria-live="polite"
      aria-busy={state.status === "loading"}
      className="rounded-[4px] border-2 border-ink bg-surface p-4 text-[13px]"
    >
      <h3 className="label text-[14px] text-muted">{t("heading")}</h3>

      {state.status === "loading" && (
        <div className="mt-3 space-y-2" role="status">
          <span className="sr-only">{t("loading")}</span>
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
        </div>
      )}

      {state.status === "error" && (
        <p role="alert" className="mt-3 text-red-500">
          {t("failed")}
        </p>
      )}

      {state.status === "ready" && <Breakdown plan={state.plan} />}
    </section>
  );
}

function Breakdown({ plan }: { plan: WithdrawPlan }) {
  const t = useTranslations("withdrawPreview");
  const format = useFormat();
  const fmt = (stroops: bigint) => format.amount(stroops, 4);
  const unwinds = plan.sources.filter((s) => s.kind === "strategy");
  return (
    <>
      <dl className="mt-3 space-y-1.5">
        {plan.sources.map((s) => (
          <div key={s.kind === "idle" ? "idle" : s.address} className="flex items-baseline justify-between gap-3">
            <dt className="text-muted">
              {s.kind === "idle" ? t("idle") : t("pulled", { name: s.name })}
            </dt>
            <dd className="tabular font-semibold">{fmt(s.amount)} USDT0</dd>
          </div>
        ))}
        <div className="flex items-baseline justify-between gap-3 border-t-2 border-ink pt-1.5">
          <dt className="font-semibold">{t("total")}</dt>
          <dd className="tabular font-semibold">{fmt(plan.total)} USDT0</dd>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-muted">{t("minimum")}</dt>
          <dd className="tabular">{fmt(plan.minimum)} USDT0</dd>
        </div>
      </dl>

      {unwinds.length > 0 && (
        <p className="mt-3 text-muted">{t("unwind")}</p>
      )}

      {plan.unfunded > 0n && (
        <p role="alert" className="mt-3 text-red-500">
          {t("unfunded", { amount: fmt(plan.unfunded) })}
        </p>
      )}

      {plan.impaired.length > 0 && (
        <div className="mt-3 rounded-[3px] border-2 border-ink bg-paper p-3 text-ink">
          <p className="font-semibold">
            {t("impairedTitle", { names: plan.impaired.map((s) => s.name).join(", "), count: plan.impaired.length })}
          </p>
          <p className="mt-1 text-muted">
            {t.rich("impairedBody", {
              count: plan.impaired.length,
              total: fmt(plan.total),
              minimum: fmt(plan.minimum),
              b: (chunks) => <span className="tabular font-semibold text-ink">{chunks}</span>,
            })}
          </p>
        </div>
      )}
    </>
  );
}
