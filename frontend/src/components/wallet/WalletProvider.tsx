"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ModuleInterface, Networks } from "@creit.tech/stellar-wallets-kit/types";
import { config } from "@/lib/config";
import { e2eMocksEnabled } from "@/lib/e2e";
import { UserError } from "@/lib/userError";
import { WalletPicker, type WalletChoice } from "./WalletPicker";

type Kit = typeof import("@creit.tech/stellar-wallets-kit/sdk").StellarWalletsKit;

interface WalletContextValue {
  address: string | null;
  ready: boolean;
  /** The wallet's network differs from ours. null = unknown (not connected, or the wallet can't tell). */
  wrongNetwork: boolean | null;
  /** Network name the wallet reports, e.g. "PUBLIC". */
  walletNetwork: string | null;
  checkNetwork: () => Promise<void>;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  sign: (xdr: string) => Promise<string>;
  signMessage: (message: string) => Promise<string>;
}

const WalletContext = createContext<WalletContextValue | null>(null);
const STORAGE_KEY = "nema.wallet";

function storage(action: "get"): string | null;
function storage(action: "set", value: string | null): void;
function storage(action: "get" | "set", value?: string | null) {
  try {
    if (action === "get") return localStorage.getItem(STORAGE_KEY);
    if (value) localStorage.setItem(STORAGE_KEY, value);
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const kitRef = useRef<Kit | null>(null);
  const modulesRef = useRef<ModuleInterface[]>([]);
  const pickerWait = useRef<{ resolve: (id: string) => void; reject: (error: Error) => void } | null>(null);
  const [picker, setPicker] = useState<WalletChoice[] | null>(null);
  const [address, setAddress] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [walletNetwork, setWalletNetwork] = useState<{ name: string; passphrase: string } | null>(null);

  // The kit touches `window` and custom elements, so it loads client-side only.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { StellarWalletsKit } = await import("@creit.tech/stellar-wallets-kit/sdk");

      let modules;
      let savedWallet = storage("get");

      if (e2eMocksEnabled()) {
        const { MockWalletModule, MOCK_WALLET_ID } = await import("@/testing/mockWalletModule");
        modules = [new MockWalletModule()];
        savedWallet = MOCK_WALLET_ID;
      } else {
        const { defaultModules } = await import("@creit.tech/stellar-wallets-kit/modules/utils");
        modules = defaultModules();
      }

      StellarWalletsKit.init({
        modules,
        network: config.networkPassphrase as Networks,
        selectedWalletId: savedWallet ?? undefined,
      });
      kitRef.current = StellarWalletsKit;
      modulesRef.current = modules;

      if (savedWallet && !e2eMocksEnabled()) {
        const restored = await StellarWalletsKit.getAddress().catch(() => null);
        if (!cancelled && restored) setAddress(restored.address);
      }
      if (!cancelled) setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const checkNetwork = useCallback(async () => {
    const kit = kitRef.current;
    if (!kit || !address) return setWalletNetwork(null);
    const net = await kit.getNetwork().catch(() => null);
    setWalletNetwork(net ? { name: net.network, passphrase: net.networkPassphrase } : null);
  }, [address]);

  // Check on connect, whenever the tab regains focus (the user may have just
  // switched networks in the extension), and every few seconds while wrong.
  const wrong = walletNetwork ? walletNetwork.passphrase !== config.networkPassphrase : null;
  useEffect(() => {
    if (!address) return;
    checkNetwork();
    window.addEventListener("focus", checkNetwork);
    const id = wrong ? setInterval(checkNetwork, 4000) : undefined;
    return () => {
      window.removeEventListener("focus", checkNetwork);
      clearInterval(id);
    };
  }, [address, wrong, checkNetwork]);

  // E2E: poll bridge wallet network so Playwright can flip it mid-test.
  useEffect(() => {
    if (!e2eMocksEnabled() || !address) return;
    const id = setInterval(() => {
      void checkNetwork();
    }, 200);
    return () => clearInterval(id);
  }, [address, checkNetwork]);

  const connect = useCallback(async () => {
    const kit = kitRef.current;
    if (!kit) return;

    const choices = await Promise.all(
      modulesRef.current.map(async (mod) => ({
        id: mod.productId,
        name: mod.productName,
        available: await mod.isAvailable().catch(() => false),
      })),
    );
    const walletId = await new Promise<string>((resolve, reject) => {
      pickerWait.current = { resolve, reject };
      setPicker(choices);
    });
    kit.setWallet(walletId);
    const { address: next } = await kit.fetchAddress();
    storage("set", walletId);
    setAddress(next);
  }, []);

  const disconnect = useCallback(async () => {
    await kitRef.current?.disconnect().catch(() => undefined);
    storage("set", null);
    setAddress(null);
  }, []);

  const sign = useCallback(
    async (xdr: string) => {
      const kit = kitRef.current;
      if (!kit || !address) throw new UserError("connectFirst");
      const { signedTxXdr } = await kit.signTransaction(xdr, { networkPassphrase: config.networkPassphrase, address });
      return signedTxXdr;
    },
    [address],
  );

  const signMessage = useCallback(async (message: string) => {
    const kit = kitRef.current;
    if (!kit || !address) throw new UserError("connectFirst");
    const { signedMessage } = await kit.signMessage(message, { networkPassphrase: config.networkPassphrase, address });
    return signedMessage;
  }, [address]);

  const value = useMemo(
    () => ({
      address,
      ready,
      wrongNetwork: address ? wrong : null,
      walletNetwork: address ? (walletNetwork?.name ?? null) : null,
      checkNetwork,
      connect,
      disconnect,
      sign,
      signMessage,
    }),
    [address, ready, wrong, walletNetwork, checkNetwork, connect, disconnect, sign, signMessage],
  );
  return (
    <WalletContext.Provider value={value}>
      {children}
      {picker && (
        <WalletPicker
          wallets={picker}
          onSelect={(id) => {
            pickerWait.current?.resolve(id);
            pickerWait.current = null;
            setPicker(null);
          }}
          onClose={() => {
            pickerWait.current?.reject(new Error("The user closed the wallet dialog."));
            pickerWait.current = null;
            setPicker(null);
          }}
        />
      )}
    </WalletContext.Provider>
  );
}

export function useWallet() {
  const ctx = useContext(WalletContext);
  if (!ctx) throw new Error("useWallet must be used inside <WalletProvider>");
  return ctx;
}
