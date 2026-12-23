/**
 * Transaction building for the vault. Every transaction is built here and
 * signed in the user's wallet; nothing touches a private key.
 */
import {
  Account,
  Asset,
  BASE_FEE,
  Contract,
  Horizon,
  Operation,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
  type xdr,
} from "@stellar/stellar-sdk";
import { config, SLIPPAGE_BPS } from "./config";
import { e2eMocksEnabled } from "./e2e";
import * as e2e from "./e2eStellar";
import { shortAddress } from "./format";
import { UserError, type UserErrorKey } from "./userError";
import { applySlippage, planWithdraw, type WithdrawPlan } from "./withdrawPlan";

const horizon = () => new Horizon.Server(config.horizonUrl);
const soroban = () => new rpc.Server(config.rpcUrl);

const usdt0 = () => new Asset(config.assets.usdt0.code, config.assets.usdt0.issuer);
const nusdt0 = () => new Asset(config.assets.nusdt0.code, config.assets.nusdt0.issuer);

export interface AccountStatus {
  exists: boolean;
  hasUsdt0Trustline: boolean;
  hasNusdt0Trustline: boolean;
  usdt0: bigint;
  nusdt0: bigint;
}

const toStroops = (balance: string) => {
  const [whole = "0", fraction = ""] = balance.split(".");
  return BigInt(whole) * 10_000_000n + BigInt(fraction.padEnd(7, "0").slice(0, 7));
};

export async function accountStatus(address: string): Promise<AccountStatus> {
  if (e2eMocksEnabled()) return e2e.e2eAccountStatus(address);
  const account = await horizon().loadAccount(address).catch(() => null);
  if (!account) {
    return { exists: false, hasUsdt0Trustline: false, hasNusdt0Trustline: false, usdt0: 0n, nusdt0: 0n };
  }
  const line = (asset: Asset) =>
    account.balances.find(
      (b) => "asset_code" in b && b.asset_code === asset.code && b.asset_issuer === asset.issuer,
    );
  const usdt0Line = line(usdt0());
  const nusdt0Line = line(nusdt0());
  return {
    exists: true,
    hasUsdt0Trustline: !!usdt0Line,
    hasNusdt0Trustline: !!nusdt0Line,
    usdt0: usdt0Line ? toStroops(usdt0Line.balance) : 0n,
    nusdt0: nusdt0Line ? toStroops(nusdt0Line.balance) : 0n,
  };
}

export async function fundWithFriendbot(address: string) {
  if (e2eMocksEnabled()) return e2e.e2eFundWithFriendbot(address);
  if (config.network !== "testnet") throw new UserError("friendbotTestnetOnly");
  const res = await fetch(`https://friendbot.stellar.org/?addr=${encodeURIComponent(address)}`);
  if (!res.ok) throw new UserError("friendbotFailed");
}

/**
 * One classic transaction adding the missing trustlines. Soroban calls must
 * be alone in their transaction, so this runs once, before the first deposit.
 */
export async function buildTrustlines(address: string, status: AccountStatus): Promise<string> {
  if (e2eMocksEnabled()) return e2e.e2eBuildTrustlines(address, status);
  const account = await horizon().loadAccount(address);
  const builder = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: config.networkPassphrase }).setTimeout(120);
  if (!status.hasUsdt0Trustline) builder.addOperation(Operation.changeTrust({ asset: usdt0() }));
  if (!status.hasNusdt0Trustline) builder.addOperation(Operation.changeTrust({ asset: nusdt0() }));
  return builder.build().toXDR();
}

export async function submitClassic(signedXdr: string) {
  if (e2eMocksEnabled()) return e2e.e2eSubmitClassic(signedXdr);
  const tx = TransactionBuilder.fromXDR(signedXdr, config.networkPassphrase);
  return horizon().submitTransaction(tx);
}

// --- Vault calls ----------------------------------------------------------

const vault = () => new Contract(config.contracts.vault);
const i128 = (v: bigint) => nativeToScVal(v, { type: "i128" });
const address = (a: string) => nativeToScVal(a, { type: "address" });

async function simulate<T>(op: xdr.Operation): Promise<T> {
  const source = new Account(config.admin, "0");
  const tx = new TransactionBuilder(source, { fee: BASE_FEE, networkPassphrase: config.networkPassphrase }).addOperation(op).setTimeout(30).build();
  const sim = await soroban().simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim) || !sim.result) throw new UserError(errorKey(sim));
  return scValToNative(sim.result.retval) as T;
}

export const previewDeposit = (assets: bigint) =>
  e2eMocksEnabled() ? e2e.e2ePreviewDeposit(assets) : simulate<bigint>(vault().call("preview_deposit", i128(assets)));
export const previewWithdraw = (shares: bigint) =>
  e2eMocksEnabled() ? e2e.e2ePreviewWithdraw(shares) : simulate<bigint>(vault().call("preview_withdraw", i128(shares)));

const withSlippage = (amount: bigint) => applySlippage(amount, SLIPPAGE_BPS);

/**
 * `preview_withdraw` for the total, plus the vault's idle cash, strategy list,
 * impaired list and each healthy strategy's balance, read fresh so the split
 * follows the same state the contract will unwind. Strategy names come from
 * the caller; the contract only knows addresses.
 */
export async function previewWithdrawPlan(shares: bigint, names: Record<string, string> = {}): Promise<WithdrawPlan> {
  if (e2eMocksEnabled()) return e2e.e2ePreviewWithdrawPlan(shares);
  const [total, idle, infos, impairedList] = await Promise.all([
    previewWithdraw(shares),
    simulate<bigint>(vault().call("idle_assets")),
    simulate<{ address: string }[]>(vault().call("strategies")),
    simulate<string[]>(vault().call("impaired_strategies")),
  ]);
  const strategies = await Promise.all(
    infos.map(async ({ address: id }) => {
      const impaired = impairedList.includes(id);
      return {
        address: id,
        name: names[id] ?? shortAddress(id),
        impaired,
        // A healthy strategy that errors here is treated as empty, like the contract's `unwrap_or(0)`.
        balance: impaired ? 0n : await simulate<bigint>(new Contract(id).call("balance")).catch(() => 0n),
      };
    }),
  );
  return planWithdraw({ total, idle, strategies, slippageBps: SLIPPAGE_BPS });
}

/**
 * Vault state can move between simulation and the user's signature (keeper
 * rebalances, interest accrual), and a withdrawal that unwinds a strategy then
 * needs more CPU and write bytes than simulated. Unused fee is refunded.
 */
const RESOURCE_MARGIN = 1.3;
const FEE_HEADROOM_STROOPS = 100_000;

function withHeadroom(sim: rpc.Api.SimulateTransactionSuccessResponse) {
  const up = (n: number) => Math.ceil(n * RESOURCE_MARGIN);
  const { resources } = sim.transactionData.build();
  const fee = up(Number(sim.minResourceFee)) + FEE_HEADROOM_STROOPS;
  sim.transactionData
    .setResources(up(Number(resources.instructions)), up(Number(resources.diskReadBytes)), up(Number(resources.writeBytes)))
    .setResourceFee(fee);
  sim.minResourceFee = String(fee);
  return sim;
}

async function prepare(source: string, op: xdr.Operation): Promise<string> {
  const account = await soroban().getAccount(source);
  const tx = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: config.networkPassphrase }).addOperation(op).setTimeout(120).build();
  try {
    const sim = await soroban().simulateTransaction(tx);
    if (!rpc.Api.isSimulationSuccess(sim)) throw new Error(rpc.Api.isSimulationError(sim) ? sim.error : "Simulation failed");
    return rpc.assembleTransaction(tx, withHeadroom(sim)).build().toXDR();
  } catch (err) {
    throw new UserError(errorKey(err));
  }
}

export async function buildDeposit(from: string, assets: bigint) {
  if (e2eMocksEnabled()) return e2e.e2eBuildDeposit(from, assets);
  const minShares = withSlippage(await previewDeposit(assets));
  return prepare(from, vault().call("deposit", address(from), i128(assets), i128(minShares)));
}

export async function buildWithdraw(from: string, shares: bigint) {
  if (e2eMocksEnabled()) return e2e.e2eBuildWithdraw(from, shares);
  const minAssets = withSlippage(await previewWithdraw(shares));
  return prepare(from, vault().call("withdraw", address(from), i128(shares), i128(minAssets)));
}

/** Sends a signed Soroban transaction and waits until it lands. Returns the hash. */
export async function submitSoroban(signedXdr: string): Promise<string> {
  if (e2eMocksEnabled()) return e2e.e2eSubmitSoroban(signedXdr);
  const tx = TransactionBuilder.fromXDR(signedXdr, config.networkPassphrase);
  const sent = await soroban().sendTransaction(tx);
  if (sent.status === "ERROR") throw new UserError("networkRejected");
  const final = await soroban().pollTransaction(sent.hash, { attempts: 30 });
  if (final.status !== rpc.Api.GetTransactionStatus.SUCCESS) {
    throw new UserError("txFailed");
  }
  return sent.hash;
}

// --- Errors ---------------------------------------------------------------

/** Vault error codes (contracts/vault/src/errors.rs) mapped to `txErrors` messages. */
const VAULT_ERRORS: Record<number, UserErrorKey> = {
  2: "zeroAmount",
  4: "paused",
  5: "guard",
  6: "slippage",
  7: "tooSmall",
  8: "firstDeposit",
  9: "notEnoughShares",
  10: "liquidity",
  23: "strategyDown",
  24: "strategyDownDeposits",
};

/** Which `txErrors` message describes this failure. */
export function errorKey(err: unknown): UserErrorKey {
  if (err instanceof UserError) return err.key;
  const text = typeof err === "string" ? err : err instanceof Error ? err.message : JSON.stringify(err);
  const code = text.match(/Error\(Contract, #(\d+)\)/)?.[1];
  const known = code && VAULT_ERRORS[Number(code)];
  if (known) return known;
  if (/trustline|TrustLine/i.test(text)) return "trustline";
  if (/passphrase|wrong network|network mismatch|different network/i.test(text)) return "wrongNetwork";
  if (/failed to fetch|networkerror|econnrefused|etimedout|rpc|unreachable|503|502|fetch failed|timeout/i.test(text)) {
    return "rpcDown";
  }
  if (/balance|underfunded/i.test(text)) return "balance";
  if (/reject|declin|denied|cancel/i.test(text)) return "cancelled";
  return "generic";
}

/** English text for a failure. Components translate `errorKey` instead. */
export const readableError = (err: unknown): string => new UserError(errorKey(err)).message;
