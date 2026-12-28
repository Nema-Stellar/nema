/**
 * WCAG AA contrast check for the light and dark text tokens in globals.css.
 * Normal text needs 4.5:1. Large text needs 3:1; this script uses 4.5 for
 * every listed pair so body copy stays covered.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../src/app/globals.css"), "utf8");

function block(selector) {
  const start = css.indexOf(selector);
  if (start < 0) throw new Error(`missing ${selector}`);
  const open = css.indexOf("{", start);
  const close = css.indexOf("}", open);
  return css.slice(open + 1, close);
}

function tokens(selector) {
  const out = {};
  for (const line of block(selector).split("\n")) {
    const m = line.match(/--([a-z0-9-]+):\s*([^;]+);/);
    if (m) out[m[1]] = m[2].trim();
  }
  return out;
}

function parse(color) {
  const hex = color.match(/^#([0-9a-f]{6})$/i);
  if (!hex) throw new Error(`not a hex colour: ${color}`);
  const n = parseInt(hex[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function channel(c) {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

function luminance([r, g, b]) {
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrast(a, b) {
  const [l1, l2] = [luminance(parse(a)), luminance(parse(b))].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

const PAIRS = [
  ["text", "bg"],
  ["text", "surface"],
  ["muted", "bg"],
  ["muted", "surface"],
  ["ink", "surface"],
  ["ink", "bg"],
  ["paper", "navy"],
  ["cream", "navy"],
  ["paper", "ocean"],
  ["paper", "tape"],
  ["gain", "surface"],
  ["gain", "gain-soft"],
  ["loss", "surface"],
  ["loss", "loss-soft"],
  ["ocean-deep", "surface"],
  ["ocean-deep", "bg"],
  ["clown", "navy"],
  ["clown", "tape"],
  ["clown-text", "surface"],
  ["clown-text", "bg"],
  ["on-clown", "clown"],
  ["on-gain", "gain"],
  ["on-loss", "loss"],
];

/** Large display titles (28px+ bold) only need 3:1. */
const LARGE_PAIRS = [["ocean", "tape"]];

let failed = 0;
for (const theme of [
  ["light", tokens(':root,\n[data-theme="light"]')],
  ["dark", tokens('[data-theme="dark"]')],
]) {
  const [name, map] = theme;
  for (const [fg, bg] of PAIRS) {
    const ratio = contrast(map[fg], map[bg]);
    const ok = ratio >= 4.5;
    if (!ok) failed += 1;
    console.log(`${ok ? "PASS" : "FAIL"} ${name} ${fg} on ${bg}: ${ratio.toFixed(2)}:1`);
  }
  for (const [fg, bg] of LARGE_PAIRS) {
    const ratio = contrast(map[fg], map[bg]);
    const ok = ratio >= 3;
    if (!ok) failed += 1;
    console.log(`${ok ? "PASS" : "FAIL"} ${name} large ${fg} on ${bg}: ${ratio.toFixed(2)}:1`);
  }
}

if (failed) {
  console.error(`${failed} contrast pair(s) below WCAG AA`);
  process.exit(1);
}
console.log("All listed text pairs meet WCAG AA (4.5:1).");
