import assert from "node:assert/strict";
import { test } from "node:test";
import * as f from "./format";

test("amounts use the locale's separators", () => {
  assert.equal(f.formatAmount(12_345_678_900_000n, 2), "1,234,567.89");
  assert.equal(f.formatAmount(12_345_678_900_000n, 2, 0, "tr"), "1.234.567,89");
  assert.equal(f.formatAmount(-5_000_000n, 2, 2, "tr"), "-0,50");
});

test("percentages, money and dates follow the locale", () => {
  assert.equal(f.formatPct(5), "5.00%");
  assert.equal(f.formatPct(5, 2, "tr"), "%5,00");
  assert.equal(f.formatPct(12.5, 2, "en", 0), "12.5%");
  assert.equal(f.formatInt(1_234, "tr"), "1.234");
  assert.match(f.formatUsd(1_234, false, "tr"), /1\.234/);
  assert.equal(f.formatDay("2026-12-23"), "Dec 23, 2026");
  assert.equal(f.formatDay("2026-12-23", "tr"), "23 Ara 2026");
});

test("relative time is localised", () => {
  assert.match(f.formatAgo(300), /5\s?m.* ago/);
  assert.match(f.formatAgo(300, "tr"), /5 dk\.? önce/);
  assert.equal(f.timeAgo(new Date().toISOString(), "tr", "az önce"), "az önce");
});

test("the Max button's text parses back to the exact balance in both locales", () => {
  for (const locale of ["en", "tr"] as const) {
    for (const balance of [1n, 10_000_000n, 11_250_000n, 12_345_678_901_234n]) {
      assert.equal(f.parseAmount(f.amountInput(balance, locale), locale), balance);
    }
  }
});

test("a Turkish thousands separator is never read as a decimal point", () => {
  assert.equal(f.parseAmount("1.000", "tr"), null);
  assert.equal(f.parseAmount("1.000,5", "tr"), null);
  assert.equal(f.parseAmount("12,5", "tr"), 125_000_000n);
  assert.equal(f.parseAmount("1.5", "tr"), 15_000_000n);
  assert.equal(f.parseAmount("1.000", "en"), 10_000_000n);
});
