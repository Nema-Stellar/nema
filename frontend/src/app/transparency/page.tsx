import { useLocale, useTranslations } from "next-intl";
import { History } from "@/components/transparency/History";
import { PageHeader } from "@/components/layout/PageHeader";
import { KeeperHealth } from "@/components/transparency/KeeperHealth";
import { Badge, Card } from "@/components/ui/Card";
import { isTestNetwork } from "@/config/network.mts";
import { config, explorer } from "@/lib/config";
import { formatPct } from "@/lib/format";
import { localizedMetadata } from "@/i18n/metadata";

export const generateMetadata = () => localizedMetadata("transparency");

const adminCan = ["can1", "can2", "can3", "can4", "can5", "can6"] as const;
const adminCannot = ["cannot1", "cannot2", "cannot3", "cannot4", "cannot5"] as const;
const safeguards = [
  ["attackTitle", "attackBody"],
  ["roundingTitle", "roundingBody"],
  ["feesTitle", "feesBody"],
  ["resourcesTitle", "resourcesBody"],
  ["archivalTitle", "archivalBody"],
  ["slippageTitle", "slippageBody"],
] as const;

export default function TransparencyPage() {
  const t = useTranslations("transparency");
  const locale = useLocale();
  const pct = (bps: number) => formatPct(bps / 100, 2, locale, 0);
  const testnet = isTestNetwork(config.network);
  const contracts = [
    { name: t("vaultName"), id: config.contracts.vault, note: t("vaultNote") },
    { name: t("xoxnoName"), id: config.contracts.strategyXoxno, note: t("xoxnoNote") },
    ...(config.contracts.strategyAquarius
      ? [{ name: t("aquariusName"), id: config.contracts.strategyAquarius, note: t("aquariusNote") }]
      : []),
    ...(config.contracts.aquariusPool
      ? [{ name: t("poolName"), id: config.contracts.aquariusPool, note: testnet ? t("poolNoteTestnet") : t("poolNote") }]
      : []),
    { name: "nUSDT0 (SAC)", id: config.assets.nusdt0.contract, note: t("nusdt0Note") },
    { name: "USDT0 (SAC)", id: config.assets.usdt0.contract, note: testnet ? t("usdt0NoteTestnet") : t("usdt0Note") },
    { name: t("lendingName"), id: config.contracts.lending, note: testnet ? t("lendingNoteTestnet") : t("lendingNote") },
    { name: t("oracleName"), id: config.contracts.oracle, note: testnet ? t("oracleNoteTestnet") : t("oracleNote") },
  ];
  return (
    <>
      <PageHeader kicker={t("kicker")} title={t("title")}>
        <p className="label max-w-2xl text-[20px] leading-snug text-paper sm:text-[24px]">
          {t("lead")}
        </p>
      </PageHeader>
      <div className="mx-auto max-w-5xl px-5 pb-24 pt-10 sm:px-8">
        {testnet && <Card className="!bg-clown p-6">
          <div className="flex items-center gap-2">
            <Badge tone="neutral">{t("demoBadge")}</Badge>
          </div>
          <p className="mt-3 text-[16px] leading-relaxed text-on-clown">
            {t("demoBody")}
          </p>
        </Card>}

        <History />

        <section className="mt-12">
          <h2 className="font-display text-[30px] uppercase">{t("contracts")}</h2>
          <Card className="mt-4 divide-y divide-line">
            {contracts.map((c) => (
              <a
                key={c.id}
                href={explorer.contract(c.id)}
                target="_blank"
                rel="noreferrer"
                className="flex flex-col gap-1 border-ink/15 p-5 transition hover:bg-surface-2 sm:flex-row sm:items-center sm:gap-4"
              >
                <div className="sm:w-48">
                  <div className="text-[15px] font-semibold">{c.name}</div>
                  <div className="text-[12px] text-muted">{c.note}</div>
                </div>
                <code className="min-w-0 break-all font-mono text-[12px] font-semibold text-ocean-deep sm:flex-1">
                  {c.id}
                </code>
              </a>
            ))}
          </Card>
        </section>

        <section className="mt-12 grid gap-4 sm:grid-cols-2">
          <Card className="p-6">
            <h2 className="font-display text-[22px] uppercase">{t("adminCan")}</h2>
            <ul className="mt-4 space-y-2.5 text-[15px]">
              {adminCan.map((item) => (
                <li key={item} className="flex gap-2.5">
                  <span className="text-ocean-deep">•</span>
                  {t(item)}
                </li>
              ))}
            </ul>
          </Card>
          <Card className="p-6">
            <h2 className="font-display text-[22px] uppercase">{t("adminCannot")}</h2>
            <ul className="mt-4 space-y-2.5 text-[15px]">
              {adminCannot.map((item) => (
                <li key={item} className="flex gap-2.5">
                  <span className="font-bold text-loss">×</span>
                  {t(item)}
                </li>
              ))}
            </ul>
          </Card>
        </section>

        <section className="mt-12">
          <h2 className="font-display text-[30px] uppercase">{t("parameters")}</h2>
          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              [t("fee"), t("feeValue", { rate: pct(config.vault.feeBps) })],
              [t("buffer"), pct(config.vault.bufferBps)],
              [t("target"), pct(config.vault.targetBps)],
              [t("pegBand"), t("pegBandValue")],
            ].map(([label, value]) => (
              <Card key={label} className="p-5">
                <div className="text-[13px] text-muted">{label}</div>
                <div className="mt-1 text-[17px] font-semibold">{value}</div>
              </Card>
            ))}
          </div>
        </section>

        <section className="mt-12">
          <h2 className="font-display text-[30px] uppercase">{t("safeguards")}</h2>
          <Card className="mt-4 divide-y divide-line">
            {safeguards.map(([title, body]) => (
              <div key={title} className="grid gap-1 p-5 sm:grid-cols-[200px_1fr] sm:gap-4">
                <div className="text-[15px] font-semibold">{t(title)}</div>
                <div className="text-[15px] text-muted">{t(body)}</div>
              </div>
            ))}
          </Card>
        </section>

        <KeeperHealth />
      </div>
    </>
  );
}
