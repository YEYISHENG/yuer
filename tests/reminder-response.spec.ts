import { test, expect } from "@playwright/test";
import { createTwoPersonSpace } from "./helpers/settings";
import { openPrototypeTab } from "./helpers/v3JourneyPrototype";

test("文字沙化从两侧笔画原位开始，空白处没有中心爆点", async ({ page }) => {
  await page.goto("/");
  const counts = await page.evaluate(async () => {
    const path = "/src/ui/effects.ts";
    const { prepareSand } = await import(path);
    const row = document.createElement("article");
    row.style.cssText = "position:fixed;left:20px;top:100px;width:340px;height:60px;display:flex;align-items:center;justify-content:space-between;font-size:20px";
    row.innerHTML = "<span>散步</span><span>收起</span>";
    document.body.append(row);
    const cancel = prepareSand(row)();
    row.remove();
    const canvas = document.querySelector<HTMLCanvasElement>('canvas[data-effect="sand"]')!;
    const scale = canvas.width / innerWidth;
    const samples = [20, 160, 310].map(x => {
      const data = canvas.getContext("2d")!.getImageData(x * scale, 112 * scale, 50 * scale, 36 * scale).data;
      return data.filter((v, i) => i % 4 === 3 && v > 0).length;
    });
    cancel();
    return samples;
  });
  expect(counts[0]).toBeGreaterThan(40);
  expect(counts[1]).toBe(0);
  expect(counts[2]).toBeGreaterThan(40);
});

test("流沙碰撞微光只沿底栏落点短暂出现", async ({ page }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const path = "/src/ui/sand.ts";
    const { impactLight } = await import(path);
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d")!;
    const alpha = (x: number, y: number) => ctx.getImageData(x, y, 1, 1).data[3];
    impactLight(ctx, 40, 20, 30, "#fff");
    const first = alpha(40, 20);
    impactLight(ctx, 40, 20, 30, "#fff");
    const second = alpha(40, 20);
    impactLight(ctx, 80, 20, 260, "#fff");
    return [first, second, alpha(50, 20), alpha(40, 26), alpha(80, 20)];
  });
  expect(result[0]).toBeGreaterThan(0);
  expect(result[1]).toBeGreaterThan(result[0]);
  expect(result.slice(2)).toEqual([0, 0, 0]);
});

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
