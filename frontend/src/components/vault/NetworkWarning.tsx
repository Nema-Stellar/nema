"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { useWallet } from "@/components/wallet/WalletProvider";
import { networkKey } from "@/config/network.mts";
import { config } from "@/lib/config";

/** Shown while the connected wallet is on a different network than the vault. */
export function NetworkWarning() {
  const t = useTranslations("network");
  const c = useTranslations("common");
  const ours = c(networkKey(config.network));
  const { wrongNetwork, walletNetwork, checkNetwork } = useWallet();
  if (!wrongNetwork) return null;
  const reported = walletNetwork?.toUpperCase();
  const theirs =
    reported === "PUBLIC" ? c("mainnet") : reported === "TESTNET" ? c("testnet") : (walletNetwork ?? t("another"));

  return (
    <div
      role="alert"
      className="paper-card mb-8 flex flex-col gap-4 !bg-clown p-5 text-on-clown sm:flex-row sm:items-center sm:p-6"
    >
      <div className="min-w-0 flex-1">
        <div className="font-display text-[22px] uppercase leading-tight sm:text-[26px]">
          {t("title", { theirs, ours })}
        </div>
        <p className="mt-2 text-[15px] leading-snug">
          {t("body", { theirs, ours })}
          <br />
          {t.rich("freighter", { ours, b: (chunks) => <span className="font-semibold">{chunks}</span> })}
        </p>
      </div>
      <Button variant="secondary" className="shrink-0 self-start sm:self-center" onClick={() => checkNetwork()}>
        {t("switched")}
      </Button>
    </div>
  );
}
