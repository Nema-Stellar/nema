/**
 * Thin wrappers around the generated contract Clients. Call sites pass plain
 * JS values; encoding/decoding stays inside the bindings so a Rust signature
 * change breaks the type checker instead of silently shipping bad XDR.
 */
import type { ClientOptions, Result } from "@stellar/stellar-sdk/contract";
import { clientOptions, parseNetwork, type Deployment } from "../config/network.mts";
import testnet from "../config/testnet.json";
import { getConfig, isConfigReady } from "../server/runtime";
import { Client as VaultClient } from "./vault/src/index";
import { Client as StrategyClient } from "./strategy-xoxno/src/index";
import { Client as AquariusStrategyClient } from "./strategy-aquarius/src/index";
import { Client as LendingClient } from "./mock-lending/src/index";
import { Client as OracleClient } from "./mock-oracle/src/index";
import { Client as AquariusPoolClient } from "./mock-aquarius/src/index";

export type { StrategyInfo, GuardStatus } from "./vault/src/index";
export type { Asset as OracleAsset, PriceData } from "./mock-oracle/src/index";
export type { Market } from "./mock-lending/src/index";

export {
  VaultClient,
  StrategyClient,
  AquariusStrategyClient,
  LendingClient,
  OracleClient,
  AquariusPoolClient,
};

/** Unwrap a contract `Result`; simulation already threw on transport errors. */
export function unwrap<T>(result: Result<T>): T {
  return result.unwrap();
}

type Opts = Partial<ClientOptions> & { contractId?: string };

function deployment(): Deployment {
  if (typeof document !== "undefined") {
    const node = document.getElementById("nema-deployment");
    if (node?.textContent) return JSON.parse(node.textContent) as Deployment;
  }
  if (isConfigReady()) return getConfig().deployment;
  const override = {
    mainnet: process.env.NEMA_MAINNET_DEPLOYMENT_JSON,
    testnet: process.env.NEMA_TESTNET_DEPLOYMENT_JSON,
    local: process.env.NEMA_LOCAL_DEPLOYMENT_JSON,
  }[parseNetwork(process.env.NEMA_NETWORK)];
  return (override ? JSON.parse(override) : testnet) as Deployment;
}

function network() {
  const current = deployment();
  return {
    rpcUrl: current.rpcUrl,
    networkPassphrase: current.networkPassphrase,
    ...clientOptions(current.rpcUrl),
  };
}

export function vaultClient(opts: Opts = {}) {
  const current = deployment();
  return new VaultClient({
    ...network(),
    contractId: opts.contractId ?? current.contracts.vault,
    ...opts,
  });
}

export function strategyClient(contractId: string, opts: Opts = {}) {
  const current = deployment();
  const options = {
    ...network(),
    contractId,
    ...opts,
  };
  if (current.contracts.strategyAquarius && contractId === current.contracts.strategyAquarius) {
    return new AquariusStrategyClient(options);
  }
  return new StrategyClient(options);
}

export function lendingClient(opts: Opts = {}) {
  const current = deployment();
  return new LendingClient({
    ...network(),
    contractId: opts.contractId ?? current.contracts.lending,
    ...opts,
  });
}

export function oracleClient(opts: Opts = {}) {
  const current = deployment();
  return new OracleClient({
    ...network(),
    contractId: opts.contractId ?? current.contracts.oracle,
    ...opts,
  });
}

export function aquariusPoolClient(opts: Opts = {}) {
  const current = deployment();
  const contractId = opts.contractId ?? current.contracts.aquariusPool;
  if (!contractId) throw new Error("Aquarius pool is not configured");
  return new AquariusPoolClient({
    ...network(),
    contractId,
    ...opts,
  });
}
