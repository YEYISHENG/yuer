import { test, expect } from "@playwright/test";
import { openPrototypeTab } from "./helpers/v3JourneyPrototype";

const themes = ["warm", "rose", "night", "sage", "sakura"];
for (const start of themes) {
  test(`主题浸染从 ${start} 切换至其余四种配色`, async ({ page }) => {
    await page.addInitScript(
      (theme) => localStorage.setItem("yuer:ui-theme", theme),
      start,
    );
    for (const target of themes.filter((theme) => theme !== start)) {
      await page.goto("/");
      await openPrototypeTab(page, "设置");
      await page.getByRole("button", { name: /^界面主题/ }).click();
      const swatch = page.locator(
        `[role=option] [data-theme-swatch="${target}"]`,
      );
      await expect(swatch).toBeVisible();
      await swatch.click();
      const layer = page.locator(`canvas[data-effect="${target}"]`);
      await expect(layer).toBeAttached({ timeout: 1800 });
      await expect
        .poll(
          () =>
            page.evaluate(() =>
              getComputedStyle(
                document.documentElement,
                "::view-transition-new(root)",
              ).maskImage.startsWith("url("),
            ),
          { timeout: 1200 },
        )
        .toBe(true);
      await expect(layer).toHaveCount(0);
      expect(
        await page.evaluate(() => localStorage.getItem("yuer:ui-theme")),
      ).toBe(target);
      await expect(page.getByRole("dialog")).toHaveCount(0);
    }
  });
}
test("缺少视图转场接口时仍能换色并清理画布", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(document, "startViewTransition", {
      value: undefined,
    }),
  );
  await page.goto("/");
  await openPrototypeTab(page, "设置");
  await page.getByRole("button", { name: /^界面主题/ }).click();
  await page.getByRole("option", { name: /海盐静夜/ }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "night");
  await expect(page.locator("canvas[data-effect]")).toHaveCount(0);
});
