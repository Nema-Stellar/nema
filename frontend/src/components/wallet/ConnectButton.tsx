"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { shortAddress } from "@/lib/format";
import { useWallet } from "./WalletProvider";

export function ConnectButton({
  size = "md",
  variant = "ghost",
}: {
  size?: "md" | "lg";
  variant?: "primary" | "secondary" | "ghost";
}) {
  const t = useTranslations("wallet");
  const { address, ready, connect, disconnect } = useWallet();
  // The navbar size stays on one line on small phones.
  const compact = size === "md" ? "whitespace-nowrap max-sm:!h-9 max-sm:!px-3 max-sm:!text-[13px]" : "";
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const onPointer = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onPointer);
    menuRef.current?.querySelector("button")?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onPointer);
    };
  }, [open]);

  if (!address) {
    return (
      <Button
        size={size}
        variant={variant}
        seed={21}
        className={compact}
        disabled={!ready}
        onClick={() => connect().catch(() => undefined)}
      >
        {size === "md" ? (
          <>
            <span className="max-[419px]:hidden">{t("connect")}</span>
            <span className="min-[420px]:hidden">{t("connectShort")}</span>
          </>
        ) : (
          t("connect")
        )}
      </Button>
    );
  }

  return (
    <div className="relative" ref={menuRef}>
      <Button
        size={size}
        variant="ghost"
        seed={21}
        tilt={1.5}
        className={compact}
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
      >
        <span className="h-2.5 w-2.5 rounded-full border-2 border-ink bg-gain-bright" />
        <span className="tabular">{shortAddress(address)}</span>
      </Button>
      {open && (
        <div className="paper-card absolute right-0 top-14 z-50 w-56 p-2" role="menu" aria-label="Wallet">
          <button
            type="button"
            role="menuitem"
            className="label w-full rounded px-3 py-2 text-left text-[16px] hover:bg-surface-2"
            onClick={() => {
              navigator.clipboard?.writeText(address).catch(() => undefined);
              setOpen(false);
            }}
          >
            {t("copyAddress")}
          </button>
          <button
            type="button"
            role="menuitem"
            className="label w-full rounded px-3 py-2 text-left text-[16px] text-loss hover:bg-surface-2"
            onClick={() => {
              disconnect();
              setOpen(false);
            }}
          >
            {t("disconnect")}
          </button>
        </div>
      )}
    </div>
  );
}
