import { uiThemeIds } from "../src/components/ThemeService";
import { expect, test } from "@playwright/test";
import { joinTwoPersonSpace } from "./helpers/settings";
import { openPrototypeTab } from "./helpers/v3JourneyPrototype";

test("设置页按空间状态打开创建、邀请和管理", async ({ page }) => {
  await page.goto("/");
  await openPrototypeTab(page, "设置");
  const spaceCard = page.getByRole("region", { name: "双人空间" });
  await expect(spaceCard.getByLabel("我的称呼")).toHaveCount(0);
  await spaceCard.getByRole("button", { name: "用邀请码加入" }).click();
  const joinDialog = page.getByRole("dialog", { name: "用邀请码加入" });
  await expect(joinDialog.getByLabel("邀请码输入")).toBeVisible();
  await expect(joinDialog.getByLabel("空间名称")).toHaveCount(0);
  await joinDialog.getByRole("button", { name: "取消" }).click();
  await expect(joinDialog).toHaveCount(0);

  await spaceCard.getByRole("button", { name: "创建空间", exact: true }).click();
  const createDialog = page.getByRole("dialog", { name: "创建双人空间" });
  await createDialog.getByLabel("我的称呼").fill("阿叶");
  await createDialog.getByLabel("空间名称").fill("我们的小屋");
  await createDialog.getByRole("button", { name: "创建双人空间", exact: true }).click();
  await expect(createDialog).toHaveCount(0);
  await expect(spaceCard).toContainText("我们的小屋");
  await expect(spaceCard).toContainText("等待 TA 加入");
  await expect(spaceCard.getByLabel("当前恢复码")).toHaveCount(0);

  await spaceCard.getByRole("button", { name: "邀请 TA" }).click();
  const inviteDialog = page.getByRole("dialog", { name: "邀请 TA" });
  await expect(inviteDialog.getByLabel("邀请码展示").locator("strong")).not.toBeEmpty();
  await inviteDialog.getByRole("button", { name: "关闭邀请 TA" }).click();
  await expect(inviteDialog).toHaveCount(0);

  await spaceCard.getByRole("button", { name: "管理空间" }).click();
  const manageDialog = page.getByRole("dialog", { name: "管理空间" });
  await expect(manageDialog.getByRole("button", { name: "刷新空间" })).toBeVisible();
  await expect(manageDialog.getByRole("button", { name: "修改我的称呼" })).toBeVisible();
});

test("设置页一键打开主题、备份和设备恢复", async ({ page }) => {
  await page.goto("/");
  await openPrototypeTab(page, "设置");
  const theme = page.getByRole("button", { name: /^界面主题/ });
  await expect(theme).toContainText("暖米陶土");
  await theme.click();
  const picker = page.getByRole("dialog", { name: "选择界面主题" });
  await expect(picker.getByRole("option")).toHaveCount(uiThemeIds.length);
  await picker.getByRole("option", { name: /^海盐静夜/ }).click();
  await expect(picker).toHaveCount(0);
  await expect(theme).toContainText("海盐静夜");

  await page.getByRole("button", { name: /^备份与恢复/ }).click();
  const backup = page.getByRole("dialog", { name: "备份与恢复" });
  await expect(backup.getByRole("button", { name: "导出本机备份" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(backup).toHaveCount(0);

  await expect(page.getByLabel("恢复码输入")).toHaveCount(0);
  await page.getByRole("button", { name: /^账号与设备/ }).click();
  await expect(page.getByRole("dialog", { name: "账号与设备" }).getByLabel("恢复码输入")).toBeVisible();
});

test("窄屏设置分组留白清晰，空间操作与弹窗关闭按钮可独立点按", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await openPrototypeTab(page, "设置");
  await expect(page.getByRole("heading", { name: "设置", level: 1 })).toHaveCSS("font-size", "28px");
  const card = page.getByRole("region", { name: "双人空间" });
  const create = card.getByRole("button", { name: "创建空间" });
  const join = card.getByRole("button", { name: "用邀请码加入" });
  await expect(create).toBeVisible();
  const left = (await create.boundingBox())!;
  const right = (await join.boundingBox())!;
  expect(Math.max(right.x - left.x - left.width, right.y - left.y - left.height)).toBeGreaterThanOrEqual(8);
  const groups = ["双人空间", "外观", "账户与数据", "服务与帮助"];
  let bottom = 0;
  for (const name of groups) {
    const group = page.getByRole("region", { name, exact: true });
    const box = (await group.boundingBox())!;
    if (bottom) expect(box.y - bottom, name).toBeGreaterThanOrEqual(16);
    bottom = box.y + box.height;
    for (const button of await group.getByRole("button").all()) {
      const target = (await button.boundingBox())!;
      expect(target.height).toBeGreaterThanOrEqual(44);
      if (name !== "双人空间") expect(target.width).toBeGreaterThanOrEqual(box.width - 2);
    }
  }

  await create.click();
  const modal = page.getByRole("dialog", { name: "创建双人空间" });
  const close = modal.getByRole("button", { name: "关闭创建双人空间" });
  await expect(close).toBeVisible();
  await expect.poll(async () => (await close.boundingBox())!.width).toBeGreaterThanOrEqual(44);
  await close.click();
  await expect(modal).toHaveCount(0);
});

test("空间长名称与双人成员在放大文字后仍能完整显示", async ({ page, browser }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const name = "Together".repeat(5);
  const partner = await joinTwoPersonSpace(page, browser, name);
  try {
    await page.addStyleTag({ content: ":root { font-size: 125% }" });
    const space = page.getByRole("region", { name: "双人空间" });
    await expect(space.getByRole("heading", { name })).toBeVisible();
    await expect(space.getByRole("listitem")).toHaveCount(2);
    for (const region of await page.getByRole("region").all()) {
      expect(await region.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    }
    const help = page.getByRole("button", { name: "使用帮助" });
    await help.scrollIntoViewIfNeeded();
    await help.click();
    await expect(page.getByRole("dialog", { name: "使用帮助" })).toBeVisible();
  } finally {
    await partner.context().close();
  }
});

test("弹窗退出动画结束后才卸载，连续返回只关闭最上层", async ({ page }) => {
  await page.goto("/");
  await openPrototypeTab(page, "设置");
  await page.getByRole("button", { name: /^地图服务/ }).click();
  const map = page.getByRole("dialog", { name: "地图服务", exact: true });
  await map.getByRole("button", { name: /使用自己的百度地图 Key/ }).click();
  const key = page.getByRole("dialog", { name: "配置百度地图 Key" });
  await expect(key).toBeVisible();
  await page.addStyleTag({ content: ".app-modal-backdrop.closing { animation-duration: 400ms }" });
  await key.evaluate(el => {
    el.parentElement!.addEventListener("animationend", event => {
      if (event.target === event.currentTarget) document.body.dataset.backdrop = event.animationName;
    });
  });
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(key).toHaveCount(0);
  expect(await page.locator("body").getAttribute("data-backdrop")).toBe("modal-backdrop-out");
  await expect(map).toBeVisible();
});

test("玫瑰夜雾独立保存，记录页可切回海盐静夜", async ({ page }) => {
  await page.goto("/");
  for (const [label, id] of [["玫瑰夜雾", "rose"], ["海盐静夜", "night"]]) {
    await openPrototypeTab(page, "设置");
    await page.getByRole("button", { name: /^界面主题/ }).click();
    const option = page.getByRole("option", { name: new RegExp("^" + label) });
    await expect(option).toBeVisible();
    await option.click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await openPrototypeTab(page, "记录");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", id);
    await page.locator(".journal-week summary").click();
    await expect(page.getByRole("region", { name: "本周共享记录" })).toBeVisible();
    await expect(page.locator("body")).toHaveCSS("background-color", id === "rose" ? "rgb(20, 16, 27)" : "rgb(17, 24, 34)");
  }
});

test("管理空间支持自定义头像与恢复默认，输入框聚焦无外框且按钮圆角一致", async ({ page, browser }) => {
  const partner = await joinTwoPersonSpace(page, browser, "头像与统一风格");
  try {
    await openPrototypeTab(page, "设置");
    const spaceCard = page.getByRole("region", { name: "双人空间" });
    await spaceCard.getByRole("button", { name: "管理空间" }).click();
    const manageDialog = page.getByRole("dialog", { name: "管理空间" });
    await expect(manageDialog).toBeVisible();

    // 修改称呼时输入框不出现刺眼外框 outline，取消和保存按钮风格统一
    await manageDialog.getByRole("button", { name: "修改我的称呼" }).click();
    const nameInput = manageDialog.getByLabel("新称呼");
    await nameInput.focus();
    await expect(nameInput).toHaveCSS("outline-style", "none");
    const cancelBtn = manageDialog.getByRole("button", { name: "取消" });
    const saveBtn = manageDialog.getByRole("button", { name: "保存" });
    await expect(cancelBtn).toHaveCSS("border-top-left-radius", "999px");
    await expect(saveBtn).toHaveCSS("border-top-left-radius", "999px");
    const cancelBox = (await cancelBtn.boundingBox())!;
    const saveBox = (await saveBtn.boundingBox())!;
    expect(Math.abs(cancelBox.height - saveBox.height)).toBeLessThanOrEqual(1);
    await cancelBtn.click();

    // 上传自定义头像（1x1 PNG）
    const tinyPng = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2dIAAAAASUVORK5CYII=",
      "base64"
    );
    await manageDialog.locator('input[type="file"][aria-label="上传头像"]').setInputFiles({
      name: "me.png",
      mimeType: "image/png",
      buffer: tinyPng
    });
    await expect(manageDialog.getByRole("status")).toContainText("头像已更新");
    await expect(manageDialog.locator(".space-manage-profile img")).toBeVisible();
    await expect(manageDialog.getByRole("button", { name: "恢复默认" })).toBeVisible();

    // 伴侣端刷新后也能在设置页看到我的自定义头像
    await partner.reload();
    await openPrototypeTab(partner, "设置");
    await expect(partner.getByRole("region", { name: "双人空间" }).locator(".settings-space-members img")).toHaveCount(1);

    // 恢复默认首字头像
    await manageDialog.getByRole("button", { name: "恢复默认" }).click();
    await expect(manageDialog.getByRole("status")).toContainText("已恢复默认首字头像");
    await expect(manageDialog.locator(".space-manage-profile img")).toHaveCount(0);
  } finally {
    await partner.context().close();
  }
});

test("五套主题底栏保持高透磨砂质感且今日柱图无突兀纯白底块", async ({ page }) => {
  await page.goto("/");
  for (const theme of uiThemeIds) {
    await page.evaluate(value => localStorage.setItem("yuer:ui-theme", value), theme);
    await page.reload();
    await openPrototypeTab(page, "记录");

    const dockAlpha = await page.locator(".view-tabs.glass-dock").evaluate(el => {
      const match = getComputedStyle(el).backgroundColor.match(/rgba?\([^,]+,[^,]+,[^,]+(?:,\s*([0-9.]+))?\)/);
      return match?.[1] ? Number(match[1]) : 1;
    });
    expect(dockAlpha, `${theme} 导航栏背景透明度`).toBeLessThanOrEqual(0.58);

    const todayBg = await page.locator(".record-week-chart li:has(.time-bar-marker > span) > div").evaluate(el =>
      getComputedStyle(el).backgroundColor
    );
    expect(todayBg, `${theme} 今日列不应为纯白底块`).not.toBe("rgb(255, 254, 251)");
    expect(todayBg, `${theme} 今日列应为柔和半透明底`).toMatch(/rgba\(/);
  }
});

test("记录列表悬停采用圆角半透明磨砂高亮且不产生横向溢出", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("yuer:ui-theme", "rose");
    localStorage.setItem("shared-memory-space:v1", JSON.stringify({
      records: [{ id: "h1", author: "me", createdAt: "2026-12-20T12:00:00Z", content: "测试悬停磨砂高亮", memoryCardIds: [], mediaAssetIds: [] }]
    }));
  });
  await page.goto("/");
  await openPrototypeTab(page, "记录");
  await page.getByRole("button", { name: "全部记录" }).click();
  const card = page.locator(".record-card").first();
  await expect(card).toBeVisible();
  await card.hover();
  const style = await card.evaluate(el => {
    const s = getComputedStyle(el);
    const scroller = el.closest(".phone-content");
    return {
      bg: s.backgroundColor,
      radius: parseFloat(s.borderTopLeftRadius),
      overflow: scroller ? scroller.scrollWidth - scroller.clientWidth : 0
    };
  });
  expect(style.radius).toBeGreaterThanOrEqual(12);
  expect(style.bg).toMatch(/^rgba\(/);
  expect(style.overflow).toBeLessThanOrEqual(0);
});

test("导航栏五枚图标选中时触发专属动画并自动复原原样", async ({ page }) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "空间视图" });
  await expect(nav.locator('[data-animating="true"]')).toHaveCount(0);

  const tabs = [
    ["想法", "drafts"],
    ["记忆", "memories"],
    ["足迹", "footprints"],
    ["设置", "settings"],
    ["记录", "records"]
  ] as const;

  for (const [label, id] of tabs) {
    await nav.getByRole("button", { name: label, exact: true }).click();
    const icon = nav.locator(`[data-nav-icon="${id}"]`);
    await expect(icon).toHaveAttribute("data-animating", "true");
    await expect(nav.locator('[data-animating="true"]')).toHaveCount(1);
    await expect(icon).toHaveAttribute("data-animating", "false", { timeout: 2500 });
  }
});
