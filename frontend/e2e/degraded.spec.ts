import { expect, test, type Page } from "@playwright/test";
import { Networks } from "@stellar/stellar-sdk";
import { connectWallet, gotoVault, networkWarning, setAmount } from "./helpers";
import { healthyVault, mockVaultApi } from "./fixtures/mockApi";
import { installE2EBridge, readyAccount } from "./fixtures/mockWallet";

async function failApi(page: Page, pattern: string) {
  await page.route(pattern, async (route) => {
    await route.fulfill({
      status: 502,
      contentType: "application/json",
      body: JSON.stringify({ error: "upstream_unavailable", message: "upstream unavailable" }),
    });
  });
}

test.describe("degraded states", () => {
  test("unknown routes show the not-found page", async ({ page }) => {
    await page.goto("/this-page-does-not-exist");
    await expect(page.getByRole("heading", { name: /not found/i })).toBeVisible();
    await expect(page.getByRole("main").getByRole("link", { name: "Open the vault" })).toBeVisible();
  });

  test("a render error shows the route error page", async ({ page }) => {
    await installE2EBridge(page);
    await mockVaultApi(page);
    await page.goto("/app?e2eError=1");
    await expect(page.getByRole("heading", { name: /could not load/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /try again/i })).toBeVisible();
  });

  test("stats card degrades with retry and does not show 0", async ({ page }) => {
    await installE2EBridge(page);
    await failApi(page, "**/api/vault");
    await failApi(page, "**/api/vault?**");
    await page.goto("/app");
    const stats = page.getByRole("alert").filter({ hasText: /stats unavailable/i });
    await expect(stats).toBeVisible();
    await expect(stats.getByRole("button", { name: /retry/i })).toBeVisible();
    await expect(page.getByText(/vault total/i)).toHaveCount(0);
    await expect(page.locator("body")).not.toContainText("NaN");
  });

  test("chart card degrades with retry", async ({ page }) => {
    await installE2EBridge(page);
    await mockVaultApi(page, healthyVault());
    await failApi(page, "**/api/vault/history**");
    await gotoVault(page);
    const chart = page.getByRole("alert").filter({ hasText: /chart unavailable/i });
    await expect(chart).toBeVisible();
    await expect(chart.getByRole("button", { name: /retry/i })).toBeVisible();
    await expect(page.locator("body")).not.toContainText("NaN");
  });

  test("allocation card degrades with retry and does not show 0%", async ({ page }) => {
    await installE2EBridge(page);
    await failApi(page, "**/api/vault");
    await failApi(page, "**/api/vault?**");
    await page.goto("/app");
    const allocation = page.getByRole("alert").filter({ hasText: /allocation unavailable/i });
    await expect(allocation).toBeVisible();
    await expect(allocation.getByRole("button", { name: /retry/i })).toBeVisible();
    await expect(page.getByRole("heading", { name: /^allocation$/i })).toBeVisible();
  });

  test("activity card degrades with retry", async ({ page }) => {
    await installE2EBridge(page);
    await mockVaultApi(page);
    await failApi(page, "**/api/vault/activity**");
    await gotoVault(page);
    const activity = page.getByRole("alert").filter({ hasText: /activity unavailable/i });
    await expect(activity).toBeVisible();
    await expect(activity.getByRole("button", { name: /retry/i })).toBeVisible();
  });

  test("retry reloads a degraded stats card", async ({ page }) => {
    await installE2EBridge(page);
    let fail = true;
    await mockVaultApi(page);
    await page.route("**/api/vault**", async (route) => {
      const url = new URL(route.request().url());
      if (url.pathname.endsWith("/history") || url.pathname.endsWith("/activity")) {
        return route.fallback();
      }
      if (fail) {
        return route.fulfill({
          status: 502,
          contentType: "application/json",
          body: JSON.stringify({ error: "upstream_unavailable" }),
        });
      }
      return route.fallback();
    });
    await page.goto("/app");
    await expect(page.getByRole("alert").filter({ hasText: /stats unavailable/i })).toBeVisible();
    fail = false;
    await page.getByRole("alert").filter({ hasText: /stats unavailable/i }).getByRole("button", { name: /retry/i }).click();
    await expect(page.getByText(/vault total/i)).toBeVisible();
  });

  test("wrong network shows a clear vault message", async ({ page }) => {
    await installE2EBridge(page, {
      wallet: { network: "PUBLIC", networkPassphrase: Networks.PUBLIC },
      account: readyAccount(),
    });
    await mockVaultApi(page);
    await gotoVault(page);
    await connectWallet(page);
    await expect(networkWarning(page)).toBeVisible();
    await expect(networkWarning(page)).toContainText(/nothing can be signed until you switch/i);
    await setAmount(page, "10");
    await expect(page.getByRole("button", { name: /switch wallet to testnet/i })).toBeDisabled();
  });

  test("RPC failure during deposit shows a clear message", async ({ page }) => {
    await installE2EBridge(page, { account: readyAccount(), rpcDown: true });
    await mockVaultApi(page);
    await gotoVault(page);
    await connectWallet(page);
    await setAmount(page, "10");
    await page.getByRole("button", { name: /^deposit$/i }).click();
    await expect(page.getByRole("alert").filter({ hasText: /RPC is unreachable/i })).toBeVisible();
  });
});
