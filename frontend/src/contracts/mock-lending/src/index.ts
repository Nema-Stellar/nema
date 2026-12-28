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





export interface Market {
  asset: string;
  hub_id: u32;
  index: i128;
  last_accrual: u64;
  rate_bps: u32;
}

export const LendingError = {
  1: {message:"UnknownMarket"},
  2: {message:"AmountNotPositive"},
  3: {message:"NotOwner"},
  4: {message:"UnknownAccount"},
  5: {message:"InsufficientCollateral"},
  6: {message:"InvalidRate"}
}


/**
 * A market is a token inside a hub; the same token in two hubs is two markets.
 */
export interface HubAssetKey {
  asset: string;
  hub_id: u32;
}

export interface Client {
  /**
   * Construct and simulate a market transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  market: (options?: MethodOptions) => Promise<AssembledTransaction<Market>>

  /**
   * Construct and simulate a supply transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  supply: ({caller, account_id, spoke_id, assets}: {caller: string, account_id: u64, spoke_id: u32, assets: Array<readonly [HubAssetKey, i128]>}, options?: MethodOptions) => Promise<AssembledTransaction<Result<u64>>>

  /**
   * Construct and simulate a set_rate transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  set_rate: ({rate_bps}: {rate_bps: u32}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a withdraw transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  withdraw: ({caller, account_id, withdrawals, to}: {caller: string, account_id: u64, withdrawals: Array<readonly [HubAssetKey, i128]>, to: Option<string>}, options?: MethodOptions) => Promise<AssembledTransaction<Result<Array<readonly [HubAssetKey, i128]>>>>

  /**
   * Construct and simulate a account_exists transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  account_exists: ({account_id}: {account_id: u64}, options?: MethodOptions) => Promise<AssembledTransaction<boolean>>

  /**
   * Construct and simulate a get_deposit_rate transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Pool view on XOXNO: annual deposit APR in RAY.
   */
  get_deposit_rate: ({hub_asset}: {hub_asset: HubAssetKey}, options?: MethodOptions) => Promise<AssembledTransaction<i128>>

  /**
   * Construct and simulate a get_pool_address transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  get_pool_address: (options?: MethodOptions) => Promise<AssembledTransaction<string>>

  /**
   * Construct and simulate a get_collateral_amount transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  get_collateral_amount: ({account_id, hub_asset}: {account_id: u64, hub_asset: HubAssetKey}, options?: MethodOptions) => Promise<AssembledTransaction<i128>>

}
export class Client extends ContractClient {
  static async deploy<T = Client>(
        /** Constructor/Initialization Args for the contract's `__constructor` method */
        {admin, hub_id, asset, rate_bps}: {admin: string, hub_id: u32, asset: string, rate_bps: u32},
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
    return ContractClient.deploy({admin, hub_id, asset, rate_bps}, options)
  }
  constructor(public readonly options: ContractClientOptions) {
    super(
      new ContractSpec([ "AAAAAQAAAAAAAAAAAAAABk1hcmtldAAAAAAABQAAAAAAAAAFYXNzZXQAAAAAAAATAAAAAAAAAAZodWJfaWQAAAAAAAQAAAAAAAAABWluZGV4AAAAAAAACwAAAAAAAAAMbGFzdF9hY2NydWFsAAAABgAAAAAAAAAIcmF0ZV9icHMAAAAE",
        "AAAABAAAAAAAAAAAAAAADExlbmRpbmdFcnJvcgAAAAYAAAAAAAAADVVua25vd25NYXJrZXQAAAAAAAABAAAAAAAAABFBbW91bnROb3RQb3NpdGl2ZQAAAAAAAAIAAAAAAAAACE5vdE93bmVyAAAAAwAAAAAAAAAOVW5rbm93bkFjY291bnQAAAAAAAQAAAAAAAAAFkluc3VmZmljaWVudENvbGxhdGVyYWwAAAAAAAUAAAAAAAAAC0ludmFsaWRSYXRlAAAAAAY=",
        "AAAAAAAAAAAAAAAGbWFya2V0AAAAAAAAAAAAAQAAB9AAAAAGTWFya2V0AAA=",
        "AAAAAAAAAAAAAAAGc3VwcGx5AAAAAAAEAAAAAAAAAAZjYWxsZXIAAAAAABMAAAAAAAAACmFjY291bnRfaWQAAAAAAAYAAAAAAAAACHNwb2tlX2lkAAAABAAAAAAAAAAGYXNzZXRzAAAAAAPqAAAD7QAAAAIAAAfQAAAAC0h1YkFzc2V0S2V5AAAAAAsAAAABAAAD6QAAAAYAAAfQAAAADExlbmRpbmdFcnJvcg==",
        "AAAAAAAAAAAAAAAIc2V0X3JhdGUAAAABAAAAAAAAAAhyYXRlX2JwcwAAAAQAAAABAAAD6QAAAAIAAAfQAAAADExlbmRpbmdFcnJvcg==",
        "AAAAAAAAAAAAAAAId2l0aGRyYXcAAAAEAAAAAAAAAAZjYWxsZXIAAAAAABMAAAAAAAAACmFjY291bnRfaWQAAAAAAAYAAAAAAAAAC3dpdGhkcmF3YWxzAAAAA+oAAAPtAAAAAgAAB9AAAAALSHViQXNzZXRLZXkAAAAACwAAAAAAAAACdG8AAAAAA+gAAAATAAAAAQAAA+kAAAPqAAAD7QAAAAIAAAfQAAAAC0h1YkFzc2V0S2V5AAAAAAsAAAfQAAAADExlbmRpbmdFcnJvcg==",
        "AAAAAAAAAAAAAAANX19jb25zdHJ1Y3RvcgAAAAAAAAQAAAAAAAAABWFkbWluAAAAAAAAEwAAAAAAAAAGaHViX2lkAAAAAAAEAAAAAAAAAAVhc3NldAAAAAAAABMAAAAAAAAACHJhdGVfYnBzAAAABAAAAAA=",
        "AAAAAAAAAAAAAAAOYWNjb3VudF9leGlzdHMAAAAAAAEAAAAAAAAACmFjY291bnRfaWQAAAAAAAYAAAABAAAAAQ==",
        "AAAAAAAAAC5Qb29sIHZpZXcgb24gWE9YTk86IGFubnVhbCBkZXBvc2l0IEFQUiBpbiBSQVkuAAAAAAAQZ2V0X2RlcG9zaXRfcmF0ZQAAAAEAAAAAAAAACWh1Yl9hc3NldAAAAAAAB9AAAAALSHViQXNzZXRLZXkAAAAAAQAAAAs=",
        "AAAAAAAAAAAAAAAQZ2V0X3Bvb2xfYWRkcmVzcwAAAAAAAAABAAAAEw==",
        "AAAAAAAAAAAAAAAVZ2V0X2NvbGxhdGVyYWxfYW1vdW50AAAAAAAAAgAAAAAAAAAKYWNjb3VudF9pZAAAAAAABgAAAAAAAAAJaHViX2Fzc2V0AAAAAAAH0AAAAAtIdWJBc3NldEtleQAAAAABAAAACw==",
        "AAAAAQAAAExBIG1hcmtldCBpcyBhIHRva2VuIGluc2lkZSBhIGh1YjsgdGhlIHNhbWUgdG9rZW4gaW4gdHdvIGh1YnMgaXMgdHdvIG1hcmtldHMuAAAAAAAAAAtIdWJBc3NldEtleQAAAAACAAAAAAAAAAVhc3NldAAAAAAAABMAAAAAAAAABmh1Yl9pZAAAAAAABA==" ]),
      options
    )
  }
  public readonly fromJSON = {
    market: this.txFromJSON<Market>,
        supply: this.txFromJSON<Result<u64>>,
        set_rate: this.txFromJSON<Result<void>>,
        withdraw: this.txFromJSON<Result<Array<readonly [HubAssetKey, i128]>>>,
        account_exists: this.txFromJSON<boolean>,
        get_deposit_rate: this.txFromJSON<i128>,
        get_pool_address: this.txFromJSON<string>,
        get_collateral_amount: this.txFromJSON<i128>
  }
}