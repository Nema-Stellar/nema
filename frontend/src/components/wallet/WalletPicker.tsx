"use client";

import { useEffect, useId, useRef } from "react";

export interface WalletChoice {
  id: string;
  name: string;
  available: boolean;
}

/** Keyboard-accessible wallet chooser. Focus stays inside until a wallet is picked or the dialog closes. */
export function WalletPicker({
  wallets,
  onSelect,
  onClose,
}: {
  wallets: WalletChoice[];
  onSelect: (id: string) => void;
  onClose: () => void;
}) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const root = dialogRef.current;
    const focusable = () =>
      [...(root?.querySelectorAll<HTMLElement>("button:not([disabled])") ?? [])];
    const firstWallet = root?.querySelector<HTMLElement>("[data-wallet]");
    (firstWallet ?? focusable()[0])?.focus();

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab" || !root) return;
      const items = focusable();
      if (items.length === 0) return;
      const first = items[0]!;
      const last = items[items.length - 1]!;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      previouslyFocused?.focus();
    };
  }, []);

  return (
    <div className="fixed inset-0 z-[80] grid place-items-center bg-navy/60 p-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="paper-card w-full max-w-sm p-5"
      >
        <div className="flex items-start justify-between gap-3">
          <h2 id={titleId} className="font-display text-[22px] uppercase leading-tight">
            Connect a wallet
          </h2>
          <button type="button" className="label text-[16px] text-ink underline" onClick={onClose}>
            Close
          </button>
        </div>
        <ul className="mt-4 space-y-2">
          {wallets.map((wallet) => (
            <li key={wallet.id}>
              <button
                type="button"
                className="label flex w-full items-center justify-between rounded-[4px] border-2 border-ink px-3 py-2 text-left text-[16px] hover:bg-surface-2 disabled:opacity-50"
                data-wallet="true"
                disabled={!wallet.available}
                onClick={() => onSelect(wallet.id)}
              >
                <span>{wallet.name}</span>
                {!wallet.available && <span className="text-[13px] text-muted">Unavailable</span>}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
