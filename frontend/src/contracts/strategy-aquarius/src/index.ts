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





export interface Config {
  asset: string;
  max_slippage_bps: u32;
  pool: string;
  vault: string;
}

export const StrategyError = {
  1: {message:"AmountNotPositive"},
  2: {message:"InvalidConfig"},
  3: {message:"SlippageExceeded"},
  4: {message:"PoolMismatch"}
}

export interface Client {
  /**
   * Construct and simulate a asset transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  asset: (options?: MethodOptions) => Promise<AssembledTransaction<string>>

  /**
   * Construct and simulate a vault transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  vault: (options?: MethodOptions) => Promise<AssembledTransaction<string>>

  /**
   * Construct and simulate a config transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  config: (options?: MethodOptions) => Promise<AssembledTransaction<Config>>

  /**
   * Construct and simulate a balance transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  balance: (options?: MethodOptions) => Promise<AssembledTransaction<i128>>

  /**
   * Construct and simulate a deposit transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  deposit: ({amount}: {amount: i128}, options?: MethodOptions) => Promise<AssembledTransaction<null>>

  /**
   * Construct and simulate a harvest transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Reinvests idle USDT0. Does not claim or compound AQUA rewards.
   * Returns the USDT0 put back to work.
   */
  harvest: (options?: MethodOptions) => Promise<AssembledTransaction<i128>>

  /**
   * Construct and simulate a withdraw transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  withdraw: ({amount, to}: {amount: i128, to: string}, options?: MethodOptions) => Promise<AssembledTransaction<i128>>

}
export class Client extends ContractClient {
  static async deploy<T = Client>(
        /** Constructor/Initialization Args for the contract's `__constructor` method */
        {vault, asset, pool, max_slippage_bps}: {vault: string, asset: string, pool: string, max_slippage_bps: u32},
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
    return ContractClient.deploy({vault, asset, pool, max_slippage_bps}, options)
  }
  constructor(public readonly options: ContractClientOptions) {
    super(
      new ContractSpec([ "AAAAAQAAAAAAAAAAAAAABkNvbmZpZwAAAAAABAAAAAAAAAAFYXNzZXQAAAAAAAATAAAAAAAAABBtYXhfc2xpcHBhZ2VfYnBzAAAABAAAAAAAAAAEcG9vbAAAABMAAAAAAAAABXZhdWx0AAAAAAAAEw==",
        "AAAABAAAAAAAAAAAAAAADVN0cmF0ZWd5RXJyb3IAAAAAAAAEAAAAAAAAABFBbW91bnROb3RQb3NpdGl2ZQAAAAAAAAEAAAAAAAAADUludmFsaWRDb25maWcAAAAAAAACAAAAAAAAABBTbGlwcGFnZUV4Y2VlZGVkAAAAAwAAAAAAAAAMUG9vbE1pc21hdGNoAAAABA==",
        "AAAAAAAAAAAAAAAFYXNzZXQAAAAAAAAAAAAAAQAAABM=",
        "AAAAAAAAAAAAAAAFdmF1bHQAAAAAAAAAAAAAAQAAABM=",
        "AAAAAAAAAAAAAAAGY29uZmlnAAAAAAAAAAAAAQAAB9AAAAAGQ29uZmlnAAA=",
        "AAAAAAAAAAAAAAAHYmFsYW5jZQAAAAAAAAAAAQAAAAs=",
        "AAAAAAAAAAAAAAAHZGVwb3NpdAAAAAABAAAAAAAAAAZhbW91bnQAAAAAAAsAAAAA",
        "AAAAAAAAAGJSZWludmVzdHMgaWRsZSBVU0RUMC4gRG9lcyBub3QgY2xhaW0gb3IgY29tcG91bmQgQVFVQSByZXdhcmRzLgpSZXR1cm5zIHRoZSBVU0RUMCBwdXQgYmFjayB0byB3b3JrLgAAAAAAB2hhcnZlc3QAAAAAAAAAAAEAAAAL",
        "AAAAAAAAAAAAAAAId2l0aGRyYXcAAAACAAAAAAAAAAZhbW91bnQAAAAAAAsAAAAAAAAAAnRvAAAAAAATAAAAAQAAAAs=",
        "AAAAAAAAAAAAAAANX19jb25zdHJ1Y3RvcgAAAAAAAAQAAAAAAAAABXZhdWx0AAAAAAAAEwAAAAAAAAAFYXNzZXQAAAAAAAATAAAAAAAAAARwb29sAAAAEwAAAAAAAAAQbWF4X3NsaXBwYWdlX2JwcwAAAAQAAAAA" ]),
      options
    )
  }
  public readonly fromJSON = {
    asset: this.txFromJSON<string>,
        vault: this.txFromJSON<string>,
        config: this.txFromJSON<Config>,
        balance: this.txFromJSON<i128>,
        deposit: this.txFromJSON<null>,
        harvest: this.txFromJSON<i128>,
        withdraw: this.txFromJSON<i128>
  }
}