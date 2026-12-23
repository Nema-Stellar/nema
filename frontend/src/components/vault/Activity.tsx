"use client";

import { useTranslations } from "next-intl";
import { useApiFailure, useFormat } from "@/i18n/useFormat";
import { Card } from "@/components/ui/Card";
import { DegradedCard } from "@/components/ui/Degraded";
import { type VaultEvent, useApi } from "@/lib/api";
import { config, explorer } from "@/lib/config";
import { shortAddress } from "@/lib/format";

/** Vault-wide recent activity, or one wallet's full history when `account` is set. */
export function Activity({
  refreshKey,
  account,
  historyIncomplete,
}: {
  refreshKey: number;
  account?: string;
  historyIncomplete?: boolean;
}) {
  const t = useTranslations("activity");
  const format = useFormat();
  const apiFailure = useApiFailure();
  const path = account
    ? `/api/positions/${account}/history?limit=50&k=${refreshKey}`
    : `/api/vault/activity?limit=8&k=${refreshKey}`;
  const { data, error, refresh } = useApi<VaultEvent[]>(path, 60_000);

  if (error && !data) {
    return (
      <DegradedCard
        heading={account ? t("yours") : t("recent")}
        title={t("unavailable")}
        message={apiFailure(error, t("failed"))}
        onRetry={() => {
          void refresh();
        }}
      />
    );
  }

  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h3 className="font-display text-[22px] uppercase leading-tight">{account ? t("yours") : t("recent")}</h3>
        {account && data && data.length > 0 && (
          <a
            href={`${config.apiUrl}/api/positions/${account}/export.csv`}
            download
            className="label rounded-[4px] border-2 border-ink px-3 py-1 text-[13px] uppercase text-ink hover:bg-navy hover:text-paper"
          >
            {t("exportCsv")}
          </a>
        )}
      </div>
      {account && historyIncomplete && (
        <p className="mt-3 rounded-[4px] border-2 border-ink/20 bg-paper px-3 py-2 text-[13px] text-muted">
          {t("incomplete")}
        </p>
      )}
      {data && data.length > 0 ? (
        <ul className="mt-3 divide-y divide-line">
          {data.map((e) => (
            <li key={e.id}>
              <a
                href={explorer.tx(e.txHash)}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-3 py-3 hover:opacity-80"
              >
                <span
                  className={`grid h-8 w-8 place-items-center rounded-full text-[15px] font-bold ${
                    e.kind === "deposit" ? "bg-emerald-500/12 text-emerald-600" : "bg-ocean/10 text-ocean"
                  }`}
                >
                  {e.kind === "deposit" ? "↓" : "↑"}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[14px] font-medium">{t(e.kind)}</div>
                  <div className="tabular text-[12px] text-muted">
                    {account ? `${format.amount(e.data.shares ?? "0", 2)} nUSDT0` : e.account ? shortAddress(e.account) : ""}
                  </div>
                </div>
                <div className="tabular text-right">
                  <div className="text-[14px] font-semibold">{format.amount(e.data.assets ?? "0", 2)} USDT0</div>
                  <div className="text-[12px] text-muted">{format.timeAgo(e.at)}</div>
                </div>
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-[14px] text-muted">
          {!data ? t("loading") : account ? t("noneYours") : t("none")}
        </p>
      )}
    </Card>
  );
}
