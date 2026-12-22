import { expect, test } from "@playwright/test";

test.describe("theme", () => {
  test("follows the system preference and persists a manual choice", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

    const toggle = page.getByRole("button", { name: /colour theme/i });
    await expect(toggle).toHaveText(/theme: auto/i);

    await toggle.click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await expect(toggle).toHaveText(/theme: light/i);

    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await expect(page.getByRole("button", { name: /colour theme/i })).toHaveText(/theme: light/i);

    await page.getByRole("button", { name: /colour theme/i }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  });

  test("landing, vault and transparency stay readable in the dark theme", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("nema.theme", "dark"));
    for (const path of ["/", "/app", "/transparency"]) {
      await page.goto(path);
      await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
      const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
      expect(bg).toBe("rgb(11, 30, 74)");
    }
  });
});
