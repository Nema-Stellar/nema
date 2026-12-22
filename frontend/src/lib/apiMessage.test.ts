import assert from "node:assert/strict";
import { test } from "node:test";
import { ApiError } from "./api";
import { apiFailureMessage } from "./apiMessage";

test("upstream_unavailable gets a dedicated message", () => {
  const err = new ApiError("Request failed (502)", 502, "upstream_unavailable");
  assert.equal(apiFailureMessage(err, "fallback"), "The vault API cannot reach its upstream right now.");
});

test("other errors keep their message", () => {
  assert.equal(apiFailureMessage(new Error("nope"), "fallback"), "nope");
});

test("missing error uses the fallback", () => {
  assert.equal(apiFailureMessage(undefined, "fallback"), "fallback");
});
