import { Buffer } from "buffer";
import { Address } from "@stellar/stellar-sdk";
import {
  AssembledTransaction,
  Client as ContractClient,
  Spec as ContractSpec,
} from "@stellar/stellar-sdk/contract";
import type {
  ClientOptions as ContractClientOptions,
  MethodOptions,
  Result,
} from "@stellar/stellar-sdk/contract";
import type {
  u32,
  i32,
  u64,
  i64,
  u128,
  i128,
  u256,
  i256,
  Option,
  Timepoint,
  Duration,
} from "@stellar/stellar-sdk/contract";
export * from "@stellar/stellar-sdk";
export * as contract from "@stellar/stellar-sdk/contract";
export * as rpc from "@stellar/stellar-sdk/rpc";

if (typeof window !== "undefined") {
  //@ts-ignore Buffer exists
  window.Buffer = window.Buffer || Buffer;
}




export const VaultError = {
  1: {message:"InvalidConfig"},
  2: {message:"AmountNotPositive"},
  3: {message:"ArithmeticOverflow"},
  4: {message:"Paused"},
  5: {message:"GuardTripped"},
  6: {message:"SlippageExceeded"},
  7: {message:"ZeroShares"},
  8: {message:"FirstDepositTooSmall"},
  9: {message:"InsufficientShares"},
  10: {message:"InsufficientLiquidity"},
  11: {message:"StrategyNotFound"},
  12: {message:"StrategyExists"},
  13: {message:"StrategyMismatch"},
  14: {message:"TooManyStrategies"},
  15: {message:"TimelockNotElapsed"},
  16: {message:"NoPendingStrategy"},
  17: {message:"AllocationExceedsCap"},
  18: {message:"AllocationExceedsTotal"},
  19: {message:"CapIncreaseNotAllowed"},
  20: {message:"StrategyNotEmpty"},
  21: {message:"NoPendingAdmin"},
  22: {message:"NothingToClaim"},
  /**
   * A strategy did not answer; until it is reported, the vault can't price shares.
   */
  23: {message:"StrategyUnavailable"},
  /**
   * Deposits and allocations are off while a strategy is impaired.
   */
  24: {message:"StrategyImpaired"},
  /**
   * The strategy answers normally, so it can't be reported as unavailable.
   */
  25: {message:"StrategyHealthy"}
}
















export interface GuardConfig {
  asset: Asset;
  /**
 * Maximum allowed price age, in seconds.
 */
max_age: u64;
  /**
 * Maximum allowed distance from $1, in basis points.
 */
max_depeg_bps: u32;
  oracle: string;
}

export type GuardStatus = {tag: "Disabled", values: void} | {tag: "Healthy", values: void} | {tag: "Depegged", values: void} | {tag: "Stale", values: void};


export interface StrategyInfo {
  address: string;
  /**
 * Hard ceiling on the share of total assets this strategy may hold.
 */
cap_bps: u32;
  /**
 * Allocation the permissionless `rebalance` steers towards.
 */
target_bps: u32;
}


export interface PendingStrategy {
  cap_bps: u32;
  eta: u64;
}

export type Asset = {tag: "Stellar", values: readonly [string]} | {tag: "Other", values: readonly [string]};

export interface Client {
  /**
   * Construct and simulate a admin transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  admin: (options?: MethodOptions) => Promise<AssembledTransaction<string>>

  /**
   * Construct and simulate a asset transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  asset: (options?: MethodOptions) => Promise<AssembledTransaction<string>>

  /**
   * Construct and simulate a guard transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  guard: (options?: MethodOptions) => Promise<AssembledTransaction<Option<GuardConfig>>>

  /**
   * Construct and simulate a deposit transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Deposits `assets` from `from` and mints shares to `from`.
   * Fails if fewer than `min_shares` would be minted.
   */
  deposit: ({from, assets, min_shares}: {from: string, assets: i128, min_shares: i128}, options?: MethodOptions) => Promise<AssembledTransaction<Result<i128>>>

  /**
   * Construct and simulate a fee_bps transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  fee_bps: (options?: MethodOptions) => Promise<AssembledTransaction<u32>>

  /**
   * Construct and simulate a harvest transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Accrues the performance fee and publishes the current share price.
   * Returns the fee shares minted.
   */
  harvest: (options?: MethodOptions) => Promise<AssembledTransaction<Result<i128>>>

  /**
   * Construct and simulate a withdraw transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Burns `shares` from `from` and pays out the underlying assets.
   * Always available, even while paused or with the peg guard tripped.
   */
  withdraw: ({from, shares, min_assets}: {from: string, shares: i128, min_assets: i128}, options?: MethodOptions) => Promise<AssembledTransaction<Result<i128>>>

  /**
   * Construct and simulate a is_paused transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  is_paused: (options?: MethodOptions) => Promise<AssembledTransaction<boolean>>

  /**
   * Construct and simulate a lower_cap transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Caps can only go down without a new timelocked proposal.
   */
  lower_cap: ({strategy, cap_bps}: {strategy: string, cap_bps: u32}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a rebalance transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Moves one strategy towards its target allocation, keeping the idle
   * buffer intact. While paused or with the guard tripped, the target is
   * zero so funds only flow back to the vault. Returns the signed amount
   * moved into the strategy.
   */
  rebalance: ({strategy}: {strategy: string}, options?: MethodOptions) => Promise<AssembledTransaction<Result<i128>>>

  /**
   * Construct and simulate a set_guard transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  set_guard: ({config}: {config: Option<GuardConfig>}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a buffer_bps transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  buffer_bps: (options?: MethodOptions) => Promise<AssembledTransaction<u32>>

  /**
   * Construct and simulate a claim_fees transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Sends accrued fee shares to the fee recipient.
   */
  claim_fees: (options?: MethodOptions) => Promise<AssembledTransaction<Result<i128>>>

  /**
   * Construct and simulate a extend_ttl transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Keeps the vault instance alive; anyone may call it.
   */
  extend_ttl: (options?: MethodOptions) => Promise<AssembledTransaction<null>>

  /**
   * Construct and simulate a high_water transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  high_water: (options?: MethodOptions) => Promise<AssembledTransaction<i128>>

  /**
   * Construct and simulate a set_paused transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Pausing blocks deposits and makes `rebalance` pull funds back.
   * It never blocks withdrawals.
   */
  set_paused: ({paused}: {paused: boolean}, options?: MethodOptions) => Promise<AssembledTransaction<null>>

  /**
   * Construct and simulate a strategies transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  strategies: (options?: MethodOptions) => Promise<AssembledTransaction<Array<StrategyInfo>>>

  /**
   * Construct and simulate a idle_assets transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  idle_assets: (options?: MethodOptions) => Promise<AssembledTransaction<i128>>

  /**
   * Construct and simulate a share_price transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Value of one whole share in asset units, net of pending fees.
   */
  share_price: (options?: MethodOptions) => Promise<AssembledTransaction<Result<i128>>>

  /**
   * Construct and simulate a share_token transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  share_token: (options?: MethodOptions) => Promise<AssembledTransaction<string>>

  /**
   * Construct and simulate a accept_admin transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  accept_admin: (options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a guard_status transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  guard_status: (options?: MethodOptions) => Promise<AssembledTransaction<GuardStatus>>

  /**
   * Construct and simulate a total_assets transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  total_assets: (options?: MethodOptions) => Promise<AssembledTransaction<Result<i128>>>

  /**
   * Construct and simulate a total_shares transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Total shares including fees not yet accrued on-chain.
   */
  total_shares: (options?: MethodOptions) => Promise<AssembledTransaction<Result<i128>>>

  /**
   * Construct and simulate a fee_recipient transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  fee_recipient: (options?: MethodOptions) => Promise<AssembledTransaction<string>>

  /**
   * Construct and simulate a propose_admin transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Two-step admin handover: the new admin must accept.
   */
  propose_admin: ({new_admin}: {new_admin: string}, options?: MethodOptions) => Promise<AssembledTransaction<null>>

  /**
   * Construct and simulate a update_config transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Fees already earned are accrued at the old rate before the change.
   */
  update_config: ({fee_bps, buffer_bps, fee_recipient}: {fee_bps: u32, buffer_bps: u32, fee_recipient: string}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a set_allocation transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Sets the allocation `rebalance` aims for. Bounded by the strategy cap,
   * and all targets plus the idle buffer must fit in 100%.
   */
  set_allocation: ({strategy, target_bps}: {strategy: string, target_bps: u32}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a cancel_strategy transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  cancel_strategy: ({strategy}: {strategy: string}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a preview_deposit transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  preview_deposit: ({assets}: {assets: i128}, options?: MethodOptions) => Promise<AssembledTransaction<Result<i128>>>

  /**
   * Construct and simulate a remove_strategy transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Pulls everything out of `strategy` into the vault, then delists it.
   */
  remove_strategy: ({strategy}: {strategy: string}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a pending_strategy transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  pending_strategy: ({strategy}: {strategy: string}, options?: MethodOptions) => Promise<AssembledTransaction<Option<PendingStrategy>>>

  /**
   * Construct and simulate a preview_withdraw transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  preview_withdraw: ({shares}: {shares: i128}, options?: MethodOptions) => Promise<AssembledTransaction<Result<i128>>>

  /**
   * Construct and simulate a propose_strategy transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Starts the timelock for adding `strategy`. Users who disagree can exit
   * before it can be activated.
   */
  propose_strategy: ({strategy, cap_bps}: {strategy: string, cap_bps: u32}, options?: MethodOptions) => Promise<AssembledTransaction<Result<u64>>>

  /**
   * Construct and simulate a restore_strategy transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Counts an impaired strategy again once it answers. Anyone may call.
   * The high-water mark was never lowered for the write-down, so the
   * recovery is not charged a performance fee.
   */
  restore_strategy: ({strategy}: {strategy: string}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a activate_strategy transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  activate_strategy: ({strategy}: {strategy: string}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a strategy_timelock transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  strategy_timelock: (options?: MethodOptions) => Promise<AssembledTransaction<u64>>

  /**
   * Construct and simulate a report_unavailable transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Marks a strategy that no longer answers as impaired. Anyone may call;
   * it only succeeds if the strategy's `balance` actually fails right now,
   * so a healthy strategy can't be written down. While impaired, the
   * strategy is valued at zero, deposits are closed and withdrawals pay out
   * of the cash the vault holds.
   */
  report_unavailable: ({strategy}: {strategy: string}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a impaired_strategies transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  impaired_strategies: (options?: MethodOptions) => Promise<AssembledTransaction<Array<string>>>

  /**
   * Construct and simulate a unclaimed_fee_shares transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  unclaimed_fee_shares: (options?: MethodOptions) => Promise<AssembledTransaction<i128>>

}
export class Client extends ContractClient {
  static async deploy<T = Client>(
        /** Constructor/Initialization Args for the contract's `__constructor` method */
        {admin, asset, share_token, fee_recipient, fee_bps, buffer_bps, strategy_timelock}: {admin: string, asset: string, share_token: string, fee_recipient: string, fee_bps: u32, buffer_bps: u32, strategy_timelock: u64},
    /** Options for initializing a Client as well as for calling a method, with extras specific to deploying. */
    options: MethodOptions &
      Omit<ContractClientOptions, "contractId"> & {
        /** The hash of the Wasm blob, which must already be installed on-chain. */
        wasmHash: Buffer | string;
        /** Salt used to generate the contract's ID. Passed through to {@link Operation.createCustomContract}. Default: random. */
        salt?: Buffer | Uint8Array;
        /** The format used to decode `wasmHash`, if it's provided as a string. */
        format?: "hex" | "base64";
      }
  ): Promise<AssembledTransaction<T>> {
    return ContractClient.deploy({admin, asset, share_token, fee_recipient, fee_bps, buffer_bps, strategy_timelock}, options)
  }
  constructor(public readonly options: ContractClientOptions) {
    super(
      new ContractSpec([ "AAAAAAAAAAAAAAAFYWRtaW4AAAAAAAAAAAAAAQAAABM=",
        "AAAAAAAAAAAAAAAFYXNzZXQAAAAAAAAAAAAAAQAAABM=",
        "AAAAAAAAAAAAAAAFZ3VhcmQAAAAAAAAAAAAAAQAAA+gAAAfQAAAAC0d1YXJkQ29uZmlnAA==",
        "AAAAAAAAAGtEZXBvc2l0cyBgYXNzZXRzYCBmcm9tIGBmcm9tYCBhbmQgbWludHMgc2hhcmVzIHRvIGBmcm9tYC4KRmFpbHMgaWYgZmV3ZXIgdGhhbiBgbWluX3NoYXJlc2Agd291bGQgYmUgbWludGVkLgAAAAAHZGVwb3NpdAAAAAADAAAAAAAAAARmcm9tAAAAEwAAAAAAAAAGYXNzZXRzAAAAAAALAAAAAAAAAAptaW5fc2hhcmVzAAAAAAALAAAAAQAAA+kAAAALAAAH0AAAAApWYXVsdEVycm9yAAA=",
        "AAAAAAAAAAAAAAAHZmVlX2JwcwAAAAAAAAAAAQAAAAQ=",
        "AAAAAAAAAGFBY2NydWVzIHRoZSBwZXJmb3JtYW5jZSBmZWUgYW5kIHB1Ymxpc2hlcyB0aGUgY3VycmVudCBzaGFyZSBwcmljZS4KUmV0dXJucyB0aGUgZmVlIHNoYXJlcyBtaW50ZWQuAAAAAAAAB2hhcnZlc3QAAAAAAAAAAAEAAAPpAAAACwAAB9AAAAAKVmF1bHRFcnJvcgAA",
        "AAAAAAAAAIFCdXJucyBgc2hhcmVzYCBmcm9tIGBmcm9tYCBhbmQgcGF5cyBvdXQgdGhlIHVuZGVybHlpbmcgYXNzZXRzLgpBbHdheXMgYXZhaWxhYmxlLCBldmVuIHdoaWxlIHBhdXNlZCBvciB3aXRoIHRoZSBwZWcgZ3VhcmQgdHJpcHBlZC4AAAAAAAAId2l0aGRyYXcAAAADAAAAAAAAAARmcm9tAAAAEwAAAAAAAAAGc2hhcmVzAAAAAAALAAAAAAAAAAptaW5fYXNzZXRzAAAAAAALAAAAAQAAA+kAAAALAAAH0AAAAApWYXVsdEVycm9yAAA=",
        "AAAAAAAAAAAAAAAJaXNfcGF1c2VkAAAAAAAAAAAAAAEAAAAB",
        "AAAAAAAAADhDYXBzIGNhbiBvbmx5IGdvIGRvd24gd2l0aG91dCBhIG5ldyB0aW1lbG9ja2VkIHByb3Bvc2FsLgAAAAlsb3dlcl9jYXAAAAAAAAACAAAAAAAAAAhzdHJhdGVneQAAABMAAAAAAAAAB2NhcF9icHMAAAAABAAAAAEAAAPpAAAAAgAAB9AAAAAKVmF1bHRFcnJvcgAA",
        "AAAAAAAAAOVNb3ZlcyBvbmUgc3RyYXRlZ3kgdG93YXJkcyBpdHMgdGFyZ2V0IGFsbG9jYXRpb24sIGtlZXBpbmcgdGhlIGlkbGUKYnVmZmVyIGludGFjdC4gV2hpbGUgcGF1c2VkIG9yIHdpdGggdGhlIGd1YXJkIHRyaXBwZWQsIHRoZSB0YXJnZXQgaXMKemVybyBzbyBmdW5kcyBvbmx5IGZsb3cgYmFjayB0byB0aGUgdmF1bHQuIFJldHVybnMgdGhlIHNpZ25lZCBhbW91bnQKbW92ZWQgaW50byB0aGUgc3RyYXRlZ3kuAAAAAAAACXJlYmFsYW5jZQAAAAAAAAEAAAAAAAAACHN0cmF0ZWd5AAAAEwAAAAEAAAPpAAAACwAAB9AAAAAKVmF1bHRFcnJvcgAA",
        "AAAAAAAAAAAAAAAJc2V0X2d1YXJkAAAAAAAAAQAAAAAAAAAGY29uZmlnAAAAAAPoAAAH0AAAAAtHdWFyZENvbmZpZwAAAAABAAAD6QAAAAIAAAfQAAAAClZhdWx0RXJyb3IAAA==",
        "AAAAAAAAAAAAAAAKYnVmZmVyX2JwcwAAAAAAAAAAAAEAAAAE",
        "AAAAAAAAAC5TZW5kcyBhY2NydWVkIGZlZSBzaGFyZXMgdG8gdGhlIGZlZSByZWNpcGllbnQuAAAAAAAKY2xhaW1fZmVlcwAAAAAAAAAAAAEAAAPpAAAACwAAB9AAAAAKVmF1bHRFcnJvcgAA",
        "AAAAAAAAADNLZWVwcyB0aGUgdmF1bHQgaW5zdGFuY2UgYWxpdmU7IGFueW9uZSBtYXkgY2FsbCBpdC4AAAAACmV4dGVuZF90dGwAAAAAAAAAAAAA",
        "AAAAAAAAAAAAAAAKaGlnaF93YXRlcgAAAAAAAAAAAAEAAAAL",
        "AAAAAAAAAFtQYXVzaW5nIGJsb2NrcyBkZXBvc2l0cyBhbmQgbWFrZXMgYHJlYmFsYW5jZWAgcHVsbCBmdW5kcyBiYWNrLgpJdCBuZXZlciBibG9ja3Mgd2l0aGRyYXdhbHMuAAAAAApzZXRfcGF1c2VkAAAAAAABAAAAAAAAAAZwYXVzZWQAAAAAAAEAAAAA",
        "AAAAAAAAAAAAAAAKc3RyYXRlZ2llcwAAAAAAAAAAAAEAAAPqAAAH0AAAAAxTdHJhdGVneUluZm8=",
        "AAAAAAAAAAAAAAALaWRsZV9hc3NldHMAAAAAAAAAAAEAAAAL",
        "AAAAAAAAAD1WYWx1ZSBvZiBvbmUgd2hvbGUgc2hhcmUgaW4gYXNzZXQgdW5pdHMsIG5ldCBvZiBwZW5kaW5nIGZlZXMuAAAAAAAAC3NoYXJlX3ByaWNlAAAAAAAAAAABAAAD6QAAAAsAAAfQAAAAClZhdWx0RXJyb3IAAA==",
        "AAAAAAAAAAAAAAALc2hhcmVfdG9rZW4AAAAAAAAAAAEAAAAT",
        "AAAAAAAAAAAAAAAMYWNjZXB0X2FkbWluAAAAAAAAAAEAAAPpAAAAAgAAB9AAAAAKVmF1bHRFcnJvcgAA",
        "AAAAAAAAAAAAAAAMZ3VhcmRfc3RhdHVzAAAAAAAAAAEAAAfQAAAAC0d1YXJkU3RhdHVzAA==",
        "AAAAAAAAAAAAAAAMdG90YWxfYXNzZXRzAAAAAAAAAAEAAAPpAAAACwAAB9AAAAAKVmF1bHRFcnJvcgAA",
        "AAAAAAAAADVUb3RhbCBzaGFyZXMgaW5jbHVkaW5nIGZlZXMgbm90IHlldCBhY2NydWVkIG9uLWNoYWluLgAAAAAAAAx0b3RhbF9zaGFyZXMAAAAAAAAAAQAAA+kAAAALAAAH0AAAAApWYXVsdEVycm9yAAA=",
        "AAAAAAAAAAAAAAANX19jb25zdHJ1Y3RvcgAAAAAAAAcAAAAAAAAABWFkbWluAAAAAAAAEwAAAAAAAAAFYXNzZXQAAAAAAAATAAAAAAAAAAtzaGFyZV90b2tlbgAAAAATAAAAAAAAAA1mZWVfcmVjaXBpZW50AAAAAAAAEwAAAAAAAAAHZmVlX2JwcwAAAAAEAAAAAAAAAApidWZmZXJfYnBzAAAAAAAEAAAAAAAAABFzdHJhdGVneV90aW1lbG9jawAAAAAAAAYAAAAA",
        "AAAAAAAAAAAAAAANZmVlX3JlY2lwaWVudAAAAAAAAAAAAAABAAAAEw==",
        "AAAAAAAAADNUd28tc3RlcCBhZG1pbiBoYW5kb3ZlcjogdGhlIG5ldyBhZG1pbiBtdXN0IGFjY2VwdC4AAAAADXByb3Bvc2VfYWRtaW4AAAAAAAABAAAAAAAAAAluZXdfYWRtaW4AAAAAAAATAAAAAA==",
        "AAAAAAAAAEJGZWVzIGFscmVhZHkgZWFybmVkIGFyZSBhY2NydWVkIGF0IHRoZSBvbGQgcmF0ZSBiZWZvcmUgdGhlIGNoYW5nZS4AAAAAAA11cGRhdGVfY29uZmlnAAAAAAAAAwAAAAAAAAAHZmVlX2JwcwAAAAAEAAAAAAAAAApidWZmZXJfYnBzAAAAAAAEAAAAAAAAAA1mZWVfcmVjaXBpZW50AAAAAAAAEwAAAAEAAAPpAAAAAgAAB9AAAAAKVmF1bHRFcnJvcgAA",
        "AAAAAAAAAH1TZXRzIHRoZSBhbGxvY2F0aW9uIGByZWJhbGFuY2VgIGFpbXMgZm9yLiBCb3VuZGVkIGJ5IHRoZSBzdHJhdGVneSBjYXAsCmFuZCBhbGwgdGFyZ2V0cyBwbHVzIHRoZSBpZGxlIGJ1ZmZlciBtdXN0IGZpdCBpbiAxMDAlLgAAAAAAAA5zZXRfYWxsb2NhdGlvbgAAAAAAAgAAAAAAAAAIc3RyYXRlZ3kAAAATAAAAAAAAAAp0YXJnZXRfYnBzAAAAAAAEAAAAAQAAA+kAAAACAAAH0AAAAApWYXVsdEVycm9yAAA=",
        "AAAAAAAAAAAAAAAPY2FuY2VsX3N0cmF0ZWd5AAAAAAEAAAAAAAAACHN0cmF0ZWd5AAAAEwAAAAEAAAPpAAAAAgAAB9AAAAAKVmF1bHRFcnJvcgAA",
        "AAAAAAAAAAAAAAAPcHJldmlld19kZXBvc2l0AAAAAAEAAAAAAAAABmFzc2V0cwAAAAAACwAAAAEAAAPpAAAACwAAB9AAAAAKVmF1bHRFcnJvcgAA",
        "AAAAAAAAAENQdWxscyBldmVyeXRoaW5nIG91dCBvZiBgc3RyYXRlZ3lgIGludG8gdGhlIHZhdWx0LCB0aGVuIGRlbGlzdHMgaXQuAAAAAA9yZW1vdmVfc3RyYXRlZ3kAAAAAAQAAAAAAAAAIc3RyYXRlZ3kAAAATAAAAAQAAA+kAAAACAAAH0AAAAApWYXVsdEVycm9yAAA=",
        "AAAAAAAAAAAAAAAQcGVuZGluZ19zdHJhdGVneQAAAAEAAAAAAAAACHN0cmF0ZWd5AAAAEwAAAAEAAAPoAAAH0AAAAA9QZW5kaW5nU3RyYXRlZ3kA",
        "AAAAAAAAAAAAAAAQcHJldmlld193aXRoZHJhdwAAAAEAAAAAAAAABnNoYXJlcwAAAAAACwAAAAEAAAPpAAAACwAAB9AAAAAKVmF1bHRFcnJvcgAA",
        "AAAAAAAAAGJTdGFydHMgdGhlIHRpbWVsb2NrIGZvciBhZGRpbmcgYHN0cmF0ZWd5YC4gVXNlcnMgd2hvIGRpc2FncmVlIGNhbiBleGl0CmJlZm9yZSBpdCBjYW4gYmUgYWN0aXZhdGVkLgAAAAAAEHByb3Bvc2Vfc3RyYXRlZ3kAAAACAAAAAAAAAAhzdHJhdGVneQAAABMAAAAAAAAAB2NhcF9icHMAAAAABAAAAAEAAAPpAAAABgAAB9AAAAAKVmF1bHRFcnJvcgAA",
        "AAAAAAAAAK9Db3VudHMgYW4gaW1wYWlyZWQgc3RyYXRlZ3kgYWdhaW4gb25jZSBpdCBhbnN3ZXJzLiBBbnlvbmUgbWF5IGNhbGwuClRoZSBoaWdoLXdhdGVyIG1hcmsgd2FzIG5ldmVyIGxvd2VyZWQgZm9yIHRoZSB3cml0ZS1kb3duLCBzbyB0aGUKcmVjb3ZlcnkgaXMgbm90IGNoYXJnZWQgYSBwZXJmb3JtYW5jZSBmZWUuAAAAABByZXN0b3JlX3N0cmF0ZWd5AAAAAQAAAAAAAAAIc3RyYXRlZ3kAAAATAAAAAQAAA+kAAAACAAAH0AAAAApWYXVsdEVycm9yAAA=",
        "AAAAAAAAAAAAAAARYWN0aXZhdGVfc3RyYXRlZ3kAAAAAAAABAAAAAAAAAAhzdHJhdGVneQAAABMAAAABAAAD6QAAAAIAAAfQAAAAClZhdWx0RXJyb3IAAA==",
        "AAAAAAAAAAAAAAARc3RyYXRlZ3lfdGltZWxvY2sAAAAAAAAAAAAAAQAAAAY=",
        "AAAAAAAAATJNYXJrcyBhIHN0cmF0ZWd5IHRoYXQgbm8gbG9uZ2VyIGFuc3dlcnMgYXMgaW1wYWlyZWQuIEFueW9uZSBtYXkgY2FsbDsKaXQgb25seSBzdWNjZWVkcyBpZiB0aGUgc3RyYXRlZ3kncyBgYmFsYW5jZWAgYWN0dWFsbHkgZmFpbHMgcmlnaHQgbm93LApzbyBhIGhlYWx0aHkgc3RyYXRlZ3kgY2FuJ3QgYmUgd3JpdHRlbiBkb3duLiBXaGlsZSBpbXBhaXJlZCwgdGhlCnN0cmF0ZWd5IGlzIHZhbHVlZCBhdCB6ZXJvLCBkZXBvc2l0cyBhcmUgY2xvc2VkIGFuZCB3aXRoZHJhd2FscyBwYXkgb3V0Cm9mIHRoZSBjYXNoIHRoZSB2YXVsdCBob2xkcy4AAAAAABJyZXBvcnRfdW5hdmFpbGFibGUAAAAAAAEAAAAAAAAACHN0cmF0ZWd5AAAAEwAAAAEAAAPpAAAAAgAAB9AAAAAKVmF1bHRFcnJvcgAA",
        "AAAAAAAAAAAAAAATaW1wYWlyZWRfc3RyYXRlZ2llcwAAAAAAAAAAAQAAA+oAAAAT",
        "AAAAAAAAAAAAAAAUdW5jbGFpbWVkX2ZlZV9zaGFyZXMAAAAAAAAAAQAAAAs=",
        "AAAABAAAAAAAAAAAAAAAClZhdWx0RXJyb3IAAAAAABkAAAAAAAAADUludmFsaWRDb25maWcAAAAAAAABAAAAAAAAABFBbW91bnROb3RQb3NpdGl2ZQAAAAAAAAIAAAAAAAAAEkFyaXRobWV0aWNPdmVyZmxvdwAAAAAAAwAAAAAAAAAGUGF1c2VkAAAAAAAEAAAAAAAAAAxHdWFyZFRyaXBwZWQAAAAFAAAAAAAAABBTbGlwcGFnZUV4Y2VlZGVkAAAABgAAAAAAAAAKWmVyb1NoYXJlcwAAAAAABwAAAAAAAAAURmlyc3REZXBvc2l0VG9vU21hbGwAAAAIAAAAAAAAABJJbnN1ZmZpY2llbnRTaGFyZXMAAAAAAAkAAAAAAAAAFUluc3VmZmljaWVudExpcXVpZGl0eQAAAAAAAAoAAAAAAAAAEFN0cmF0ZWd5Tm90Rm91bmQAAAALAAAAAAAAAA5TdHJhdGVneUV4aXN0cwAAAAAADAAAAAAAAAAQU3RyYXRlZ3lNaXNtYXRjaAAAAA0AAAAAAAAAEVRvb01hbnlTdHJhdGVnaWVzAAAAAAAADgAAAAAAAAASVGltZWxvY2tOb3RFbGFwc2VkAAAAAAAPAAAAAAAAABFOb1BlbmRpbmdTdHJhdGVneQAAAAAAABAAAAAAAAAAFEFsbG9jYXRpb25FeGNlZWRzQ2FwAAAAEQAAAAAAAAAWQWxsb2NhdGlvbkV4Y2VlZHNUb3RhbAAAAAAAEgAAAAAAAAAVQ2FwSW5jcmVhc2VOb3RBbGxvd2VkAAAAAAAAEwAAAAAAAAAQU3RyYXRlZ3lOb3RFbXB0eQAAABQAAAAAAAAADk5vUGVuZGluZ0FkbWluAAAAAAAVAAAAAAAAAA5Ob3RoaW5nVG9DbGFpbQAAAAAAFgAAAE5BIHN0cmF0ZWd5IGRpZCBub3QgYW5zd2VyOyB1bnRpbCBpdCBpcyByZXBvcnRlZCwgdGhlIHZhdWx0IGNhbid0IHByaWNlIHNoYXJlcy4AAAAAABNTdHJhdGVneVVuYXZhaWxhYmxlAAAAABcAAAA+RGVwb3NpdHMgYW5kIGFsbG9jYXRpb25zIGFyZSBvZmYgd2hpbGUgYSBzdHJhdGVneSBpcyBpbXBhaXJlZC4AAAAAABBTdHJhdGVneUltcGFpcmVkAAAAGAAAAEZUaGUgc3RyYXRlZ3kgYW5zd2VycyBub3JtYWxseSwgc28gaXQgY2FuJ3QgYmUgcmVwb3J0ZWQgYXMgdW5hdmFpbGFibGUuAAAAAAAPU3RyYXRlZ3lIZWFsdGh5AAAAABk=",
        "AAAABQAAAAAAAAAAAAAACURlcG9zaXRlZAAAAAAAAAEAAAAHZGVwb3NpdAAAAAADAAAAAAAAAARmcm9tAAAAEwAAAAEAAAAAAAAABmFzc2V0cwAAAAAACwAAAAAAAAAAAAAABnNoYXJlcwAAAAAACwAAAAAAAAAC",
        "AAAABQAAAIZQdWJsaXNoZWQgd2hlbmV2ZXIgcGVyZm9ybWFuY2UgZmVlcyBhcmUgYWNjcnVlZDsgY2FycmllcyB0aGUgcG9zdC1mZWUKc3RhdGUgc28gaW5kZXhlcnMgY2FuIGNoYXJ0IHRoZSBzaGFyZSBwcmljZSB3aXRob3V0IGV4dHJhIHJlYWRzLgAAAAAAAAAAAAlIYXJ2ZXN0ZWQAAAAAAAABAAAAB2hhcnZlc3QAAAAAAwAAAAAAAAAMdG90YWxfYXNzZXRzAAAACwAAAAAAAAAAAAAADHRvdGFsX3NoYXJlcwAAAAsAAAAAAAAAAAAAAApmZWVfc2hhcmVzAAAAAAALAAAAAAAAAAI=",
        "AAAABQAAAAAAAAAAAAAACVBhdXNlZFNldAAAAAAAAAEAAAAGcGF1c2VkAAAAAAABAAAAAAAAAAZwYXVzZWQAAAAAAAEAAAAAAAAAAg==",
        "AAAABQAAAAAAAAAAAAAACVdpdGhkcmF3bgAAAAAAAAEAAAAId2l0aGRyYXcAAAADAAAAAAAAAARmcm9tAAAAEwAAAAEAAAAAAAAABmFzc2V0cwAAAAAACwAAAAAAAAAAAAAABnNoYXJlcwAAAAAACwAAAAAAAAAC",
        "AAAABQAAAAAAAAAAAAAAClJlYmFsYW5jZWQAAAAAAAEAAAAJcmViYWxhbmNlAAAAAAAAAwAAAAAAAAAIc3RyYXRlZ3kAAAATAAAAAQAAAEdQb3NpdGl2ZSB3aGVuIGFzc2V0cyBtb3ZlZCBpbnRvIHRoZSBzdHJhdGVneSwgbmVnYXRpdmUgd2hlbiBwdWxsZWQgb3V0LgAAAAAFZGVsdGEAAAAAAAALAAAAAAAAAAAAAAAQc3RyYXRlZ3lfYmFsYW5jZQAAAAsAAAAAAAAAAg==",
        "AAAABQAAAAAAAAAAAAAAC0ZlZXNDbGFpbWVkAAAAAAEAAAAMZmVlc19jbGFpbWVkAAAAAgAAAAAAAAAJcmVjaXBpZW50AAAAAAAAEwAAAAEAAAAAAAAABnNoYXJlcwAAAAAACwAAAAAAAAAC",
        "AAAABQAAAAAAAAAAAAAADEFkbWluQ2hhbmdlZAAAAAEAAAAFYWRtaW4AAAAAAAABAAAAAAAAAAVhZG1pbgAAAAAAABMAAAAAAAAAAg==",
        "AAAABQAAAAAAAAAAAAAADUFsbG9jYXRpb25TZXQAAAAAAAABAAAACmFsbG9jYXRpb24AAAAAAAMAAAAAAAAACHN0cmF0ZWd5AAAAEwAAAAEAAAAAAAAACnRhcmdldF9icHMAAAAAAAQAAAAAAAAAAAAAAAdjYXBfYnBzAAAAAAQAAAAAAAAAAg==",
        "AAAABQAAAAAAAAAAAAAADUNvbmZpZ0NoYW5nZWQAAAAAAAABAAAABmNvbmZpZwAAAAAAAwAAAAAAAAAHZmVlX2JwcwAAAAAEAAAAAAAAAAAAAAAKYnVmZmVyX2JwcwAAAAAABAAAAAAAAAAAAAAADWZlZV9yZWNpcGllbnQAAAAAAAATAAAAAAAAAAI=",
        "AAAABQAAAAAAAAAAAAAADVN0cmF0ZWd5QWRkZWQAAAAAAAABAAAADnN0cmF0ZWd5X2FkZGVkAAAAAAACAAAAAAAAAAhzdHJhdGVneQAAABMAAAABAAAAAAAAAAdjYXBfYnBzAAAAAAQAAAAAAAAAAg==",
        "AAAABQAAAAAAAAAAAAAAD1N0cmF0ZWd5UmVtb3ZlZAAAAAABAAAAEHN0cmF0ZWd5X3JlbW92ZWQAAAABAAAAAAAAAAhzdHJhdGVneQAAABMAAAABAAAAAg==",
        "AAAABQAAAAAAAAAAAAAAEFN0cmF0ZWd5SW1wYWlyZWQAAAABAAAAEXN0cmF0ZWd5X2ltcGFpcmVkAAAAAAAAAQAAAAAAAAAIc3RyYXRlZ3kAAAATAAAAAQAAAAI=",
        "AAAABQAAAAAAAAAAAAAAEFN0cmF0ZWd5UHJvcG9zZWQAAAABAAAAEXN0cmF0ZWd5X3Byb3Bvc2VkAAAAAAAAAwAAAAAAAAAIc3RyYXRlZ3kAAAATAAAAAQAAAAAAAAAHY2FwX2JwcwAAAAAEAAAAAAAAAAAAAAADZXRhAAAAAAYAAAAAAAAAAg==",
        "AAAABQAAAAAAAAAAAAAAEFN0cmF0ZWd5UmVzdG9yZWQAAAABAAAAEXN0cmF0ZWd5X3Jlc3RvcmVkAAAAAAAAAQAAAAAAAAAIc3RyYXRlZ3kAAAATAAAAAQAAAAI=",
        "AAAAAQAAAAAAAAAAAAAAC0d1YXJkQ29uZmlnAAAAAAQAAAAAAAAABWFzc2V0AAAAAAAH0AAAAAVBc3NldAAAAAAAACZNYXhpbXVtIGFsbG93ZWQgcHJpY2UgYWdlLCBpbiBzZWNvbmRzLgAAAAAAB21heF9hZ2UAAAAABgAAADJNYXhpbXVtIGFsbG93ZWQgZGlzdGFuY2UgZnJvbSAkMSwgaW4gYmFzaXMgcG9pbnRzLgAAAAAADW1heF9kZXBlZ19icHMAAAAAAAAEAAAAAAAAAAZvcmFjbGUAAAAAABM=",
        "AAAAAgAAAAAAAAAAAAAAC0d1YXJkU3RhdHVzAAAAAAQAAAAAAAAAAAAAAAhEaXNhYmxlZAAAAAAAAAAAAAAAB0hlYWx0aHkAAAAAAAAAAAAAAAAIRGVwZWdnZWQAAAAAAAAAAAAAAAVTdGFsZQAAAA==",
        "AAAAAQAAAAAAAAAAAAAADFN0cmF0ZWd5SW5mbwAAAAMAAAAAAAAAB2FkZHJlc3MAAAAAEwAAAEFIYXJkIGNlaWxpbmcgb24gdGhlIHNoYXJlIG9mIHRvdGFsIGFzc2V0cyB0aGlzIHN0cmF0ZWd5IG1heSBob2xkLgAAAAAAAAdjYXBfYnBzAAAAAAQAAAA5QWxsb2NhdGlvbiB0aGUgcGVybWlzc2lvbmxlc3MgYHJlYmFsYW5jZWAgc3RlZXJzIHRvd2FyZHMuAAAAAAAACnRhcmdldF9icHMAAAAAAAQ=",
        "AAAAAQAAAAAAAAAAAAAAD1BlbmRpbmdTdHJhdGVneQAAAAACAAAAAAAAAAdjYXBfYnBzAAAAAAQAAAAAAAAAA2V0YQAAAAAG",
        "AAAAAgAAAAAAAAAAAAAABUFzc2V0AAAAAAAAAgAAAAEAAAAAAAAAB1N0ZWxsYXIAAAAAAQAAABMAAAABAAAAAAAAAAVPdGhlcgAAAAAAAAEAAAAR" ]),
      options
    )
  }
  public readonly fromJSON = {
    admin: this.txFromJSON<string>,
        asset: this.txFromJSON<string>,
        guard: this.txFromJSON<Option<GuardConfig>>,
        deposit: this.txFromJSON<Result<i128>>,
        fee_bps: this.txFromJSON<u32>,
        harvest: this.txFromJSON<Result<i128>>,
        withdraw: this.txFromJSON<Result<i128>>,
        is_paused: this.txFromJSON<boolean>,
        lower_cap: this.txFromJSON<Result<void>>,
        rebalance: this.txFromJSON<Result<i128>>,
        set_guard: this.txFromJSON<Result<void>>,
        buffer_bps: this.txFromJSON<u32>,
        claim_fees: this.txFromJSON<Result<i128>>,
        extend_ttl: this.txFromJSON<null>,
        high_water: this.txFromJSON<i128>,
        set_paused: this.txFromJSON<null>,
        strategies: this.txFromJSON<Array<StrategyInfo>>,
        idle_assets: this.txFromJSON<i128>,
        share_price: this.txFromJSON<Result<i128>>,
        share_token: this.txFromJSON<string>,
        accept_admin: this.txFromJSON<Result<void>>,
        guard_status: this.txFromJSON<GuardStatus>,
        total_assets: this.txFromJSON<Result<i128>>,
        total_shares: this.txFromJSON<Result<i128>>,
        fee_recipient: this.txFromJSON<string>,
        propose_admin: this.txFromJSON<null>,
        update_config: this.txFromJSON<Result<void>>,
        set_allocation: this.txFromJSON<Result<void>>,
        cancel_strategy: this.txFromJSON<Result<void>>,
        preview_deposit: this.txFromJSON<Result<i128>>,
        remove_strategy: this.txFromJSON<Result<void>>,
        pending_strategy: this.txFromJSON<Option<PendingStrategy>>,
        preview_withdraw: this.txFromJSON<Result<i128>>,
        propose_strategy: this.txFromJSON<Result<u64>>,
        restore_strategy: this.txFromJSON<Result<void>>,
        activate_strategy: this.txFromJSON<Result<void>>,
        strategy_timelock: this.txFromJSON<u64>,
        report_unavailable: this.txFromJSON<Result<void>>,
        impaired_strategies: this.txFromJSON<Array<string>>,
        unclaimed_fee_shares: this.txFromJSON<i128>
  }
}