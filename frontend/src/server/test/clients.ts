/** Binding doubles used by offline server tests. */
import { rpc } from "./rpc";

type ResultLike<T> = T | { unwrap: () => T };

function wrap<T>(value: T): { unwrap: () => T } {
  return { unwrap: () => value };
}

async function readMethod(method: string, args: unknown[] = []) {
  if (rpc.readImpl) return rpc.readImpl("vault", method, args);
  if (method in rpc.reads) return rpc.reads[method];
  throw new Error(`unmocked read ${method}`);
}

function vaultMethods() {
  return {
    share_price: async () => ({ result: wrap(await readMethod("share_price")) }),
    total_assets: async () => ({ result: wrap(await readMethod("total_assets")) }),
    total_shares: async () => ({ result: wrap(await readMethod("total_shares")) }),
    preview_deposit: async ({ assets }: { assets: bigint }) => ({
      result: wrap(await readMethod("preview_deposit", [assets])),
    }),
    preview_withdraw: async ({ shares }: { shares: bigint }) => ({
      result: wrap(await readMethod("preview_withdraw", [shares])),
    }),
    idle_assets: async () => ({ result: await readMethod("idle_assets") }),
    is_paused: async () => ({ result: await readMethod("is_paused") }),
    guard_status: async () => ({ result: await readMethod("guard_status") }),
    fee_bps: async () => ({ result: await readMethod("fee_bps") }),
    buffer_bps: async () => ({ result: await readMethod("buffer_bps") }),
    unclaimed_fee_shares: async () => ({ result: await readMethod("unclaimed_fee_shares") }),
    strategies: async () => ({ result: await readMethod("strategies") }),
    impaired_strategies: async () => ({ result: await readMethod("impaired_strategies") }),
    harvest: async () => ({ result: wrap(1n) }),
    rebalance: async () => ({ result: wrap(1n) }),
    report_unavailable: async () => ({ result: wrap(undefined) }),
  };
}

export function unwrap<T>(result: ResultLike<T>): T {
  return result !== null && typeof result === "object" && "unwrap" in result ? result.unwrap() : (result as T);
}

export function vaultClient() {
  return vaultMethods();
}

export function strategyClient(contractId: string) {
  return {
    balance: async () => ({ result: await readMethod("balance", [contractId]) }),
  };
}

export function lendingClient() {
  return {
    market: async () => ({ result: { rate_bps: await readMethod("market") } }),
  };
}

export function oracleClient() {
  return {
    lastprice: async () => ({ result: await readMethod("lastprice") }),
    set_price: async () => ({
      signAndSend: async () => {
        rpc.invokes.push({ contractId: "oracle", method: "set_price" });
        if (rpc.invokeImpl) return rpc.invokeImpl("set_price");
        return { hash: "tx", result: undefined };
      },
    }),
  };
}
