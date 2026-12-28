"use client";

import { useTranslations } from "next-intl";
import { useFormat } from "@/i18n/useFormat";
import { useId, useState } from "react";
import { Badge, Card } from "@/components/ui/Card";
import { type DailyAggregate } from "@/lib/transparency/aggregate";
import type { Reconciliation } from "@/lib/transparency/reconcile";
import { config } from "@/lib/config";
import { useApi } from "@/lib/api";
import { palette } from "@/design/palette";

interface HistoryResponse {
  from: string;
  to: string;
  days: DailyAggregate[];
  totals: { depositors: number; events: number };
}

const RANGES = [30, 90, 365] as const;
const TVL_SOURCE = { snapshot: "sourceSnapshot", carried: "sourceCarried", none: "sourceNone" } as const;
const W = 600;
const H = 180;
const toUsdt = (v: string | null) => (v === null ? null : Number(BigInt(v)) / 1e7);

interface Series {
  label: string;
  color: string;
  values: (number | null)[];
}

/**
 * An accessible SVG chart: `role="img"` with a title and a text summary, so the
 * numbers are available without seeing the picture. The data table below the
 * charts has every value.
 */
function Chart({
  title,
  unit,
  dates,
  series,
  kind,
}: {
  title: string;
  unit: string;
  dates: string[];
  series: Series[];
  kind: "line" | "bars";
}) {
  const t = useTranslations("history");
  const c = useTranslations("common");
  const { number: format, day } = useFormat();
  const id = useId();
  const all = series.flatMap((s) => s.values).filter((v): v is number => v !== null);
  const summary = series
    .map((s) => {
      const known = s.values.map((v, i) => ({ v, date: dates[i]! })).filter((p): p is { v: number; date: string } => p.v !== null);
      if (!known.length) return t("seriesNoData", { label: s.label });
      const last = known.at(-1)!;
      const max = known.reduce((a, b) => (b.v > a.v ? b : a));
      return t("seriesSummary", {
        label: s.label,
        unit,
        last: format(last.v),
        lastDate: day(last.date),
        max: format(max.v),
        maxDate: day(max.date),
      });
    })
    .join(" ");
  const empty = all.length === 0;
  let lo = Math.min(0, ...all);
  let hi = Math.max(0, ...all);
  if (kind === "line" && !empty) lo = Math.min(...all) === Math.max(...all) ? 0 : Math.min(0, Math.min(...all));
  if (hi === lo) hi = lo + 1;
  const n = dates.length;
  const x = (i: number) => (n <= 1 ? W / 2 : (i / (n - 1)) * W);
  const y = (v: number) => H - ((v - lo) / (hi - lo)) * H;
  const step = W / Math.max(n, 1);

  return (
    <Card className="p-5">
      <h3 className="font-display text-[20px] uppercase leading-tight">{title}</h3>
      <div className="mt-1 flex flex-wrap gap-x-4 text-[12px] text-muted">
        {series.map((s) => (
          <span key={s.label} className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm border border-ink" style={{ background: s.color }} aria-hidden />
            {s.label} ({unit})
          </span>
        ))}
      </div>
      <figure className="mt-3">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          className="h-[180px] w-full"
          role="img"
          aria-labelledby={`${id}-t ${id}-d`}
        >
          <title id={`${id}-t`}>{title}</title>
          <desc id={`${id}-d`}>
            {empty ? t("emptyRange") : t("description", { from: day(dates[0]!), to: day(dates.at(-1)!), summary })}
          </desc>
          {[0, 0.5, 1].map((f) => (
            <line key={f} x1={0} x2={W} y1={f * H} y2={f * H} stroke="var(--line)" vectorEffect="non-scaling-stroke" />
          ))}
          {lo < 0 && <line x1={0} x2={W} y1={y(0)} y2={y(0)} stroke="var(--ink)" strokeOpacity={0.4} vectorEffect="non-scaling-stroke" />}
          {series.map((s) =>
            kind === "line" ? (
              <path
                key={s.label}
                d={s.values
                  .map((v, i) => (v === null ? null : `${i === 0 || s.values[i - 1] === null ? "M" : "L"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`))
                  .filter(Boolean)
                  .join(" ")}
                fill="none"
                stroke={s.color}
                strokeWidth={2.5}
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            ) : (
              s.values.map((v, i) =>
                v === null || v === 0 ? null : (
                  <rect
                    key={`${s.label}-${i}`}
                    x={i * step + step * 0.15 + (series.indexOf(s) * step * 0.7) / series.length}
                    width={(step * 0.7) / series.length}
                    y={Math.min(y(v), y(0))}
                    height={Math.abs(y(v) - y(0))}
                    fill={s.color}
                  />
                ),
              )
            ),
          )}
        </svg>
        <figcaption className="tabular mt-1 flex justify-between text-[11px] text-muted">
          <span>{dates[0] ? day(dates[0]) : ""}</span>
          <span>
            {empty ? c("noData") : t("axis", { low: format(lo), high: format(hi), unit })}
          </span>
          <span>{dates.length ? day(dates.at(-1)!) : ""}</span>
        </figcaption>
      </figure>
      <p className="sr-only">{summary}</p>
    </Card>
  );
}

function ReconciliationBadge() {
  const t = useTranslations("history");
  const c = useTranslations("common");
  const format = useFormat();
  const { data, error } = useApi<Reconciliation>("/api/transparency/reconciliation", 300_000);
  if (error && !data) return <Badge tone="neutral">{t("reconUnavailable")}</Badge>;
  if (!data) return <Badge tone="neutral">{t("reconLoading")}</Badge>;
  const tvl = data.checks.find((c) => c.name === "tvl");
  const tone = data.status === "ok" ? "good" : data.status === "drift" ? "bad" : "neutral";
  const label =
    data.status === "ok"
      ? t("reconOk")
      : data.status === "drift"
        ? t("reconDrift")
        : data.status === "stale"
          ? t("reconStale")
          : t("reconNone");
  return (
    <span className="flex flex-wrap items-center gap-2">
      <Badge tone={tone}>{label}</Badge>
      {tvl && (
        <span className="tabular text-[12px] text-muted">
          {t("tvlDrift", {
            drift: tvl.driftBps === null ? c("notAvailable") : t("bps", { value: format.decimal(tvl.driftBps, 2) }),
          })}{" "}
          · {data.date ? format.day(data.date) : c("notAvailable")}
        </span>
      )}
    </span>
  );
}

export function History() {
  const t = useTranslations("history");
  const c = useTranslations("common");
  const format = useFormat();
  /** Exact figure for the table, in the visitor's number format. */
  const exact = (value: string | null) => (value === null ? c("notAvailable") : format.amount(value, 7));
  const [range, setRange] = useState<(typeof RANGES)[number]>(90);
  const path = `/api/transparency/history?days=${range}`;
  const { data, error, loading } = useApi<HistoryResponse>(path, 600_000);
  const days = data?.days ?? [];
  const dates = days.map((d) => d.date);

  return (
    <section className="mt-12" aria-labelledby="history-heading">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="history-heading" className="font-display text-[30px] uppercase">
            {t("heading")}
          </h2>
          <p className="mt-1 max-w-2xl text-[14px] text-muted">
            {t("lead")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="label flex overflow-hidden rounded-[4px] border-2 border-ink text-[14px]" role="group" aria-label={t("range")}>
            {RANGES.map((r) => (
              <button
                key={r}
                onClick={() => setRange(r)}
                aria-pressed={range === r}
                className={`px-3 py-1 uppercase ${range === r ? "bg-navy text-paper" : "text-muted hover:text-ink"}`}
              >
                {t("days", { days: r })}
              </button>
            ))}
          </div>
          <a
            href={`${config.apiUrl}${path}&format=csv`}
            download
            className="label rounded-[4px] border-2 border-ink px-3 py-1 text-[14px] uppercase hover:bg-surface-2"
          >
            {t("downloadCsv")}
          </a>
        </div>
      </div>
      <div className="mt-3">
        <ReconciliationBadge />
      </div>

      {error && !data ? (
        <Card className="mt-4 p-6 text-[15px] text-muted">{t("unavailable")}</Card>
      ) : loading ? (
        <Card className="mt-4 p-6 text-[15px] text-muted">{t("loading")}</Card>
      ) : (
        <>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Chart title={t("tvlTitle")} unit="USDT0" dates={dates} kind="line" series={[{ label: t("tvl"), color: "var(--ocean-deep)", values: days.map((d) => toUsdt(d.tvl)) }]} />
            <Chart title={t("depositors")} unit={t("wallets")} dates={dates} kind="line" series={[{ label: t("depositors"), color: palette.chartDeposit, values: days.map((d) => d.depositors) }]} />
            <Chart
              title={t("netFlows")}
              unit="USDT0"
              dates={dates}
              kind="bars"
              series={[
                { label: t("deposits"), color: palette.chartDeposit, values: days.map((d) => toUsdt(d.deposits)) },
                { label: t("withdrawals"), color: "var(--ocean-deep)", values: days.map((d) => toUsdt(d.withdrawals)) },
              ]}
            />
            <Chart
              title={t("fees")}
              unit="USDT0"
              dates={dates}
              kind="bars"
              series={[
                { label: t("accrued"), color: palette.chartDeposit, values: days.map((d) => toUsdt(d.feesAccrued)) },
                { label: t("claimed"), color: "var(--ocean-deep)", values: days.map((d) => toUsdt(d.feesClaimed)) },
              ]}
            />
          </div>
          <details className="mt-4">
            <summary className="label cursor-pointer text-[15px] uppercase">{t("table", { count: days.length })}</summary>
            <div className="mt-3 max-h-96 overflow-auto rounded border-2 border-ink">
              <table className="tabular w-full min-w-[720px] text-left text-[12px]">
                <caption className="sr-only">{t("tableCaption")}</caption>
                <thead className="sticky top-0 bg-surface-2">
                  <tr>
                    {(["date", "tvl", "depositors", "deposits", "withdrawals", "netFlow", "feesAccrued", "feesClaimed", "tvlSource"] as const).map((h) => (
                      <th key={h} scope="col" className="px-3 py-2 font-semibold">
                        {t(h)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[...days].reverse().map((d) => (
                    <tr key={d.date} className="border-t border-line">
                      <th scope="row" className="px-3 py-1.5 font-medium">
                        {format.day(d.date)}
                      </th>
                      <td className="px-3 py-1.5">{exact(d.tvl)}</td>
                      <td className="px-3 py-1.5">{format.int(d.depositors)}</td>
                      <td className="px-3 py-1.5">{exact(d.deposits)}</td>
                      <td className="px-3 py-1.5">{exact(d.withdrawals)}</td>
                      <td className="px-3 py-1.5">{exact(d.netFlow)}</td>
                      <td className="px-3 py-1.5">{exact(d.feesAccrued)}</td>
                      <td className="px-3 py-1.5">{exact(d.feesClaimed)}</td>
                      <td className="px-3 py-1.5">{t(TVL_SOURCE[d.tvlSource])}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
    </section>
  );
}
