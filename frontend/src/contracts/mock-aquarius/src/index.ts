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




export const PoolError = {
  1: {message:"InvalidAmount"},
  2: {message:"InsufficientLiquidity"},
  3: {message:"Slippage"},
  4: {message:"Broken"},
  5: {message:"WithdrawKilled"},
  6: {message:"SameToken"},
  7: {message:"BadIndex"}
}

export interface Client {
  /**
   * Construct and simulate a swap transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  swap: ({user, in_idx, out_idx, in_amount, out_min}: {user: string, in_idx: u32, out_idx: u32, in_amount: u128, out_min: u128}, options?: MethodOptions) => Promise<AssembledTransaction<u128>>

  /**
   * Construct and simulate a deposit transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  deposit: ({user, desired_amounts, min_shares}: {user: string, desired_amounts: Array<u128>, min_shares: u128}, options?: MethodOptions) => Promise<AssembledTransaction<readonly [Array<u128>, u128]>>

  /**
   * Construct and simulate a share_id transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  share_id: (options?: MethodOptions) => Promise<AssembledTransaction<string>>

  /**
   * Construct and simulate a withdraw transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  withdraw: ({user, share_amount, min_amounts}: {user: string, share_amount: u128, min_amounts: Array<u128>}, options?: MethodOptions) => Promise<AssembledTransaction<Array<u128>>>

  /**
   * Construct and simulate a get_tokens transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  get_tokens: (options?: MethodOptions) => Promise<AssembledTransaction<Array<string>>>

  /**
   * Construct and simulate a set_broken transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Makes every pool view fail so a strategy that reads the pool looks
   * unavailable to the vault.
   */
  set_broken: ({broken}: {broken: boolean}, options?: MethodOptions) => Promise<AssembledTransaction<null>>

  /**
   * Construct and simulate a get_reserves transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  get_reserves: (options?: MethodOptions) => Promise<AssembledTransaction<Array<u128>>>

  /**
   * Construct and simulate a estimate_swap transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  estimate_swap: ({in_idx, out_idx, in_amount}: {in_idx: u32, out_idx: u32, in_amount: u128}, options?: MethodOptions) => Promise<AssembledTransaction<u128>>

  /**
   * Construct and simulate a set_shortfall transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Swap quotes stay honest, but execution pays half. Strategy min-out
   * checks then fail, which is the slippage-exceeded path.
   */
  set_shortfall: ({shortfall}: {shortfall: boolean}, options?: MethodOptions) => Promise<AssembledTransaction<null>>

  /**
   * Construct and simulate a get_user_shares transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  get_user_shares: ({user}: {user: string}, options?: MethodOptions) => Promise<AssembledTransaction<u128>>

  /**
   * Construct and simulate a estimate_deposit transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  estimate_deposit: ({desired_amounts}: {desired_amounts: Array<u128>}, options?: MethodOptions) => Promise<AssembledTransaction<u128>>

  /**
   * Construct and simulate a get_fee_fraction transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  get_fee_fraction: (options?: MethodOptions) => Promise<AssembledTransaction<u32>>

  /**
   * Construct and simulate a get_total_shares transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  get_total_shares: (options?: MethodOptions) => Promise<AssembledTransaction<u128>>

  /**
   * Construct and simulate a estimate_withdraw transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  estimate_withdraw: ({share_amount}: {share_amount: u128}, options?: MethodOptions) => Promise<AssembledTransaction<Array<u128>>>

  /**
   * Construct and simulate a set_killed_withdraw transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Leaves views intact but makes `withdraw` fail, so a strategy can
   * report a balance it cannot actually exit.
   */
  set_killed_withdraw: ({killed}: {killed: boolean}, options?: MethodOptions) => Promise<AssembledTransaction<null>>

}
export class Client extends ContractClient {
  static async deploy<T = Client>(
        /** Constructor/Initialization Args for the contract's `__constructor` method */
        {admin, token_a, token_b, fee_fraction}: {admin: string, token_a: string, token_b: string, fee_fraction: u32},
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
    return ContractClient.deploy({admin, token_a, token_b, fee_fraction}, options)
  }
  constructor(public readonly options: ContractClientOptions) {
    super(
      new ContractSpec([ "AAAABAAAAAAAAAAAAAAACVBvb2xFcnJvcgAAAAAAAAcAAAAAAAAADUludmFsaWRBbW91bnQAAAAAAAABAAAAAAAAABVJbnN1ZmZpY2llbnRMaXF1aWRpdHkAAAAAAAACAAAAAAAAAAhTbGlwcGFnZQAAAAMAAAAAAAAABkJyb2tlbgAAAAAABAAAAAAAAAAOV2l0aGRyYXdLaWxsZWQAAAAAAAUAAAAAAAAACVNhbWVUb2tlbgAAAAAAAAYAAAAAAAAACEJhZEluZGV4AAAABw==",
        "AAAAAAAAAAAAAAAEc3dhcAAAAAUAAAAAAAAABHVzZXIAAAATAAAAAAAAAAZpbl9pZHgAAAAAAAQAAAAAAAAAB291dF9pZHgAAAAABAAAAAAAAAAJaW5fYW1vdW50AAAAAAAACgAAAAAAAAAHb3V0X21pbgAAAAAKAAAAAQAAAAo=",
        "AAAAAAAAAAAAAAAHZGVwb3NpdAAAAAADAAAAAAAAAAR1c2VyAAAAEwAAAAAAAAAPZGVzaXJlZF9hbW91bnRzAAAAA+oAAAAKAAAAAAAAAAptaW5fc2hhcmVzAAAAAAAKAAAAAQAAA+0AAAACAAAD6gAAAAoAAAAK",
        "AAAAAAAAAAAAAAAIc2hhcmVfaWQAAAAAAAAAAQAAABM=",
        "AAAAAAAAAAAAAAAId2l0aGRyYXcAAAADAAAAAAAAAAR1c2VyAAAAEwAAAAAAAAAMc2hhcmVfYW1vdW50AAAACgAAAAAAAAALbWluX2Ftb3VudHMAAAAD6gAAAAoAAAABAAAD6gAAAAo=",
        "AAAAAAAAAAAAAAAKZ2V0X3Rva2VucwAAAAAAAAAAAAEAAAPqAAAAEw==",
        "AAAAAAAAAFxNYWtlcyBldmVyeSBwb29sIHZpZXcgZmFpbCBzbyBhIHN0cmF0ZWd5IHRoYXQgcmVhZHMgdGhlIHBvb2wgbG9va3MKdW5hdmFpbGFibGUgdG8gdGhlIHZhdWx0LgAAAApzZXRfYnJva2VuAAAAAAABAAAAAAAAAAZicm9rZW4AAAAAAAEAAAAA",
        "AAAAAAAAAAAAAAAMZ2V0X3Jlc2VydmVzAAAAAAAAAAEAAAPqAAAACg==",
        "AAAAAAAAAAAAAAANX19jb25zdHJ1Y3RvcgAAAAAAAAQAAAAAAAAABWFkbWluAAAAAAAAEwAAAAAAAAAHdG9rZW5fYQAAAAATAAAAAAAAAAd0b2tlbl9iAAAAABMAAAAAAAAADGZlZV9mcmFjdGlvbgAAAAQAAAAA",
        "AAAAAAAAAAAAAAANZXN0aW1hdGVfc3dhcAAAAAAAAAMAAAAAAAAABmluX2lkeAAAAAAABAAAAAAAAAAHb3V0X2lkeAAAAAAEAAAAAAAAAAlpbl9hbW91bnQAAAAAAAAKAAAAAQAAAAo=",
        "AAAAAAAAAHlTd2FwIHF1b3RlcyBzdGF5IGhvbmVzdCwgYnV0IGV4ZWN1dGlvbiBwYXlzIGhhbGYuIFN0cmF0ZWd5IG1pbi1vdXQKY2hlY2tzIHRoZW4gZmFpbCwgd2hpY2ggaXMgdGhlIHNsaXBwYWdlLWV4Y2VlZGVkIHBhdGguAAAAAAAADXNldF9zaG9ydGZhbGwAAAAAAAABAAAAAAAAAAlzaG9ydGZhbGwAAAAAAAABAAAAAA==",
        "AAAAAAAAAAAAAAAPZ2V0X3VzZXJfc2hhcmVzAAAAAAEAAAAAAAAABHVzZXIAAAATAAAAAQAAAAo=",
        "AAAAAAAAAAAAAAAQZXN0aW1hdGVfZGVwb3NpdAAAAAEAAAAAAAAAD2Rlc2lyZWRfYW1vdW50cwAAAAPqAAAACgAAAAEAAAAK",
        "AAAAAAAAAAAAAAAQZ2V0X2ZlZV9mcmFjdGlvbgAAAAAAAAABAAAABA==",
        "AAAAAAAAAAAAAAAQZ2V0X3RvdGFsX3NoYXJlcwAAAAAAAAABAAAACg==",
        "AAAAAAAAAAAAAAARZXN0aW1hdGVfd2l0aGRyYXcAAAAAAAABAAAAAAAAAAxzaGFyZV9hbW91bnQAAAAKAAAAAQAAA+oAAAAK",
        "AAAAAAAAAGpMZWF2ZXMgdmlld3MgaW50YWN0IGJ1dCBtYWtlcyBgd2l0aGRyYXdgIGZhaWwsIHNvIGEgc3RyYXRlZ3kgY2FuCnJlcG9ydCBhIGJhbGFuY2UgaXQgY2Fubm90IGFjdHVhbGx5IGV4aXQuAAAAAAATc2V0X2tpbGxlZF93aXRoZHJhdwAAAAABAAAAAAAAAAZraWxsZWQAAAAAAAEAAAAA" ]),
      options
    )
  }
  public readonly fromJSON = {
    swap: this.txFromJSON<u128>,
        deposit: this.txFromJSON<readonly [Array<u128>, u128]>,
        share_id: this.txFromJSON<string>,
        withdraw: this.txFromJSON<Array<u128>>,
        get_tokens: this.txFromJSON<Array<string>>,
        set_broken: this.txFromJSON<null>,
        get_reserves: this.txFromJSON<Array<u128>>,
        estimate_swap: this.txFromJSON<u128>,
        set_shortfall: this.txFromJSON<null>,
        get_user_shares: this.txFromJSON<u128>,
        estimate_deposit: this.txFromJSON<u128>,
        get_fee_fraction: this.txFromJSON<u32>,
        get_total_shares: this.txFromJSON<u128>,
        estimate_withdraw: this.txFromJSON<Array<u128>>,
        set_killed_withdraw: this.txFromJSON<null>
  }
}