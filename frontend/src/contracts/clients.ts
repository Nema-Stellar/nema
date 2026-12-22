/**
 * Thin wrappers around the generated contract Clients. Call sites pass plain
 * JS values; encoding/decoding stays inside the bindings so a Rust signature
 * change breaks the type checker instead of silently shipping bad XDR.
 */
import type { ClientOptions, Result } from "@stellar/stellar-sdk/contract";
import deployment from "@/config/deployment.json";
import { Client as VaultClient } from "./vault/src/index";
import { Client as StrategyClient } from "./strategy-xoxno/src/index";
import { Client as LendingClient } from "./mock-lending/src/index";
import { Client as OracleClient } from "./mock-oracle/src/index";

const network = {
  rpcUrl: deployment.rpcUrl,
  networkPassphrase: deployment.networkPassphrase,
} as const;

export type { StrategyInfo, GuardStatus } from "./vault/src/index";
export type { Asset as OracleAsset, PriceData } from "./mock-oracle/src/index";
export type { Market } from "./mock-lending/src/index";

export { VaultClient, StrategyClient, LendingClient, OracleClient };

/** Unwrap a contract `Result`; simulation already threw on transport errors. */
export function unwrap<T>(result: Result<T>): T {
  return result.unwrap();
}

type Opts = Partial<ClientOptions> & { contractId?: string };

export function vaultClient(opts: Opts = {}) {
  return new VaultClient({
    ...network,
    contractId: opts.contractId ?? deployment.contracts.vault,
    ...opts,
  });
}

export function strategyClient(contractId: string, opts: Opts = {}) {
  return new StrategyClient({
    ...network,
    contractId,
    ...opts,
  });
}

export function lendingClient(opts: Opts = {}) {
  return new LendingClient({
    ...network,
    contractId: opts.contractId ?? deployment.contracts.lending,
    ...opts,
  });
}

export function oracleClient(opts: Opts = {}) {
  return new OracleClient({
    ...network,
    contractId: opts.contractId ?? deployment.contracts.oracle,
    ...opts,
  });
}
