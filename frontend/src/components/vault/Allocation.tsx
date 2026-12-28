"use client";

import { useTranslations } from "next-intl";
import { useApiFailure, useFormat } from "@/i18n/useFormat";
import { Badge, Card, Skeleton } from "@/components/ui/Card";
import { DegradedCard } from "@/components/ui/Degraded";
import type { VaultState } from "@/lib/api";
import { config } from "@/lib/config";

/** Where the vault's USDT0 sits right now, and what each slice earns. */
export function Allocation({
  vault,
  failed,
  error,
  onRetry,
}: {
  vault?: VaultState;
  failed?: boolean;
  error?: Error;
  onRetry?: () => void;
}) {
  const t = useTranslations("allocation");
  const c = useTranslations("common");
  const format = useFormat();
  const apiFailure = useApiFailure();
  const bps = (value: number) => format.pct(value / 100, 2, 0);

  if (failed && !vault) {
    return (
      <DegradedCard
        heading={t("heading")}
        title={t("unavailable")}
        message={apiFailure(error, t("failed"))}
        onRetry={() => onRetry?.()}
      />
    );
  }

  if (!vault) {
    return (
      <Card className="p-6">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="mt-5 h-3 w-full" />
      </Card>
    );
  }

  const total = BigInt(vault.totalAssets);
  const idleBps = total > 0n ? Number((BigInt(vault.idleAssets) * 10_000n) / total) : 0;
  const aquariusConfigured = Boolean(config.contracts.strategyAquarius);
  const aquariusListed = vault.strategies.some(
    (s) => s.address === config.contracts.strategyAquarius || s.name.startsWith("Aquarius"),
  );
  const aquariusLive = aquariusConfigured || aquariusListed;
  const rows = [
    ...vault.strategies.map((s) => ({
      key: s.address,
      name: s.name,
      detail: t("strategyDetail", { target: bps(s.target_bps), cap: bps(s.cap_bps) }),
      bps: s.allocationBps,
      amount: s.balance,
      apr: s.aprBps / 100,
      color: "bg-ocean",
    })),
    ...(aquariusConfigured && !aquariusListed
      ? [{
          key: config.contracts.strategyAquarius!,
          name: "Aquarius USDT0/USDC LP",
          detail: t("waiting"),
          bps: 0,
          amount: "0",
          apr: 0,
          color: "bg-ocean",
        }]
      : []),
    {
      key: "idle",
      name: t("buffer"),
      detail: t("bufferDetail", { target: bps(vault.bufferBps) }),
      bps: idleBps,
      amount: vault.idleAssets,
      apr: 0,
      color: "bg-clown",
    },
  ];

  return (
    <Card className="p-6">
      <div className="flex items-center justify-between">
        <h3 className="font-display text-[22px] uppercase leading-tight">{t("heading")}</h3>
        <Badge tone="ocean">{t("gross", { rate: format.pct(rows.reduce((a, r) => a + (r.apr * r.bps) / 10_000, 0)) })}</Badge>
      </div>

      <div
        className="mt-5 flex h-4 gap-0.5 overflow-hidden rounded-[3px] border-2 border-ink bg-surface-2"
        role="img"
        aria-label={`Allocation: ${rows.map((r) => `${r.name} ${(r.bps / 100).toFixed(1)}%`).join(", ")}`}
      >
        {rows.map((r) => (
          <div key={r.key} className={r.color} style={{ width: `${r.bps / 100}%` }} />
        ))}
      </div>

      <ul className="mt-5 divide-y divide-line">
        {rows.map((r) => (
          <li key={r.key} className="flex items-center gap-3 py-3">
            <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${r.color}`} />
            <div className="min-w-0 flex-1">
              <div className="text-[15px] font-medium">{r.name}</div>
              <div className="text-[12px] text-muted">{r.detail}</div>
            </div>
            <div className="tabular text-right">
              <div className="text-[15px] font-semibold">{format.pct(r.bps / 100, 1)}</div>
              <div className="text-[12px] text-muted">
                {format.amount(r.amount, 2)} · {format.pct(r.apr)} APR
              </div>
            </div>
          </li>
        ))}
        {!aquariusLive && (
          <li className="flex items-center gap-3 py-3 opacity-60">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-line" />
            <div className="min-w-0 flex-1">
              <div className="text-[15px] font-medium">Aquarius USDT0/USDC LP</div>
              <div className="text-[12px] text-muted">{t("aquariusNext")}</div>
            </div>
            <Badge tone="clown">{c("next")}</Badge>
          </li>
        )}
      </ul>
    </Card>
  );
}
