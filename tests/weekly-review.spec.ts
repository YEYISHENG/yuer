import { expect, test } from "@playwright/test";
import { joinTwoPersonSpace } from "./helpers/settings";
import { openPrototypeTab } from "./helpers/v3JourneyPrototype";

test("记录空周只给一次提示，窄屏保留写记录与摘要操作", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.clock.setFixedTime(new Date("2026-12-28T12:00:00Z"));
  await page.goto("/");
  await openPrototypeTab(page, "记录");
  await expect(page.getByRole("heading", { level: 1, name: "记录" })).toHaveCSS("font-size", "28px");
  const review = page.getByRole("region", { name: "本周值得回看" });
  await expect(review.getByRole("heading", { level: 3 })).toHaveCount(0);
  await expect(review.getByText("近七天还没有新动态。")).toBeVisible();
  const chart = review.getByRole("region", { name: "本周共享记录" });
  await expect(chart).toContainText("12月28日 – 1月3日");
  await expect(chart.getByRole("listitem")).toHaveCount(7);
  await expect(chart).toContainText("今天，0 条共享记录");
  await expect(chart).toContainText("12月29日，未到");
  await page.getByRole("button", { name: "生成本周摘要" }).click();
  await expect(page.getByRole("status")).toContainText("已根据当前记录");
  await page.addStyleTag({ content: ":root { font-size: 125% }" });
  await expect(page.getByRole("button", { name: "写记录" })).toBeInViewport();
  expect(await page.locator(".phone-content").evaluate(el => el.scrollWidth - el.clientWidth)).toBe(0);
  await page.getByRole("button", { name: "写记录" }).click();
  await expect(page.getByRole("button", { name: "发布共享记录" })).toBeVisible();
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
  const review = page.getByRole("region", { name: "本周值得回看" });
  await expect(review.getByRole("region", { name: "本周共享记录" })).toContainText("本周共 3 条");
  await expect(review).toContainText("近七天");
  const history = page.locator("header").getByRole("button", { name: "全部记录" });
  await expect(history).toBeInViewport({ ratio: 1 });
  await expect(history).toHaveAccessibleDescription("共 4 条共享记录");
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
  const review = page.getByRole("region", { name: "本周值得回看" });
  await expect(review.getByRole("heading", { level: 3 })).toHaveText([
    "新增共享记录", "新确认的记忆卡片", "提案状态变化", "TA 提到的线索", "可以继续聊的小话题"
  ]);
  await expect(review).toContainText("爬山计划");
  await expect(review).toContainText("登山");
  await expect(review).not.toContainText("秘密礼物");
});
