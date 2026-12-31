import { createTwoPersonSpace } from "./helpers/settings";
import { expectPaintedEffect } from "./helpers/uiPickers";
import { test, expect } from "@playwright/test";
import { openPrototypeTab } from "./helpers/v3JourneyPrototype";

test("触感偏好仅本机生效，关闭和主题切换保持安静", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "vibrate", {
      value: (p: unknown) => {
        (window as any).pulses.push(p);
        return true;
      }
    });
    (window as any).pulses = [];
  });
  await page.goto("/");
  await openPrototypeTab(page, "设置");
  await page.getByRole("button", { name: /触感反馈/ }).click({ timeout: 3000 });
  const panel = page.getByRole("dialog", { name: "触感反馈" });
  await expect(panel.getByRole("button", { name: "流沙", exact: true })).toBeVisible();
  await panel.getByRole("button", { name: "明显" }).click();
  await page.waitForTimeout(100);
  await panel.getByRole("button", { name: "成就", exact: true }).click();
  expect(await page.evaluate(() => (window as any).pulses.at(-1))).toEqual([30, 65, 75, 85, 30, 110, 180]);
  await panel.getByRole("switch", { name: "开启触感反馈" }).click();
  await page.reload();
  await openPrototypeTab(page, "设置");
  await page.getByRole("button", { name: /触感反馈/ }).click();
  await expect(panel.getByRole("switch", { name: "开启触感反馈" })).toHaveAttribute("aria-checked", "false");
  expect(await page.evaluate(() => (window as any).pulses)).toEqual([]);
});

test("转筒独立循环、记住月末、取消不提交", async ({ page }) => {
  await page.goto("/");
  await openPrototypeTab(page, "设置");
  await createTwoPersonSpace(page, "日期验证", "小叶");
  await openPrototypeTab(page, "记录");
  await page.getByRole("button", { name: "添一条" }).click();
  const trigger = page.getByRole("button", { name: "安静提醒日期" });
  const original = await trigger.innerText();
  await trigger.click();
  const year = page.getByRole("spinbutton", { name: "年", exact: true });
  await year.press("Home", { timeout: 2500 });
  await year.pressSequentially("2028");
  const month = page.getByRole("spinbutton", { name: "月", exact: true });
  const day = page.getByRole("spinbutton", { name: "日", exact: true });
  await month.press("Home");
  await day.press("End");
  await month.press("ArrowDown");
  await expect(day).toHaveAttribute("aria-valuenow", "29");
  await page.setViewportSize({ width: 320, height: 640 });
  expect(await year.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await month.press("ArrowDown");
  await expect(day).toHaveAttribute("aria-valuenow", "31");
  await day.press("ArrowDown");
  await expect(day).toHaveAttribute("aria-valuenow", "1");
  await expect(month).toHaveAttribute("aria-valuenow", "3");
  await expect(page.locator(".date-picker-modal button")).toHaveCount(0);
  await page.touchscreen.tap(20, 30);
  await expect(trigger).toHaveText(original);
});

test("五种融景切换无触感，减少动效跳过粒子", async ({ page }) => {
  await page.addInitScript(() => {
    (window as any).pulses = [];
    Object.defineProperty(navigator, "vibrate", {
      value: (v: unknown) => {
        (window as any).pulses.push(v);
        return true;
      }
    });
  });
  await page.goto("/");
  await openPrototypeTab(page, "设置");
  for (const [name, id] of [
    ["玫瑰夜雾", "rose"],
    ["樱雾奶茶", "sakura"],
    ["鼠尾草茶", "sage"],
    ["海盐静夜", "night"],
    ["暖米陶土", "warm"]
  ]) {
    await page.getByRole("button", { name: /^界面主题/ }).click();
    await page.evaluate(() => {
      (window as any).pulses = [];
    });
    await Promise.all([
      expectPaintedEffect(page, id),
      page.getByRole("option", { name: new RegExp(name) }).click()
    ]);
    await expect.poll(() => page.evaluate(() => document.documentElement.dataset.theme ?? "warm")).toBe(id);
    await expect(page.locator("canvas[data-effect]")).toHaveCount(0);
    expect(await page.evaluate(() => (window as any).pulses)).toEqual([]);
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByRole("button", { name: /^界面主题/ }).click();
  await page.getByRole("option", { name: /玫瑰夜雾/ }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "rose");
  await expect(page.locator("canvas[data-effect]")).toHaveCount(0);
});

test("触屏滚动月份经过刻度才有反馈，轻点中心确认", async ({ page }) => {
  await page.addInitScript(() => {
    (window as any).pulses = [];
    Object.defineProperty(navigator, "vibrate", {
      value: (v: unknown) => {
        (window as any).pulses.push(v);
        return true;
      }
    });
  });
  await page.goto("/");
  await openPrototypeTab(page, "设置");
  await createTwoPersonSpace(page, "触屏验证", "小叶");
  await openPrototypeTab(page, "记录");
  await page.getByRole("button", { name: "添一条" }).click();
  await page.getByRole("button", { name: "安静提醒日期" }).click();
  const month = page.getByRole("spinbutton", { name: "月", exact: true });
  await month.press("End");
  await page.waitForTimeout(350);
  const box = (await month.boundingBox())!;
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  await page.evaluate(() => {
    (window as any).pulses = [];
  });
  const session = await page.context().newCDPSession(page);
  await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
  await session.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [{ x, y: y - box.height / 5 }]
  });
  await page.waitForTimeout(150);
  await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await session.detach();
  await expect(month).toHaveAttribute("aria-valuenow", "1");
  await expect.poll(() => page.evaluate(() => (window as any).pulses)).toEqual([13, 22]);
  await page.touchscreen.tap(x, y);
  await expect(month).toHaveCount(0);
});
