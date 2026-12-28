import assert from "node:assert/strict";
import { test } from "node:test";
import { errorKey, readableError } from "./stellar";
import { UserError } from "./userError";

test("wrong network errors name the mismatch", () => {
  assert.match(readableError(new Error("network passphrase mismatch")), /different network/i);
});

test("RPC failures say the RPC is unreachable and that nothing was submitted", () => {
  assert.match(readableError(new Error("Failed to fetch: RPC unreachable")), /RPC is unreachable/);
  assert.match(readableError(new Error("Failed to fetch: RPC unreachable")), /Nothing was submitted/);
});

test("contract codes map to translation keys, also after being wrapped once", () => {
  const key = errorKey(new Error("HostError: Error(Contract, #10)"));
  assert.equal(key, "liquidity");
  assert.equal(errorKey(new UserError(key)), "liquidity");
  assert.equal(errorKey(new UserError("networkRejected")), "networkRejected");
  assert.equal(errorKey(new Error("User declined access")), "cancelled");
});
