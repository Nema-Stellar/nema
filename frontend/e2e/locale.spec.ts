import { expect, test } from "@playwright/test";
import { mockVaultApi } from "./fixtures/mockApi";
import { installE2EBridge } from "./fixtures/mockWallet";

test.describe("language", () => {
  test("the switcher translates the page, sets lang and survives a reload", async ({ page }) => {
    await page.goto("/transparency");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByRole("heading", { level: 1, name: "Transparency" })).toBeVisible();

    await page.getByRole("button", { name: "Türkçe" }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", "tr");
    await expect(page.getByRole("heading", { level: 1, name: "Şeffaflık" })).toBeVisible();
    await expect(page).toHaveTitle("Şeffaflık · Nema");

    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", "tr");
    await page.getByRole("button", { name: "English" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Transparency" })).toBeVisible();
  });
});

test.describe("Turkish browser", () => {
  test.use({ locale: "tr-TR" });

  test("gets Turkish on the first visit, on the landing page, the vault and a missing page", async ({ page }) => {
    await installE2EBridge(page);
    await mockVaultApi(page);
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "tr");
    await expect(page.getByText("Stellar'daki ilk USDT0 getiri kasası")).toBeVisible();
    await page.goto("/app");
    await expect(page.getByRole("tab", { name: "Yatır" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "Çek" })).toBeVisible();
    await page.goto("/no-such-page");
    await expect(page.getByRole("heading", { level: 1, name: "Bulunamadı" })).toBeVisible();
  });
});
