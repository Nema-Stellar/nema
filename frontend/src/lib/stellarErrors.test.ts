import assert from "node:assert/strict";
import { test } from "node:test";
import { readableError } from "./stellar";

test("wrong network errors name the mismatch", () => {
  assert.match(readableError(new Error("network passphrase mismatch")), /different network/i);
});

test("RPC failures say the RPC is unreachable and that nothing was submitted", () => {
  assert.match(readableError(new Error("Failed to fetch: RPC unreachable")), /RPC is unreachable/);
  assert.match(readableError(new Error("Failed to fetch: RPC unreachable")), /Nothing was submitted/);
});
