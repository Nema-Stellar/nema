import {
  Account,
  BASE_FEE,
  Contract,
  Keypair,
  TransactionBuilder,
  rpc,
  scValToNative,
  type xdr,
} from "@stellar/stellar-sdk";
import { clientOptions } from "../config/network.mts";
import { KeypairSigner, type AssembledTransaction, type Result } from "@stellar/stellar-sdk/contract";
import { unwrap, vaultClient } from "../contracts/clients";
import { getConfig } from "./runtime";

let rpcServer: rpc.Server | undefined;
let readSource: Account | undefined;

export function getRpc(): rpc.Server {
  const { rpcUrl } = getConfig().deployment;
  if (!rpcServer) rpcServer = new rpc.Server(rpcUrl, clientOptions(rpcUrl));
  return rpcServer;
}

function source(): Account {
  if (!readSource) readSource = new Account(getConfig().deployment.admin, "0");
  return readSource;
}

/** Read-only call for contracts without generated Nema bindings (SAC tokens). */
export async function read<T = unknown>(contractId: string, method: string, args: xdr.ScVal[] = []): Promise<T> {
  const { networkPassphrase } = getConfig().deployment;
  const tx = new TransactionBuilder(source(), { fee: BASE_FEE, networkPassphrase })
    .addOperation(new Contract(contractId).call(method, ...args))
    .setTimeout(30)
    .build();
  const sim = await getRpc().simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim)) {
    throw new Error(`${method} failed: ${sim.error}`);
  }
  if (!sim.result) {
    throw new Error(`${method} returned no result`);
  }
  return scValToNative(sim.result.retval) as T;
}

/**
 * Signs and submits a vault write via the generated Client, waiting for the
 * final status. Prefer typed Client methods at the call site; this helper only
 * covers the shared sign-and-send + unwrap pattern for the keeper.
 */
export async function sendVault<T>(
  signer: Keypair,
  build: (client: ReturnType<typeof vaultClient>) => Promise<AssembledTransaction<Result<T> | T>>,
): Promise<{ hash: string; result: T }> {
  const { networkPassphrase } = getConfig().deployment;
  const client = vaultClient({
    publicKey: signer.publicKey(),
    signTransaction: new KeypairSigner(signer, networkPassphrase),
  });
  const assembled = await build(client);
  const sent = await assembled.signAndSend({ force: true });
  const hash = sent.sendTransactionResponse?.hash;
  if (!hash) {
    throw new Error("transaction submitted without a hash");
  }
  const raw = sent.result as Result<T> | T;
  const result =
    raw !== null && typeof raw === "object" && "unwrap" in (raw as object)
      ? unwrap(raw as Result<T>)
      : (raw as T);
  return { hash, result };
}

/** JSON-safe copy: bigints become strings. */
export function serialize<T>(value: T): unknown {
  return JSON.parse(JSON.stringify(value, (_, v) => (typeof v === "bigint" ? v.toString() : v)));
}
