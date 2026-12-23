"use client";

import { useTranslations } from "next-intl";
import { useApiFailure, useFormat } from "@/i18n/useFormat";
import { Card, Skeleton, Stat } from "@/components/ui/Card";
import { DegradedCard } from "@/components/ui/Degraded";
import type { PositionSummary, VaultState } from "@/lib/api";
import { useAccruing } from "./hooks";

const ONE = 10_000_000n;

/**
 * The connected wallet's three numbers: balance, earned-to-date, shares.
 * Realized / unrealized breakdown comes from average-cost accounting on the server.
 */
export function Stats({
  vault,
  shares,
  summary,
  failed,
  error,
  onRetry,
}: {
  vault?: VaultState;
  /** nUSDT0 held on-chain; null when no wallet is connected. */
  shares: bigint | null;
  summary?: PositionSummary;
  /** True when the vault (or the connected account) failed and no usable value is loaded. */
  failed?: boolean;
  error?: Error;
  onRetry?: () => void;
}) {
  const t = useTranslations("stats");
  const format = useFormat();
  const apiFailure = useApiFailure();
  const apr = vault?.netAprBps ?? 0;
  const price = useAccruing(vault ? BigInt(vault.sharePrice) : null, apr, vault?.updatedAt);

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

  // No wallet: the vault's numbers are the story.
  if (shares === null) {
    return (
      <Card className="p-6 sm:p-7">
        <div className="grid grid-cols-2 gap-6 lg:grid-cols-3">
          <Stat
            label={t("vaultTotal")}
            value={vault ? format.amount(vault.totalAssets, 2) : <Skeleton className="h-8 w-28" />}
          />
          <Stat label={t("netApy")} value={vault ? format.pct(apr / 100) : <Skeleton className="h-8 w-20" />} />
          <Stat
            label={t("sharePrice")}
            value={price !== null ? format.amount(price, 7, 7) : <Skeleton className="h-8 w-32" />}
          />
        </div>
        <p className="mt-5 text-[14px] text-muted">{t("connectHint")}</p>
      </Card>
    );
  }

  const value = price !== null ? (shares * price) / ONE : null;
  // Prefer server cost-basis when indexed shares match the wallet; otherwise wait.
  const summaryReady =
    summary !== undefined && summary.sharesIn !== undefined && summary.sharesOut !== undefined;
  const inSync = summaryReady && BigInt(summary.sharesIn) - BigInt(summary.sharesOut) === shares;
  const earned = inSync && summary?.earnedToDate !== undefined ? BigInt(summary.earnedToDate) : null;
  const realized = inSync && summary?.realizedYield !== undefined ? BigInt(summary.realizedYield) : null;
  const unrealized = inSync && summary?.unrealizedYield !== undefined ? BigInt(summary.unrealizedYield) : null;
  const deposited = summary?.deposited !== undefined ? BigInt(summary.deposited) : null;
  const earnedPct = earned !== null && deposited && deposited > 0n ? (Number(earned) / Number(deposited)) * 100 : null;

  return (
    <Card className="p-6 sm:p-7">
      <div className="grid gap-6 sm:grid-cols-[1.3fr_1fr_1fr]">
        <Stat
          label={t("balance")}
          value={
            value !== null ? (
              <span className="text-clown">
                {format.amount(value, 7, 7)} <span className="text-[16px] text-muted">USDT0</span>
              </span>
            ) : (
              <Skeleton className="h-8 w-40" />
            )
          }
          info={t("balanceInfo")}
        />
        <Stat
          label={t("earned")}
          value={
            earned !== null ? (
              <span className={earned >= 0n ? "text-emerald-600" : "text-red-600"}>
                {earned >= 0n ? "+" : ""}
                {format.amount(earned, 7)}
                {earnedPct !== null && (
                  <span className="ml-2 text-[15px]">
                    ({format.signedPct(earnedPct, 5)})
                  </span>
                )}
              </span>
            ) : shares > 0n || (summary?.events && summary.events.length > 0) ? (
              <span className="text-[16px] text-muted">{t("updating")}</span>
            ) : (
              "—"
            )
          }
          info={t("earnedInfo")}
        />
        <Stat
          label={t("hold")}
          value={
            <>
              {format.amount(shares, 4)} <span className="text-[16px] text-muted">nUSDT0</span>
            </>
          }
          infoAlign="right"
          info={t("holdInfo")}
        />
      </div>
      {realized !== null && unrealized !== null && (realized !== 0n || unrealized !== 0n || earned !== 0n) && (
        <p className="tabular mt-4 text-[13px] text-muted">
          {t("realized")}{" "}
          <span className={realized >= 0n ? "text-emerald-600" : "text-red-600"}>
            {realized >= 0n ? "+" : ""}
            {format.amount(realized, 7)}
          </span>
          {" · "}
          {t("unrealized")}{" "}
          <span className={unrealized >= 0n ? "text-emerald-600" : "text-red-600"}>
            {unrealized >= 0n ? "+" : ""}
            {format.amount(unrealized, 7)}
          </span>
          {summary && (
            <>
              {" · "}
              {t("costBasis")} <span className="text-ink">{format.amount(summary.costBasis, 2)}</span> USDT0
            </>
          )}
        </p>
      )}
    </Card>
  );
}
