import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveLocale } from "./locales";

test("the visitor's stored choice wins over the browser", () => {
  assert.equal(resolveLocale("en", "tr-TR,tr;q=0.9"), "en");
  assert.equal(resolveLocale("tr", "en-US"), "tr");
});

test("without a choice the best supported browser language is used", () => {
  assert.equal(resolveLocale(undefined, "tr-TR,tr;q=0.9,en;q=0.8"), "tr");
  assert.equal(resolveLocale(undefined, "de,en;q=0.5,tr;q=0.9"), "tr");
  assert.equal(resolveLocale(undefined, "tr;q=0,en"), "en");
});

test("anything unsupported falls back to English", () => {
  assert.equal(resolveLocale("xx", "de-DE,fr;q=0.8"), "en");
  assert.equal(resolveLocale(undefined, null), "en");
});
