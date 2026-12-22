import { nativeToScVal } from "@stellar/stellar-sdk";
import {
  lendingClient,
  strategyClient,
  unwrap,
  vaultClient,
  type GuardStatus,
  type StrategyInfo,
} from "../contracts/clients";
import { cached } from "./cache";
import { getConfig } from "./runtime";
import { read } from "./soroban";

const BPS = 10_000;

export type { StrategyInfo };

export interface StrategyState extends StrategyInfo {
  name: string;
  balance: bigint;
  /** Annual rate the underlying market currently pays, in bps. */
  aprBps: number;
  /** Share of total assets currently held, in bps. */
  allocationBps: number;
}

export interface VaultState {
  totalAssets: bigint;
  totalShares: bigint;
  sharePrice: bigint;
  idleAssets: bigint;
  paused: boolean;
  guardStatus: GuardStatus["tag"];
  feeBps: number;
  bufferBps: number;
  unclaimedFeeShares: bigint;
  strategies: StrategyState[];
  /** Expected APY for holders: allocation-weighted strategy rate, net of fees. */
  netAprBps: number;
  /** Strategies the vault has written down because they stopped answering (v2 vaults). */
  impaired: string[];
  updatedAt: string;
}

const vault = () => vaultClient();

async function strategyApr(address: string): Promise<number> {
  const { contracts } = getConfig().deployment;
  if (address !== contracts.strategyXoxno) return 0;
  const market = (await lendingClient().market()).result;
  return Number(market.rate_bps);
}

async function loadState(): Promise<VaultState> {
  const { contracts } = getConfig().deployment;
  const v = vault();
  const [totalAssets, totalShares, sharePrice, idleAssets, paused, guard, feeBps, bufferBps, unclaimed, infos] =
    await Promise.all([
      v.total_assets().then((tx) => unwrap(tx.result)),
      v.total_shares().then((tx) => unwrap(tx.result)),
      v.share_price().then((tx) => unwrap(tx.result)),
      v.idle_assets().then((tx) => tx.result),
      v.is_paused().then((tx) => tx.result),
      v.guard_status().then((tx) => tx.result),
      v.fee_bps().then((tx) => tx.result),
      v.buffer_bps().then((tx) => tx.result),
      v.unclaimed_fee_shares().then((tx) => tx.result),
      v.strategies().then((tx) => tx.result),
    ]);

  const impaired = await v
    .impaired_strategies()
    .then((tx) => tx.result)
    .catch(() => [] as string[]);
  const strategyNames: Record<string, string> = {
    [contracts.strategyXoxno]: "XOXNO Lending",
    ...(contracts.strategyAquarius ? { [contracts.strategyAquarius]: "Aquarius USDT0/USDC LP" } : {}),
  };

  const strategies = await Promise.all(
    infos.map(async (info): Promise<StrategyState> => {
      // An impaired strategy may not answer at all; the vault values it at zero.
      const [balance, aprBps] = impaired.includes(info.address)
        ? [0n, 0]
        : await Promise.all([
            strategyClient(info.address)
              .balance()
              .then((tx) => tx.result),
            strategyApr(info.address),
          ]);
      return {
        ...info,
        name: strategyNames[info.address] ?? "Strategy",
        balance,
        aprBps,
        allocationBps: totalAssets > 0n ? Number((balance * BigInt(BPS)) / totalAssets) : 0,
      };
    }),
  );

  const grossAprBps = strategies.reduce((sum, s) => sum + (s.aprBps * s.allocationBps) / BPS, 0);
  return {
    totalAssets,
    totalShares,
    sharePrice,
    idleAssets,
    paused,
    guardStatus: guard.tag,
    feeBps: Number(feeBps),
    bufferBps: Number(bufferBps),
    unclaimedFeeShares: unclaimed,
    strategies,
    netAprBps: Math.round(grossAprBps * (1 - Number(feeBps) / BPS)),
    impaired,
    updatedAt: new Date().toISOString(),
  };
}

export const vaultState = cached(10_000, loadState);

export async function position(address: string) {
  const { assets } = getConfig().deployment;
  const addr = nativeToScVal(address, { type: "address" });
  const [shares, assetBalance] = await Promise.all([
    read<bigint>(assets.nusdt0.contract, "balance", [addr]).catch(() => 0n),
    read<bigint>(assets.usdt0.contract, "balance", [addr]).catch(() => 0n),
  ]);
  const value = shares > 0n ? unwrap((await vault().preview_withdraw({ shares })).result) : 0n;
  return { address, shares, value, assetBalance };
}
