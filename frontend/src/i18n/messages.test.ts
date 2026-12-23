import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { createTranslator } from "use-intl/core";
import ts from "typescript";
import en from "../../messages/en.json";
import tr from "../../messages/tr.json";

type Tree = { [key: string]: string | Tree };

const flatten = (tree: Tree, prefix = ""): [string, string][] =>
  Object.entries(tree).flatMap(([key, value]) =>
    typeof value === "string" ? [[prefix + key, value] as [string, string]] : flatten(value, `${prefix}${key}.`),
  );

const english = new Map(flatten(en));
const turkish = new Map(flatten(tr));

test("every key exists in both locales", () => {
  assert.deepEqual([...turkish.keys()].sort(), [...english.keys()].sort());
});

test("no message is empty", () => {
  for (const [key, value] of [...english, ...turkish]) assert.ok(value.trim(), key);
});

test("both locales use the same placeholders and tags", () => {
  const tokens = (message: string) =>
    [...new Set([...message.matchAll(/\{(\w+)(?=[,}])|<(\w+)>/g)].map((m) => m[1] ?? m[2]))].sort();
  // Plural branches such as {it} look like placeholders; only names passed by callers matter.
  const branchWords = new Set(["it", "them"]);
  for (const [key, value] of english) {
    const names = (message: string) => tokens(message).filter((name) => !branchWords.has(name!));
    assert.deepEqual(names(turkish.get(key)!), names(value), key);
  }
});

test("every message is valid ICU in its locale", () => {
  for (const [locale, messages, flat] of [["en", en, english], ["tr", tr, turkish]] as const) {
    const t = createTranslator({ locale, messages: messages as typeof en, onError: (error) => { throw error; } });
    const values = new Proxy({}, { get: () => 1, has: () => true, ownKeys: () => [] });
    for (const [key, message] of flat) {
      const names = [...message.matchAll(/\{(\w+)(?=[,}])/g)].map((m) => [m[1]!, 1]);
      const tags = [...message.matchAll(/<(\w+)>/g)].map((m) => [m[1]!, (chunks: unknown) => chunks]);
      assert.doesNotThrow(() => t.rich(key as never, { ...values, ...Object.fromEntries([...names, ...tags]) } as never), key);
    }
  }
});

test("Turkish copy says getiri kasası and never staking (PLAN.md)", () => {
  for (const [key, value] of [...english, ...turkish]) assert.doesNotMatch(value, /\bstak(e|ing)\b/i, key);
  assert.match(tr.hero.kicker, /getiri kasası/);
  assert.match(tr.seo.home.title, /Getiri Kasası/);
});

/** Names, units and symbols that read the same in every language. */
const UNTRANSLATED = new Set(["Nema", "n", "USDT0", "nUSDT0", "1 nUSDT0 =", "100 nUSDT0", "APY", "APR", "HackMeridian 2026", "Aquarius USDT0/USDC LP"]);
const TEXT_ATTRIBUTES = new Set(["aria-label", "title", "alt", "placeholder", "label", "heading", "message", "kicker", "eyebrow", "info"]);

const sourceFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "api" || entry.name === "og" ? [] : sourceFiles(path);
    return path.endsWith(".tsx") ? [path] : [];
  });

test("components hold no hard-coded user-facing text", () => {
  const found: string[] = [];
  for (const file of [...sourceFiles("src/components"), ...sourceFiles("src/app")]) {
    const source = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const report = (node: ts.Node, text: string) => {
      const clean = text.replace(/\s+/g, " ").trim().replace(/^[·(\s]+|[·).:\s]+$/g, "");
      if (/\p{L}/u.test(clean) && !UNTRANSLATED.has(clean)) {
        found.push(`${file}:${source.getLineAndCharacterOfPosition(node.getStart()).line + 1} ${clean}`);
      }
    };
    /** Literals that can reach the screen: "a", cond ? "a" : "b", x ?? "a", `a ${b}`. */
    const literals = (node: ts.Node): void => {
      if (ts.isStringLiteralLike(node)) report(node, node.text);
      else if (ts.isTemplateExpression(node)) [node.head, ...node.templateSpans.map((s) => s.literal)].forEach((part) => report(part, part.text));
      else if (ts.isConditionalExpression(node)) [node.whenTrue, node.whenFalse].forEach(literals);
      else if (ts.isParenthesizedExpression(node)) literals(node.expression);
      else if (ts.isBinaryExpression(node) && /^(\?\?|\|\||&&|\+)$/.test(node.operatorToken.getText())) {
        if (node.operatorToken.getText() !== "&&") literals(node.left);
        literals(node.right);
      }
    };
    const visit = (node: ts.Node): void => {
      if (ts.isJsxText(node)) report(node, node.text);
      if (ts.isJsxExpression(node) && node.expression && !ts.isJsxAttribute(node.parent)) literals(node.expression);
      if (ts.isJsxAttribute(node) && TEXT_ATTRIBUTES.has(node.name.getText()) && node.initializer) {
        literals(ts.isJsxExpression(node.initializer) ? node.initializer.expression! : node.initializer);
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  assert.deepEqual(found, []);
});
