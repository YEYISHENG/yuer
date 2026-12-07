import { expect, type Locator, type Page } from "@playwright/test";

export type PrototypeTabName = "记录" | "想法" | "记忆" | "足迹" | "设置";

export async function openPrototypeTab(page: Page, name: PrototypeTabName) {
  await page.getByLabel("空间视图").getByRole("button", { name }).click();
}

export function todayInspirationPanel(page: Page) {
  return page.getByLabel("今日灵感候选列表");
}

export function todayInspirationCards(page: Page) {
  return todayInspirationPanel(page).locator(".today-inspiration-card");
}

export function todayInspirationCard(page: Page, title: string) {
  return todayInspirationCards(page).filter({ hasText: title });
}

export async function expectTodayInspirationCandidateCount(page: Page, count: number) {
  await expect(todayInspirationCards(page)).toHaveCount(count);
}

export async function acceptTodayInspirationAsProposal(page: Page, title: string) {
  await todayInspirationCard(page, title).getByRole("button", { name: "接下" }).click();
  const proposalDialog = page.getByLabel("创建提案弹窗");
  await expect(proposalDialog).toContainText("确认后转为正式提案");
  await expect(proposalDialog.getByLabel("提案标题")).toHaveValue(title);
  await proposalDialog.getByRole("button", { name: "创建", exact: true }).click();
  await expect(proposalDialog).toHaveCount(0);
  await expect(todayInspirationPanel(page)).not.toContainText(title);
}

export async function dismissTodayInspiration(page: Page, title: string) {
  await todayInspirationCard(page, title).getByRole("button", { name: "划掉" }).click();
  await expect(todayInspirationPanel(page)).not.toContainText(title);
}

export async function saveTodayInspirationAsMemory(page: Page, title: string) {
  await todayInspirationCard(page, title).getByRole("button", { name: "存入记忆" }).click();
  const memoryDialog = page.getByLabel("新建卡片弹窗");
  await expect(memoryDialog).toContainText("新建卡片");
  await expect(memoryDialog.getByLabel("新卡片标题")).toHaveValue(title);
  await memoryDialog.getByRole("button", { name: "保存卡片" }).click();
  await expect(memoryDialog).toHaveCount(0);
  await expect(page.getByLabel("记忆卡片列表")).toContainText(title);
}

export async function selectFootprintArea(page: Page, listLabel: "待探索区域" | "已点亮区域", title: string | RegExp) {
  await page.getByLabel(listLabel).getByRole("button", { name: title }).click();
}

export function footprintDetail(page: Page) {
  return page.locator('[aria-label="足迹区域详情"], .footprint-dialog[role="dialog"]').first();
}

export async function lightSelectedFootprintBranch(page: Page) {
  const areaName = await footprintDetail(page).locator("h3").innerText();
  await footprintDetail(page).getByRole("button", { name: "点亮此支线" }).click();
  await expect(page.getByLabel("已点亮区域")).toContainText(areaName);
  await selectFootprintArea(page, "已点亮区域", new RegExp(areaName));
}

export async function expectPanelNotToContain(panel: Locator, text: string) {
  await expect(panel).not.toContainText(text);
}
