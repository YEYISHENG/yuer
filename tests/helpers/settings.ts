import { expect, test, type Browser, type Page } from "@playwright/test";
import { openPrototypeTab } from "./v3JourneyPrototype";

type SettingsEntry = "本周摘要" | "管理空间" | "AI 服务" | "账号与设备" | "备份与恢复" | "地图服务" | "使用帮助" | "界面主题";

export async function openSettingsDialog(page: Page, entry: SettingsEntry) {
  await page.getByRole("button", { name: new RegExp(`^${entry}`) }).click();
  return page.getByRole("dialog", { name: entry === "界面主题" ? "选择界面主题" : entry, exact: true });
}

export async function createTwoPersonSpace(page: Page, name: string, displayName: string) {
  await page.getByRole("region", { name: "双人空间" }).getByRole("button", { name: "创建空间", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "创建双人空间" });
  await dialog.getByLabel("我的称呼").fill(displayName);
  await dialog.getByLabel("空间名称").fill(name);
  await dialog.getByRole("button", { name: "创建双人空间", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("region", { name: "双人空间" })).toContainText(name);
}

export async function getSpaceInvitation(page: Page) {
  await page.getByRole("button", { name: "邀请 TA", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "邀请 TA" });
  const invitation = dialog.getByLabel("邀请码展示").locator("strong");
  await expect(invitation).not.toBeEmpty();
  const code = await invitation.innerText();
  await dialog.getByRole("button", { name: "关闭邀请 TA" }).click();
  await expect(dialog).toHaveCount(0);
  return code;
}

export async function acceptSpaceInvitation(page: Page, displayName: string, code: string) {
  await page.getByRole("region", { name: "双人空间" }).getByRole("button", { name: "用邀请码加入" }).click();
  const dialog = page.getByRole("dialog", { name: "用邀请码加入" });
  await dialog.getByLabel("我的称呼").fill(displayName);
  await dialog.getByLabel("邀请码输入").fill(code);
  await dialog.getByRole("button", { name: "加入空间", exact: true }).click();
  await expect(dialog).toHaveCount(0);
}

export async function refreshTwoPersonSpace(page: Page) {
  const dialog = await openSettingsDialog(page, "管理空间");
  const refresh = dialog.getByRole("button", { name: "刷新空间", exact: true });
  await refresh.click();
  await expect(refresh).toBeEnabled();
  await dialog.getByRole("button", { name: "关闭管理空间" }).click();
  await expect(dialog).toHaveCount(0);
}

export async function joinTwoPersonSpace(owner: Page, browser: Browser, name: string) {
  await owner.goto("/");
  await openPrototypeTab(owner, "设置");
  await createTwoPersonSpace(owner, name, "阿叶");
  const code = await getSpaceInvitation(owner);

  const partnerContext = await browser.newContext({
    ...test.info().project.use,
    storageState: { cookies: [], origins: [] }
  });
  try {
    const partner = await partnerContext.newPage();
    await partner.goto("/");
    await openPrototypeTab(partner, "设置");
    await acceptSpaceInvitation(partner, "小林", code);
    await expect(partner.getByRole("region", { name: "双人空间" })).toContainText(name);
    await refreshTwoPersonSpace(owner);
    await expect(owner.getByRole("region", { name: "双人空间" })).toContainText("2/2 位成员已在场");
    return partner;
  } catch (error) {
    await partnerContext.close();
    throw error;
  }
}

export async function downloadPersonalBackup(page: Page, format: "JSON" | "ZIP") {
  const dialog = await openSettingsDialog(page, "备份与恢复");
  const section = dialog.getByRole("region", { name: "个人数据" });
  await section.getByRole("button", { name: "导出我的数据", exact: true }).click();
  const download = page.waitForEvent("download");
  await section.getByRole("button", { name: format === "JSON" ? "仅数据（JSON）" : "数据和照片（ZIP）", exact: true }).click();
  const file = await download;
  await dialog.getByRole("button", { name: "关闭备份与恢复" }).click();
  await expect(dialog).toHaveCount(0);
  return file;
}
