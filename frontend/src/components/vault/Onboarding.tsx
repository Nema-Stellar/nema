"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { useWallet } from "@/components/wallet/WalletProvider";
import { config } from "@/lib/config";
import { allowsMockControls, isTestNetwork } from "@/config/network.mts";
import { api } from "@/lib/api";
import { buildTrustlines, errorKey, fundWithFriendbot, submitClassic, type AccountStatus } from "@/lib/stellar";

type StepId = "fund" | "trust" | "faucet";

/**
 * Test-network setup checklist: fund the account, add both trustlines in one
 * signature, then grab mock USDT0 from the faucet.
 */
export function Onboarding({ status, onChange }: { status: AccountStatus; onChange: () => Promise<void> }) {
  const t = useTranslations("onboarding");
  const tx = useTranslations("txErrors");
  const locale = useLocale();
  const { address, sign } = useWallet();
  const [busy, setBusy] = useState<StepId | null>(null);
  const [error, setError] = useState<string | null>(null);

  const testNetwork = isTestNetwork(config.network);
  const mockFaucet = allowsMockControls(config);
  const trustDone = status.hasUsdt0Trustline && status.hasNusdt0Trustline;
  const steps: { id: StepId; title: string; body: string; done: boolean; action: string }[] = [
    {
      id: "fund",
      title: t("fundTitle"),
      body: t("fundBody"),
      done: status.exists,
      action: t("fundAction"),
    },
    {
      id: "trust",
      title: t("trustTitle"),
      body: t("trustBody"),
      done: trustDone,
      action: t("trustAction"),
    },
    {
      id: "faucet",
      title: t("faucetTitle"),
      body: t("faucetBody"),
      done: status.usdt0 > 0n || status.nusdt0 > 0n,
      action: t("faucetAction"),
    },
  ];
  const availableSteps = steps.filter(step => step.id === "trust" || (step.id === "fund" && testNetwork) || (step.id === "faucet" && mockFaucet));
  const current = availableSteps.find(step => !step.done)?.id;
  if (!testNetwork && !status.exists) return <p>{t("activateFirst")}</p>;
  if (!current && !testNetwork) return null;

  async function act(id: StepId) {
    if (!address || (id === "faucet" && !mockFaucet) || (id === "fund" && !testNetwork)) return;
    setBusy(id);
    setError(null);
    try {
      if (id === "fund") await fundWithFriendbot(address);
      if (id === "trust") await submitClassic(await sign(await buildTrustlines(address, status)));
      if (id === "faucet") await api("/api/faucet", { method: "POST", body: JSON.stringify({ address }) });
      await onChange();
    } catch (err) {
      if (id !== "faucet") setError(tx(errorKey(err)));
      // The faucet explains itself (cooldown, limits), but only in English.
      else setError((locale === "en" && err instanceof Error && err.message) || tx("faucetFailed"));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="rounded-[4px] border-2 border-dashed border-ink/40 p-4">
      <div className="label text-[16px] text-clown-text">{testNetwork ? t("testnetSetup") : t("trustlineSetup")}</div>
      <ol className="mt-3 space-y-3">
        {availableSteps.map((step, i) => (
          <li key={step.id} className="flex items-center gap-3">
            <span
              className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-[13px] font-bold ${
                step.done
                  ? "bg-gain text-on-gain"
                  : step.id === current
                    ? "bg-ocean text-paper"
                    : "bg-line text-muted"
              }`}
            >
              {step.done ? "✓" : i + 1}
            </span>
            <div className="min-w-0 flex-1">
              <div className={`text-[14px] font-semibold ${step.done ? "text-muted line-through" : ""}`}>
                {step.title}
              </div>
              <div className="text-[12px] text-muted">{step.body}</div>
            </div>
            {step.id === current && (
              <Button
                variant="secondary"
                className="!h-8 !px-4 !text-[13px]"
                disabled={busy !== null}
                onClick={() => act(step.id)}
              >
                {busy === step.id ? "…" : step.action}
              </Button>
            )}
          </li>
        ))}
      </ol>
      {error && <p className="mt-3 text-[13px] text-loss">{error}</p>}
    </div>
  );
}
