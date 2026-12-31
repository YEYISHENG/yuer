import { expect, test } from "@playwright/test";
import { joinTwoPersonSpace } from "./helpers/settings";
import { openPrototypeTab } from "./helpers/v3JourneyPrototype";

test("记录空周只给一次提示，窄屏保留归档与摘要操作", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.clock.setFixedTime(new Date("2026-12-28T12:00:00Z"));
  await page.goto("/");
  await openPrototypeTab(page, "记录");
  await expect(page.getByRole("heading", { level: 1, name: "记录" })).toHaveCSS("font-size", "28px");
  await expect(page.getByRole("button", { name: "写记录" })).toHaveCount(0);
  const chart = page.getByRole("region", { name: "本周共享记录" });
  await expect(chart).toBeInViewport();
  await expect(page.getByRole("group", {name: "回看节奏"})).toHaveCount(0);
  await expect(chart).toContainText("12月28日 – 1月3日");
  await expect(chart.getByRole("listitem")).toHaveCount(7);
  await expect(chart).toContainText("今天，0 条共享记录");
  await expect(chart).toContainText("12月29日，未到");
  await page.getByRole("button", { name: "本周摘要" }).click();
  const review = page.getByRole("dialog", { name: "本周摘要" });
  await expect.poll(() => page.locator(".diary-page").evaluate(node =>
    new DOMMatrix(getComputedStyle(node).transform).a)).toBeCloseTo(0.955, 3);
  await expect(review.getByRole("heading", { level: 3 })).toHaveCount(0);
  await expect(review.getByText("近七天还没有新动态。")).toBeVisible();
  await page.getByRole("button", { name: "生成本周摘要" }).click();
  await expect(review.getByText("近七天还没有新动态。")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.addStyleTag({ content: ":root { font-size: 125% }" });

  expect(await page.locator(".phone-content").evaluate(el => el.scrollWidth - el.clientWidth)).toBe(0);
  await expect(page.locator(".summary-title-row button")).toHaveText([/全部记录/, "本周摘要"]);
  await expect(page.locator(".summary-card").getByRole("button",{name:"全部记录"})).toBeInViewport();
});

test("本周图表按自然周计数，近七天摘要保留上周末的记录", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.clock.setFixedTime(new Date("2026-12-28T12:00:00Z"));
  await page.addInitScript(() => {
    const records = ["周日的电影", "周一的早茶", "一起买花", "挑选相框"].map((content, index) => ({
      id: String(index), content, author: "me", memoryCardIds: [], mediaAssetIds: [],
      createdAt: index ? "2026-12-28T10:00:00Z" : "2026-12-27T10:00:00Z"
    }));
    localStorage.setItem("shared-memory-space:v1", JSON.stringify({ records }));
  });
  await page.goto("/");
  await openPrototypeTab(page, "记录");
  const history = page.locator(".summary-title-row").getByRole("button", { name: "全部记录" });
  await expect(history).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("region", { name: "本周共享记录" })).toContainText("本周共 3 条");

  await expect(history).toHaveAccessibleDescription("共 4 条共享记录");
  await page.getByRole("button", { name: "本周摘要" }).click();
  const review = page.getByRole("dialog", { name: "本周摘要" });
  await expect(review).toContainText("近七天");
  const showAll = review.getByRole("button", { name: "查看全部 4 条" });
  await expect(review).not.toContainText("周日的电影");
  await showAll.click();
  await expect(review).toContainText("周日的电影");
  await review.getByRole("button", { name: "收起" }).click();
  await expect(showAll).toHaveAttribute("aria-expanded", "false");
  await expect(review).toContainText("一起买花");
  await expect(review.getByRole("heading", { name: "提案状态变化" })).toHaveCount(0);
});

test("双人摘要生成失败后可重试，空摘要不展示占位话题", async ({ page, browser }) => {
  const partner = await joinTwoPersonSpace(page, browser, "周回顾");
  try {
    await openPrototypeTab(page, "记录");
    await page.route("**/api/v2/spaces/*/summary", route => route.abort(), { times: 1 });
    await page.getByRole("button", { name: "本周摘要" }).click();
    const generate = page.getByRole("button", { name: "生成本周摘要" });
    await generate.click();
    await expect(page.getByRole("alert")).toBeVisible();
    await expect(page.getByText(/已根据当前记录/)).toHaveCount(0);
    await generate.click();
    await expect(page.getByText("近七天还没有新动态。")).toBeVisible();
    await expect(page.getByRole("alert")).toHaveCount(0);
  } finally {
    await partner.context().close();
  }
});

test("记录摘要保留五类内容，私密记忆按成员隔离", async ({ page }) => {
  await page.addInitScript(() => {
    const now = new Date().toISOString();
    const memory = { id: "1", createdAt: now, updatedAt: now, content: "周末想去爬山", tags: ["计划"] };
    localStorage.setItem("shared-memory-space:v1", JSON.stringify({
      records: [{ id: "1", author: "partner", createdAt: now, content: "想去山顶看日出", mediaAssetIds: [], memoryCardIds: [] }],
      memories: [
        { ...memory, visibility: "shared", title: "爬山计划" },
        { ...memory, id: "2", visibility: "private", owner: "partner", title: "秘密礼物" }
      ],
      proposals: [{ id: "1", kind: "main", title: "登山", note: "", status: "completed", statusChangedAt: now }]
    }));
  });
  await page.goto("/");
  await openPrototypeTab(page, "记录");
  await page.getByRole("button", { name: "本周摘要" }).click();
  const review = page.getByRole("dialog", { name: "本周摘要" });
  await expect(review.getByRole("heading", { level: 3 })).toHaveText([
    "新增共享记录", "新确认的记忆卡片", "提案状态变化", "TA 提到的线索", "可以继续聊的小话题"
  ]);
  await expect(review).toContainText("爬山计划");
  await expect(review).toContainText("登山");
  await expect(review).not.toContainText("秘密礼物");
});

test("手账首页保留往年同日，正文常驻想法，归档搜索留在记录页，发布集中在想法页", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.clock.setFixedTime(new Date(2026, 11, 28, 12));
  await page.addInitScript(() => {
    const records = ["今天买了花", "一起去看海", "雨天"].map((content, i) => ({
      id: String(i), author: "me", content, memoryCardIds: [], mediaAssetIds: [],
      createdAt: new Date(2026 - i, 11, i === 2 ? 27 : 28, 10).toISOString()
    }));
    localStorage.setItem("shared-memory-space:v1", JSON.stringify({ records }));
  });
  await page.goto("/");
  await expect(page.locator(".record-card")).toHaveCount(0);
  await openPrototypeTab(page, "想法");
  await expect(page.locator(".record-card").first()).toContainText("今天买了花");
  await openPrototypeTab(page, "记录");
  await page.getByRole("button", { name: /去年的今天.*一起去看海/ }).click();
  await page.getByRole("button", { name: "返回记录" }).click();
  await page.getByRole("button", { name: "全部记录" }).click();
  await page.getByLabel("搜索共享记录").fill("雨天");
  await expect(page.locator(".record-card")).toHaveCount(1);
  await page.locator(".record-card").click();
  await page.getByRole("button", { name: "返回记录" }).click();
  await expect(page.getByLabel("搜索共享记录")).toHaveValue("雨天");
  await openPrototypeTab(page, "想法");
  await page.getByRole("button", { name: "发布想法" }).click();
  await page.getByLabel("记录内容", { exact: true }).fill("今天有星星");
  const publish = page.getByRole("button", { name: "发布", exact: true });
  await expect(publish).toBeInViewport({ ratio: 1 });
  await publish.click();
  await expect(page.locator('[aria-current="page"]')).toHaveText("想法");
  await openPrototypeTab(page, "想法");
  await expect(page.locator(".record-card").first()).toContainText("今天有星星");
});

test("双人空间不展示虚拟定位，记忆编辑时误触遮罩保留文字", async ({ page, browser }) => {
  const partner = await joinTwoPersonSpace(page, browser, "一起出发");
  try {
    await openPrototypeTab(page, "足迹");
    await expect(page.getByLabel("足迹猫咪头像选择")).toBeVisible();
    await expect(page.locator(".footprint-map .cat-marker")).toHaveCount(0);
    await openPrototypeTab(page, "记忆");
    await page.getByRole("button", { name: "新建记忆" }).click();
    const input = page.getByRole("textbox", { name: "内容", exact: true });
    await input.fill("第一封手写信");
    await page.locator(".app-modal-backdrop").click({ position: { x: 3, y: 3 } });
    await expect(page.getByRole("button", { name: "继续编辑" })).toBeVisible();
    await page.getByRole("button", { name: "继续编辑" }).click();
    await expect(page.getByRole("dialog", { name: "放弃这次编辑？" })).toHaveCount(0);
    await expect(input).toHaveValue("第一封手写信");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "放弃修改" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  } finally { await partner.context().close(); }
});

test("空间读取中断不展示空数据，自动与手动重试成功后清除提示", async ({ page, browser }) => {
  const partner = await joinTwoPersonSpace(page, browser, "加载恢复");
  try {
    await openPrototypeTab(page, "记录");
    await openPrototypeTab(page, "想法");
  await page.getByRole("button", { name: "发布想法" }).click();
    await page.getByLabel("记录内容", { exact: true }).fill("周末看海");
    await page.getByRole("button", { name: "发布", exact: true }).click();
    await openPrototypeTab(page, "想法");
    await expect(page.locator(".record-card")).toContainText("周末看海");
    await openPrototypeTab(page, "设置");
    let attempts = 0;
    let broken = true;
    await page.route("**/api/v2/spaces/*/content", route => {
      attempts++;
      return broken ? route.fulfill({ status: 200, contentType: "application/json", body: attempts === 1 ? "null" : '{"content":' }) : route.continue();
    });
    await page.reload();
    await openPrototypeTab(page, "记录");
    await expect(page.getByText("正在加载我们的空间…")).toBeVisible();
    await expect(page.getByLabel("全部记录")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "重新加载" })).toBeVisible();
    expect(attempts).toBeGreaterThan(1);
    await openPrototypeTab(page, "想法");
    await expect(page.locator("body")).not.toContainText("Cannot read");
    await expect(page.getByText(/还没有共享记录/)).toHaveCount(0);
    broken = false;
    await page.getByRole("button", { name: "重新加载" }).click();
    await expect(page.locator(".record-card")).toContainText("周末看海");
    await openPrototypeTab(page, "记录");
    await expect(page.getByRole("alert")).toHaveCount(0);
    broken = true;
    await page.evaluate(() => window.dispatchEvent(new Event("online")));
    await expect(page.getByText(/正在显示上次/)).toBeVisible();
    await expect(page.getByLabel("本周共享记录")).toContainText("本周共 1 条");
    broken = false;
    await page.evaluate(() => window.dispatchEvent(new Event("online")));
    await expect(page.getByText(/正在显示上次/)).toHaveCount(0);
  } finally { await partner.context().close(); }
});
