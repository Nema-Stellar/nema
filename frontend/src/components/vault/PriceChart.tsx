"use client";

import { useTranslations } from "next-intl";
import { useApiFailure, useFormat } from "@/i18n/useFormat";
import { useMemo, useState } from "react";
import { Caps } from "@/components/ui/Caps";
import { Card } from "@/components/ui/Card";
import { DegradedCard } from "@/components/ui/Degraded";
import { type PositionSummary, type Snapshot, useApi } from "@/lib/api";
import { formatMoment } from "@/lib/format";
import { palette } from "@/design/palette";

const RANGES = ["24h", "7d", "all"] as const;
type Range = (typeof RANGES)[number];
const RANGE_LABEL = { "24h": "range24h", "7d": "range7d", all: "rangeAll" } as const;
type View = "you" | "vault";

const W = 600;
const H = 200;
const STROOPS = 1e7;

interface Point {
  t: number;
  v: number;
  /** Set on points that mark one of the wallet's own deposits or withdrawals. */
  event?: { kind: "deposit" | "withdraw"; assets: number };
}

const EVENT_COLOR = { deposit: palette.chartDeposit, withdraw: "var(--ocean-deep)" } as const;

/**
 * Position value over time for one wallet from the server value series, with
 * deposit/withdraw markers overlaid from the event list.
 */
function valueChartPoints(summary: PositionSummary, rangeSince: number): Point[] {
  const eventAt = new Map(
    summary.events.map((e) => [
      new Date(e.at).getTime(),
      { kind: e.kind as "deposit" | "withdraw", assets: Number(e.data.assets ?? 0) / STROOPS },
    ]),
  );
  return summary.valueSeries
    .filter((p) => p.t >= rangeSince)
    .map((p) => {
      const event = eventAt.get(p.t);
      return {
        t: p.t,
        v: Number(p.value) / STROOPS,
        event: event ? { kind: event.kind, assets: event.assets } : undefined,
      };
    });
}

function niceDecimals(span: number) {
  if (span <= 0) return 4;
  return Math.min(7, Math.max(2, Math.ceil(-Math.log10(span)) + 1));
}

/** Your position value (or the vault's share price) over time, with axes and a text alternative. */
export function PriceChart({
  summary,
  shares,
  livePrice,
  now,
  vaultTotal,
  apyBps,
}: {
  summary?: PositionSummary;
  shares: bigint | null;
  livePrice: bigint | null;
  /** The vault's total USDT0 (stroops) and net APY, for the Vault view. */
  vaultTotal: string | null;
  apyBps: number | null;
  /** When `livePrice` was read (unix ms); the chart's "now". */
  now: number | null;
}) {
  const t = useTranslations("chart");
  const format = useFormat();
  const { locale } = format;
  const apiFailure = useApiFailure();
  const [range, setRange] = useState<Range>("7d");
  const canShowYou =
    shares !== null && !!summary && (summary.valueSeries?.length ?? 0) > 0 && livePrice !== null;
  const [picked, setPicked] = useState<View>("you");
  const view: View = canShowYou ? picked : "vault";
  const { data, error, refresh } = useApi<Snapshot[]>(`/api/vault/history?range=${range}`, 600_000);
  const [hover, setHover] = useState<number | null>(null);

  const rangeSince = useMemo(() => {
    if (range === "all") return 0;
    // `now` is the vault read time. Until it arrives the chart has no live clock.
    const end = now ?? 0;
    return end - (range === "24h" ? 86_400_000 : 604_800_000);
  }, [range, now]);

  const points: Point[] = useMemo(() => {
    if (view === "you" && summary) return valueChartPoints(summary, rangeSince);
    return (data ?? [])
      .map((s) => ({ t: s.t, v: Number(s.sharePrice) / STROOPS }))
      .filter((p) => Number.isFinite(p.v));
  }, [data, view, summary, rangeSince]);

  const geo = useMemo(() => {
    if (points.length < 2) return null;
    const [x0, x1] = [points[0]!.t, points.at(-1)!.t];
    let [y0, y1] = [Math.min(...points.map((p) => p.v)), Math.max(...points.map((p) => p.v))];
    if (view === "you") y0 = Math.min(0, y0);
    const pad = (y1 - y0) * 0.12 || Math.abs(y1) * 0.001 || 1e-6;
    y0 -= view === "you" && y0 === 0 ? 0 : pad;
    y1 += pad;
    const sx = (t: number) => ((t - x0) / (x1 - x0 || 1)) * W;
    const sy = (v: number) => H - ((v - y0) / (y1 - y0)) * H;
    const line = points.map((p, i) => `${i ? "L" : "M"}${sx(p.t).toFixed(1)} ${sy(p.v).toFixed(1)}`).join(" ");
    return { x0, x1, y0, y1, sx, sy, line, area: `${line} L${W} ${H} L0 ${H} Z`, decimals: niceDecimals(y1 - y0) };
  }, [points, view]);

  const first = points[0]?.v;
  const last = points.at(-1)?.v;
  const shownTime = geo ? geo.x1 - geo.x0 < 2 * 86_400_000 : false;
  const hovered = hover !== null ? points[hover] : undefined;

  const headline =
    view === "you"
      ? last !== undefined
        ? t("valueHeadline", { amount: format.amount(BigInt(Math.round(last * STROOPS)), 7) })
        : t("noPosition")
      : vaultTotal !== null && apyBps !== null
        ? t("vaultHeadline", { amount: format.amount(vaultTotal, 2), rate: format.pct(apyBps / 100) })
        : t("sampled");
  const priceChange = view === "vault" && first && last ? ((last - first) / first) * 100 : null;

  const textAltRows = useMemo(() => {
    if (points.length === 0) return [];
    if (view === "you" && !summary) return [];
    // Keep the text alternative short: first, mid, last, plus any event markers.
    const picks = new Set<number>([0, Math.floor((points.length - 1) / 2), points.length - 1]);
    points.forEach((p, i) => {
      if (p.event) picks.add(i);
    });
    return [...picks]
      .sort((a, b) => a - b)
      .map((i) => points[i]!)
      .map((p) => ({
        when: formatMoment(p.t, shownTime, locale),
        value: format.decimal(p.v, 7),
        note: p.event
          ? t(p.event.kind === "deposit" ? "depositedAmount" : "withdrewAmount", { amount: format.decimal(p.event.assets, 2) })
          : undefined,
      }));
  }, [view, summary, points, shownTime, t, format, locale]);

  if (view === "vault" && error && !data) {
    return (
      <DegradedCard
        heading={t("sharePrice")}
        title={t("unavailable")}
        message={apiFailure(error, t("failed"))}
        onRetry={() => {
          void refresh();
        }}
      />
    );
  }

  function onMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!geo) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const at = geo.x0 + ((e.clientX - rect.left) / rect.width) * (geo.x1 - geo.x0);
    let best = 0;
    points.forEach((p, i) => {
      if (Math.abs(p.t - at) < Math.abs(points[best]!.t - at)) best = i;
    });
    setHover(best);
  }

  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-[22px] uppercase leading-tight">
            <Caps>{view === "you" ? t("yourValue") : t("sharePrice")}</Caps>
          </h3>
          <p
            className={`tabular mt-0.5 text-[14px] font-semibold ${view === "you" ? "text-gain" : "text-ink/70"}`}
          >
            {headline}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canShowYou && (
            <div className="label flex overflow-hidden rounded-[4px] border-2 border-ink text-[14px]">
              {(["you", "vault"] as const).map((v) => (
                <button
                  key={v}
                  onClick={() => setPicked(v)}
                  className={`px-3 py-1 uppercase ${view === v ? "bg-navy text-paper" : "text-muted hover:text-ink"}`}
                >
                  {t(v)}
                </button>
              ))}
            </div>
          )}
          <div className="label flex overflow-hidden rounded-[4px] border-2 border-ink text-[14px]">
            {RANGES.map((r) => (
              <button
                key={r}
                onClick={() => setRange(r)}
                className={`px-3 py-1 uppercase ${range === r ? "bg-navy text-paper" : "text-muted hover:text-ink"}`}
              >
                {t(RANGE_LABEL[r])}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-5 flex gap-3">
        <div className="relative h-[200px] min-w-0 flex-1" onPointerMove={onMove} onPointerLeave={() => setHover(null)}>
          {geo ? (
            <>
              <svg
                viewBox={`0 0 ${W} ${H}`}
                preserveAspectRatio="none"
                className="h-full w-full"
                role="img"
                aria-label={headline}
              >
                <defs>
                  <linearGradient id="chart-fill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor={view === "you" ? palette.chartDeposit : "var(--ocean-deep)"} stopOpacity="0.25" />
                    <stop offset="1" stopColor={view === "you" ? palette.chartDeposit : "var(--ocean-deep)"} stopOpacity="0" />
                  </linearGradient>
                </defs>
                {[0, 0.5, 1].map((f) => (
                  <line
                    key={f}
                    x1={0}
                    x2={W}
                    y1={f * H}
                    y2={f * H}
                    stroke="var(--line)"
                    vectorEffect="non-scaling-stroke"
                  />
                ))}
                {view === "you" && geo.y0 <= 0 && (
                  <line
                    x1={0}
                    x2={W}
                    y1={geo.sy(0)}
                    y2={geo.sy(0)}
                    stroke="var(--ink)"
                    strokeOpacity={0.35}
                    strokeDasharray="4 4"
                    vectorEffect="non-scaling-stroke"
                  />
                )}
                <path d={geo.area} fill="url(#chart-fill)" />
                <path
                  d={geo.line}
                  fill="none"
                  stroke={view === "you" ? palette.chartDeposit : "var(--ocean-deep)"}
                  strokeWidth={2.5}
                  vectorEffect="non-scaling-stroke"
                  strokeLinejoin="round"
                />
                {hovered && (
                  <line
                    x1={geo.sx(hovered.t)}
                    x2={geo.sx(hovered.t)}
                    y1={0}
                    y2={H}
                    stroke="var(--ink)"
                    strokeOpacity={0.4}
                    vectorEffect="non-scaling-stroke"
                  />
                )}
              </svg>
              {view === "you" &&
                points
                  .filter((p) => p.event)
                  .map((p) => (
                    <span
                      key={`ev-${p.t}`}
                      className="pointer-events-none absolute grid h-4 w-4 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-ink text-[9px] font-bold leading-none text-paper"
                      style={{
                        left: `${(geo.sx(p.t) / W) * 100}%`,
                        top: `${(geo.sy(p.v) / H) * 100}%`,
                        background: EVENT_COLOR[p.event!.kind],
                      }}
                    >
                      {p.event!.kind === "deposit" ? "↓" : "↑"}
                    </span>
                  ))}
              {hovered && (
                <>
                  <span
                    className="pointer-events-none absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-ink bg-surface"
                    style={{ left: `${(geo.sx(hovered.t) / W) * 100}%`, top: `${(geo.sy(hovered.v) / H) * 100}%` }}
                  />
                  <div
                    className="tabular pointer-events-none absolute top-0 whitespace-nowrap z-10 rounded-[4px] border-2 border-ink bg-navy px-2.5 py-1.5 text-[12px] text-paper shadow-[3px_3px_0_var(--ink)]"
                    style={{
                      left: `${(geo.sx(hovered.t) / W) * 100}%`,
                      transform: `translateX(${geo.sx(hovered.t) > W / 2 ? "calc(-100% - 8px)" : "8px"})`,
                    }}
                  >
                    <div className="text-paper/60">{formatMoment(hovered.t, true, locale)}</div>
                    {hovered.event && (
                      <div style={{ color: hovered.event.kind === "deposit" ? palette.chartDepositSoft : palette.chartWithdrawSoft }}>
                        {t(hovered.event.kind === "deposit" ? "depositedAmount" : "withdrewAmount", {
                          amount: format.decimal(hovered.event.assets, 2),
                        })}
                      </div>
                    )}
                    <div className="font-semibold">
                      {view === "you"
                        ? `${format.decimal(hovered.v, 7)} USDT0`
                        : `1 nUSDT0 = ${format.decimal(hovered.v, 7)}`}
                    </div>
                  </div>
                </>
              )}
            </>
          ) : (
            <div className="label grid h-full place-items-center rounded border-2 border-dashed border-ink/30 text-[16px] text-muted">
              {view === "you" ? t("emptyYou") : t("emptyVault")}
            </div>
          )}
        </div>
        {geo && (
          <div className="tabular flex h-[200px] shrink-0 flex-col justify-between text-right text-[11px] text-muted">
            <span>{format.decimal(geo.y1, geo.decimals)}</span>
            <span>{format.decimal((geo.y0 + geo.y1) / 2, geo.decimals)}</span>
            <span>{format.decimal(geo.y0, geo.decimals)}</span>
          </div>
        )}
      </div>
      {geo && (
        <div className="tabular mt-2 flex justify-between text-[11px] text-muted">
          <span>{formatMoment(geo.x0, shownTime, locale)}</span>
          <span>{formatMoment((geo.x0 + geo.x1) / 2, shownTime, locale)}</span>
          <span>{shownTime ? t("now") : formatMoment(geo.x1, false, locale)}</span>
        </div>
      )}
      {view === "you" && summary ? (
        <>
          <div className="label mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-[14px] text-muted">
            <span>{t("allTime")}</span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full border border-ink" style={{ background: EVENT_COLOR.deposit }} />
              {t("deposited")} <span className="tabular text-ink">{format.amount(summary.deposited, 2)}</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full border border-ink" style={{ background: EVENT_COLOR.withdraw }} />
              {t("withdrawn")} <span className="tabular text-ink">{format.amount(summary.withdrawn, 2)}</span>
            </span>
            <span>USDT0</span>
          </div>
          {textAltRows.length > 0 && (
            <table className="sr-only">
              <caption>{view === "you" ? t("caption") : t("captionPrice")}</caption>
              <thead>
                <tr>
                  <th scope="col">{t("when")}</th>
                  <th scope="col">{t("value")}</th>
                  <th scope="col">{t("note")}</th>
                </tr>
              </thead>
              <tbody>
                {textAltRows.map((row) => (
                  <tr key={`${row.when}-${row.value}`}>
                    <td>{row.when}</td>
                    <td>{row.value}</td>
                    <td>{row.note ?? ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {textAltRows.length > 0 && (
            <details className="mt-3 text-[13px] text-muted">
              <summary className="cursor-pointer select-none text-ink/80 hover:text-ink">{t("textAlternative")}</summary>
              <ol className="mt-2 list-decimal space-y-1 pl-5">
                {textAltRows.map((row) => (
                  <li key={`alt-${row.when}-${row.value}`}>
                    <span className="tabular">{row.when}</span>: {row.value} USDT0
                    {row.note ? ` (${row.note})` : ""}
                  </li>
                ))}
              </ol>
            </details>
          )}
        </>
      ) : (
        <p className="tabular mt-3 text-[12px] text-muted">
          {t("unit")}
          {priceChange !== null && (
            <>
              {" "}
              · {t("change", { change: format.signedPct(priceChange, 5) })}
            </>
          )}
          . {t("onlyRises")}
        </p>
      )}
    </Card>
  );
}
