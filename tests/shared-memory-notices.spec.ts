import { expect, test } from "@playwright/test";
import { joinTwoPersonSpace } from "./helpers/settings";
import { openPrototypeTab } from "./helpers/v3JourneyPrototype";

test("纪念日从分类进入，打开一张共享记忆只消除它自己的提示", async ({ page, browser }) => {
  const partner = await joinTwoPersonSpace(page, browser, "纪念日验收");
  try {
    const { spaceId, token } = await page.evaluate(() => JSON.parse(localStorage.getItem("shared-memory-space:v2-session")!));
    for (const title of ["初见", "交往", "一起旅行"]) {
      const response = await page.request.post(`/api/v2/spaces/${spaceId}/memories`, {
        headers: { Authorization: "Bearer " + token },
        data: { visibility: "shared", sheetId: "anniversaries", title, content: "值得纪念的日子" }
      });
      expect(response.ok()).toBeTruthy();
    }
    for (const [sheetId, title] of [["plans", "要吃干炒牛河"], ["insideJokes", "干炒牛河的梗"]] as const) {
      const response = await page.request.post(`/api/v2/spaces/${spaceId}/memories`, {
        headers: { Authorization: "Bearer " + token },
        data: { visibility: "shared", sheetId, title, content: "一起记住" }
      });
      expect(response.ok()).toBeTruthy();
    }
    await partner.reload();
    await openPrototypeTab(partner, "记忆");
    await expect(partner.getByText(/分享了一张记忆卡片/)).toHaveCount(0);
    await expect(partner.getByRole("button", { name: /全部纪念日/ })).toHaveCount(0);
    const tab = partner.getByRole("button", { name: "纪念日", exact: true });
    await expect(tab).toHaveAttribute("data-fresh", "true");
    // 分类未读提示不绘制方框底色或内描边
    await expect(tab).toHaveCSS("box-shadow", "none");
    await expect(tab).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");

    // 计划列表行的未读微光珠点独立位于箭头左侧，不与箭头重叠，且按钮无硬框
    const plansTab = partner.getByRole("button", { name: "计划", exact: true });
    await expect(plansTab).toHaveAttribute("data-fresh", "true");
    await plansTab.click();
    const freshPlanRow = partner.locator(".journal-row-open[data-fresh=true]").first();
    await expect(freshPlanRow).toHaveCSS("box-shadow", "none");
    const dotBox = await freshPlanRow.locator(".journal-fresh-dot").boundingBox();
    const chevBox = await freshPlanRow.locator(".journal-row-chevron").boundingBox();
    expect(dotBox && chevBox && dotBox.x + dotBox.width <= chevBox.x + 1).toBeTruthy();

    await tab.click();
    const fresh = partner.locator(".journal-calendars [data-fresh=true]");
    await expect(fresh).toHaveCount(3);
    const id = await fresh.first().getAttribute("data-memory-id");
    const dismissed = partner.waitForResponse(r => r.url().includes("/shared-card-notices/") && r.url().endsWith("/dismiss"));
    await fresh.first().click();
    expect((await dismissed).ok()).toBeTruthy();
    await partner.reload();
    await openPrototypeTab(partner, "记忆");
    await tab.click();
    await expect(fresh).toHaveCount(2);
    await expect(partner.locator(`[data-memory-id="${id}"]`)).toHaveAttribute("data-fresh", "false");
  } finally {
    await partner.context().close();
  }
});

test("今日灵感画廊使用珍珠票卡排版且不含占位山峰图形", async ({ page }) => {
  await page.route("**/api/today-inspirations/generate", async (route) => {
    await route.fulfill({
      json: {
        provider: { engine: "ai", status: "ready", message: "已生成灵感" },
        seeds: [
          {
            title: "查找附近供应干炒牛河的餐馆",
            content: "时间待定 · 约 15 分钟 · 待商量",
            reason: "来自「要吃干炒牛河」",
            kindHint: "main",
            tags: ["计划推进"],
            source: "ai",
            travelMinutes: 15
          },
          {
            title: "朝阳大悦城暖冬吉市逛一圈",
            content: "午后散步加室内热饮",
            reason: "周末同城活动",
            kindHint: "side",
            tags: ["周末出行"],
            source: "ai"
          },
          {
            title: "苹果园枢纽逛花市看演出",
            content: "买束鲜花顺路听现场",
            reason: "轻松彩蛋",
            kindHint: "dlc",
            tags: ["小彩蛋"],
            source: "ai"
          }
        ]
      }
    });
  });
  await page.goto("/");
  await openPrototypeTab(page, "想法");
  await page.getByRole("button", { name: "今日灵感", exact: true }).click();
  const panel = page.getByLabel("今日灵感候选列表");
  await panel.getByLabel("搜索城市").fill("北京");
  await panel.getByRole("button", { name: "找周末灵感" }).click();
  const posters = panel.locator(".gallery-poster");
  await expect(posters).toHaveCount(3);
  await expect(panel.locator(".gallery-poster svg")).toHaveCount(0);
  const active = panel.locator(".gallery-poster[aria-pressed=true]");
  await expect(active.locator(".gallery-poster-title")).toHaveText("查找附近供应干炒牛河的餐馆");
  await expect(active.locator(".gallery-poster-kind")).toHaveText("主线");
  await expect(panel.locator(".gallery-dots > span")).toHaveCount(3);
});
