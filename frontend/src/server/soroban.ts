import { Keypair, rpc } from "@stellar/stellar-sdk";
import { KeypairSigner, type AssembledTransaction, type Result } from "@stellar/stellar-sdk/contract";
import { unwrap, vaultClient } from "@/contracts/clients";
import { config } from "./config";

const { rpcUrl, networkPassphrase } = config.deployment;

export const server = new rpc.Server(rpcUrl);

/**
 * Signs and submits a vault write via the generated Client, waiting for the
 * final status. Prefer typed Client methods at the call site; this helper only
 * covers the shared sign-and-send + unwrap pattern for the keeper.
 */
export async function sendVault<T>(
  signer: Keypair,
  build: (client: ReturnType<typeof vaultClient>) => Promise<AssembledTransaction<Result<T> | T>>,
): Promise<{ hash: string; result: T }> {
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
