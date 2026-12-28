"use client";

import { useTranslations } from "next-intl";
import { useFormat } from "@/i18n/useFormat";
import { useApi } from "@/lib/api";
import { Badge, Card } from "@/components/ui/Card";

type KeeperStep = "keepalive" | "risk" | "oracle" | "harvest" | "rebalance";

type StepStatus = {
  name: KeeperStep;
  lastSuccessAt: number | null;
  lastFailureAt: number | null;
  lastError: string | null;
  consecutiveFailures: number;
  stale: boolean;
  ageMs: number | null;
};

type KeeperStatus = {
  steps: StepStatus[];
  ttl: { ledgersLeft: number | null; nearExpiry: boolean; thresholdLedgers: number };
  alertsConfigured: boolean;
  failThreshold: number;
  checkedAt: number;
};

function stepTone(step: StepStatus): "good" | "bad" | "neutral" {
  if (step.consecutiveFailures > 0) return "bad";
  if (step.stale || step.lastSuccessAt == null) return "neutral";
  return "good";
}

function stepLabel(step: StepStatus) {
  if (step.consecutiveFailures > 0) return "failing" as const;
  if (step.stale || step.lastSuccessAt == null) return "stale" as const;
  return "ok" as const;
}

export function KeeperHealth() {
  const t = useTranslations("keeper");
  const steps = useTranslations("keeperSteps");
  const format = useFormat();
  const { ago } = format;
  const { data, error, loading } = useApi<KeeperStatus>("/api/keeper/status", 60_000);

  return (
    <section className="mt-12">
      <h2 className="font-display text-[30px] uppercase">{t("heading")}</h2>
      <p className="mt-2 max-w-2xl text-[15px] text-muted">
        {t("lead")}
      </p>

      {loading && !data && (
        <Card className="mt-4 p-5 text-[15px] text-muted">{t("loading")}</Card>
      )}
      {error && !data && (
        <Card className="mt-4 p-5 text-[15px] text-muted">{t("unavailable")}</Card>
      )}

      {data && (
        <>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Badge tone={data.ttl.nearExpiry ? "bad" : "good"}>
              {data.ttl.nearExpiry
                ? t("ttlNear", { ledgers: data.ttl.ledgersLeft == null ? "?" : format.int(data.ttl.ledgersLeft) })
                : data.ttl.ledgersLeft != null
                  ? t("ttlLeft", { ledgers: format.int(data.ttl.ledgersLeft) })
                  : t("ttlUnknown")}
            </Badge>
            <Badge tone={data.alertsConfigured ? "ocean" : "neutral"}>
              {data.alertsConfigured ? t("alertsOn") : t("alertsOff")}
            </Badge>
            <span className="text-[13px] text-muted">{t("failThreshold", { count: data.failThreshold })}</span>
          </div>

          <Card className="mt-4 divide-y divide-line">
            {data.steps.map((step) => (
              <div key={step.name} className="grid gap-2 p-5 sm:grid-cols-[140px_1fr_auto] sm:items-center sm:gap-4">
                <div className="text-[15px] font-semibold">{steps.has(step.name) ? steps(step.name) : step.name}</div>
                <div className="text-[14px] text-muted">
                  <div>{t("lastOk", { when: ago(step.lastSuccessAt == null ? null : data.checkedAt - step.lastSuccessAt) })}</div>
                  {step.lastFailureAt != null && (
                    <div className="mt-0.5">
                      {t("lastFail", { when: ago(data.checkedAt - step.lastFailureAt) })}
                      {step.lastError ? ` · ${step.lastError}` : ""}
                    </div>
                  )}
                </div>
                <Badge tone={stepTone(step)}>{t(stepLabel(step))}</Badge>
              </div>
            ))}
          </Card>
        </>
      )}
    </section>
  );
}
