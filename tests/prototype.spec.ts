import { uiThemeIds } from "../src/components/ThemeService";
import { baiduMarkers, installBaiduFixture } from "./helpers/baiduMapFixture";
import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { strFromU8, strToU8, zipSync, unzipSync } from "fflate";
import { downloadPersonalBackup, joinTwoPersonSpace, openSettingsDialog, refreshTwoPersonSpace } from "./helpers/settings";
import { expectPaintedEffect, pickScore, pickDate, pickOption, pickTime, respondConfirm } from "./helpers/uiPickers";
import {
  acceptTodayInspirationAsProposal,
  dismissTodayInspiration,
  expectTodayInspirationCandidateCount,
  footprintDetail,
  openPrototypeTab,
  saveTodayInspirationAsMemory,
  todayInspirationPanel
} from "./helpers/v3JourneyPrototype";

async function openAppTab(page: import("@playwright/test").Page, name: "记录" | "想法" | "记忆" | "足迹" | "设置") {
  await page.getByLabel("空间视图").getByRole("button", { name }).click();
}

function memoryScope(page: Page, scope: "共享" | "私密") {
  return page.getByRole("group", { name: "记忆可见范围" }).getByRole("button", { name: scope, exact: true });
}

async function createShortMemory(page: Page, title: string, content: string, scope: "共享" | "私密") {
  await page.getByRole("button", { name: "新建记忆" }).click();
  const form = page.getByRole("dialog", { name: "新建记忆" });
  await form.getByRole("group", { name: "可见范围" }).getByRole("button", { name: new RegExp(scope) }).click();
  await form.getByLabel("内容", { exact: true }).fill(content);
  await form.getByLabel("小标题").fill(title);
  await form.getByRole("button", { name: "保存", exact: true }).click();
  await expect(form).toHaveCount(0);
}

async function openIdeaComposer(page: import("@playwright/test").Page) {
  await openAppTab(page, "想法");
  await page.getByRole("button", { name: "发布想法" }).click();
}

async function tasks(page: import("@playwright/test").Page) {
  const trigger = page.getByRole("group",{name:"想法工具"}).getByRole("button",{name:/主线/});
  if (await trigger.getAttribute("aria-expanded") !== "true") await trigger.click();
}

async function createMainProposal(
  page: import("@playwright/test").Page,
  title: string,
  note = "",
  kind?: "主线" | "支线" | "DLC"
) {
  await tasks(page);
  await page.getByRole("button", { name: "发布任务" }).click();
  const dialog = page.getByLabel("发布任务弹窗");
  if (kind) {
    await dialog.getByLabel("提案类型").getByRole("button", { name: kind }).click();
  }
  await dialog.getByLabel("提案标题").fill(title);
  if (note) {
    await dialog.getByLabel("提案说明").fill(note);
  }
  await dialog.getByRole("button", { name: "发布", exact: true }).click();
  await expect(dialog).toHaveCount(0);
}

test("伴侣各自加入、恢复和导出自己的数据", async ({ page, browser }) => {
  const partner = await joinTwoPersonSpace(page, browser, "双人试用空间");
  await expect(page.getByLabel("原型验证台")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "模拟 TA 加入" })).toHaveCount(0);
  await expect(page.getByLabel("V2 当前成员视角")).toHaveCount(0);

  await openAppTab(page, "记忆");
  await createShortMemory(page, "阿叶的私密卡片", "只属于阿叶", "私密");
  await expect(page.getByLabel("记忆卡片列表")).toContainText("阿叶的私密卡片");

  await page.getByRole("button", { name: "搜索记忆", exact: true }).click();
  const search = page.getByRole("searchbox", { name: "搜索记忆" });
  await search.fill("不存在的记录");
  await expect(page.getByLabel("记忆卡片列表")).not.toContainText("阿叶的私密卡片");
  await search.fill("只属于");
  await expect(page.getByLabel("记忆卡片列表")).toContainText("阿叶的私密卡片");
  await memoryScope(page, "共享").click();
  await expect(search).toHaveCount(0);
  await expect(page.getByLabel("记忆卡片列表")).not.toContainText("阿叶的私密卡片");

  await openAppTab(partner, "记忆");
  await expect(partner.getByLabel("记忆卡片列表")).not.toContainText("阿叶的私密卡片");
  await openAppTab(partner, "设置");
  const account = await openSettingsDialog(partner, "账号与设备");
  await account.getByRole("button", { name: "查看恢复码" }).click();
  const recoveryCode = await account.getByLabel("当前恢复码").inputValue();
  await account.getByRole("button", { name: "退出本设备" }).click();
  await respondConfirm(partner);
  await expect(account).toHaveCount(0);
  await openSettingsDialog(partner, "账号与设备");
  await account.getByLabel("恢复码输入").fill(recoveryCode);
  await account.getByRole("button", { name: "恢复本设备会话" }).click();
  await expect(account).toHaveCount(0);
  await expect(partner.getByLabel("双人空间")).toContainText("双人试用空间");

  const download = await downloadPersonalBackup(partner, "JSON");
  const filename = await download.path();
  if (!filename) throw new Error("个人数据下载未生成文件。");
  const exported = JSON.parse(await readFile(filename, "utf8"));
  expect(exported.scope).toBe("memberVisible");
  expect(exported.content.memories).toEqual([]);
  await partner.reload();
  await openAppTab(partner, "设置");
  await expect(partner.getByLabel("双人空间")).toContainText("双人试用空间");
  await openAppTab(partner, "足迹");
  await expect(partner.getByLabel("足迹开发工具")).toHaveCount(0);
  await partner.context().close();
});

test("足迹同一家店记两次到访，另一端从地图和列表回看", async ({ page, browser }) => {
  test.slow();
  const partner = await joinTwoPersonSpace(page, browser, "双人到访空间");
  const session = await page.evaluate(() => JSON.parse(localStorage.getItem("shared-memory-space:v2-session")!));
  const created = await page.request.post(`/api/v2/spaces/${session.spaceId}/footprint-areas`, {
    headers: { Authorization: `Bearer ${session.token}` },
    data: {
      visibility: "shared", confirmShared: true, name: "河边咖啡", category: "餐饮;咖啡厅",
      city: "杭州市", address: "杭州市西湖区河边路 1 号",
      center: { lat: 30.25, lng: 120.16 }, source: "manual"
    }
  });
  expect(created.status()).toBe(201);
  await page.reload();
  await openAppTab(page, "足迹");
  await page.getByRole("button", { name: "查看足迹详情：河边咖啡" }).click();
  const place = page.getByRole("dialog", { name: "河边咖啡", exact: true });
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p6kAAAAASUVORK5CYII=", "base64");
  for (const [date, note] of [["2026-06-20", "第一次坐窗边"], ["2026-06-27", "第二次下雨"]]) {
    await place.getByRole("button", { name: "记一次到访" }).click();
    const form = page.getByRole("dialog", { name: "记一次到访" });
    await expect(form.locator('input[type="date"], input[type="time"]')).toHaveCount(0);
    await pickDate(page, form, "到访日期", date);
    await expect(form.getByLabel("店铺链接")).toBeHidden();
    await form.getByLabel("到访备注").fill(note);
    await form.getByText("更多细节").click();
    if (date === "2026-06-20") {
      await pickTime(page, form, "到访时间", "14:20");
      await form.getByLabel("分类", { exact: true }).fill("餐饮");
      await form.getByLabel("细分", { exact: true }).fill("咖啡厅");
      await form.getByLabel("标签").fill("安静、窗边");
      await form.getByLabel("店铺链接").fill("https://example.com/coffee");
      await form.getByRole("button", { name: "想再去", exact: true }).click();
    }
    await pickScore(page,form,4.5);
    if (date === "2026-06-27") {
      await form.getByRole("button",{name:"评分",exact:true}).click();
      await page.getByRole("spinbutton", { name: "整数" }).click({ delay: 750 });
      await expect(form.getByRole("button",{name:"评分",exact:true})).toContainText("未评");
      await pickScore(page,form,5);
    }
    await form.getByLabel("人均（元）").fill(date === "2026-06-20" ? "120" : "40");
    await form.getByLabel("添加到访照片").setInputFiles({ name: `${date}.png`, mimeType: "image/png", buffer: png });
    await form.getByRole("button", { name: "保存并共享" }).click();
    await expect(form).toHaveCount(0);
    await expect(place).toContainText(note);
  }

  const extra = await page.request.post(`/api/v2/spaces/${session.spaceId}/footprint-visits`, {
    headers: { Authorization: `Bearer ${session.token}` },
    data: {
      id: crypto.randomUUID(),
      destination: { place: { placeId: "visit-library", name: "城北书店", city: "杭州市", address: "杭州市拱墅区城北路 3 号",
        category: "购物;书店", center: { lat: 30.32, lng: 120.16, coordinateSystem: "bd09" } } },
      visitedOn: "2026-06-27", content: "晚上去买书", confirmShared: true
    }
  });
  expect(extra.status()).toBe(201);

  await partner.reload();
  await openAppTab(partner, "足迹");
  const venueCard = partner.getByRole("button", { name: "查看足迹详情：河边咖啡" });
  await expect(venueCard).toHaveCount(1);
  await venueCard.click();
  const history = partner.getByRole("dialog", { name: "河边咖啡" }).getByLabel("到访历史");
  await expect(history).toContainText("第一次坐窗边");
  await expect(history).toContainText("第二次下雨");
  await expect(history.getByText("4.5 分", { exact: true })).toBeVisible();
  await expect(history.getByText("5 分", { exact: true })).toBeVisible();
  await expect(history.getByRole("img", { name: /到访照片/ })).toHaveCount(2);
  await partner.getByRole("dialog", { name: "河边咖啡" }).getByRole("button", { name: "关闭弹窗" }).click();
  await partner.getByRole("tab", { name: "到访记录" }).click();
  const review = partner.getByLabel("全部到访");
  await partner.setViewportSize({ width: 360, height: 800 });
  const tabs = review.getByLabel("到访分组");
  await tabs.scrollIntoViewIfNeeded();
  const buttons = tabs.getByRole("button");
  const points = await buttons.evaluateAll(items => items.map(item => {
    const { x, y, width, height } = item.getBoundingClientRect();
    return { x: x + width / 2, y: y + height / 2 };
  }));
  expect(new Set(points.map(point => point.y)).size).toBe(1);
  await partner.mouse.move(points[0].x, points[0].y);
  await partner.mouse.down();
  await partner.mouse.move(points[4].x, points[4].y, {steps: 8});
  await partner.mouse.up();
  await expect(buttons.nth(4)).toHaveAttribute("aria-pressed", "true");
  const touch = await partner.context().newCDPSession(partner);
  await touch.send("Input.dispatchTouchEvent", {type:"touchStart", touchPoints:[points[4]]});
  await touch.send("Input.dispatchTouchEvent", {type:"touchMove", touchPoints:[points[0]]});
  await touch.send("Input.dispatchTouchEvent", {type:"touchEnd", touchPoints:[]});
  await expect(buttons.first()).toHaveAttribute("aria-pressed", "true");
  await expect(review.getByRole("button", { name: "查看到访：河边咖啡 2026-06-27" })).toBeVisible();
  await expect(review.getByLabel("到访统计")).toContainText("2 个地点 · 3 次到访 · 平均 4.8 分", { timeout: 2500 });
  await expect(review.getByRole("region", { name: "2026年6月", exact: true })).toHaveCount(1);
  await review.getByLabel("到访排序").click();
  await partner.getByRole("dialog", { name: "选择排序方式" }).getByRole("option", { name: /人均最高/ }).click();
  await expect(review.getByRole("article").first().getByRole("button", { name: "查看到访：河边咖啡 2026-06-20" })).toBeVisible();
  await review.getByLabel("到访排序").click();
  await partner.getByRole("dialog", { name: "选择排序方式" }).getByRole("option", { name: /评分最高/ }).click();
  await expect(review.getByRole("article").first().getByRole("button", { name: "查看到访：河边咖啡 2026-06-27" })).toBeVisible();
  for (const [heading, groups] of [
    ["按区域", ["杭州市 · 西湖区", "杭州市 · 拱墅区"]],
    ["按分类", ["餐饮", "购物"]],
    ["按细分", ["咖啡厅", "书店"]],
    ["按评分", ["5 分", "4.5 分", "未评分"]]
  ] as const) {
    await review.getByRole("button", { name: heading, exact: true }).click();
    for (const group of groups) await expect(review.getByRole("region", { name: group, exact: true })).toBeVisible();
  }
  await review.getByRole("button", { name: "按出行", exact: true }).click();
  const outing = review.getByRole("region", { name: "2026年6月27日", exact: true });
  await expect(outing).toContainText("河边咖啡");
  await expect(outing).toContainText("城北书店");
  await expect(outing.getByRole("article")).toHaveCount(2);

  await outing.getByRole("button", { name: "查看到访：河边咖啡 2026-06-27" }).click();
  const partnerDetail = partner.getByLabel("到访详情");
  await partnerDetail.getByRole("button", { name: "编辑", exact: true }).click();
  const supplement = partner.getByRole("dialog", { name: "编辑到访" });
  await expect(supplement.getByRole("button", { name: /移除已保存照片/ })).toHaveCount(0);
  await supplement.getByLabel("到访备注").fill("第二次下雨，一起喝了拿铁");
  await supplement.getByLabel("添加到访照片").setInputFiles({ name: "补充.png", mimeType: "image/png", buffer: png });
  await place.getByRole("button", { name: "关闭弹窗" }).click();
  await page.getByRole("tab", { name: "到访记录" }).click();
  const ownReview = page.getByLabel("全部到访");
  const firstVisit = ownReview.getByRole("button", { name: "查看到访：河边咖啡 2026-06-20" });
  await expect(firstVisit).toBeVisible({ timeout: 2500 });
  await firstVisit.click();
  const visitDetail = page.getByLabel("到访详情");
  await expect(visitDetail).toContainText("第一次坐窗边");
  await expect(visitDetail.getByRole("img", { name: /到访照片/ })).toHaveCount(1);
  await expect(visitDetail).toContainText("14:20");
  await expect(visitDetail).toContainText("想再去");
  await expect(visitDetail.getByText("窗边", { exact: true })).toBeVisible();
  await expect(visitDetail.getByRole("link", { name: "店铺链接" })).toHaveAttribute("href", "https://example.com/coffee");
  await visitDetail.getByRole("button", { name: "编辑", exact: true }).click();
  const edit = page.getByRole("dialog", { name: "编辑到访" });
  await expect(edit.getByRole("button", { name: "到访时间" })).toContainText("14:20");
  await pickTime(page, edit, "到访时间", "15:10");
  await edit.getByLabel("归入出行").fill("六月散步");
  await edit.getByRole("button", { name: "保存修改" }).click();
  await expect(edit).toHaveCount(0);
  await expect(visitDetail).toContainText("15:10");
  await expect(visitDetail.getByRole("img", { name: /到访照片/ })).toHaveCount(1);
  await visitDetail.getByRole("button", { name: "返回到访列表" }).click();
  const secondVisit = ownReview.getByRole("button", { name: "查看到访：河边咖啡 2026-06-27" });
  await secondVisit.click();
  await visitDetail.getByRole("button", { name: "编辑", exact: true }).click();
  await supplement.getByRole("button", { name: "保存修改" }).click();
  await expect(supplement).toHaveCount(0);
  await expect(partnerDetail).toContainText("一起喝了拿铁");
  await expect(partner.getByText(/待同步/)).toHaveCount(0);
  await expect(partnerDetail.getByRole("button", { name: "删除这次到访" })).toHaveCount(0);
  await edit.getByLabel("到访备注").fill("过期编辑");
  await edit.getByRole("button", { name: "保存修改" }).click();
  await expect(edit).toHaveCount(0);
  const conflict = page.getByRole("dialog", { name: "同步未完成" });
  await expect(conflict.getByRole("alert")).toContainText("已更新");
  await expect(conflict).toContainText("过期编辑");
  await page.reload();
  await page.getByRole("button", { name: "查看未同步修改" }).click();
  await expect(conflict).toContainText("过期编辑");
  await conflict.getByRole("button", { name: "放弃本地修改" }).click();
  await respondConfirm(page, true);
  await expect(conflict).toHaveCount(0);
  await page.reload();
  await openAppTab(page, "足迹");
  await page.getByRole("tab", { name: "到访记录" }).click();
  await secondVisit.click();
  await visitDetail.getByRole("button", { name: "编辑", exact: true }).click();
  await expect(edit.getByLabel("到访备注")).toHaveValue("第二次下雨，一起喝了拿铁");
  await expect(edit.getByRole("button", { name: /移除已保存照片/ })).toHaveCount(1);
  await edit.getByLabel("归入出行").fill("六月散步");
  await edit.getByRole("button", { name: "保存修改" }).click();
  await expect(edit).toHaveCount(0);
  await visitDetail.getByRole("button", { name: "返回到访列表" }).click();
  await ownReview.getByRole("button", { name: "按出行", exact: true }).click();
  await expect(ownReview.getByRole("region", { name: "六月散步", exact: true }).getByRole("article")).toHaveCount(2);
  await firstVisit.click();
  const remove = visitDetail.getByRole("button", { name: "删除这次到访" });
  await expect(remove).toBeVisible({ timeout: 2500 });
  await remove.click();
  await respondConfirm(page, false);
  await expect(visitDetail).toBeVisible();
  await remove.click();
  await respondConfirm(page, true);
  await expect(firstVisit).toHaveCount(0);
  await expect(ownReview.getByLabel("到访统计")).toContainText("2 个地点 · 2 次到访 · 平均 5.0 分");

  await partner.reload();
  await openAppTab(partner, "足迹");
  await expect(venueCard).toHaveCount(1);
  await venueCard.click();
  await expect(history).not.toContainText("第一次坐窗边");
  await expect(history).toContainText("第二次下雨");
  await expect(history.getByRole("img", { name: /到访照片/ })).toHaveCount(1);
  await partner.context().close();
});

test("共同想去清单可由另一方标为必去并从清单记录到访", async ({ page, browser }) => {
  const partner = await joinTwoPersonSpace(page, browser, "共同想去");
  const session = await page.evaluate(() => JSON.parse(localStorage.getItem("shared-memory-space:v2-session")!));
  const response = await page.request.post(`/api/v2/spaces/${session.spaceId}/footprint-favorites`, {
    headers: { Authorization: `Bearer ${session.token}` },
    data: {
      placeId: "wishlist-coffee", name: "梧桐咖啡", address: "北京市海淀区梧桐路", city: "北京市",
      category: "餐饮;咖啡厅", wishlistPriority: "want", center: { lat: 39.98, lng: 116.32, coordinateSystem: "bd09" }
    }
  });
  expect(response.status()).toBe(201);
  await partner.reload();
  await openAppTab(partner, "足迹");
  await partner.getByRole("tab", { name: "想去清单" }).click({ timeout: 3000 });
  const wishlist = partner.getByRole("tabpanel", { name: "想去清单" });
  await expect(wishlist).not.toContainText("双方共用");
  await wishlist.getByRole("button", { name: "标为必去" }).click();
  await wishlist.getByRole("button", { name: "必去", exact: true }).click();
  await expect(wishlist).toContainText("梧桐咖啡");
  await wishlist.getByRole("button", { name: "记一次到访" }).click();
  const form = partner.getByRole("dialog", { name: "记一次到访" });
  await expect(form).toContainText("梧桐咖啡");
  await form.getByLabel("到访备注").fill("一起喝了咖啡");
  await pickScore(partner,form,4.7);
  await form.getByText("更多细节").click();
  await form.getByLabel("人均（元）").fill("55");
  await form.getByLabel("添加到访照片").setInputFiles({
    name: "coffee.png", mimeType: "image/png",
    buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p6kAAAAASUVORK5CYII=", "base64")
  });
  await form.getByRole("button", { name: "保存并共享" }).click();
  await expect(form).toHaveCount(0);
  await partner.getByRole("button", { name: "关闭弹窗" }).click();
  await partner.getByRole("tab", { name: "回顾", exact: true }).click();
  const review = partner.getByRole("tabpanel", { name: "足迹回顾" });
  await expect(review).toContainText("¥55");
  await expect(review).toContainText("北京市 · 海淀区");
  await review.getByRole("button", { name: /梧桐咖啡/ }).click();
  await expect(partner.getByLabel("到访详情")).toContainText("一起喝了咖啡");
  await partner.getByRole("button", { name: "返回回顾" }).click();
  await expect(review).toBeVisible();

  await expect(review.locator(".footprint-review-place img")).toBeVisible();
  const photoRequests: string[] = [];
  partner.on("requestfinished", request => {
    if (/\/media-assets\/[^/]+\/file$/.test(new URL(request.url()).pathname)) photoRequests.push(request.url());
  });
  await openAppTab(partner, "想法");
  const record = partner.getByRole("region", { name: "共享记录流" }).getByRole("button", { name: /一起喝了咖啡/ });
  await record.scrollIntoViewIfNeeded();
  // 列表不加载图片，详情可复用刚在足迹回顾中查看的照片。
  await expect(record.locator("img")).toHaveCount(0);
  await expect(record.getByLabel("记录素材")).toHaveCount(0);
  expect(photoRequests.length).toBe(0);
  await record.click();
  const detailImage = partner.locator(".record-detail-card img").first();
  await expect(detailImage).toBeVisible();
  await expect.poll(() => detailImage.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  expect(photoRequests).toHaveLength(0);
  // 刷新页面后会话内存缓存清空，列表仍不加载照片，首次打开详情只下载一次。
  await partner.reload();
  await openAppTab(partner, "想法");
  await record.scrollIntoViewIfNeeded();
  expect(photoRequests).toHaveLength(0);
  await record.click();
  await expect(detailImage).toBeVisible();
  await expect.poll(() => detailImage.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  await expect.poll(() => photoRequests.length).toBe(1);
  await expect(partner.locator(".record-detail-card")).not.toContainText(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}/i);

  await page.reload();
  await openAppTab(page, "足迹");
  await page.getByRole("tab", { name: "想去清单" }).click();
  const ownerWishlist = page.getByRole("tabpanel", { name: "想去清单" });
  await ownerWishlist.getByRole("button", { name: "必去", exact: true }).click();
  await expect(ownerWishlist).toContainText("梧桐咖啡");
  await expect(ownerWishlist).toContainText("已到访");
  await page.getByRole("tab",{name:"回顾",exact:true}).click();
  await page.getByRole("tabpanel",{name:"足迹回顾"}).getByRole("button",{name:/梧桐咖啡/}).click();
  const visit = page.getByLabel("到访详情");
  await expect(visit).toContainText("未评分");
  await visit.getByRole("button",{name:"编辑",exact:true}).click();
  const editor = page.getByRole("dialog",{name:"编辑到访"});
  await expect(editor.getByRole("button",{name:"我的评分"})).toContainText("未评");
  await pickScore(page,editor,4.1,"我的评分");
  const delivered=page.waitForResponse(r=>r.url().includes("footprint-visits/") && r.request().method()==="PATCH");
  await editor.getByRole("button",{name:"保存修改"}).click();
  expect((await delivered).ok()).toBeTruthy();
  await expect(visit).toContainText("均分 4.4");
  await expect(visit).toContainText("4.7 分");
  await openAppTab(page, "设置");
  const download = await downloadPersonalBackup(page, "ZIP");
  const zipPath = await download.path();
  const files = unzipSync(await readFile(zipPath!));
  const manifest = JSON.parse(strFromU8(files["data.json"]));
  expect(manifest.kind).toBe("weixin-member-export");
  expect(manifest.exported.content.records[0].visit.placeName).toBe("梧桐咖啡");
  expect(Object.values(manifest.exported.content.records[0].visit.ratings).sort()).toEqual([4.1,4.7]);
  const imageFiles = Object.entries(files).filter(([name]) => name.startsWith("media/"));
  expect(imageFiles).toHaveLength(1);
  expect(imageFiles[0][1].length).toBeGreaterThan(0);
  await partner.context().close();
});

test("仅存私密地点不会创建到访或共享记录", async ({ page }) => {
  await page.addInitScript(() => {
    if (localStorage.getItem("shared-memory-space:v1")) return;
    localStorage.setItem("shared-memory-space:v1", JSON.stringify({
      footprintAreas: [{
        id: "backup-place", name: "核桃书吧", note: "", visibility: "shared", source: "manual", createdBy: "me",
        litAt: "2026-06-28T10:00:00Z", category: "书店"
      }]
    }));
  });
  await page.goto("/");
  await openAppTab(page, "足迹");
  await page.getByLabel("已点亮区域").getByRole("button", { name: /核桃书吧/ }).click();
  const place = page.getByRole("dialog", { name: "核桃书吧" });
  await place.getByRole("button", { name: "记一次到访" }).click();
  const form = page.getByRole("dialog", { name: "记一次到访" });
  await form.getByRole("button",{name:"仅存私密地点"}).click();
  await expect(form.getByLabel("到访备注")).toBeHidden();
  await form.getByRole("button",{name:"保存私密地点"}).click();
  await expect(form).toHaveCount(0);

  const state = await page.evaluate(()=>JSON.parse(localStorage.getItem("shared-memory-space:v1")!));
  expect(state.records).toHaveLength(0);
  expect(state.footprintAreas.map((area:{visibility:string})=>area.visibility).sort()).toEqual(["private","shared"]);
});

test("本机备份可带照片导出，预览合并并恢复到访", async ({ page }) => {
  await page.addInitScript(() => {
    if (localStorage.getItem("shared-memory-space:v1")) return;
    localStorage.setItem("shared-memory-space:v1", JSON.stringify({
      footprintAreas: [{
        id: "backup-place", name: "核桃书吧", note: "", visibility: "shared", source: "manual", createdBy: "me",
        litAt: "2026-06-28T10:00:00Z", category: "书店"
      }]
    }));
  });
  await page.goto("/");
  await openAppTab(page, "足迹");
  await page.getByLabel("已点亮区域").getByRole("button", { name: /核桃书吧/ }).click();
  const place = page.getByRole("dialog", { name: "核桃书吧" });
  await place.getByRole("button", { name: "记一次到访" }).click();
  const form = page.getByRole("dialog", { name: "记一次到访" });
  await pickDate(page, form, "到访日期", "2026-06-28");
  await form.getByLabel("到访备注").fill("备份测试的照片");
  await form.getByLabel("添加到访照片").setInputFiles({
    name: "book.png", mimeType: "image/png",
    buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p6kAAAAASUVORK5CYII=", "base64")
  });
  await form.getByRole("button", { name: "保存到访" }).click();
  await expect(form).toHaveCount(0);
  await place.getByRole("button", { name: "关闭弹窗" }).click();
  await openAppTab(page, "设置");
  const backup = await openSettingsDialog(page, "备份与恢复");
  const tools = backup.getByRole("region", { name: "本机数据", exact: true });
  const download = page.waitForEvent("download");
  await tools.getByRole("button", { name: "导出本机备份" }).click({ timeout: 2500 });
  const file = await (await download).path();
  expect(file).toBeTruthy();
  await tools.getByLabel("选择本机备份").setInputFiles({ name: "backup.zip", mimeType: "application/zip", buffer: await readFile(file!) });
  await expect(tools).toContainText("新增 0 条");
  await expect(tools.getByRole("button", { name: "确认合并" })).toBeDisabled();
  await tools.getByRole("button", { name: "取消导入" }).click();
  await tools.getByRole("button", { name: "清空本机数据" }).click();
  await page.getByRole("dialog", { name: "清空这个浏览器的本机数据？" }).getByRole("button", { name: "取消" }).click();

  await tools.getByLabel("选择本机备份").setInputFiles({ name: "backup.zip", mimeType: "application/zip", buffer: await readFile(file!) });
  await expect(tools).toContainText("新增 0 条");
  await tools.getByRole("button", { name: "取消导入" }).click();
  await tools.getByRole("button", { name: "清空本机数据" }).click();
  await page.getByRole("dialog", { name: "清空这个浏览器的本机数据？" }).getByRole("button", { name: "确认清空" }).click();
  await expect(tools).toContainText("已清空");
  await tools.getByLabel("选择本机备份").setInputFiles({ name: "backup.zip", mimeType: "application/zip", buffer: await readFile(file!) });
  await expect(tools).toContainText("新增 2 条");
  await tools.getByRole("button", { name: "确认合并" }).click();
  await expect(tools).toContainText("已合并备份");
  await page.reload();
  await openAppTab(page, "足迹");
  await page.getByRole("tab", { name: "到访记录" }).click();
  await page.getByRole("button", { name: /查看到访：核桃书吧/ }).click();
  const detail = page.getByLabel("到访详情");
  await expect(detail).toContainText("备份测试的照片");
  await expect(detail.getByRole("img", { name: /到访照片/ })).toBeVisible();
  await openAppTab(page, "设置");
  await expect(page.getByRole("button", { name: /^地图服务/ })).toBeVisible();
  const tipsDialog = await openSettingsDialog(page, "使用帮助");
  await tipsDialog.getByText("App 更新后记录还在吗？", { exact: true }).click();
  await expect(tipsDialog.getByText(/使用同一个浏览器和网站地址/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(tipsDialog).toHaveCount(0);
});

test("从今日灵感接下提案后，两位成员可回看共同足迹", async ({ page, browser }) => {
  const partner = await joinTwoPersonSpace(page, browser, "共同足迹试用");
  await openAppTab(page, "想法");
  const inspiration = page.getByLabel("今日灵感候选列表");
  await page.getByRole("button", { name: "今日灵感", exact:true }).click();
  // 保留对无外部服务时已有足迹提案链路的回归覆盖。
  await page.route("**/api/v2/spaces/*/today-inspirations/generate", (route) => route.continue({
    postData: JSON.stringify({ ...route.request().postDataJSON(), providerMode: "localRule" })
  }));
  await inspiration.getByLabel("搜索城市").fill("杭州");
  await inspiration.getByRole("button", { name: "找周末灵感" }).click();
  const candidate = inspiration.locator("article").filter({ hasText: "附近小店" });
  let restore!: () => void;
  const waitForFailure = new Promise<void>(resolve => { restore = resolve; });
  await page.route("**/today-inspirations/*/dismiss", async route => {
    await waitForFailure;
    await route.fulfill({status:409,json:{message:"划掉失败"}});
  }, {times:1});
  await candidate.getByRole("button", {name:"划掉"}).click();
  await expectPaintedEffect(page, "sand");
  await expect(candidate).toHaveCount(0);
  restore();
  await expect(candidate).toBeVisible();
  await candidate.getByRole("button", { name: "接下" }).click();
  const acceptDialog = page.getByRole("dialog", { name: /今日灵感确认/ });
  const badge = page.locator(".rail-tools button:first-child");
  const initial = await badge.innerText();
  await page.route("**/today-inspirations/*/accept", route => route.fulfill({status:409,json:{message:"接下失败"}}), {times:1});
  await acceptDialog.getByRole("button", {name:"确认接下"}).click();
  await expect(candidate).toBeVisible();
  await expect(badge).toHaveText(initial);
  await candidate.getByRole("button",{name:"存入记忆"}).click();
  const memory = page.getByRole("dialog",{name:/今日灵感记忆确认/});
  await expect(memory.locator("textarea")).toHaveCSS("scrollbar-width","none");
  await memory.getByLabel("今日灵感记忆归类").click();
  await page.getByRole("option",{name:"计划"}).click();
  await expect(memory.getByLabel("今日灵感记忆归类")).toContainText("计划");
  await memory.getByRole("button",{name:"取消"}).click();
  await candidate.getByRole("button", {name:"接下"}).click();
  const title = await acceptDialog.getByLabel("今日灵感提案标题").inputValue();
  await page.evaluate(() => Object.defineProperty(navigator, "vibrate", { configurable: true,
    value: () => { document.body.dataset.vibrated = "yes"; return true; } }));
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/today-inspirations/*/accept", async route => {
    await gate;
    await route.continue();
  });
  const before = Number(await page.locator(".rail-tools button:first-child").innerText());
  await acceptDialog.getByRole("button", { name: "确认接下" }).click();
  await expect(page.locator("body")).toHaveAttribute("data-vibrated", "yes", {timeout: 800});
  await expect(acceptDialog).toHaveCount(0);
  await expect(page.locator(".quest-flight")).toHaveCount(1);
  await expect(page.locator(".rail-tools button:first-child small")).toHaveText(String(before+1));
  await expect(candidate).toHaveCount(0);
  await badge.click();
  await expect(page.locator(".proposal-card").filter({hasText:title})).toContainText("同步中");
  release();
  await expect(page.getByLabel("共同足迹")).toBeVisible();

  await partner.reload();
  await openAppTab(partner, "想法");
  await tasks(partner);
  await partner.getByLabel(`提案：${title}`).click();
  await partner.getByLabel("提案详情弹窗").getByRole("button", { name: "完成", exact: true }).click();
  await openAppTab(partner, "足迹");
  const areas = partner.getByLabel("共同足迹");
  await areas.getByRole("button", {name: /查看足迹详情/}).first().click({timeout:3000});
  await partner.getByRole("button", { name: "点亮待探索区域" }).click();
  await expect(areas).not.toContainText("待探索");
  await expect(areas).not.toContainText("服务端");

  await page.reload();
  await openAppTab(page, "足迹");
  await expect(page.getByLabel("共同足迹")).not.toContainText("双方可见");
  const areaCard = page.getByRole("button", { name: /查看足迹详情/ }).first();
  await areaCard.click();
  const editor = page.locator(".footprint-dialog");
  await expect(editor.getByRole("button", {name:"存入记忆"})).toBeVisible();
  await expect(editor.getByRole("button", {name:"附近灵感"})).toBeVisible();
  await expect(editor.getByRole("button", {name:"请求删除地点"})).toBeVisible();
  await editor.getByLabel("上传地点实拍封面").setInputFiles({
    name: "coffee.png",
    mimeType: "image/png",
    buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p6kAAAAASUVORK5CYII=", "base64")
  });
  await expect(editor.getByRole("img", { name: /待上传实拍封面/ })).toBeVisible();
  const savedCover = page.waitForResponse((response) => response.url().endsWith("/cover") && response.request().method() === "PATCH");
  await editor.getByRole("button", { name: "保存", exact: true }).click();
  await respondConfirm(page);
  expect((await savedCover).status()).toBe(200);
  await expect(editor).toHaveCount(0);

  await partner.reload();
  await openAppTab(partner, "足迹");
  await partner.getByRole("button", { name: /查看足迹详情/ }).first().click();
  const cover = partner.locator(".footprint-dialog .footprint-cover-image");
  await expect(cover).toHaveAttribute("src", /^blob:/);
  await partner.context().close();
});

test("移动端原型可以完成第一核心闭环", async ({ page }) => {
  await page.route("**/api/organize-memory", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        candidates: [
          {
            id: "candidate-test-1",
            title: "项目压力需要被记住",
            content: "TA 提到最近项目评审前压力偏大，周末可以轻轻关心一下休息状态。",
            tags: ["近况", "关心", "压力"],
            sheetId: "plans"
          },
          {
            id: "candidate-test-duplicate",
            title: "项目压力需要被记住",
            content: "TA 提到最近项目评审前压力偏大，周末可以轻轻关心一下休息状态。",
            tags: ["重复"],
            sheetId: "plans"
          }
        ]
      })
    });
  });

  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => window.localStorage.clear());
  await page.reload();
  await page.waitForLoadState("networkidle");

  await expect(page.getByRole("heading", { name: "我们的存档点" })).toHaveCount(0);
  await openAppTab(page, "想法");
  await expect(page.getByRole("button", { name:"发布想法" })).toBeVisible();

  const recordText = "今天 TA 说最近项目评审压力有点大，周末也许可以轻轻问问睡得怎么样。";
  await openAppTab(page, "设置");
  await openIdeaComposer(page);
  await expect(page.getByRole("dialog",{name:"发布想法",exact:true})).toContainText("发布想法");
  await page.getByLabel("记录内容", { exact:true }).fill(recordText);
  await page.getByRole("button", { name: "更多", exact: true }).click();
  await page.getByRole("button", { name: /帮我整理/ }).click();

  await expect(page.getByRole("heading", { name: "候选记忆" })).toBeVisible();
  await expect(page.locator(".candidate-card")).toHaveCount(1);
  await expect(page.getByLabel("记忆标题")).toHaveValue("项目压力需要被记住");
  await page.getByLabel("记忆标题").fill("项目评审前的压力");
  await expect(page.getByRole("group", { name: "候选记忆归类" }).getByRole("radio", { name: "计划" })).toBeChecked();
  await page.getByRole("button", { name: /保存为私密卡片/ }).click();
  await expect(page.getByText("选中的候选记忆已保存为私密卡片")).toBeVisible();
  await expect(page.getByLabel("发布前确认")).toContainText("项目评审前的压力");
  await page.getByRole("button", { name:"返回想法" }).click();
  await openAppTab(page, "记忆");
  await expect(page.getByLabel("记忆卡片列表")).toContainText("私密卡片");
  await expect(page.getByLabel("记忆卡片列表")).toContainText("项目评审前的压力");
  await openIdeaComposer(page);
  await page.getByRole("button", { name: "更多", exact: true }).click();
  await page.getByLabel("草稿箱").getByRole("button", { name: "继续" }).click();

  await page.getByRole("button", { name:"发布",exact:true }).click();
  await respondConfirm(page);

  const ownerRecord = page.locator(".record-card").filter({ hasText: recordText });
  await expect(ownerRecord).toBeVisible();
  await expect(ownerRecord).toHaveClass(/inviter-record-card/);
  await ownerRecord.click();
  await expect(page.getByLabel("共享记录详情")).toContainText(recordText);
  await expect(page.locator(".record-detail-card")).toHaveClass(/inviter-record-card/);
  await expect(page.getByLabel("共享记录详情")).toContainText("这条记录暂时没有附加图片、音视频或链接。");
  await page.getByLabel("记录回复输入").fill("TA 留一句：这条我看到了，周末慢慢聊。");
  await page.getByRole("button", { name: /发布留言/ }).click();
  await expect(page.getByLabel("共享记录留言")).toContainText("TA 留一句");
  await page.getByRole("button", { name: /返回想法/ }).click();
  await expect(page.getByLabel("共享记录流")).toContainText(recordText);
  await openAppTab(page, "记忆");
  await expect(page.getByLabel("记忆卡片列表")).toContainText("项目评审前的压力");
  await expect(page.getByLabel("记忆卡片列表")).toContainText("共享卡片");
  await expect(page.locator(".shared-card-notice")).toHaveCount(0);
  const fresh = page.locator(".memory-list-item[data-fresh=true]").first();
  await fresh.click();
  await expect(fresh).toHaveCount(0);
  await openAppTab(page, "记录");
  await page.getByRole("button", {name:"本周摘要"}).click();
  await expect(page.getByRole("dialog",{name:"本周摘要"})).toContainText("项目评审前的压力");
  await expect(page.getByRole("dialog",{name:"本周摘要"})).toContainText(recordText);
  await page.getByRole("button", { name: /生成本周摘要/ }).click();
  await page.keyboard.press("Escape");
  await openAppTab(page, "设置");

  await openAppTab(page, "记忆");
  const activeSheetBoard = page.getByLabel("关系 Sheet");
  const memorySection = page.getByLabel("记忆卡片库");
  await expect(memorySection).toBeVisible();
  await expect(activeSheetBoard).toContainText("记录整理");
  await expect(activeSheetBoard.getByLabel("整理页来源筛选")).toHaveCount(0);
  await expect(activeSheetBoard).toContainText("计划");
  await expect(activeSheetBoard).toContainText("项目评审前的压力");
  await expect
    .poll(async () => {
      const memoryTop = await memorySection.evaluate((element) => element.getBoundingClientRect().top);
      const sheetTop = await activeSheetBoard.evaluate((element) => element.getBoundingClientRect().top);
      return sheetTop > memoryTop;
    })
    .toBe(true);
  await openAppTab(page, "记录");
  await expect(page.getByLabel("关系 Sheet")).toHaveCount(0);
  await openAppTab(page, "想法");

  await createMainProposal(page, "周末散步支线", "如果天气不错，就去河边慢慢走一圈。");
  await createMainProposal(page, "咖啡馆支线", "找一家安静的小店坐一会儿。");
  await createMainProposal(page, "电影 DLC", "下次见面前先各自挑一部。", "DLC");
  await expect(page.getByText("周末散步支线")).toBeVisible();
  const strip = page.locator(".proposal-strip");
  expect(await strip.evaluate(el=>el.scrollWidth <= el.clientWidth)).toBe(true);
  const cards = await strip.locator(".proposal-card").evaluateAll(items=>items.map(item=>item.getBoundingClientRect()));
  expect(cards[1].top).toBeGreaterThanOrEqual(cards[0].bottom);
  const newProposal = page.locator(".proposal-card").filter({ hasText: "周末散步支线" });
  await expect(newProposal).toContainText("进行中");
  await newProposal.click();
  const ownProposalDialog = page.getByLabel("提案详情弹窗");
  await expect(ownProposalDialog).toContainText("如果天气不错，就去河边慢慢走一圈。");
  await expect(ownProposalDialog.getByRole("button", { name: "接下", exact: true })).toHaveCount(0);
  await expect(ownProposalDialog.getByRole("button", { name: "划掉", exact: true })).toHaveCount(0);
  await expect(ownProposalDialog.getByRole("button", { name: "放弃", exact: true })).toBeEnabled();
  await ownProposalDialog.getByRole("button", { name: "完成", exact: true }).click();
  await expect(ownProposalDialog).toHaveCount(0);
  await page.getByRole("button", { name: /已完成任务/ }).click();
  const completedDialog = page.getByRole("dialog", { name: "任务档案" });
  const completedItem = completedDialog.getByRole("button", { name: /周末散步支线/ });
  await expect(completedItem).toHaveClass(/proposal-history-item/);
  const completedHeight = await completedItem.evaluate((el) => el.getBoundingClientRect().height);
  expect(completedHeight).toBeLessThan(96);
  await completedItem.click();
  await expect(ownProposalDialog).toContainText("已完成");
  await expect(ownProposalDialog.getByRole("button", { name: /完成|放弃/ })).toHaveCount(0);

});

test("草稿箱支持保存后继续编辑和丢弃", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => window.localStorage.clear());
  await page.reload();
  await page.waitForLoadState("networkidle");

  await openIdeaComposer(page);
  await page.getByLabel("记录内容", { exact:true }).fill("先写一半，晚点再补。");
  await page.getByRole("button", { name: "更多", exact: true }).click();
  await page.getByRole("button", { name: /保存草稿/ }).click();

  await expect(page.getByLabel("草稿箱")).toContainText("先写一半，晚点再补。");
  await expect
    .poll(async () => page.locator(".draft-list").evaluate((element) => getComputedStyle(element).overflowX))
    .toMatch(/auto|scroll/);
  await page.getByRole("button", { name: "继续" }).click();
  await page.getByLabel("记录内容", { exact:true }).fill("继续编辑后的草稿内容。");
  await page.getByRole("button", { name: /丢弃草稿/ }).click();
  await expectPaintedEffect(page, "sand");
  await expect(page.getByLabel("草稿箱")).not.toBeVisible();
});

test("首次使用的示例独立展示，保存并删除真实卡片后也不再出现", async ({ page }) => {
  await page.goto("/");
  await openAppTab(page, "记忆");
  const example = page.getByLabel("记忆卡片示例");
  await expect(example).toContainText("示例", { timeout: 2500 });
  await expect(example.getByRole("button")).toHaveCount(0);
  await page.getByRole("button", { name: "新建卡片" }).click();
  await page.getByLabel("新卡片标题").fill("自己记的一件事");
  await page.getByLabel("新卡片内容").fill("这是我们的新记忆");
  await page.getByRole("button", { name: "保存卡片" }).click();
  await expect(example).toHaveCount(0);
  await page.getByLabel("记忆卡片列表").getByRole("button", { name: /自己记的一件事/ }).click();
  await page.getByRole("button", { name: "删除卡片" }).click();
  await respondConfirm(page);
  await page.reload();
  await openAppTab(page, "记忆");
  await expect(example).toHaveCount(0);
  await openAppTab(page, "足迹");
  await expect(page.getByLabel("足迹地点示例")).toContainText("示例");
  await page.getByRole("tab", { name: "到访记录" }).click();
  await expect(page.getByLabel("到访记录示例")).toContainText("4.5");
  await page.getByRole("tab", { name: "回顾" }).click();
  await expect(page.getByRole("tabpanel", { name: "足迹回顾" })).toContainText("记下第一次到访");
  await openAppTab(page, "想法");
  await tasks(page);
  await expect(page.getByLabel("提案示例")).toContainText("雨天火锅");
  await expect(page.getByLabel("共享记录示例")).toContainText("示例");
});

test("从旧版本升级只清理未经修改的预置示例", async ({ page }) => {
  await page.addInitScript(() => {
    const key = "shared-memory-space:v1";
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, JSON.stringify({
      records: [{
        id: "record-1", author: "partner",
        content: "今天路过那家一直想去的咖啡店，门口有一张靠窗小桌，感觉适合下次慢慢坐一下午。",
        createdAt: "2026-06-28T10:30:00.000Z", memoryCardIds: ["memory-1"]
      }],
      footprintAreas: [{
        id: "footprint-area-1", name: "靠窗咖啡店片区", note: "改成我们真正去过的地点",
        visibility: "shared", createdBy: "partner", litAt: "2026-06-28T10:36:00.000Z",
        source: "seed", relatedMemoryId: "memory-1"
      }]
    }));
  });
  await page.goto("/");
  await openAppTab(page, "想法");
  const feed = page.getByLabel("共享记录流");
  await expect(feed.getByRole("button", { name: /共享记录详情入口/ })).toHaveCount(0);
  await expect(feed.getByLabel("共享记录示例")).toBeVisible();
  await openAppTab(page, "足迹");
  await expect(page.getByLabel("足迹地点示例")).toHaveCount(0);
  await expect(page.getByLabel("已点亮区域").getByRole("button", { name: /靠窗咖啡店片区/ })).toBeVisible();
});

test("记忆卡片两栏不重叠且详情操作保持单行", async ({ page }) => {
  await page.setViewportSize({ width: 606, height: 850 });
  await page.addInitScript(() => localStorage.setItem("shared-memory-space:v1", JSON.stringify({
    memories: [{
      id: "layout-memory", title: "想去靠窗的咖啡店", visibility: "shared", tags: ["约会"],
      sheetId: "plans", createdAt: "2026-06-28T10:31:00Z", updatedAt: "2026-06-28T10:31:00Z",
      content: "TA 提到一家适合慢慢坐一下午的咖啡店，可以作为下次约会的轻支线。"
    }]
  })));
  await page.goto("/");
  await openAppTab(page, "记忆");
  await page.evaluate(() => document.fonts.ready);
  const list = page.getByLabel("记忆卡片列表");
  const card = list.getByRole("button", { name: /想去靠窗的咖啡店/ });
  await card.click();
  const detail = page.getByLabel("记忆卡片详情", { exact: true });
  const remove = detail.getByRole("button", { name: "发起删除请求" });

  for (const width of [606, 521, 800, 393]) {
    await page.setViewportSize({ width, height: 850 });
    const detailBounds = (await detail.boundingBox())!;
    const removeBounds = (await remove.boundingBox())!;
    expect(removeBounds.x + removeBounds.width).toBeLessThan(detailBounds.x + detailBounds.width);
    const labelLines = await remove.evaluate((button) => {
      const label = [...button.childNodes].find((node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim());
      const range = document.createRange();
      range.selectNodeContents(label!);
      return range.getClientRects().length;
    });
    expect(labelLines, `删除按钮文案在 ${width}px 下应保持一行`).toBe(1);

    if (width > 520) {
      const listBounds = (await list.boundingBox())!;
      const cardBounds = (await card.boundingBox())!;
      expect(cardBounds.x + cardBounds.width, `卡片在 ${width}px 下应留在列表列内`).toBeLessThanOrEqual(listBounds.x + listBounds.width + 1);
      expect(cardBounds.x + cardBounds.width).toBeLessThan(detailBounds.x);
    } else {
      await expect(list).toBeHidden();
      await detail.getByRole("button", { name: "返回卡片列表" }).click();
      await expect(card).toBeVisible();
      await expect(detail).toBeHidden();
    }
  }
});

test("记录整理的分类按钮可以和搜索一起筛选", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("shared-memory-space:v1", JSON.stringify({
    memories: [
      { id: "sheet-preference", sheetId: "preferences", title: "喜欢靠窗", content: "咖啡店", tags: [] },
      { id: "sheet-plan", sheetId: "plans", title: "周末逛书店", content: "河边", tags: ["约会"] }
    ].map((memory) => ({ ...memory, visibility: "shared", createdAt: "2026-12-07", updatedAt: "2026-12-07" }))
  })));
  await page.goto("/");
  await openAppTab(page, "记忆");
  const board = page.getByLabel("关系 Sheet", { exact: true });
  const filter = board.getByRole("group", { name: "整理页归类筛选" });
  await expect(filter.getByRole("radio")).toHaveCount(5, { timeout: 2500 });
  const all = filter.getByRole("radio", { name: "全部归类" });
  await expect(all).toBeChecked();
  await expect(board.getByRole("button", { name: /喜欢靠窗/ })).toBeVisible();
  await expect(board.getByRole("button", { name: /周末逛书店/ })).toBeVisible();

  await filter.getByText("计划", { exact: true }).click();
  await expect(filter.getByRole("radio", { name: "计划", exact: true })).toBeChecked();
  await expect(board.getByRole("button", { name: /喜欢靠窗/ })).toHaveCount(0);
  await expect(board.getByRole("button", { name: /周末逛书店/ })).toBeVisible();
  await board.getByRole("searchbox", { name: "搜索整理页" }).fill("咖啡店");
  await expect(board.getByRole("status")).toContainText("没有找到匹配的记忆");
  await filter.getByText("全部归类", { exact: true }).click();
  await expect(board.getByRole("button", { name: /喜欢靠窗/ })).toBeVisible();
  await expect(board.getByRole("button", { name: /周末逛书店/ })).toHaveCount(0);
});

test("记忆卡片可以不经过 AI 手动创建并删除", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => window.localStorage.clear());
  await page.reload();
  await page.waitForLoadState("networkidle");
  await openAppTab(page, "记忆");

  await page.getByRole("button", { name: /新建卡片/ }).click();
  await expect(page.getByLabel("新建卡片弹窗")).toBeVisible();
  await expect(page.getByLabel("新建记忆卡片")).toBeVisible();
  await page.getByLabel("新卡片标题").fill("手动保存的口味偏好");
  await page.getByLabel("新卡片内容").fill("TA 说过冰美式不要太酸，适合放进偏好里。");
  const newCategory = page.getByRole("group", { name: "新卡片归类" });
  await expect(newCategory.getByRole("radio")).toHaveCount(5, { timeout: 2500 });
  const uncategorized = newCategory.getByRole("radio", { name: "暂不归类" });
  await expect(uncategorized).toBeChecked();
  await uncategorized.focus();
  await page.keyboard.press("ArrowRight");
  await expect(newCategory.getByRole("radio", { name: "偏好", exact: true })).toBeChecked();
  await page.getByRole("button", { name: /保存卡片/ }).click();
  await expect(page.getByLabel("新建卡片弹窗")).toHaveCount(0);

  await expect(page.getByLabel("记忆卡片列表")).toContainText("私密卡片");
  await expect(page.getByLabel("记忆卡片列表")).toContainText("手动保存的口味偏好");
  await page.getByLabel("记忆卡片列表").getByRole("button", { name: /手动保存的口味偏好/ }).click();
  const memoryDetail = page.getByLabel("记忆卡片详情", { exact: true });
  await expect(memoryDetail).toContainText("私密卡片");
  await expect(memoryDetail.getByLabel("记忆卡片标题")).toHaveCount(0);
  await memoryDetail.getByRole("button", { name: "编辑", exact: true }).click();
  await expect(memoryDetail.getByLabel("记忆卡片标题")).toHaveValue("手动保存的口味偏好");
  const editCategory = memoryDetail.getByRole("group", { name: "记忆卡片归类" });
  await expect(editCategory.getByRole("radio", { name: "偏好", exact: true })).toBeChecked();
  await editCategory.getByText("暂不归类", { exact: true }).click();
  await memoryDetail.getByRole("button", { name: "完成编辑" }).click();
  await memoryDetail.getByRole("button", { name: "编辑", exact: true }).click();
  await expect(editCategory.getByRole("radio", { name: "暂不归类" })).toBeChecked();
  await memoryDetail.getByRole("button", { name: "完成编辑" }).click();

  await page.getByRole("button", { name: /删除卡片/ }).click();
  await respondConfirm(page);
  await expect(page.getByLabel("记忆卡片列表")).not.toContainText("手动保存的口味偏好");
});

test("V2 主记忆卡片支持编辑、私密删除和共享删除确认", async ({ page, browser }) => {
  const partner = await joinTwoPersonSpace(page, browser, "V2 记忆库空间");
  await openAppTab(page, "记忆");
  const mainMemoryList = page.getByLabel("记忆卡片列表", { exact: true });
  await createShortMemory(page, "私密卡片待编辑", "这张卡片会先编辑，再删除。", "私密");
  await mainMemoryList.getByRole("button", { name: /私密卡片待编辑/ }).click();

  const v2Detail = page.getByRole("dialog", { name: "记忆卡片详情" });
  await expect(v2Detail).toContainText("私密");
  await v2Detail.getByRole("button", { name: "编辑" }).click();
  await expect(v2Detail.getByRole("group", { name: "记忆分类" })).toHaveCount(0);
  await v2Detail.getByLabel("小标题", { exact: true }).fill("私密卡片编辑后");
  await v2Detail.getByLabel("内容").fill("编辑后的私密内容。");
  await v2Detail.getByRole("button", { name: "保存", exact: true }).click();
  await expect(v2Detail).toContainText("私密卡片编辑后");
  await expect(v2Detail).toContainText("编辑后的私密内容。");
  await v2Detail.getByRole("button", { name: "转为共享" }).click();
  await expect(v2Detail.getByRole("button", { name: "转为私密" })).toBeVisible();
  await v2Detail.getByRole("button", { name: "转为私密" }).click();
  await expect(v2Detail.getByRole("button", { name: "转为共享" })).toBeVisible();

  await v2Detail.getByRole("button", { name: "删除私密" }).click();
  await respondConfirm(page);
  await expect(mainMemoryList).not.toContainText("私密卡片编辑后");

  await createShortMemory(page, "共享卡片待确认删除", "共享卡片需要双方都点头才会删除。", "共享");
  await expect(mainMemoryList).toContainText("共享卡片待确认删除");
  await mainMemoryList.getByRole("button", { name: /共享卡片待确认删除/ }).click();
  await expect(v2Detail).not.toContainText("V2");

  await v2Detail.getByRole("button", { name: "请求删除" }).click();
  await respondConfirm(page);
  await expect(v2Detail).toContainText("阿叶 已发起删除请求");
  await expect(v2Detail).toContainText("已发起删除请求");

  await v2Detail.getByRole("button", { name: "撤回删除请求" }).click();
  await respondConfirm(page);
  await expect(v2Detail).not.toContainText("已发起删除请求");

  await v2Detail.getByRole("button", { name: "请求删除" }).click();
  await respondConfirm(page);
  await expect(v2Detail).toContainText("阿叶 已发起删除请求");
  await partner.reload();
  await openAppTab(partner, "记忆");
  const partnerList = partner.getByLabel("记忆卡片列表", { exact: true });
  const sharedCard = partnerList.getByRole("button", { name: /共享卡片待确认删除/ });
  await sharedCard.click();
  const partnerDetail = partner.getByRole("dialog", { name: "记忆卡片详情" });
  await expect(partnerDetail.getByRole("button", { name: "同意删除" })).toBeVisible();
  await partnerDetail.getByRole("button", { name: "同意删除" }).click();
  await respondConfirm(partner);
  await expect(partnerList).not.toContainText("共享卡片待确认删除");
  await partner.context().close();
});

test("书影音查询后才出现候选并保留书封、链接和双人评论", async ({ page, browser }) => {
  const partner = await joinTwoPersonSpace(page, browser, "书影音验收");
  try {
    const { spaceId, token } = await page.evaluate(() => JSON.parse(localStorage.getItem("shared-memory-space:v2-session")!));
    const place = await page.request.post(`/api/v2/spaces/${spaceId}/footprint-areas`, {
      headers: { Authorization: "Bearer " + token },
      data: { name: "测试书店", visibility: "shared", confirmShared: true,
        placeId: "test-bookshop", center: { lat: 39.9, lng: 116.4 } }
    });
    expect(place.ok()).toBeTruthy();
    await page.reload();
    const reader = "https://weread.qq.com/web/reader/3a832f705d0d1f3a8ec72ff";
    const cover = "https://cdn.weread.qq.com/weread/cover/68/YueWen_855327/s_YueWen_855327.jpg";
    let searches = 0;
    await page.route("**/memories/work-search?**", route => {
      searches++;
      return route.fulfill({ json: { works: [{ kind: "book", title: "悉达多", creators: "赫尔曼·黑塞",
        poster: cover, links: [{ label: "微信读书", url: reader }] }] } });
    });
    await page.route("**/memories/work-poster?**", route => route.fulfill({ json: { mimeType: "image/png",
      dataBase64: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/XioAAAAASUVORK5CYII=" } }));
    await openAppTab(page, "记忆");
    await expect(page.getByRole("heading", {level: 1, name: "记忆", exact: true})).toBeVisible();
    await page.getByRole("button", { name: "新建记忆" }).click();
    const form = page.getByRole("dialog", { name: "新建记忆" });
    await expect(form.getByRole("button", { name: "偏好" })).toHaveAttribute("aria-pressed", "true");
    await form.getByRole("button", { name: "书影音" }).click();
    await form.getByRole("group", { name: "书影音类别" }).getByRole("button", { name: "书籍" }).click();
    await expect(form.getByLabel("搜索作品")).toHaveValue("");
    expect(searches).toBe(0);
    const progress = form.getByRole("spinbutton", { name: /阅读进度/ });
    await expect(progress).toHaveValue("");
    await expect(progress).not.toHaveAttribute("required");
    await expect(form.getByLabel("地点备注")).toHaveCount(0);
    await expect(form.locator(".journal-sheet-body > label").last()).toContainText("阅读进度");
    await progress.fill("65");
    await form.getByLabel("搜索作品").fill("悉达多");
    await form.getByRole("button", { name: /悉达多.*选择/ }).click();
    await expect(form.locator('select, input[type="date"]')).toHaveCount(0);
    await form.getByRole("group", { name: "状态" }).getByRole("button", { name: "读过" }).click();
    await pickScore(page,form,4.7,"我的评分");
    const rating = form.getByRole("button", { name: "我的评分" });
    await rating.click();
    const decimal = page.getByRole("spinbutton", { name: "小数" });
    await decimal.press("End");
    await decimal.press("ArrowDown");
    const whole = page.getByRole("spinbutton", { name: "整数" });
    await expect(whole).toHaveAttribute("aria-valuenow","5");
    await expect(decimal).toHaveAttribute("aria-valuenow","0");
    await decimal.press("Home");
    await decimal.press("ArrowUp");
    await expect(whole).toHaveAttribute("aria-valuenow","0");
    await expect(decimal).toHaveAttribute("aria-valuenow","5");
    await decimal.press("Escape");
    await expect(rating).toContainText("4.7");
    await pickDate(page, form, "记录日期", "2026-05-18");
    await form.getByLabel("书评与回忆").fill("想再读一遍渡船夫那章。");
    await expect(form.getByLabel("阅读进度")).toHaveValue("65");
    await pickOption(page, form, "地点 · 关联足迹", "测试书店");
    await form.getByRole("button", { name: "保存", exact: true }).click();
    await expect(form).toHaveCount(0);
    expect(searches).toBe(1);
    await page.getByRole("button", { name: "悉达多", exact: true }).click();
    const detail = page.getByRole("dialog", { name: "记忆卡片详情" });
    await expect(detail).toContainText("4.7");
    await expect(detail.getByRole("link", { name: "阅读", exact: true })).toHaveAttribute("href", reader);
    await expect(detail.getByRole("progressbar", { name: "阅读进度" })).toHaveAttribute("value", "65");
    await expect(detail.locator(".journal-cover img")).toHaveAttribute("src", /^blob:/);
    await detail.getByRole("button", { name: "测试书店" }).click();
    await expect(page.getByLabel("足迹纪念地图")).toHaveAttribute("data-expanded", "true");
    await partner.reload();
    await openAppTab(partner, "记忆");
    await partner.getByRole("button", { name: "悉达多", exact: true }).click();
    const partnerDetail = partner.getByRole("dialog", { name: "记忆卡片详情" });
    await expect(partnerDetail).toContainText("想再读一遍渡船夫那章。");
    await partnerDetail.getByRole("button", { name: "编辑" }).click();
    await partnerDetail.getByLabel("书评与回忆").fill("周末一起读。");
    await partnerDetail.getByRole("button", { name: "保存", exact: true }).click();
    await expect(partnerDetail).toContainText("周末一起读。");
    await expect(partnerDetail).toContainText("想再读一遍渡船夫那章。");
  } finally { await partner.context().close(); }
});

test("移出清单后地点原位沙化", async ({ page, browser }) => {
  const partner = await joinTwoPersonSpace(page, browser, "清单移除");
  const session = await page.evaluate(() => JSON.parse(localStorage.getItem("shared-memory-space:v2-session")!));
  const response = await page.request.post(`/api/v2/spaces/${session.spaceId}/footprint-favorites`, {
    headers: { Authorization: `Bearer ${session.token}` },
    data: {
      placeId: "tea", name: "梧桐茶馆", address: "北京市海淀区梧桐路", city: "北京市",
      category: "餐饮", wishlistPriority: "want", center: { lat: 39.98, lng: 116.32, coordinateSystem: "bd09" }
    }
  });
  expect(response.status()).toBe(201);
  await partner.reload();
  await openAppTab(partner, "足迹");
  await partner.getByRole("tab", { name: "想去清单" }).click();
  await partner.getByRole("button", { name: "移出清单" }).click();
  await expectPaintedEffect(partner, "sand");
  await expect(partner.getByRole("tabpanel", { name: "想去清单" })).not.toContainText("梧桐茶馆");
  await partner.context().close();
});

test("珍珠磨砂弹窗没有嵌套白板，关闭按钮保留触控范围", async ({ page }) => {
  await page.goto("/");
  await openAppTab(page, "想法");
  await tasks(page);
  await page.getByRole("button", { name: "发布任务" }).click();
  const dialog = page.getByLabel("发布任务弹窗");
  for (const selector of [".proposal-form", ".modal-footer", ".modal-heading .icon-button"]) {
    await expect(dialog.locator(selector)).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  }
  await expect.poll(async () => (await dialog.locator(".modal-heading .icon-button").boundingBox())?.width).toBeGreaterThanOrEqual(44);
});

test("新建 DLC 排到主线和支线前，并回到横向列表起点", async ({ page, browser }) => {
  const partner = await joinTwoPersonSpace(page, browser, "提案排序");
  await openAppTab(page, "想法");
  await createMainProposal(page, "第一条", "", "主线");
  await createMainProposal(page, "第二条", "", "支线");
  const strip = page.locator(".pending-proposals");
  await strip.evaluate(el => { el.scrollLeft = el.scrollWidth; });
  await createMainProposal(page, "最新番外", "", "DLC");
  await expect(strip.locator(".proposal-card").first()).toContainText("最新番外");
  await expect.poll(() => strip.evaluate(el => el.scrollLeft)).toBe(0);
  await page.reload();
  await openAppTab(page, "想法");
  await tasks(page);
  await expect(strip.locator(".proposal-card").first()).toContainText("最新番外");
  await partner.context().close();
});

test("放弃提案成功后详情流沙消散并清理粒子", async ({ page, browser }) => {
  const partner = await joinTwoPersonSpace(page, browser, "提案动作测试");
  await openAppTab(page, "想法");

  await createMainProposal(page, "不会被挤压的 DLC", "", "DLC");

  await partner.reload();
  await openAppTab(partner, "想法");
  await tasks(partner);
  const proposal = partner.locator(".proposal-card").filter({ hasText: "不会被挤压的 DLC" });
  const beforeBox = await proposal.boundingBox();
  expect(beforeBox?.width).toBeGreaterThan(120);

  await proposal.click();
  const detailDialog = partner.getByLabel("提案详情弹窗");
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await partner.route("**/proposals/*/status",async route=>{
    await gate;
    await route.fulfill({status:409,json:{message:"暂时无法更新"}});
  },{times:1});
  await detailDialog.getByRole("button", { name: "放弃", exact: true }).click();
  await expectPaintedEffect(partner, "sand");
  await expect(detailDialog).toHaveCount(0);
  await expect(proposal).toHaveCount(0);
  release();
  await expect(detailDialog).toContainText("暂时无法更新");
  await expect(partner.locator('canvas[data-effect="sand"]')).toHaveCount(0);
  await expect(proposal).toBeVisible();
  await detailDialog.getByRole("button", { name: "放弃", exact: true }).click();
  await expectPaintedEffect(partner, "sand");
  await expect(partner.locator('body > [inert] [role="alert"]')).toHaveCount(0, {timeout: 100});
  await expect(partner.locator('canvas[data-effect="sand"]')).toHaveCount(0);
  await expect(detailDialog).toHaveCount(0);
  await expect(proposal).toHaveCount(0);
  await partner.context().close();
});

test("交流页侧栏互斥，完成任务飞入记录，档案筛选不跳动", async ({page})=>{
  await page.goto("/");
  await openAppTab(page,"想法");
  await page.evaluate(()=>Object.defineProperty(navigator,"vibrate",{value:(p:number[])=>{document.body.dataset.pulse=JSON.stringify(p);return true}}));
  await expect(page.locator(".ideas-records-list")).toHaveCSS("margin-left","0px");
  const rail = page.getByRole("group",{name:"想法工具"});
  const {tools, heading} = await rail.evaluate(node => ({
    tools: node.getBoundingClientRect().toJSON(),
    heading: document.querySelector(".ideas-feed-view h1")!.getBoundingClientRect().toJSON()
  }));
  expect(tools.height).toBeGreaterThan(tools.width);
  expect(tools.x).toBeLessThanOrEqual(heading.x+2);
  expect(tools.y).toBeGreaterThan(heading.y+heading.height);
  await rail.getByRole("button",{name:/今日灵感/}).click({timeout:3000});
  await expect(page.getByLabel("搜索城市")).toBeVisible();
  const delta = () => page.evaluate(()=>{
    const middle = (selector:string) => {
      const rect = document.querySelector(selector)!.getBoundingClientRect();
      return rect.top + rect.height/2;
    };
    return Math.abs(middle(".rail-sheet .section-title") - middle(".rail-tools [aria-expanded=true]"));
  });
  await expect.poll(delta).toBeLessThan(2);
  await createMainProposal(page,"清晨散步","","主线");
  await expect(page.getByLabel("搜索城市")).not.toBeVisible();
  await expect.poll(delta).toBeLessThan(2);
  await page.locator(".proposal-card").filter({hasText:"清晨散步"}).click();
  await page.getByRole("button",{name:"完成",exact:true}).click();
  await expect(page.locator("[data-effect=flight]")).toBeVisible();
  await expect(page.locator('[data-nav-icon="records"]')).toHaveAttribute("data-animating","true");
  await expect(page.locator("[data-effect=flight]")).toHaveCount(0);
  await expect(page.locator("body")).toHaveAttribute("data-pulse",/\[\d+,\d+,\d+\]/);
  await page.getByRole("button",{name:/已完成任务/}).click();
  const archive = page.getByRole("dialog",{name:"任务档案"});
  await expect(archive).toContainText("清晨散步");
  const height = await archive.evaluate(el=>el.clientHeight);
  await archive.getByRole("button",{name:"DLC",exact:true}).click();
  await expect(archive).toContainText("暂无匹配的任务");
  expect(await archive.evaluate(el=>el.clientHeight)).toBe(height);
  await page.keyboard.press("Escape");
  await expect(archive).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(rail.getByRole("button",{expanded:true})).toHaveCount(0);
});

test("PWA 基础资源可用于移动端添加到桌面", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await openAppTab(page, "设置");

  const manifestHref = await page.locator('link[rel="manifest"]').getAttribute("href");
  const iconHref = await page.locator('link[rel="icon"]').getAttribute("href");
  const appleIconHref = await page.locator('link[rel="apple-touch-icon"]').getAttribute("href");
  const themeColor = await page.locator('meta[name="theme-color"]').getAttribute("content");

  expect(manifestHref).toBe("/manifest.webmanifest");
  expect(iconHref).toBe("/app-icon.svg");
  expect(appleIconHref).toBe("/app-icon.svg");
  expect(themeColor).toBe("#f7f5f0");

  const manifestResponse = await page.request.get("/manifest.webmanifest");
  expect(manifestResponse.ok()).toBeTruthy();
  const manifest = (await manifestResponse.json()) as {
    name?: string;
    short_name?: string;
    start_url?: string;
    scope?: string;
    display?: string;
    orientation?: string;
    icons?: Array<{ src?: string; sizes?: string; type?: string; purpose?: string }>;
  };
  expect(manifest.name).toBe("与尔");
  expect(manifest.short_name).toBe("与尔");
  expect(manifest.start_url).toBe("./");
  expect(manifest.scope).toBe("./");
  expect(manifest.display).toBe("standalone");
  expect(manifest.orientation).toBe("portrait");
  expect(manifest.icons?.some((icon) => icon.src === "./app-icon.svg" && icon.purpose?.includes("maskable"))).toBe(true);

  const iconResponse = await page.request.get("/app-icon.svg");
  expect(iconResponse.ok()).toBeTruthy();
  expect(iconResponse.headers()["content-type"]).toContain("image/svg+xml");
  expect(await iconResponse.text()).toContain("共享记忆空间图标");

  const serviceWorkerResponse = await page.request.get("/sw.js");
  expect(serviceWorkerResponse.ok()).toBeTruthy();
  const serviceWorker = await serviceWorkerResponse.text();
  expect(serviceWorker).toContain("CORE_ASSETS");
  expect(serviceWorker).toContain("/manifest.webmanifest");
  expect(serviceWorker).toContain("/app-icon.svg");
  expect(serviceWorker).toContain('pathname.startsWith("/api/")');
});

test("V3 今日灵感展示来源并保持候选，支持接下、划掉和存入记忆", async ({ page }) => {
  const inputs: Array<{ city?: string; preference?: string }> = [];
  await page.route("**/api/today-inspirations/generate", async (route) => {
    inputs.push(route.request().postDataJSON());
    const suggestions = inputs.length === 1
      ? ["周末安静书展", "在家复刻喜欢的菜", "听一次民俗小讲座"]
      : ["去看手作展"];
    await route.fulfill({ json: {
      seeds: suggestions.map((title) => ({
        title, content: "留半天一起慢慢体验。", reason: "符合你们喜欢的周末节奏。",
        kindHint: "side", tags: ["书店"], source: "ai",
        sources: [{ title: "活动原文", url: "https://example.test/exhibit" }]
      })),
      provider: { engine: "ai", status: "ready", message: "已联网搜索周末线索。" }
    } });
  });

  await page.goto("/");
  await openPrototypeTab(page, "想法");
  const panel = todayInspirationPanel(page);
  await page.getByRole("button", { name: "今日灵感", exact:true }).click();
  await expectTodayInspirationCandidateCount(page, 0);
  await panel.getByLabel("搜索城市").fill("北京");
  await panel.getByRole("button", { name: "找周末灵感" }).click();
  await expectTodayInspirationCandidateCount(page, 3);
  await panel.getByRole("button",{name:"下一条灵感"}).click();
  await expect(panel.locator("article:visible")).toHaveCount(1);
  await panel.getByRole("button",{name:"上一条灵感"}).click();
  const face=panel.locator(".deck-face:visible");
  const bounds=(await face.boundingBox())!;
  await page.mouse.move(bounds.x+12,bounds.y+18);
  await page.mouse.down();
  await page.mouse.move(bounds.x+bounds.width*.6,bounds.y+18,{steps:6});
  await page.mouse.up();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(panel.locator(".gallery-poster[aria-pressed=true]")).toHaveCount(1);
  await panel.getByRole("button",{name:"下一条灵感"}).click();
  await expect(panel.getByRole("link", { name: "活动原文" }).first()).toHaveAttribute("href", "https://example.test/exhibit");
  await expect(page.getByLabel("游戏化提案")).toHaveCount(0);
  expect(inputs[0].city).toBe("北京");
  await panel.getByRole("button", { name: "少推荐这类" }).first().click();
  await acceptTodayInspirationAsProposal(page, "周末安静书展");
  await tasks(page);
  await expect(page.getByLabel("游戏化提案")).toContainText("周末安静书展");
  await page.getByRole("button",{name:"今日灵感"}).click();
  await dismissTodayInspiration(page, "在家复刻喜欢的菜");
  await saveTodayInspirationAsMemory(page, "听一次民俗小讲座");

  await openPrototypeTab(page, "想法");
  await page.getByRole("button",{name:"今日灵感"}).click();
  await panel.getByRole("button", { name: "找周末灵感" }).click();
  await expect(panel).toContainText("去看手作展");
  await expectTodayInspirationCandidateCount(page, 3);
  expect(inputs[1].preference).toContain("书店");
  await page.reload();
  await openPrototypeTab(page, "想法");
  await page.getByRole("button", { name: "今日灵感", exact:true }).click();
  await expect(panel).toContainText("去看手作展");
  expect(inputs).toHaveLength(2);
  const poster = panel.locator(".gallery-poster[aria-pressed=true]");
  await poster.scrollIntoViewIfNeeded();
  const box=(await poster.boundingBox())!;
  const client=await page.context().newCDPSession(page);
  const point={x:box.x+box.width/2,y:box.y+box.height*.85};
  await client.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[point]});
  await client.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{...point,y:point.y-86}]});
  await client.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
  await expect(panel.locator(".gallery-poster")).toHaveCount(2);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await tasks(page);
  await expect(page.getByLabel("游戏化提案")).toContainText("去看手作展");
});

test("周末灵感定位控件在窄屏上是一行", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/");
  await openPrototypeTab(page, "想法");
  await page.getByRole("button", { name: "今日灵感", exact:true }).click();
  const control = page.getByRole("switch", { name: "用我的位置找灵感" });
  await expect(control).toBeVisible();
  await expect(control).toHaveAttribute("aria-checked", "false");
  const dimensions = await control.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    const field = element.parentElement?.querySelector("input")?.getBoundingClientRect();
    return { height: rect.height, width: rect.width, centerOffset: field ? Math.abs(rect.top + rect.height / 2 - field.top - field.height / 2) : Infinity };
  });
  expect(dimensions.width).toBeLessThan(44);
  expect(dimensions.centerOffset).toBeLessThan(4);

});

test("V3 周末灵感定位独立于足迹共享", async ({ page, context }) => {
  await context.setGeolocation({ latitude: 39.92, longitude: 116.40, accuracy: 15 });
  await context.grantPermissions(["geolocation"]);
  await page.addInitScript(() => {
    class Point {
      constructor(public lng: number, public lat: number) {}
    }
    Object.assign(window, {
      BMap: {
        Point,
        Convertor: class {
          translate(points: Point[], _from: number, _to: number, callback: (result: { status: number; points: Point[] }) => void) {
            callback({ status: 0, points });
          }
        },
        Geocoder: class {
          getLocation(_point: Point, callback: (result: unknown) => void) {
            callback({ addressComponents: { city: "北京市", district: "东城区" } });
          }
        }
      }
    });
  });

  const calls: unknown[] = [];
  let footprintWrites = 0;
  await page.route("**/api/v2/spaces/*/footprint-*", (route) => {
    if (route.request().method() !== "GET") footprintWrites += 1;
    return route.continue();
  });
  await page.route("**/api/today-inspirations/generate", async (route) => {
    calls.push(route.request().postDataJSON());
    await route.fulfill({ json: { seeds: [{
      title: "周末一起读书", content: "找一本喜欢的书。", reason: "一起读过几本书。", kindHint: "side", tags: ["书店"], source: "ai"
    }], provider: { engine: "ai", status: "ready", message: "已联网搜索周末线索。" } } });
  });
  await page.goto("/");
  await openPrototypeTab(page, "想法");
  const panel = todayInspirationPanel(page);
  await page.getByRole("button", { name: "今日灵感", exact:true }).click();
  await expect(panel.getByRole("switch", { name: "用我的位置找灵感" })).toHaveAttribute("aria-checked", "false");
  expect(calls).toHaveLength(0);
  await panel.getByRole("switch", { name: "用我的位置找灵感" }).click();
  await expect(panel).toContainText("周末一起读书");
  await expect(panel.getByLabel("搜索城市")).toHaveValue("北京市");
  expect(calls).toHaveLength(1);
  expect(calls[0]).toMatchObject({ city: "北京市", location: { city: "北京市", district: "东城区" } });
  expect(footprintWrites).toBe(0);
  await page.reload();
  await openPrototypeTab(page, "想法");
  await page.getByRole("button", { name: "今日灵感", exact:true }).click();
  await expect(panel.getByRole("switch", { name: "用我的位置找灵感" })).toHaveAttribute("aria-checked", "true");
  expect(calls).toHaveLength(1);
  await panel.getByLabel("搜索城市").fill("杭州");
  await panel.getByRole("button",{name:/再看看|找周末灵感/}).click();
  await expect.poll(()=>calls.length).toBe(2);
  expect(calls[1].city).toBe("杭州");
  expect(calls[1].location).toBeUndefined();
  await page.reload();
  await openPrototypeTab(page, "想法");
  await page.getByRole("button", { name: "今日灵感", exact: true }).click();
  await expect(panel.getByLabel("搜索城市")).toHaveValue("杭州");
  await expect(panel.getByRole("switch", { name: "用我的位置找灵感" })).toHaveAttribute("aria-checked", "false");
});

test("V3 足迹页展示真实地图并保护私密区域共享边界", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => window.localStorage.clear());
  await page.reload();
  await page.waitForLoadState("networkidle");

  await openPrototypeTab(page, "足迹");
  const footprintView = page.getByLabel("足迹页面");
  await expect(footprintView.getByRole("switch", { name: "共享我的位置" })).toHaveCount(0);
  await expect(page.locator(".footprint-map.real-map .map-area")).toHaveCount(0);
  await expect(page.locator(".footprint-map .map-attribution")).toHaveCount(0);
  if ((await page.locator(".footprint-baidu-map").count()) > 0) {
    await expect(page.getByLabel("足迹纪念地图")).toHaveAttribute("data-map-provider", "baidu");
  } else {
    await expect(page.locator(".footprint-leaflet-map .leaflet-control-zoom-in")).toBeVisible();
    await expect(page.getByLabel("足迹纪念地图")).toHaveAttribute("data-map-provider", "openstreetmap");
  }
  await expect(page.getByLabel(/地图比例尺：/)).toBeVisible();
  await expect
    .poll(async () => page.locator(".footprint-map-scale-line").evaluate((element) => element.getBoundingClientRect().width))
    .toBeLessThanOrEqual(64);
  await expect(page.getByLabel("我的小猫咪：打瞌睡")).toBeVisible();
  await expect(page.getByLabel("TA 的小猫咪：打瞌睡")).toBeVisible();
  const catPicker = page.getByLabel("足迹猫咪头像选择");
  await expect(catPicker).toContainText("三花");
  await expect(catPicker).toContainText("银渐层");
  await catPicker.getByRole("button", { name: "我的头像：黑猫" }).click();
  await expect(catPicker.getByRole("button", { name: "我的头像：黑猫" })).toHaveClass(/active/);
  await expect(page.getByLabel("已点亮区域")).toContainText("靠窗咖啡店片区");
  await expect(page.getByLabel("待探索区域")).toContainText("接下附近探索灵感后");
  await expect(page.getByLabel("足迹纪念地图")).not.toContainText("已点亮：靠窗咖啡店片区");
  await expect(page.getByRole("button", { name: "校准我的位置" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "切换模拟位置" })).toHaveCount(0);
  await expect(page.getByLabel("足迹纪念地图")).not.toContainText("点击地图确认我的位置");

});

test("百度地图搜索地点后保存足迹纪念并返回当前位置", async ({ page }) => {
  await installBaiduFixture(page);
  await page.goto("/");
  await page.evaluate(() => window.localStorage.clear());
  await page.reload();
  await openPrototypeTab(page, "足迹");
  await expect(page.locator(".footprint-baidu-map")).toBeVisible();
  const locateButton = page.getByRole("button", { name: "定位到我的位置" });
  await expect(locateButton).toBeVisible();
  await locateButton.click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __footprintMapState: { center: { lng: number } } }).__footprintMapState.center.lng)).toBe(120.19);

  await page.evaluate(() => {
    const state = (window as unknown as { __footprintMapState: { clickMap: (point: unknown) => void } }).__footprintMapState;
    state.clickMap({ lat: 30.27, lng: 120.18 });
  });
  let placeDialog = page.getByRole("dialog", { name: "点击附近的小花店" });
  await expect(placeDialog).toContainText("生活服务");
  await page.locator(".app-modal-backdrop").click({ position: { x: 4, y: 4 } });
  await expect(placeDialog).toHaveCount(0);

  await page.getByLabel("搜索地图位置").fill("旧查询");
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __footprintMapState: { keyword: string } }).__footprintMapState.keyword))
    .toBe("旧查询");
  await page.getByLabel("搜索地图位置").fill("小街");
  const searchResults = page.getByLabel("地图位置搜索结果");
  await expect(searchResults).toContainText("小街咖啡");
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __footprintMapState: { keyword: string } }).__footprintMapState.keyword))
    .toBe("小街");
  await page.waitForTimeout(600);
  await expect(searchResults).not.toContainText("旧结果咖啡");
  await page.locator(".footprint-baidu-map").click({ position: { x: 20, y: 210 } });
  await expect(searchResults).toHaveCount(0);
  await page.getByLabel("搜索地图位置").fill("小街");
  await expect(page.getByLabel("地图位置搜索结果")).toContainText("小街咖啡");
  await searchResults.getByRole("button", { name: /小街咖啡/ }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __footprintMapState: { center: { lng: number } } }).__footprintMapState.center.lng)).toBe(120.17);
  placeDialog = page.getByRole("dialog", { name: "小街咖啡" });
  await expect(placeDialog).toContainText("杭州 河滨路 18 号");
  await placeDialog.getByRole("button", { name: "收藏地点" }).click();
  await expect(page.getByLabel("足迹地图地点标记")).toContainText("收藏");
  await expect.poll(() => baiduMarkers(page)).toEqual(["★"]);
  await baiduMarkers(page, { symbol: "★", via: "label" });
  placeDialog = page.getByRole("dialog", { name: "小街咖啡" });
  await expect(placeDialog).toContainText("小街咖啡");
  await placeDialog.getByRole("button", { name: "取消收藏" }).click();
  await expect.poll(() => baiduMarkers(page)).toEqual([]);
  await placeDialog.getByRole("button", { name: "收藏地点" }).click();
  await placeDialog.getByRole("button", { name: "点亮足迹" }).click();

  await expect(page.getByLabel("已点亮区域")).toContainText("小街咖啡");
  await expect(page.getByRole("dialog", { name: "小街咖啡" })).toBeVisible();
  await expect(page.getByLabel("足迹地图地点标记")).toContainText("小街咖啡");
  await expect(page.getByLabel("已点亮区域").getByRole("button", { name: /小街咖啡/ }).locator(".footprint-cover-placeholder")).toBeVisible();
  await expect.poll(() => baiduMarkers(page)).toEqual(["👣★"]);
  await baiduMarkers(page, { symbol: "👣★", via: "label" });
  placeDialog = page.getByRole("dialog", { name: "小街咖啡" });
  await expect(placeDialog).toBeVisible();
  await placeDialog.getByRole("button", { name: "关闭弹窗" }).click();
  await expect(placeDialog).toHaveCount(0);
  const litPlaceCard = page.getByLabel("已点亮区域").getByRole("button", { name: /小街咖啡/ });
  await litPlaceCard.click();
  const editorDialog = page.getByRole("dialog", { name: "小街咖啡" });
  await expect(editorDialog.getByRole("button", { name: "取消", exact: true })).toBeVisible();
  await expect(editorDialog.getByRole("button", { name: "保存", exact: true })).toBeVisible();
  await page.locator(".app-modal-backdrop").click({ position: { x: 4, y: 4 } });
  await expect(editorDialog).toHaveCount(0);

  await litPlaceCard.click();
  let editor = page.getByRole("dialog", { name: "小街咖啡" });
  await editor.getByLabel("足迹游玩备注").fill("取消后不应保存");
  await editor.getByRole("button", { name: "取消", exact: true }).click();
  await expect(editor).toHaveCount(0);
  await litPlaceCard.click();
  editor = page.getByRole("dialog", { name: "小街咖啡" });
  await expect(editor.getByLabel("足迹游玩备注")).toHaveValue("");
  await editor.getByLabel("足迹游玩备注").fill("雨天坐在窗边，桂花拿铁很好喝。");
  await editor.getByLabel("上传地点实拍封面").setInputFiles({
    name: "coffee.png",
    mimeType: "image/png",
    buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p6kAAAAASUVORK5CYII=", "base64")
  });
  await expect(editor.getByRole("img", { name: "小街咖啡待上传实拍封面" })).toHaveAttribute("src", /^blob:/);
  await editor.getByRole("button", { name: "保存", exact: true }).click();
  await expect(editor).toHaveCount(0);
  await litPlaceCard.click();
  const savedEditor = page.getByRole("dialog", { name: "小街咖啡" });
  await expect(savedEditor.getByLabel("足迹游玩备注")).toHaveValue("雨天坐在窗边，桂花拿铁很好喝。");
  await expect(savedEditor.getByRole("img", { name: "小街咖啡代表图片" })).toHaveAttribute("src", /^blob:/);
  await savedEditor.getByRole("button", { name: "转为共享" }).click();
  await respondConfirm(page);
  await savedEditor.getByRole("button", { name: "关闭弹窗" }).click();

  await expect(page.getByRole("button", { name: "定位到我的位置" })).toBeVisible();
  await page.getByRole("button", { name: "定位到我的位置" }).click();
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __footprintMapState: { center: { lng: number } } }).__footprintMapState.center.lng))
    .toBeCloseTo(120.19, 5);
});

test("足迹本地体验只显示地图定位入口", async ({ page }) => {
  await page.goto("/");
  await openPrototypeTab(page, "足迹");
  const view = page.getByLabel("足迹页面");
  await expect(view.getByRole("button", { name: "定位到我的位置" })).toBeVisible();
  await expect(view.getByRole("switch", { name: "共享我的位置" })).toHaveCount(0);
  await expect(view.getByLabel("足迹模式")).toHaveCount(0);
  await expect(view.getByText("地图 API", { exact: true })).toHaveCount(0);
  await expect(view.getByText("服务端模式", { exact: true })).toHaveCount(0);
  await expect(view.getByText("双方可看到当前最新位置")).toHaveCount(0);
});

test("双人足迹只在位置同步成功后显示共享，关闭就清除对方可见位置", async ({ page, browser }) => {
  await page.context().grantPermissions(["geolocation"]);
  await page.context().setGeolocation({ latitude: 39.9, longitude: 116.4, accuracy: 20 });
  const partner = await joinTwoPersonSpace(page, browser, "位置共享试用");
  await openPrototypeTab(page, "足迹");
  const sharing = page.getByRole("switch", { name: "共享我的位置" });
  await expect(sharing).toBeVisible({ timeout: 2500 });
  await expect(sharing).toHaveAttribute("aria-checked", "false");
  await sharing.click();
  await respondConfirm(page, false);
  await expect(sharing).toHaveAttribute("aria-checked", "false");
  let releaseFirstLocation!: () => void;
  const firstLocationGate = new Promise<void>((resolve) => { releaseFirstLocation = resolve; });
  await page.route("**/api/v2/spaces/*/footprint-location", async (route) => {
    await firstLocationGate;
    await route.continue();
  });
  await sharing.click();
  await respondConfirm(page, true);
  await expect(page.getByText("正在定位和同步", { exact: true })).toBeVisible();
  await expect(sharing).toHaveAttribute("aria-checked", "false");
  releaseFirstLocation();
  await expect(page.getByText("正在与 TA 共享位置", { exact: true })).toBeVisible();
  await expect(sharing).toHaveAttribute("aria-checked", "true");

  const { spaceId, token } = await partner.evaluate(() => JSON.parse(localStorage.getItem("shared-memory-space:v2-session")!));
  const url = `/api/v2/spaces/${spaceId}/content`;
  const readSharedLocations = async () => {
    const response = await partner.request.get(url, { headers: { Authorization: `Bearer ${token}` } });
    expect(response.ok()).toBe(true);
    return (await response.json()).content.footprintLocations;
  };
  expect(await readSharedLocations()).toEqual([expect.objectContaining({ lat: 39.9, lng: 116.4 })]);

  await sharing.click();
  await expect(sharing).toHaveAttribute("aria-checked", "false");
  await expect(page.getByText("位置共享已关闭", { exact: true })).toBeVisible();
  expect(await readSharedLocations()).toEqual([]);
  await partner.context().close();
});

test("全局主题沿用足迹配色且底部导航提示当前页面", async ({ page }) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "空间视图" });
  const tabs = [
    ["记录", ".diary-cover"],
    ["想法", ".today-inspiration-panel"],
    ["记忆", ".memory-section"],
    ["足迹", ".footprint-map"],
    ["设置", ".v2-space-panel"]
  ] as const;
  const resolveToken = (token: string) => page.evaluate((cssVar) => {
    const probe = document.createElement("div");
    probe.style.backgroundColor = `var(${cssVar})`;
    document.body.appendChild(probe);
    const color = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return color;
  }, token);
  const paper = await resolveToken("--paper");
  const glassDock = await resolveToken("--glass-dock-bg");
  const glassPill = await resolveToken("--glass-pill-bg");
  const dockPill = nav.locator(".glass-active-pill");
  let previousPillX = -1;
  for (const [name, selector] of tabs) {
    const item = nav.getByRole("button", { name, exact: true });
    await item.click();
    if (selector === ".today-inspiration-panel") await page.getByRole("button",{name:"今日灵感"}).click();
    await expect(page.locator(".phone-frame")).toHaveCSS("background-color", paper);
    await expect(page.locator(selector).first()).toBeVisible();
    await expect(nav).toHaveCSS("background-color", glassDock);
    await expect(nav).toHaveCSS("position", "absolute");
    await expect(nav.locator('[aria-current="page"]')).toHaveCount(1);
    await expect(item).toHaveAttribute("aria-current", "page");
    await expect(dockPill).toHaveCSS("background-color", glassPill);
    await expect(dockPill).toHaveAttribute("data-ready", "true");
    const pillX = await dockPill.evaluate((el) => Number.parseFloat(getComputedStyle(el).getPropertyValue("--pill-x")));
    expect(pillX).toBeGreaterThan(previousPillX);
    previousPillX = pillX;
    const bounds = await item.boundingBox();
    expect(bounds?.height).toBeGreaterThanOrEqual(44);
  }
  // 切换至鼠尾草茶主题后，画布纸面与磨砂导航胶囊跟随主题色变化
  await page.evaluate(() => {
    localStorage.setItem("yuer:ui-theme", "sage");
  });
  await page.reload();
  const sagePaper = await resolveToken("--paper");
  const sageGlassPill = await resolveToken("--glass-pill-bg");
  expect(sagePaper).not.toBe(paper);
  expect(sageGlassPill).not.toBe(glassPill);
  await expect(page.locator(".phone-frame")).toHaveCSS("background-color", sagePaper);
  await expect(dockPill).toHaveCSS("background-color", sageGlassPill);
});

test("底部导航各页面保持同一手机视口高度", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => window.localStorage.clear());
  await page.reload();
  await page.waitForLoadState("networkidle");

  const phoneFrame = page.locator(".phone-frame");
  const baselineHeight = await phoneFrame.evaluate((element) => element.getBoundingClientRect().height);
  expect(Math.round(baselineHeight)).toBe(page.viewportSize()?.height);

  for (const tab of ["记录", "想法", "记忆", "足迹", "设置"] as const) {
    await openAppTab(page, tab);
    const height = await phoneFrame.evaluate((element) => element.getBoundingClientRect().height);
    expect(Math.round(height)).toBe(Math.round(baselineHeight));
    const blackButtons = await page.locator("button").evaluateAll((buttons) =>
      buttons
        .filter((button) => getComputedStyle(button).backgroundColor === "rgb(47, 42, 37)")
        .map((button) => button.textContent?.trim() || button.getAttribute("aria-label") || "未命名按钮")
    );
    expect(blackButtons).toEqual([]);
  }

  await page.setViewportSize({ width: page.viewportSize()!.width, height: 640 });
  await openAppTab(page, "设置");
  const scrollMetrics = await page.locator(".phone-content").evaluate((element) => ({
    clientHeight: element.clientHeight,
    scrollHeight: element.scrollHeight,
    overflowY: getComputedStyle(element).overflowY
  }));
  expect(scrollMetrics.clientHeight).toBeLessThan(640);
  expect(scrollMetrics.scrollHeight).toBeGreaterThan(scrollMetrics.clientHeight);
  expect(scrollMetrics.overflowY).toMatch(/auto|scroll/);
});

test("纯附件直接发布想法并由本人删除",async ({page,browser})=>{
  const partner=await joinTwoPersonSpace(page,browser,"附件验收");
  try {
    await openIdeaComposer(page);
    await page.getByLabel("添加附件").setInputFiles([
      {name:"声音.wav",mimeType:"audio/wav",buffer:Buffer.from("RIFFtest")},
      {name:"短片.mp4",mimeType:"video/mp4",buffer:Buffer.from("test")}
    ]);
    await page.getByRole("button",{name:"发布",exact:true}).click();
    const card=page.locator(".record-card").first();
    await expect(card).toBeVisible();
    await card.click();
    await expect(page.locator("audio").first()).toBeAttached();
    await expect(page.locator("video").first()).toBeAttached();
    await expect(page.getByRole("button",{name:"删除想法"})).toBeVisible();
    await partner.reload();
    await openAppTab(partner,"想法");
    await partner.locator(".record-card").first().click();
    await expect(partner.locator("audio")).toBeAttached();
    await expect(partner.locator("video")).toBeAttached();
    await expect(partner.getByRole("button",{name:"删除想法"})).toHaveCount(0);
    const removed = page.waitForResponse(r=>r.request().method()==="DELETE" && r.url().includes("/records/"));
    await page.getByRole("button",{name:"删除想法"}).click();
    await respondConfirm(page,true);
    expect((await removed).status()).toBe(204);
    await expect(card).toHaveCount(0);
  } finally { await partner.close(); }
});

test("双人空间从写记录保存私密草稿、发布记录并跨设备留言", async ({ page, browser }) => {
  const partner = await joinTwoPersonSpace(page, browser, "想法验收");
  try {
    await openIdeaComposer(page);
    const input = page.getByLabel("记录内容", { exact:true });
    await input.fill("私密的书单");
    await page.getByRole("button", { name: "更多", exact: true }).click();
    await page.getByRole("button", { name: "保存草稿", exact: true }).click();
    await expect(page.getByLabel("草稿箱")).toContainText("私密的书单");
    await input.fill("一起读书吧");
    await page.getByRole("button", { name:"发布",exact:true }).click();
    const sharedCard = page.locator(".record-card").filter({ hasText: "一起读书吧" });
    await expect(sharedCard).toBeVisible();
    await expect(sharedCard.locator(".record-comment-badge")).toHaveText("0");
    await expect(sharedCard.locator(".record-comment-badge")).not.toHaveClass(/has-comments/);

    await openIdeaComposer(partner);
    await expect(partner.getByText("私密的书单")).toHaveCount(0);
    await partner.getByRole("button", { name: "返回想法" }).click();
    await partner.reload();
    await openAppTab(partner, "想法");
    await expect(partner.locator(".record-card").filter({ hasText: "一起读书吧" })).toBeVisible();
    await expect(partner.locator(".nav-unread")).toHaveCount(0);
    await partner.locator(".record-card").filter({ hasText: "一起读书吧" }).click({ timeout: 6000 });
    await partner.getByLabel("记录回复输入").fill("周六见");
    await partner.getByRole("button", { name: "发布留言" }).click();
    await expect(partner.getByLabel("共享记录留言")).toContainText("周六见");
    await openAppTab(page, "记录");
    await openAppTab(page, "想法");
    const updatedCard = page.locator(".record-card").filter({ hasText: "一起读书吧" });
    await expect(updatedCard.locator(".record-comment-badge")).toHaveText("1");
    await expect(updatedCard.locator(".record-comment-badge")).toHaveClass(/has-comments/);
    await expect(updatedCard.locator(".record-comment-badge")).toHaveClass(/has-unread/);
    await expect(page.locator(".nav-unread")).toHaveText("1");
    await page.reload();
    await openAppTab(page, "记录");
    await expect(page.locator(".nav-unread")).toHaveText("1");
    await openAppTab(page, "想法");
    await expect(updatedCard.locator(".comment-unread")).toBeVisible();
    await expect(partner.locator(".nav-unread")).toHaveCount(0);
    await expect(page.locator(".diary-cover svg")).toHaveCount(0);
    const themeSnapshots = await page.evaluate(() => {
      function rgba(value: string) {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 1;
        const ctx = canvas.getContext("2d")!;
        ctx.fillStyle = value;
        ctx.fillRect(0, 0, 1, 1);
        return Array.from(ctx.getImageData(0, 0, 1, 1).data);
      }
      function blend(front: number[], back: number[]) {
        const a = front[3] / 255;
        return front.slice(0, 3).map((channel, i) => channel * a + back[i] * (1 - a)).concat(255);
      }
      function background(node: Element): number[] {
        const parent = node.parentElement ? background(node.parentElement) : [255, 255, 255, 255];
        return blend(rgba(getComputedStyle(node).backgroundColor), parent);
      }
      function luminance(rgb: number[]) {
        return rgb.slice(0, 3).reduce((sum, c, i) => {
          const v = c / 255;
          return sum + (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4) * [0.2126, 0.7152, 0.0722][i];
        }, 0);
      }
      const prevTheme = document.documentElement.getAttribute("data-theme");
      const out: { theme: string; navBg: string; navRatio: number; commentRatio: number; dotBg: string }[] = [];
      for (const theme of ["warm", "sage", "sakura", "night", "rose"]) {
        if (theme === "warm") document.documentElement.removeAttribute("data-theme");
        else document.documentElement.setAttribute("data-theme", theme);
        const nav = document.querySelector(".nav-unread")!;
        const comment = document.querySelector(".record-comment-badge.has-unread")!;
        const dot = document.querySelector(".comment-unread")!;
        const navBg = background(nav);
        const navFg = blend(rgba(getComputedStyle(nav).color), navBg);
        const navPair = [luminance(navBg), luminance(navFg)].sort((a, b) => a - b);
        const commentBg = background(comment);
        const commentFg = blend(rgba(getComputedStyle(comment).color), commentBg);
        const commentPair = [luminance(commentBg), luminance(commentFg)].sort((a, b) => a - b);
        out.push({
          theme,
          navBg: getComputedStyle(nav).backgroundColor,
          navRatio: (navPair[1] + 0.05) / (navPair[0] + 0.05),
          commentRatio: (commentPair[1] + 0.05) / (commentPair[0] + 0.05),
          dotBg: getComputedStyle(dot).backgroundColor
        });
      }
      if (prevTheme) document.documentElement.setAttribute("data-theme", prevTheme);
      else document.documentElement.removeAttribute("data-theme");
      return out;
    });
    expect(new Set(themeSnapshots.map(item => item.navBg)).size).toBe(5);
    expect(new Set(themeSnapshots.map(item => item.dotBg)).size).toBe(5);
    for (const item of themeSnapshots) {
      expect(item.navBg, item.theme).not.toBe("rgb(207, 39, 66)");
      expect(item.dotBg, item.theme).not.toBe("rgb(207, 39, 66)");
      expect(item.navRatio, `${item.theme} 底栏未读微胶囊对比度`).toBeGreaterThanOrEqual(4.5);
      expect(item.commentRatio, `${item.theme} 卡片未读气泡对比度`).toBeGreaterThanOrEqual(4.5);
    }
    await updatedCard.click();
    await expect(page.getByLabel("共享记录留言")).toContainText("周六见");
    await expect(page.getByText("以下是新留言")).toBeVisible();
    await expect(page.locator(".nav-unread")).toHaveCount(0);
  } finally {
    await partner.context().close();
  }
});

test("空间改名与个人导入支持本机照片、重复预览和双方隔离", async ({ page, browser }) => {
  const partner = await joinTwoPersonSpace(page, browser, "初名");
  try {
    const panel = page.getByRole("region", { name: "双人空间" });
    const manage = await openSettingsDialog(page, "管理空间");
    await manage.getByRole("button", { name: "修改空间名称" }).click();
    await manage.getByLabel("新空间名称").fill("春日");
    await manage.getByRole("button", { name: "保存", exact: true }).click();
    await expect(panel).toContainText("春日");
    await manage.getByRole("button", { name: "修改我的称呼" }).click();
    await manage.getByLabel("新称呼").fill("小树");
    await manage.getByRole("button", { name: "保存", exact: true }).click();
    await expect(panel).toContainText("小树");
    await manage.getByRole("button", { name: "关闭管理空间" }).click();
    await expect(manage).toHaveCount(0);
    await refreshTwoPersonSpace(partner);
    await expect(partner.getByLabel("双人空间")).toContainText("春日");
    const photo = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    const content = {
      drafts: [{ id: "draft-1", author: "me", content: "私密初稿", createdAt, updatedAt: createdAt },
        { id: "draft-2", author: "partner", content: "不应发送的内容", createdAt, updatedAt: createdAt }],
      records: [{ id: "record-1", author: "me", content: "合并的照片", mediaAssetIds: [photo], memoryCardIds: [], createdAt }],
      memories: [], suggestions: [], proposals: [], inspirations: [{
        id: "accepted-1", title: "旧灵感", content: "已接下", tags: [], owner: "me", status: "accepted",
        kindHint: "side", reason: "周末", generatedAt: createdAt, updatedAt: createdAt
      }], footprintAreas: [], footprintFavorites: []
    };
    const backup = { name: "本机.zip", mimeType: "application/zip", buffer: Buffer.from(zipSync({
      "data.json": strToU8(JSON.stringify({ kind: "weixin-local-backup", version: 1, data: content, comments: [], images: { [photo]: "image/png" } })),
      ["media/" + photo]: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p6kAAAAASUVORK5CYII=", "base64")
    })) };
    const backupDialog = await openSettingsDialog(page, "备份与恢复");
    const tools = backupDialog.getByRole("region", { name: "个人数据", exact: true });
    const previewRequest = page.waitForRequest(r => r.url().endsWith("/import"));
    await tools.locator('input[type="file"]').setInputFiles(backup);
    expect((await previewRequest).postData()).not.toContain("不应发送的内容");
    await expect(tools.getByRole("row").filter({ hasText: "灵感" }).locator("td").last()).toHaveText("1");
    await tools.getByRole("button", { name: "确认合并" }).click();
    await expect(tools).toContainText("已合并");
    await tools.locator('input[type="file"]').setInputFiles(backup);
    await expect(tools).toContainText("没有可新增的内容");
    await partner.reload();
    await openAppTab(partner, "想法");
    const card = partner.locator(".record-card").filter({ hasText: "合并的照片" });
    await expect(card).toBeVisible();
    await card.click();
    await expect(partner.locator(".record-detail-card img").first()).toHaveAttribute("src", /^blob:/);
    await openIdeaComposer(partner);
    await expect(partner.getByText("私密初稿")).toHaveCount(0);
  } finally { await partner.context().close(); }
});

test("个人 JSON 和 ZIP 能恢复自己的私密记忆", async ({ page, browser }) => {
  const partner = await joinTwoPersonSpace(page, browser, "备份恢复");
  try {
    await openAppTab(page, "记忆");
    await createShortMemory(page, "密封书签", "只给自己", "私密");
    const cards = page.getByLabel("记忆卡片列表", { exact: true });
    for (const format of ["JSON", "ZIP"] as const) {
      await expect(cards).toContainText("密封书签");
      await openAppTab(page, "设置");
      const download = await downloadPersonalBackup(page, format);
      await openAppTab(page, "记忆");
      await memoryScope(page, "私密").click();
      await cards.getByRole("button", { name: /密封书签/ }).click();
      await page.getByRole("button", { name: "删除私密" }).click();
      await respondConfirm(page);
      await expect(cards).not.toContainText("密封书签");
      await openAppTab(page, "设置");
      const backup = await openSettingsDialog(page, "备份与恢复");
      const tools = backup.getByRole("region", { name: "个人数据", exact: true });
      await tools.locator('input[type="file"]').setInputFiles({
        name: download.suggestedFilename(), mimeType: "application/octet-stream", buffer: await readFile(await download.path())
      });
      await tools.getByRole("button", { name: "确认合并" }).click({ timeout: 4000 });
      await expect(tools).toContainText("已合并");
      await backup.getByRole("button", { name: "关闭备份与恢复" }).click();
      await expect(backup).toHaveCount(0);
      await openAppTab(page, "记忆");
      await memoryScope(page, "私密").click();
      await expect(cards).toContainText("密封书签");
    }
    await partner.reload();
    await openAppTab(partner, "记忆");
    await expect(partner.getByLabel("记忆卡片列表", { exact: true })).not.toContainText("密封书签");
  } finally { await partner.context().close(); }
});

test("两端各选自己的猫咪，足迹自动同步，刷新保留", async ({ page, browser }) => {
  const partner = await joinTwoPersonSpace(page, browser, "猫咪同步");
  try {
    for (const p of [page, partner]) {
      await openAppTab(p, "足迹");
      const picker = p.getByLabel("足迹猫咪头像选择");
      await expect(picker.getByRole("button", { name: /^TA 的头像/ })).toHaveCount(0);
      await expect(picker.locator(".partner-cat")).toHaveCount(0);
    }
    await page.getByLabel("我的头像：橘猫").click();
    await partner.getByLabel("我的头像：黑猫").click();
    await expect(page.locator(".resting-cat .cat-illustration.black")).toBeVisible();
    await expect(partner.locator(".resting-cat .cat-illustration.orange")).toBeVisible();
    const cats = page.getByLabel("足迹猫咪头像选择");
    expect(await cats.locator("svg").evaluateAll(icons => icons.every(icon => {
      const parent = icon.parentElement!.getBoundingClientRect();
      const rect = icon.getBoundingClientRect();
      return rect.width > 0 && rect.left >= parent.left && rect.right <= parent.right &&
        rect.top >= parent.top && rect.bottom <= parent.bottom;
    }))).toBe(true);
    await page.reload();
    await openAppTab(page, "足迹");
    await expect(page.getByLabel("我的头像：橘猫")).toHaveAttribute("aria-pressed", "true");
  } finally { await partner.context().close(); }
});

test("地图服务使用本机百度浏览器密钥，能清除并恢复默认底图", async ({ page }) => {
  await page.goto("/");
  await openAppTab(page, "设置");
  const panel = await openSettingsDialog(page, "地图服务");
  const configure = panel.getByRole("button", { name: /使用自己的百度地图 Key/ });
  await configure.click();
  const dialog = page.getByRole("dialog", { name: "配置百度地图 Key" });
  await dialog.getByLabel("百度地图浏览器 AK").fill("fixture-personal-map");
  await Promise.all([
    page.waitForEvent("domcontentloaded"),
    dialog.getByRole("button", { name: "保存并刷新" }).click()
  ]);
  await openAppTab(page, "设置");
  await openSettingsDialog(page, "地图服务");
  await expect(panel).toContainText("已使用本机密钥");
  await configure.click();
  await Promise.all([
    page.waitForEvent("domcontentloaded"),
    dialog.getByRole("button", { name: "清除并刷新" }).click()
  ]);
  await openAppTab(page, "设置");
  await openSettingsDialog(page, "地图服务");
  await expect(panel).not.toContainText("已使用本机密钥");
  await expect(panel).toContainText("当前使用 OpenStreetMap / ArcGIS 免密钥底图");
});

test("云端空间可从记忆进入问答和周回顾，问答不发送私密卡片", async ({ page, browser }) => {
  const partner = await joinTwoPersonSpace(page, browser, "问答验收");
  try {
    const { spaceId, token } = await page.evaluate(() => JSON.parse(localStorage.getItem("shared-memory-space:v2-session")!));
    for (const visibility of ["private", "shared"]) {
      await page.request.post(`/api/v2/spaces/${spaceId}/memories`, {
        headers: { Authorization: "Bearer " + token },
        data: { visibility, title: visibility, content: visibility + "-sentinel" }
      });
    }
    await page.reload();
    await openAppTab(page, "记忆");
    await expect(page.getByLabel("记忆卡片列表", { exact: true })).toContainText("shared-sentinel");
    await page.getByRole("button", { name: "AI 整理", exact: true }).click({ timeout: 3000 });
    const dialog = page.getByRole("dialog", { name: "整理建议箱" });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("tab", { name: /整理建议箱/ }).click();
    await expect(dialog.getByLabel("每周整理", { exact: true })).toBeVisible();
    await dialog.getByRole("tab", { name: "问 AI 回看" }).click();
    await page.route("**/api/ask-ai", route => route.fulfill({ json: {
      answer: "来自共享卡片", suggestion: { title: "一起读书", content: "周末读书", tags: [] }
    } }));
    const request = page.waitForRequest(req => req.url().endsWith("/api/ask-ai"));
    await dialog.getByLabel("AI 整理问题").fill("回看近期记录");
    await dialog.getByRole("button", { name: "问 AI 整理一下" }).click();
    const payload = (await request).postData();
    expect(payload).toContain("shared-sentinel");
    expect(payload).not.toContain("private-sentinel");
    await dialog.getByRole("button", { name: "转为整理建议" }).click();
    const pending = dialog.getByLabel("整理建议：一起读书");
    await expect(pending).toBeVisible();
    const category = pending.getByLabel("待处理建议归类");
    await category.getByText("计划", { exact: true }).click();
    await expect(category.getByRole("radio", { name: "计划" })).toBeChecked();
    await category.getByText("暂不归类").click();
    await expect(category.getByRole("radio", { name: "暂不归类" })).toBeChecked();
    await pending.getByRole("button", { name: "忽略" }).click();
    await expect(pending).toHaveCount(0);
    await dialog.getByRole("button", { name: "查看已忽略建议" }).click();
    await dialog.getByLabel("已忽略建议：一起读书").getByText("放回建议箱").click();
    await expect(pending).toBeVisible();
    await pending.getByText("存私密").click();
    await expect(pending).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
  } finally { await partner.context().close(); }
});

test("OpenStreetMap 去地图选地点支持点击地图弹详情并收藏、加入想去与点亮", async ({ page }) => {
  await page.route("https://tile.openstreetmap.org/**", (route) => route.fulfill({ status: 204 }));
  await page.route("https://*.tile.openstreetmap.fr/**", (route) => route.fulfill({ status: 204 }));
  await page.route("https://server.arcgisonline.com/**", (route) => route.fulfill({ status: 204 }));
  await page.route("https://nominatim.openstreetmap.org/reverse**", (route) => route.fulfill({
    json: {
      place_id: 7788,
      osm_type: "node",
      osm_id: 7788,
      lat: "31.2304",
      lon: "121.4737",
      name: "梧桐树下小馆",
      category: "amenity",
      type: "cafe",
      address: { city: "上海市", suburb: "徐汇区", road: "安福路" }
    }
  }));
  await page.goto("/");
  await openAppTab(page, "足迹");
  await expect(page.locator(".footprint-leaflet-map")).toBeVisible();
  await expect(page.locator(".map-attribution")).toHaveCount(0);
  const pickerEffect = await page.locator(".footprint-cat-picker .cat-tail-base").first().evaluate((el) => getComputedStyle(el).vectorEffect);
  const mapEffect = await page.locator(".cat-marker .cat-tail-base").first().evaluate((el) => getComputedStyle(el).vectorEffect);
  expect(pickerEffect).toBe("none");
  expect(mapEffect).toBe(pickerEffect);
  await page.getByRole("button", { name: "切换地图风格" }).click();
  await page.getByRole("dialog", { name: "选择地图风格" }).getByRole("option", { name: /静谧夜色/ }).click();
  await expect(page.getByLabel("足迹纪念地图")).toHaveAttribute("data-map-style", "dark");
  await page.getByRole("tab", { name: "到访记录" }).click();
  await page.getByRole("button", { name: "去地图选地点" }).click();
  await expect(page.getByRole("status")).toContainText("点击任意位置");
  const leafletMap = page.locator(".footprint-leaflet-map");
  await expect(leafletMap).toBeVisible();
  await leafletMap.click({ position: { x: 140, y: 160 } });
  const dialog = page.getByRole("dialog", { name: "梧桐树下小馆" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("安福路");
  await dialog.getByRole("button", { name: "收藏地点" }).click();
  await expect(dialog.getByRole("button", { name: "取消收藏" })).toBeVisible();
  await dialog.getByRole("button", { name: "加入想去清单" }).click();
  await expect(dialog.getByRole("button", { name: "已加入想去清单" })).toBeVisible();
  await dialog.getByRole("button", { name: "点亮足迹" }).click();
  await expect(dialog.getByRole("button", { name: "取消点亮" })).toBeVisible();
  await dialog.getByRole("button", { name: "返回" }).click();
  await expect(dialog).toHaveCount(0);
  await page.getByRole("tab", { name: "想去清单" }).click();
  await expect(page.getByRole("heading", { name: "梧桐树下小馆" })).toBeVisible();
  await openAppTab(page, "设置");
  const theme = await openSettingsDialog(page, "界面主题");
  await theme.getByRole("option", { name: /鼠尾草茶/ }).click();
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.theme)).toBe("sage");
  await page.reload();
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.theme)).toBe("sage");
  await openAppTab(page, "足迹");
  await expect(page.getByLabel("足迹纪念地图")).toHaveAttribute("data-map-style", "dark");
});

test("地图全屏保留视野、返回键退出，定位搜索只显示本市餐厅", async ({ page }) => {
  await page.context().grantPermissions(["geolocation"]);
  await page.context().setGeolocation({ latitude:39.95, longitude:116.3 });
  await page.route("**/reverse?**", route => route.fulfill({json:{ name:"海淀", address:{city:"北京市"}}}));
  await page.route("**/search?**", route => route.fulfill({json:[
    {place_id:1,lat:34,lon:108,name:"西安餐厅",address:{city:"西安市"}},
    {place_id:2,lat:39.96,lon:116.3,name:"北京餐厅",address:{city:"北京市"}}
  ]}));
  await page.goto("/");
  await openAppTab(page,"足迹");
  const map = page.getByLabel("足迹纪念地图");
  await map.getByRole("button",{name:"全屏地图",exact:true}).click({timeout:3000});
  await expect.poll(async () => Math.round((await map.boundingBox())!.height)).toBe(page.viewportSize()!.height);
  await map.getByLabel("搜索地图位置").fill("餐厅");
  await map.getByLabel("搜索地图位置").press("Enter");
  const results = map.getByLabel("地图位置搜索结果");
  await expect(results).toContainText("北京餐厅");
  await expect(results).not.toContainText("西安餐厅");
  await expect(map.locator(".cat-marker.partner")).toHaveCount(0, {timeout:2000});
  await page.goBack();
  await expect(map.getByRole("button",{name:"全屏地图",exact:true})).toBeVisible();
  await expect.poll(async () => (await map.boundingBox())!.height).toBeLessThan(450);
  await expect(map.getByLabel("搜索地图位置")).toHaveValue("餐厅");
});

test("到访无照片使用地点封面，历史和回顾一致，地图定位不再打开编辑器", async ({ page }) => {
  const createdAt="2026-12-19T10:00:00Z";
  await page.addInitScript(createdAt => {
    localStorage.setItem("shared-memory-space:v1",JSON.stringify({
      footprintAreas:[{id:"park", name:"春日公园",category:"公园",note:"",createdBy:"me",visibility:"shared",source:"manual",litAt:createdAt,
        center:{lat:39.95,lng:116.3,coordinateSystem:"wgs84"},representativeImageUrl:"https://example.test/cover.png"}],
      records:[{id:"visit",createdAt,author:"me",content:"散步",memoryCardIds:[],mediaAssetIds:[],
        visit:{footprintAreaId:"park",placeName:"春日公园",visitedOn:"2026-12-19",rating:4.5}}]
    }));
  },createdAt);
  await page.route("**/cover.png",route=>route.fulfill({contentType:"image/png",body:Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p6kAAAAASUVORK5CYII=","base64")}));
  await page.goto("/");
  await openAppTab(page,"足迹");
  await page.getByLabel("已点亮区域").getByRole("button",{name:/春日公园/}).click();
  const editor=page.getByRole("dialog",{name:"春日公园"});
  await expect(editor.locator(".visit-compact-row img")).toHaveAttribute("src",/cover.png/,{timeout:2500});
  await expect(editor).toHaveCSS("overflow-y","hidden");
  await page.keyboard.press("Escape");
  await page.getByRole("tab",{name:"回顾"}).click();
  await expect(page.locator(".footprint-review-place img")).toHaveAttribute("src",/cover.png/);
  await page.getByRole("tab",{name:"到访记录"}).click();
  await expect(page.locator(".visit-compact-row img")).toHaveAttribute("src",/cover.png/);
  await page.locator(".visit-compact-row").click();
  await page.getByRole("button",{name:"在地图上查看"}).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("button",{name:"退出全屏"})).toBeVisible();
  const pin=page.locator(".map-target");
  await expect(pin).toHaveText("春日公园");
  await page.goBack();
  await expect(page.getByRole("button",{name:"全屏地图",exact:true})).toBeVisible();
  await expect(pin).toHaveCount(0);
  await page.goForward();
  await expect(pin).toHaveText("春日公园", {timeout:2500});
});

test("拒绝定位时提示开启权限，不查询其他城市", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, "geolocation", {value: undefined}));
  let requests = 0;
  await page.route("**/search?**", route => {
    requests++;
    return route.fulfill({json:[
      {place_id:1,lat:34,lon:108,name:"友仁居西安店",address:{city:"西安市"}},
      {place_id:2,lat:39.96,lon:116.3,name:"友仁居北京店",address:{city:"北京市"}}
    ]});
  });
  await page.goto("/");
  await openAppTab(page,"足迹");
  await page.getByLabel("搜索地图位置").fill("友仁居");
  await page.getByLabel("搜索地图位置").press("Enter");
  await expect(page.getByText("请开启定位权限后搜索附近地点。")).toBeVisible();
  expect(requests).toBe(0);
  await expect(page.getByLabel("切换搜索城市")).toHaveCount(0);
  await expect(page.getByLabel("搜索城市名称")).toHaveCount(0);
  await expect(page.getByRole("button",{name:"不限城市"})).toHaveCount(0);
});

test("全部主题的共享记忆、提案和摘要偏好遵循主题配色并保持可读", async ({ page, browser }) => {
  test.slow();
  const partner = await joinTwoPersonSpace(page, browser, "主题验收");
  try {
    const { spaceId, token } = await page.evaluate(() => JSON.parse(localStorage.getItem("shared-memory-space:v2-session")!));
    for (const visibility of ["private", "shared"]) {
      const response = await page.request.post(`/api/v2/spaces/${spaceId}/memories`, {
        headers: { Authorization: "Bearer " + token },
        data: { visibility, title: visibility === "shared" ? "共同纪念" : "私人纪念", content: "主题可读性检查" }
      });
      expect(response.ok()).toBeTruthy();
    }
    await page.reload();
    await openAppTab(page, "想法");
    await createMainProposal(page, "周末读书", "去书店", "支线");

    for (const theme of uiThemeIds) {
      await page.evaluate(value => localStorage.setItem("yuer:ui-theme", value), theme);
      await page.reload();
      for (const [tab, selector] of [
        ["记忆", ".memory-journal .journal-group"],
        ["想法", ".v2-main-proposal-card"],
        ["设置", ".summary-preference-controls"],
        ["记忆", ".phone-content"],
        ["想法", ".phone-content"],
        ["记录", ".phone-content"],
        ["足迹", ".phone-content"],
        ["设置", ".phone-content"]
      ] as const) {
        await openAppTab(page, tab);
        if(selector === ".v2-main-proposal-card") await tasks(page);
        const summary = selector === ".summary-preference-controls" ? await openSettingsDialog(page, "本周摘要") : null;
        const card = page.locator(selector).first();
        await expect(card).toBeVisible();
        const result = await card.evaluate(element => {
          function rgba(value: string) {
            const canvas = document.createElement("canvas");
            canvas.width = canvas.height = 1;
            const ctx = canvas.getContext("2d")!;
            ctx.fillStyle = value;
            ctx.fillRect(0, 0, 1, 1);
            return Array.from(ctx.getImageData(0, 0, 1, 1).data);
          }
          function blend(front: number[], back: number[]) {
            const a = front[3] / 255;
            return front.slice(0, 3).map((channel, i) => channel * a + back[i] * (1 - a)).concat(255);
          }
          function background(node: Element): number[] {
            const parent = node.parentElement ? background(node.parentElement) : [255,255,255,255];
            return blend(rgba(getComputedStyle(node).backgroundColor), parent);
          }
          function luminance(rgb: number[]) {
            return rgb.slice(0,3).reduce((sum,c,i) => {
              const v = c/255;
              return sum + (v <= 0.04045 ? v/12.92 : ((v+0.055)/1.055)**2.4)*[0.2126,0.7152,0.0722][i];
            },0);
          }
          const failures: string[] = [];
          for (const node of [element,...element.querySelectorAll("*")]) {
            const placeholder = (node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement) && !node.value && node.placeholder;
            if ((!placeholder && !Array.from(node.childNodes).some(n => n.nodeType===Node.TEXT_NODE && n.textContent?.trim())) ||
              !node.getClientRects().length || node.closest(":disabled")) continue;
            const bg=background(node);
            const fg=blend(rgba(getComputedStyle(node, placeholder ? "::placeholder" : null).color),bg);
            const pair=[luminance(bg),luminance(fg)].sort((a,b)=>a-b);
            const ratio=(pair[1]+0.05)/(pair[0]+0.05);
            if (ratio < 4.5) failures.push(`${(placeholder || node.textContent?.trim())?.slice(0,30)} ${ratio.toFixed(2)}`);
          }
          return failures;
        });
        expect(result, `${theme} ${tab} 文字对比度`).toEqual([]);
        if (summary) {
          await page.keyboard.press("Escape");
          await expect(summary).toHaveCount(0);
        }
      }
    }
  } finally { await partner.context().close(); }
});

test("瓷白设计统一导航和主题预览，保留全部已保存配色", async ({ page }) => {
  await page.goto("/");
  await openAppTab(page, "设置");
  const nav = page.getByRole("navigation", { name: "空间视图" });
  await expect(nav.getByRole("button", { name: "设置" })).toHaveAttribute("aria-current", "page");
  await expect(nav).toHaveCSS("border-top-left-radius", "999px");
  const themeDialog = await openSettingsDialog(page, "界面主题");
  const themes = themeDialog.getByRole("listbox", { name: "界面配色列表" });
  await expect(themes.getByRole("option")).toHaveCount(uiThemeIds.length);
  const sage = themes.getByRole("option", { name: /鼠尾草茶/ });
  const swatch = sage.locator("[data-theme-swatch]");
  await expect(swatch).toBeVisible();
  const previewBackground = await swatch.evaluate(element => getComputedStyle(element).backgroundColor);
  await sage.click();
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.theme)).toBe("sage");
  await expect(page.locator("body")).toHaveCSS("background-color", previewBackground);
});

test("记录首页按日期回看，完整共享记录分批查看并恢复滚动位置", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-26T12:00:00Z"));
  await page.addInitScript(() => {
    const records = [
      { id: "a", author: "me", createdAt: "2026-12-25T12:00:00Z", content: "给旧书包了书皮" },
      { id: "b", author: "partner", createdAt: "2026-12-25T13:00:00Z", content: "一起喝了热茶" },
      { id: "c", author: "partner", createdAt: "2026-12-24T12:00:00Z", content: "发现一家小店" },
      ...Array.from({ length: 24 }, (_, index) => ({
        id: `old-${index}`, author: "me",
        createdAt: new Date(Date.UTC(2026, 10, 20 - index)).toISOString(),
        content: index === 23 ? `旧日记录 23 ${"沿河的路很长，经过了三座桥。".repeat(60)}` : `旧日记录 ${index}`
      }))
    ].map(record => ({ ...record, memoryCardIds: [], mediaAssetIds: [] }));
    localStorage.setItem("shared-memory-space:v1", JSON.stringify({ records }));
  });
  await page.goto("/");
  await openAppTab(page, "记录");
  await expect(page.locator(".record-card")).toHaveCount(0);
  await expect(page.getByRole("region", { name: "共享记录流" })).toHaveCount(0);
  const week = page.getByRole("region", { name: "本周共享记录" });
  await expect(page.getByRole("region", { name: "本周值得回看" })).toBeVisible();
  await expect(week).toContainText("12月25日，2 条共享记录");

  // 查阅历史后回到原来的日期和滚动位置。
  await page.getByRole("button", { name: "全部记录", exact: true }).click();
  const diary = page.getByRole("region", { name: "共享记录流" });
  const friday = diary.getByRole("region", { name: "2026-12-25" });
  await expect(friday.getByRole("button")).toHaveCount(2);
  await friday.getByRole("button", { name: /一起喝了热茶/ }).click();
  await expect(page.getByLabel("共享记录详情")).toContainText("一起喝了热茶");
  await page.getByRole("button", { name: "返回记录" }).click();
  await expect(friday).toBeVisible();
  await expect(diary.getByRole("button", { name: /旧日记录 23/ })).toHaveCount(0);
  await diary.getByRole("button", { name: "查看更多记录" }).click();
  const oldRecord = diary.getByRole("button", { name: /旧日记录 23/ });
  const scroller = page.locator(".phone-content");
  const backButton = page.getByRole("button", { name: "返回记录" });
  await oldRecord.scrollIntoViewIfNeeded();
  await oldRecord.click();
  await expect(backButton).toBeInViewport();
  expect(await scroller.evaluate(element => element.scrollTop)).toBe(0);
  await backButton.click();
  expect(await scroller.evaluate(element => element.scrollTop)).toBeGreaterThan(0);
  await expect(oldRecord).toBeInViewport();
});

test("双人空间五页界面不暴露开发版本号或测试流程文案，并隐藏历史 V2 标签", async ({ page, browser }) => {
  const partner = await joinTwoPersonSpace(page, browser, "干净文案验收");
  try {
    const { spaceId, token } = await page.evaluate(() => JSON.parse(localStorage.getItem("shared-memory-space:v2-session")!));
    // 模拟历史云端库中已经写入了「V2 共享」旧标签的卡片
    const created = await page.request.post(`/api/v2/spaces/${spaceId}/memories`, {
      headers: { Authorization: "Bearer " + token },
      data: { visibility: "shared", title: "周年纪念日", content: "一起吃蛋糕", sheetId: "anniversaries", tags: ["V2 共享", "纪念"] }
    });
    expect(created.ok()).toBeTruthy();

    await page.reload();
    const banned = /V[123]\s*(?:共享|私密|账号|成员|新增|新确认|可以|TA|最近|卡片|整理|提案|草稿|恢复)|账号会话|服务端|本地 Beta|本地原型|MVP/i;
    for (const tab of ["记录", "想法", "记忆", "足迹", "设置"] as const) {
      await openAppTab(page, tab);
      const visibleText = await page.locator(".phone-frame").innerText();
      expect(visibleText, `${tab}页不应出现开发痕迹`).not.toMatch(banned);
    }

    await openAppTab(page, "记忆");
    await expect(page.getByRole("button", { name: /周年纪念日/ }).first()).toContainText("自记录日起");
    await page.getByLabel("记忆卡片列表", { exact: true }).getByRole("button", { name: /周年纪念日/ }).click();
    const detail = page.getByLabel("记忆卡片详情");
    await expect(detail).toContainText("纪念");
    await expect(detail).not.toContainText("V2 共享");
    await expect(detail).not.toContainText("V2");
  } finally {
    await partner.context().close();
  }
});

test("悬浮底栏与分段切换采用磨砂毛玻璃并具备滑动胶囊与方向切页动效", async ({ page }) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "空间视图" });
  await expect(nav).toHaveCSS("position", "absolute");
  const dockStyle = await nav.evaluate((el) => {
    const cs = getComputedStyle(el);
    return { bg: cs.backgroundColor, backdrop: cs.backdropFilter };
  });
  expect(dockStyle.bg).toMatch(/^rgba\(/);
  expect(dockStyle.backdrop).toContain("blur(");

  // 主导航切页触发方向动效与胶囊滑动
  await openAppTab(page, "足迹");
  await expect(page.locator(".view-stage")).toHaveAttribute("data-transition", "forward");
  await openAppTab(page, "想法");
  await expect(page.locator(".view-stage")).toHaveAttribute("data-transition", "backward");
  await openAppTab(page, "足迹");

  // 足迹顶部分段栏具备磨砂吸顶与滑动胶囊
  const subTabs = page.getByRole("tablist", { name: "足迹视图" });
  await expect(subTabs).toHaveCSS("position", "sticky");
  const subPill = subTabs.locator(".glass-active-pill");
  await expect(subPill).toHaveAttribute("data-ready", "true");
  const readPillX = () => subPill.evaluate((el) => Number.parseFloat(getComputedStyle(el).getPropertyValue("--pill-x")));
  const xMap = await readPillX();

  await subTabs.getByRole("tab", { name: "想去清单" }).click();
  await expect(page.locator(".subview-stage").first()).toHaveAttribute("data-transition", "forward");
  const xWishlist = await readPillX();
  expect(xWishlist).toBeGreaterThan(xMap);

  // 想去 / 必去优先级分段也具备滑动胶囊
  const priorityGroup = page.getByRole("group", { name: "地点优先级" });
  const priorityPill = priorityGroup.locator(".glass-active-pill");
  const xWant = await priorityPill.evaluate((el) => Number.parseFloat(getComputedStyle(el).getPropertyValue("--pill-x")));
  await priorityGroup.getByRole("button", { name: "必去" }).click();
  const xMust = await priorityPill.evaluate((el) => Number.parseFloat(getComputedStyle(el).getPropertyValue("--pill-x")));
  expect(xMust).toBeGreaterThan(xWant);

  await subTabs.getByRole("tab", { name: "到访记录" }).click();
  await expect(page.locator(".subview-stage").first()).toHaveAttribute("data-transition", "backward");
  const xVisits = await readPillX();
  expect(xVisits).toBeGreaterThan(xMap);
  expect(xVisits).toBeLessThan(xWishlist);
});

test("底栏拖动缩放与契合震动、无蓝色点击底块及共享记录留言计数标记", async ({ page }) => {
  await page.addInitScript(() => {
    const calls: number[] = [];
    (window as unknown as { __vibrations: number[] }).__vibrations = calls;
    Object.defineProperty(navigator, "vibrate", {
      configurable: true,
      value: (pattern: number | number[]) => {
        calls.push(Array.isArray(pattern) ? pattern[0] ?? 0 : pattern);
        return true;
      },
    });
  });
  await page.goto("/");

  // 1. 验证全局禁用移动端默认蓝色点击高亮
  const nav = page.getByRole("navigation", { name: "空间视图" });
  const recordsTab = nav.getByRole("button", { name: "记录", exact: true });
  const ideasTab = nav.getByRole("button", { name: "想法", exact: true });
  const tapHighlight = await recordsTab.evaluate((el) => getComputedStyle(el).getPropertyValue("-webkit-tap-highlight-color"));
  expect(tapHighlight).toBe("rgba(0, 0, 0, 0)");

  // 2. 左右拖动底部导航栏：中途缩小，契合到下一个导航栏文字上时放大复原并触发震动
  const fromBox = (await recordsTab.boundingBox())!;
  const toBox = (await ideasTab.boundingBox())!;
  const startX = fromBox.x + fromBox.width / 2;
  const startY = fromBox.y + fromBox.height / 2;
  const midX = (startX + (toBox.x + toBox.width / 2)) / 2;
  const endX = toBox.x + toBox.width / 2;
  const pill = nav.locator(".glass-active-pill");

  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(midX, startY, { steps: 10 });
  await page.waitForTimeout(180);
  await expect(pill).toHaveAttribute("data-dragging", "true");
  const midScale = await pill.evaluate((el) => Number.parseFloat(getComputedStyle(el).getPropertyValue("--pill-scale-x")));
  expect(midScale).toBeLessThan(0.94);

  await page.mouse.move(endX, startY, { steps: 10 });
  await page.waitForTimeout(220);
  const snapScale = await pill.evaluate((el) => Number.parseFloat(getComputedStyle(el).getPropertyValue("--pill-scale-x")));
  expect(snapScale).toBeGreaterThan(midScale);
  expect(snapScale).toBeGreaterThan(0.94);
  await expect(ideasTab).toHaveAttribute("aria-current", "page");
  const vibrations = await page.evaluate(() => (window as unknown as { __vibrations: number[] }).__vibrations);
  expect(vibrations.length).toBeGreaterThanOrEqual(1);
  expect(vibrations[0]).toBeGreaterThanOrEqual(20);

  await page.mouse.up();
  await expect(pill).toHaveAttribute("data-dragging", "false");

  // 3. 想法页最近共享记录右下角留言标记：无留言显示 0，新增两条留言后显示 2 并高亮
  await openIdeaComposer(page);
  await page.getByLabel("记录内容", { exact:true }).fill("傍晚买了糖炒栗子");
  await page.getByRole("button", { name:"发布",exact:true }).click();
  const card = page.locator(".record-card").filter({ hasText: "傍晚买了糖炒栗子" });
  const badge = card.locator(".record-comment-badge");
  await expect(badge).toBeVisible();
  await expect(badge).toHaveText("0");
  await expect(badge).toHaveAttribute("aria-label", "留言 0 条");
  await expect(badge).not.toHaveClass(/has-comments/);
  const cardBox = (await card.boundingBox())!;
  const badgeBox = (await badge.boundingBox())!;
  expect(badgeBox.x + badgeBox.width).toBeGreaterThan(cardBox.x + cardBox.width * 0.7);

  await card.click();
  await page.getByLabel("记录回复输入").fill("好香呀");
  await page.getByRole("button", { name: "发布留言" }).click();
  await page.getByLabel("记录回复输入").fill("下次再买一袋");
  await page.getByRole("button", { name: "发布留言" }).click();
  await page.getByRole("button", { name: "返回想法" }).click();

  await expect(badge).toHaveText("2");
  await expect(badge).toHaveAttribute("aria-label", "留言 2 条");
  await expect(badge).toHaveClass(/has-comments/);
});

test("记录页采用独立瓷白卡片、磨砂节奏分段与主题化日期选择器新建安静提醒", async ({ page, browser }) => {
  const partner = await joinTwoPersonSpace(page, browser, "记录页验收");
  try {
    await page.reload();
    await openAppTab(page, "记录");

    // 1. 安静提醒独立成卡，默认不在首屏摊开大表单，也不存在原生 date 输入框
    const reminderCard = page.getByLabel("安静提醒");
    await expect(reminderCard).toBeVisible();
    await expect(page.locator(".summary-card .home-v2-reminders")).toHaveCount(0);
    await expect(page.getByLabel("安静提醒表单")).toHaveCount(0);
    await expect(page.locator('input[type="date"]')).toHaveCount(0);

    // 2. 回看节奏分段采用磨砂滑动胶囊
    await openAppTab(page, "设置");
    await openSettingsDialog(page, "本周摘要");
    const cadenceGroup = page.getByRole("group", { name: "回看节奏" });
    const cadencePill = cadenceGroup.locator(".glass-active-pill");
    await expect(cadencePill).toHaveAttribute("data-ready", "true");
    const xWeekly = await cadencePill.evaluate((el) => Number.parseFloat(getComputedStyle(el).getPropertyValue("--pill-x")));
    await cadenceGroup.getByRole("button", { name: "手动生成" }).click();
    await expect(cadenceGroup.getByRole("button", { name: "手动生成" })).toHaveAttribute("aria-pressed", "true");
    const xManual = await cadencePill.evaluate((el) => Number.parseFloat(getComputedStyle(el).getPropertyValue("--pill-x")));
    expect(xManual).toBeGreaterThan(xWeekly);
    await page.reload();
    await openAppTab(page, "设置");
    await openSettingsDialog(page, "本周摘要");
    await expect(cadenceGroup.getByRole("button", { name: "手动生成" })).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("Escape");
    await openAppTab(page, "记录");

    // 3. 点击「添一条」弹出瓷白新建提醒窗，使用主题化日期选择器选「明天」并保存
    await reminderCard.getByRole("button", { name: "添一条" }).click();
    const modal = page.getByRole("dialog", { name: "新建安静提醒" });
    await expect(modal).toBeVisible();
    const reminderTitle = modal.getByLabel("安静提醒标题");
    const saveReminder = modal.getByRole("button", { name: "保存安静提醒" });
    await reminderTitle.fill("记".repeat(81));
    await modal.getByRole("button", { name: "安静提醒日期" }).click();
    const dateDialog = page.getByRole("dialog", { name: "选择提醒日期" });
    await expect(dateDialog).toBeVisible();
    const month=dateDialog.getByRole("spinbutton",{name:"月",exact:true});
    const initial=await month.getAttribute("aria-valuenow");
    await month.press("ArrowDown");
    await expect(month).not.toHaveAttribute("aria-valuenow",initial!);
    await month.press("ArrowUp");
    await month.press("Enter");
    await expect(dateDialog).toHaveCount(0);
    await modal.getByLabel("安静提醒说明").fill("挑几张洗出来放相框");
    await saveReminder.click();
    await expect(modal.getByRole("alert")).toContainText("80 个字符以内");
    await reminderTitle.fill("周末整理秋日照片");
    await saveReminder.click();
    await expect(modal).toHaveCount(0);

    // 4. 保存后展示在安静提醒列表，并可收起
    await expect(reminderCard).toContainText("周末整理秋日照片");
    await expect(reminderCard).toContainText("挑几张洗出来放相框");
    await openAppTab(partner, "记录");
    const partnerReminderCard = partner.getByLabel("安静提醒");
    await expect(partnerReminderCard).toBeVisible();
    await expect(partnerReminderCard).not.toContainText("周末整理秋日照片");
    const row=reminderCard.locator(".home-v2-reminder-item").filter({hasText:"周末整理秋日照片"});
    await row.getByRole("button",{name:"编辑提醒"}).click();
    await page.getByLabel("安静提醒说明").fill("周末选三张");
    await page.getByRole("button",{name:"保存安静提醒"}).click();
    await expect(row).toContainText("周末选三张");
    const rect=(await row.boundingBox())!;
    await page.mouse.move(rect.x+10,rect.y+16);
    await page.mouse.down();
    await page.mouse.move(rect.x+rect.width*.6,rect.y+16,{steps:6});
    await page.mouse.up();
    await expect(row).toHaveCount(0);
    await reminderCard.getByRole("button",{name:"撤销"}).click();
    await expect(row).toBeVisible();
    await reminderCard.getByRole("button", { name: "收起" }).click();
    await expect(reminderCard).not.toContainText("周末整理秋日照片");
  } finally {
    await partner.context().close();
  }
});

test("记忆总览保持紧凑，分类分批浏览并能搜索末页", async ({ page, browser }) => {
  const partner = await joinTwoPersonSpace(page, browser, "长列表验收");
  try {
    const { spaceId, token } = await page.evaluate(() => JSON.parse(localStorage.getItem("shared-memory-space:v2-session")!));
    for (let i = 0; i < 15; i++) {
      const result = await page.request.post(`/api/v2/spaces/${spaceId}/memories`, {
        headers: { Authorization: "Bearer " + token },
        data: { visibility: "shared", sheetId: "preferences", title: "口味 " + i, content: "想吃 " + i }
      });
      expect(result.ok()).toBeTruthy();
    }
    await page.reload();
    await openAppTab(page, "记忆");
    const rows = page.locator('[data-category="preferences"] .journal-row');
    await expect(rows).toHaveCount(2);
    await page.getByRole("button", { name: "全部偏好 15" }).click();
    await expect(rows).toHaveCount(12);
    await page.getByRole("button", { name: /加载更多.*3 条/ }).click();
    await expect(rows).toHaveCount(15);
    await page.getByRole("button", { name: "搜索记忆" }).click();
    await page.getByRole("searchbox").fill("想吃 0");
    await expect(rows).toHaveCount(1);
  } finally { await partner.context().close(); }
});

test("书影音总览在窄屏只占一排，作品库按状态过滤并分批展示", async ({ page, browser }) => {
  const partner = await joinTwoPersonSpace(page, browser, "作品库验收");
  try {
    const { spaceId, token } = await page.evaluate(() => JSON.parse(localStorage.getItem("shared-memory-space:v2-session")!));
    for (let i = 0; i < 13; i++) {
      const title = "冬日来信 " + i;
      const result = await page.request.post(`/api/v2/spaces/${spaceId}/memories`, {
        headers: { Authorization: "Bearer " + token },
        data: { visibility: "shared", title, content: "", journal: {
          work: { kind: i === 2 ? "music" : "book", title, links: [] }, status: i ? "doing" : "done" } }
      });
      expect(result.ok()).toBeTruthy();
    }
    await page.setViewportSize({width: 360, height: 740});
    await page.reload();
    await openAppTab(page, "记忆");
    const shelf = page.locator(".journal-poster-shelf");
    await expect(shelf).toBeVisible();
    const posters = page.locator(".journal-posters button");
    await expect(posters).toHaveCount(8);
    const shelfMetrics = await shelf.evaluate((el) => {
      const buttons = [...el.querySelectorAll("button")];
      const centersY = buttons.map((b) => {
        const r = b.getBoundingClientRect();
        return r.top + r.height / 2;
      });
      const ySpread = Math.max(...centersY) - Math.min(...centersY);
      return { scrollable: el.scrollWidth > el.clientWidth, ySpread };
    });
    expect(shelfMetrics.scrollable).toBe(true);
    expect(shelfMetrics.ySpread).toBeLessThan(20);

    const spotlight = page.locator(".journal-spotlight-bar");
    const firstTitle = (await posters.nth(0).innerText()).trim();
    const thirdTitle = (await posters.nth(2).innerText()).trim();
    await expect(spotlight).toContainText(firstTitle);
    await posters.nth(2).click();
    await expect(posters.nth(2)).toHaveClass(/is-focused/);
    await expect(spotlight).toContainText(thirdTitle);

    await page.getByRole("button", {name:"全部书影音 13"}).click();
    await expect(posters).toHaveCount(12);
    await page.getByRole("button", {name:/加载更多.*1 条/}).click();
    await expect(posters).toHaveCount(13);
    await page.getByRole("group", {name:"作品状态"}).getByText("已完成").click();
    await expect(posters).toHaveCount(1);
    await expect(posters).toContainText("冬日来信 0");
  } finally { await partner.context().close(); }
});

test("本机整理建议编辑后存入私密卡片，取消共享确认仍保留建议", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("shared-memory-space:v1", JSON.stringify({
      records: [{ id: "r1", author: "me", createdAt: new Date().toISOString(), content: "周末看海", memoryCardIds: [] }]
    }));
  });
  await page.goto("/");
  await openAppTab(page, "记忆");
  await page.getByRole("button", { name: "AI 整理" }).click();
  const dialog = page.getByRole("dialog", { name: "整理建议箱" });
  await dialog.getByRole("tab", { name: /整理建议箱/ }).click();
  await dialog.getByText("生成整理建议").click();
  const title = dialog.getByLabel("建议标题", { exact: true });
  await title.fill("海边拾贝");
  await dialog.getByText("存共享").click();
  await page.getByRole("button", { name: "取消", exact: true }).click();
  await expect(title).toHaveValue("海边拾贝");
  await dialog.getByText("存私密").click();
  await expect(title).toHaveCount(0);
  await dialog.getByText("返回", { exact: true }).click();
  await expect(page.getByLabel("记忆卡片库", { exact: true })).toContainText("海边拾贝");
});

test("到访详情多图切换胶囊图标居中无偏移，支持点击和左右滑动切图", async ({ page, browser }) => {
  const partner = await joinTwoPersonSpace(page, browser, "多图验收");
  try {
    const session = await page.evaluate(() => JSON.parse(localStorage.getItem("shared-memory-space:v2-session")!));
    const created = await page.request.post(`/api/v2/spaces/${session.spaceId}/footprint-areas`, {
      headers: { Authorization: `Bearer ${session.token}` },
      data: {
        visibility: "shared", confirmShared: true, name: "胡辣汤小馆", category: "餐饮;小吃",
        city: "北京市", address: "北京市海淀区复兴路 69 号",
        center: { lat: 39.91, lng: 116.28 }, source: "manual"
      }
    });
    expect(created.status()).toBe(201);
    const pngBase64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==";
    const uploadIds: string[] = [];
    for (const filename of ["photo-1.png", "photo-2.png"]) {
      const uploaded = await page.request.post(`/api/v2/spaces/${session.spaceId}/media-assets/upload`, {
        headers: { Authorization: `Bearer ${session.token}` },
        data: { kind: "image", filename, mimeType: "image/png", dataBase64: pngBase64 }
      });
      expect(uploaded.status()).toBe(201);
      uploadIds.push((await uploaded.json()).mediaAsset.id);
    }
    const createdArea = (await created.json()).footprintArea;
    const visitCreated = await page.request.post(`/api/v2/spaces/${session.spaceId}/footprint-visits`, {
      headers: { Authorization: `Bearer ${session.token}` },
      data: {
        id: crypto.randomUUID(),
        destination: { areaId: createdArea.id },
        visitedOn: "2026-12-12",
        visitedTime: "19:15",
        content: "两碗胡辣汤配油饼",
        mediaAssetIds: uploadIds,
        confirmShared: true
      }
    });
    expect(visitCreated.status()).toBe(201);
    await page.reload();
    await openAppTab(page, "足迹");
    await page.getByRole("tab", { name: "到访记录" }).click();
    await page.getByRole("button", { name: /胡辣汤小馆/ }).first().click();

    const pager = page.getByRole("group", { name: "照片切换" });
    await expect(pager).toBeVisible();
    await expect(pager).toContainText("1 / 2");

    // 验证切换按钮 padding 为 0 且 SVG 居中在按钮内，不发生右下角挤压偏移
    const geom = await pager.evaluate((node) => {
      const buttons = Array.from(node.querySelectorAll<HTMLButtonElement>(".visit-photo-nav-btn"));
      return buttons.map((button) => {
        const style = getComputedStyle(button);
        const bRect = button.getBoundingClientRect();
        const sRect = button.querySelector("svg")!.getBoundingClientRect();
        return {
          paddingLeft: parseFloat(style.paddingLeft),
          dx: Math.abs((sRect.left + sRect.width / 2) - (bRect.left + bRect.width / 2)),
          dy: Math.abs((sRect.top + sRect.height / 2) - (bRect.top + bRect.height / 2))
        };
      });
    });
    expect(geom).toHaveLength(2);
    for (const item of geom) {
      expect(item.paddingLeft).toBe(0);
      expect(item.dx).toBeLessThan(2);
      expect(item.dy).toBeLessThan(2);
    }

    await pager.getByRole("button", { name: "下一张照片" }).click();
    await expect(pager).toContainText("2 / 2");
    await pager.getByRole("button", { name: "上一张照片" }).click();
    await expect(pager).toContainText("1 / 2");

    // 指针横向左滑切到下一张
    const gallery = page.locator(".visit-detail-gallery");
    const box = (await gallery.boundingBox())!;
    await page.mouse.move(box.x + box.width * 0.8, box.y + box.height * 0.5);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.5, { steps: 6 });
    await expect(gallery.locator(".photo-slide").first()).not.toHaveCSS("transform","none");
    await page.mouse.up();
    await expect(pager).toContainText("2 / 2");
    await gallery.getByRole("button",{name:"放大照片"}).click();
    await expect(page.getByRole("dialog",{name:"照片大图"})).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog",{name:"照片大图"})).toHaveCount(0);

    // 用 Chromium 的触摸输入验证手指向右滑动。
    const touchSession = await page.context().newCDPSession(page);
    const y = box.y + box.height / 2;
    await touchSession.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: box.x + box.width * 0.2, y }] });
    await touchSession.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: box.x + box.width * 0.8, y }] });
    await touchSession.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await touchSession.detach();
    await expect(pager).toContainText("1 / 2");
  } finally {
    await partner.context().close();
  }
});

test("记忆计划可发布为主线副本，支持 AI 拆解预览、安静提醒同步勾选与记录页下一步引导顺延", async ({ page, browser }) => {
  const partner = await joinTwoPersonSpace(page, browser, "副本联动");
  try {
    // 1. 新建一条私密「计划」记忆卡片
    await openAppTab(page, "记忆");
    await page.getByRole("group", { name: "记忆可见范围" }).getByRole("button", { name: "私密", exact: true }).click();
    await page.getByRole("button", { name: "新建记忆" }).click();
    const form = page.getByRole("dialog", { name: "新建记忆" });
    await form.getByRole("group", { name: "记忆分类" }).getByRole("button", { name: "计划", exact: true }).click();
    await form.getByLabel("准备清单").fill("个人预算");
    await form.getByLabel("标题", { exact: true }).fill("京都秋日赏枫");
    await form.getByLabel("备注", { exact: true }).fill("想一起慢节奏逛京都老街和咖啡馆");
    await form.getByRole("button", { name: "保存", exact: true }).click();
    await expect(form).toHaveCount(0);

    // 2. 私密计划卡片点击「发布为主线 / 支线 / DLC」，先弹隐私确认，再创建主线
    await page.getByRole("button", { name: "京都秋日赏枫", exact: true }).click();
    await page.getByRole("button", { name: "发布为主线 / 支线 / DLC" }).click();
    await expect(page.locator(".confirm-modal")).toContainText("准备清单");
    await respondConfirm(page, true);
    const createModal = page.getByRole("dialog", { name: "发布任务弹窗" });
    await expect(createModal).toBeVisible();
    await expect(createModal.getByLabel("提案标题")).toHaveValue("京都秋日赏枫");
    await expect(createModal.getByLabel("共享准备清单")).toHaveValue("个人预算");
    await createModal.getByLabel("共享准备清单").fill("");
    await createModal.getByRole("button", { name: "发布", exact: true }).click();
    await expect(createModal).toHaveCount(0);
    await expect(page.getByRole("button", { name: "查看已发布副本" })).toBeVisible();

    // 3. 打开副本详情，模拟 AI 拆解预览并修改后确认保存
    await page.route("**/api/v2/spaces/*/proposals/*/breakdown", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          stages: [
            { title: "行前准备", steps: ["确认假期时间", "预订往返机票"] },
            { title: "旅途小期待", steps: ["挑一家哲学之道咖啡馆"] }
          ]
        })
      });
    });
    await page.getByRole("button", { name: "查看已发布副本" }).click();
    const detail = page.getByRole("dialog", { name: "提案详情弹窗" });
    await expect(detail).toContainText("来自计划：京都秋日赏枫");
    await expect(detail).not.toContainText("个人预算");
    await detail.getByRole("button", { name: "AI 拆解阶段" }).click();
    const preview = detail.getByLabel("AI 阶段拆解预览");
    await expect(preview).toBeVisible();
    await preview.getByRole("button", { name: "确认加入阶段" }).click();
    await expect(preview).toHaveCount(0);
    await expect(detail).toContainText("2 个阶段 · 已完成 0 / 3 步");

    // 已有两个阶段时，五个新增阶段必须先精简，避免确认时丢掉最后一个。
    await page.route("**/api/v2/spaces/*/proposals/*/breakdown", route => route.fulfill({
      json: { stages: Array.from({ length: 5 }, (_, i) => ({ title: `候选阶段${i + 1}`, steps: ["确认行程"] })) }
    }));
    await detail.getByRole("button", { name: "AI 拆解阶段" }).click();
    await expect(preview.getByRole("button", { name: "确认加入阶段" })).toBeDisabled();
    await expect(preview).toContainText("还可加入 4 个阶段");
    await preview.getByRole("button", { name: "移除预览阶段" }).last().click();
    await expect(preview.getByRole("button", { name: "确认加入阶段" })).toBeEnabled();
    await preview.getByRole("button", { name: "放弃草稿" }).click();

    // 4. 将第 1 步加入个人安静提醒，然后回到记录页验证引导与同步勾选
    await detail.getByRole("button", { name: "加入我的安静提醒：确认假期时间" }).click();
    await detail.getByRole("button", { name: "关闭提案详情" }).click();
    await page.getByRole("button", { name: "返回", exact: true }).click();
    await openAppTab(page, "记录");
    const guide = page.getByLabel("当前副本下一步引导");
    await expect(guide).toContainText("京都秋日赏枫");
    await expect(guide).toContainText("确认假期时间");

    // 在安静提醒列表完成关联提醒，自动勾选副本第 1 步，引导自动顺延到第 2 步
    const reminderItem = page.locator(".home-v2-reminder-item").filter({ hasText: "确认假期时间" });
    await expect(reminderItem).toBeVisible();
    await reminderItem.getByRole("button", { name: "完成", exact: true }).click();
    await expect(guide).toContainText("预订往返机票");

    // 在引导卡片直接点完成，顺延到下一阶段步骤
    await guide.getByRole("button", { name: "完成", exact: true }).click();
    await expect(guide).toContainText("挑一家哲学之道咖啡馆");

    // 5. 点击引导卡片里的副本标题直达详情，标记完成并沉淀为共享记忆
    await guide.getByRole("button", { name: "京都秋日赏枫" }).click();
    await expect(detail).toContainText("已完成 2 / 3 步");
    await detail.getByRole("button", { name: "完成", exact: true }).click();
    await expect(detail).toHaveCount(0);

    await openAppTab(page, "想法");
    await tasks(page);
    await page.getByRole("button", { name: /已完成任务/ }).click();
    await page.getByRole("dialog", { name: "任务档案" }).getByRole("button", { name: /京都秋日赏枫/ }).click();
    await detail.getByRole("button", { name: "沉淀为共享记忆" }).click();
    await expect(detail.getByRole("button", { name: "已沉淀到共享记忆" })).toBeVisible();
  } finally {
    await partner.context().close();
  }
});

test("时间安排可保存，私密计划自动生成个人候选，接下不外发", async ({ page, browser }) => {
  const partner = await joinTwoPersonSpace(page, browser, "一起安排");
  try {
    await openAppTab(page, "设置");
    await page.getByRole("button", { name: /我的时间安排/ }).click();
    const settings = page.getByRole("dialog", { name: "我的时间安排" });
    await settings.getByRole("button", { name: "添加每周时段" }).click();
    await settings.getByLabel("备注").fill("只给自己看");
    await expect.poll(() => settings.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(2);

    await settings.getByRole("button", { name: "保存安排" }).click();
    await expect(settings).toHaveCount(0);
    await openAppTab(page, "记忆");
    await memoryScope(page, "私密").click();
    await page.getByRole("button", { name: "新建记忆" }).click();
    const form = page.getByRole("dialog", { name: "新建记忆" });
    await form.getByRole("group", { name: "记忆分类" }).getByRole("button", { name: "计划", exact: true }).click();
    await form.getByLabel("标题", { exact: true }).fill("秘密生日惊喜");
    await form.getByLabel("备注", { exact: true }).fill("准备生日礼物");
    await form.getByLabel("准备清单").fill("预订蓝莓蛋糕");
    await form.getByRole("button", { name: "保存", exact: true }).click();
    await expect(form).toHaveCount(0);
    await openAppTab(page, "想法");
    const panel = page.getByLabel("今日灵感候选列表");
    await page.getByRole("button", { name: "今日灵感", exact:true }).click();
    const card = panel.locator("article").filter({ hasText: "预订蓝莓蛋糕" });
    await card.getByRole("button", { name: "接下" }).click();
    const dialog = page.getByRole("dialog", { name: "安排计划任务" });
    await expect.poll(() => dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(2);
    await dialog.getByRole("button", { name: "加入个人待办" }).click();
    await expect(dialog).toHaveCount(0);
    await openAppTab(page, "记录");
    await expect(page.locator(".home-v2-reminder-item")).toContainText("预订蓝莓蛋糕");
    await partner.reload();
    await openAppTab(partner, "想法");
    await tasks(partner);
    await expect(partner.getByLabel("游戏化提案")).not.toContainText("蓝莓蛋糕");
  } finally {
    await partner.context().close();
  }
});
