"use client";

import { useTranslations } from "next-intl";
import { useFormat } from "@/i18n/useFormat";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Caps } from "@/components/ui/Caps";
import { Card, InfoTip } from "@/components/ui/Card";
import { ConnectButton } from "@/components/wallet/ConnectButton";
import { useWallet } from "@/components/wallet/WalletProvider";
import { networkKey } from "@/config/network.mts";
import { config, explorer } from "@/lib/config";
import { amountInput, parseAmount } from "@/lib/format";
import {
  buildDeposit,
  buildWithdraw,
  previewDeposit,
  previewWithdrawPlan,
  submitSoroban,
  type AccountStatus,
} from "@/lib/stellar";
import { useTx } from "./hooks";
import { TentacleGrip } from "@/components/illustrations/TentacleGrip";
import { Onboarding } from "./Onboarding";
import { VaultScene } from "./VaultScene";
import { WithdrawPreview, type WithdrawPreviewState } from "./WithdrawPreview";

type Mode = "deposit" | "withdraw";

const PERCENTS = [25, 50, 75, 100] as const;

/** `pct`% of `balance`; 100% is the exact balance, with no rounding dust left behind. */
const fraction = (balance: bigint, pct: number) => (pct === 100 ? balance : (balance * BigInt(pct)) / 100n);

export function ActionCard({
  status,
  paused,
  guardTripped,
  impaired = false,
  strategyNames,
  onSettled,
}: {
  status: AccountStatus | null;
  paused: boolean;
  guardTripped: boolean;
  /** A strategy stopped answering: deposits are closed until it recovers. */
  impaired?: boolean;
  /** Display names by strategy address, for the withdrawal breakdown. */
  strategyNames?: Record<string, string>;
  onSettled: () => Promise<void>;
}) {
  const t = useTranslations("action");
  const c = useTranslations("common");
  const txErrors = useTranslations("txErrors");
  const format = useFormat();
  const { address, sign, wrongNetwork } = useWallet();
  const [mode, setMode] = useState<Mode>("deposit");
  const [input, setInput] = useState("");
  const [quote, setQuote] = useState<{ key: string; value: bigint } | null>(null);
  const [breakdown, setBreakdown] = useState<{ key: string; state: WithdrawPreviewState } | null>(null);
  const tx = useTx();

  const amount = parseAmount(input, format.locale);
  const quoteKey = `${mode}:${amount}`;
  const preview = quote?.key === quoteKey ? quote.value : null;
  const balance = mode === "deposit" ? (status?.usdt0 ?? 0n) : (status?.nusdt0 ?? 0n);
  const [inSymbol, outSymbol] = mode === "deposit" ? ["USDT0", "nUSDT0"] : ["nUSDT0", "USDT0"];
  const depositsBlocked = mode === "deposit" && (paused || guardTripped || impaired);

  // Debounced on-chain preview of what the user will receive. For a
  // withdrawal it also reads where the money comes from.
  useEffect(() => {
    if (!amount || amount <= 0n) return;
    let stale = false;
    const handle = setTimeout(() => {
      if (mode === "deposit") {
        previewDeposit(amount)
          .then((value) => !stale && setQuote({ key: quoteKey, value }))
          .catch(() => !stale && setQuote(null));
      } else {
        previewWithdrawPlan(amount, strategyNames)
          .then((plan) => {
            if (stale) return;
            setQuote({ key: quoteKey, value: plan.total });
            setBreakdown({ key: quoteKey, state: { status: "ready", plan } });
          })
          .catch(() => {
            if (stale) return;
            setQuote(null);
            setBreakdown({ key: quoteKey, state: { status: "error" } });
          });
      }
    }, 300);
    return () => {
      stale = true;
      clearTimeout(handle);
    };
  }, [amount, mode, quoteKey, strategyNames]);

  const withdrawPreview: WithdrawPreviewState | null =
    mode === "withdraw" && amount && amount > 0n
      ? breakdown?.key === quoteKey
        ? breakdown.state
        : { status: "loading" }
      : null;

  const ready = status?.exists && status.hasUsdt0Trustline && status.hasNusdt0Trustline;
  const needsSetup = status && (!ready || (status.usdt0 === 0n && status.nusdt0 === 0n));

  let problem: string | null = null;
  if (wrongNetwork) problem = t("switchWallet", { network: c(networkKey(config.network)) });
  else if (input && amount === null) problem = t("invalidAmount");
  else if (amount && amount > balance) problem = t("notEnough", { symbol: inSymbol });
  else if (depositsBlocked)
    problem = paused
      ? t("paused")
      : impaired
        ? t("strategyDown")
        : t("guardTripped");

  async function submit() {
    if (!address || !amount) return;
    const ok = await tx.run({
      build: () => (mode === "deposit" ? buildDeposit(address, amount) : buildWithdraw(address, amount)),
      sign,
      submit: submitSoroban,
    });
    if (ok) {
      setInput("");
      await onSettled();
    }
  }

  return (
    <Card className="overflow-hidden p-5 sm:p-6">
      <div className="-mx-5 -mt-5 mb-5 border-b-2 border-ink sm:-mx-6 sm:-mt-6">
        <VaultScene mode={mode} phase={tx.phase} celebrate={tx.phase === "done" ? tx.hash : null} />
      </div>
      <div className="grid grid-cols-2 overflow-hidden rounded-[4px] border-2 border-ink" role="tablist" aria-label="Deposit or withdraw">
        {(["deposit", "withdraw"] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            id={`vault-tab-${m}`}
            aria-controls="vault-action-panel"
            aria-selected={mode === m}
            tabIndex={mode === m ? 0 : -1}
            onClick={() => {
              setMode(m);
              setInput("");
              tx.reset();
            }}
            onKeyDown={(event) => {
              if (event.key !== "ArrowRight" && event.key !== "ArrowLeft" && event.key !== "Home" && event.key !== "End") return;
              event.preventDefault();
              const next = event.key === "ArrowLeft" || event.key === "Home" ? "deposit" : "withdraw";
              setMode(next);
              setInput("");
              tx.reset();
              document.getElementById(`vault-tab-${next}`)?.focus();
            }}
            className={`label h-11 text-[18px] transition ${
              mode === m ? "bg-navy text-paper" : "bg-surface text-muted hover:text-ink"
            }`}
          >
            {t(m)}
          </button>
        ))}
      </div>

      <div id="vault-action-panel" role="tabpanel" aria-labelledby={`vault-tab-${mode}`}>
      {!address ? (
        <div className="flex flex-col items-center py-8 text-center">
          <p className="max-w-[16rem] text-[15px] text-muted">{t("connectHint")}</p>
          <div className="mt-5">
            <ConnectButton size="lg" variant="primary" />
          </div>
        </div>
      ) : (
        <div className="mt-5 space-y-4">
          {needsSetup && !wrongNetwork && <Onboarding status={status} onChange={onSettled} />}

          <div className="rounded-[4px] border-2 border-ink bg-surface p-4 focus-within:border-ocean">
            <div className="flex items-center justify-between text-[13px] text-muted">
              <span>{mode === "deposit" ? t("youDeposit") : t("youReturn")}</span>
              <span className="tabular">{t("balance", { amount: format.amount(balance, 4) })}</span>
            </div>
            <div className="mt-2 flex items-center gap-3">
              <input
                inputMode="decimal"
                placeholder="0"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                className="tabular w-full min-w-0 bg-transparent text-[36px] font-semibold tracking-[-0.03em] outline-none placeholder:text-muted/50"
                aria-label={t("amountLabel", { symbol: inSymbol })}
              />
              <span className="label shrink-0 rounded-[3px] bg-navy px-3 py-1 text-[16px] text-paper">
                <Caps>{inSymbol}</Caps>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2">
            {PERCENTS.map((pct) => {
              const value = fraction(balance, pct);
              const active = amount !== null && balance > 0n && amount === value;
              return (
                <button
                  key={pct}
                  type="button"
                  disabled={balance <= 0n}
                  onClick={() => setInput(amountInput(value, format.locale))}
                  className={`label h-9 rounded-[3px] border-2 border-ink text-[15px] transition disabled:opacity-40 ${
                    active ? "bg-navy text-paper" : "bg-surface hover:bg-surface-2"
                  }`}
                >
                  {pct === 100 ? t("max") : format.pct(pct, 0)}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between px-1 text-[14px]">
            <span className="text-muted">{t("youReceive")}</span>
            <span className="tabular font-semibold">
              {preview !== null ? `≈ ${format.amount(preview, 4)}` : "—"} {outSymbol}
            </span>
          </div>

          {withdrawPreview && amount && amount <= balance && <WithdrawPreview state={withdrawPreview} />}

          <TentacleGrip>
            <Button
              size="lg"
              className="w-full"
              variant={mode === "deposit" ? "primary" : "secondary"}
              disabled={!amount || amount <= 0n || !!problem || !ready || tx.busy}
              onClick={submit}
            >
              {tx.phase === "building" || tx.phase === "signing" || tx.phase === "submitting" ? t(tx.phase) : (problem ?? t(mode))}
            </Button>
          </TentacleGrip>

          {tx.phase === "done" && tx.hash && (
            <p className="text-center text-[13px] text-gain">
              {t("done")}{" "}
              <a href={explorer.tx(tx.hash)} target="_blank" rel="noreferrer" className="underline">
                {t("viewTx")}
              </a>
            </p>
          )}
          {tx.error && (
            <p role="alert" className="text-center text-[13px] text-loss">
              {txErrors(tx.error)}
            </p>
          )}

          <p className="flex items-center justify-center gap-1.5 text-[12px] text-muted">
            {t("alwaysOpen")}
            <InfoTip align="right">
              {mode === "deposit"
                ? t("depositInfo")
                : t("withdrawInfo")}
            </InfoTip>
          </p>
        </div>
      )}
      </div>
    </Card>
  );
}
