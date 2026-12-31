import { test, expect } from "@playwright/test";
import { createTwoPersonSpace } from "./helpers/settings";
import { openPrototypeTab } from "./helpers/v3JourneyPrototype";

test("慢网提醒先呈现，失败可恢复，收起时白沙落到底栏", async ({ page }) => {
  await page.goto("/");
  await openPrototypeTab(page, "设置");
  await createTwoPersonSpace(page, "慢网验证", "小叶");
  await openPrototypeTab(page, "记录");
  const panel = page.getByLabel("安静提醒", { exact: true });
  const add = panel.getByText("添一条");
  await add.click();
  const title = page.getByLabel("安静提醒标题");
  await title.fill("去散步");
  await page.getByLabel("安静提醒日期").click();
  await page.getByRole("spinbutton", { name: "月", exact: true }).click();
  const save = page.getByText("保存安静提醒");
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  await page.route(
    "**/reminders",
    async (route) => {
      await gate;
      await route.fulfill({ status: 409, json: { message: "保存冲突" } });
    },
    { times: 1 }
  );
  await save.click();
  await expect(panel).toContainText("去散步", { timeout: 800 });
  await expect(add).toBeEnabled();
  await add.click();
  await title.fill("下一条");
  release();
  await page.getByRole("button", { name: "关闭新建安静提醒" }).click();
  await panel.getByText("恢复编辑").click();
  await expect(title).toHaveValue("去散步");
  await expect(panel).toContainText("下一条");
  await save.click();
  const dismiss = panel.getByRole("button", { name: "收起", exact: true });
  await expect(dismiss).toBeEnabled();
  const hold = new Promise<void>((r) => (release = r));
  await page.route(
    "**/reminders/*",
    async (route) => {
      await hold;
      await route.fulfill({ status: 409, json: { message: "收起冲突" } });
    },
    { times: 1 }
  );
  await dismiss.click();
  await expect(panel).not.toContainText("去散步", { timeout: 500 });
  await expect(add).toBeEnabled();
  await page.waitForFunction(
    () => {
      const dock = document.querySelector("nav.view-tabs")!.getBoundingClientRect();
      const c = document.querySelector<HTMLCanvasElement>('canvas[data-effect="sand"]');
      if (!c) return false;
      const scale = c.height / innerHeight;
      const pixels = c
        .getContext("2d")!
        .getImageData(dock.left * scale, dock.top * scale, dock.width * scale, 8).data;
      return pixels.some((v) => v > 0);
    },
    null,
    { timeout: 1800 }
  );
  release();
  await expect(panel).toContainText("去散步");
  await expect(page.getByText(/收起冲突/)).toBeVisible();
  await dismiss.click();
  await expect(panel).not.toContainText("去散步");
});
