import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { mockVaultApi } from "./fixtures/mockApi";
import { installE2EBridge, readBridge, readyAccount } from "./fixtures/mockWallet";

async function seriousViolations(page: import("@playwright/test").Page) {
  const results = await new AxeBuilder({ page }).analyze();
  return results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
}

test.describe("accessibility", () => {
  for (const path of ["/", "/app", "/transparency"]) {
    test(`has no serious or critical axe violations on ${path}`, async ({ page }) => {
      await installE2EBridge(page);
      await mockVaultApi(page);
      await page.goto(path);
      await expect(page.locator("main")).toBeVisible();
      const violations = await seriousViolations(page);
      expect(violations, JSON.stringify(violations, null, 2)).toEqual([]);
    });
  }

  test("deposit and withdraw tabs move with the arrow keys", async ({ page }) => {
    await installE2EBridge(page, { account: readyAccount() });
    await mockVaultApi(page);
    await page.goto("/app");
    await page.getByRole("button", { name: /connect wallet|connect/i }).first().click();
    await page.getByRole("dialog", { name: /connect a wallet/i }).getByRole("button", { name: /nema mock wallet/i }).click();
    const deposit = page.getByRole("tab", { name: "deposit" });
    await deposit.focus();
    await page.keyboard.press("ArrowRight");
    await expect(page.getByRole("tab", { name: "withdraw" })).toHaveAttribute("aria-selected", "true");
  });

  test("completes a deposit using only the keyboard", async ({ page }) => {
    await installE2EBridge(page, { account: readyAccount() });
    await mockVaultApi(page);
    await page.goto("/app");
    await expect(page.getByRole("heading", { name: /the vault/i })).toBeVisible();

    const connect = page.getByRole("button", { name: /connect wallet/i }).first();
    await expect(connect).toBeEnabled({ timeout: 15_000 });
    for (let i = 0; i < 30; i++) {
      if (await connect.evaluate((el) => el === document.activeElement)) break;
      await page.keyboard.press("Tab");
    }
    await expect(connect).toBeFocused();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog", { name: /connect a wallet/i });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("button", { name: /nema mock wallet/i })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(dialog).toBeHidden();

    const amount = page.getByLabel(/amount of/i);
    await expect(amount).toBeVisible();
    for (let i = 0; i < 20; i++) {
      if (await amount.evaluate((el) => el === document.activeElement)) break;
      await page.keyboard.press("Tab");
    }
    await expect(amount).toBeFocused();
    await page.keyboard.type("25");
    const deposit = page.getByRole("button", { name: /^deposit$/i });
    for (let i = 0; i < 15; i++) {
      if (await deposit.evaluate((el) => el === document.activeElement)) break;
      await page.keyboard.press("Tab");
    }
    await expect(deposit).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByText(/done\./i)).toBeVisible({ timeout: 15_000 });
    const bridge = await readBridge(page);
    expect(bridge.deposits).toHaveLength(1);
  });
});
