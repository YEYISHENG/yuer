import { expect, type Locator, type Page } from "@playwright/test";

export async function expectPaintedEffect(page: Page, name: string) {
  // 动画短于一秒，在浏览器内逐帧检查，避免进程间轮询错过有效帧。
  await page.waitForFunction((effect) => {
    const layer = document.querySelector<HTMLCanvasElement>(`canvas[data-effect="${effect}"]`);
    if (!layer) return false;
    const { width, height } = layer.getBoundingClientRect();
    if (width !== innerWidth || height !== innerHeight) return false;
    const pixels = layer.getContext("2d")!.getImageData(0, 0, layer.width, layer.height);
    return new Uint32Array(pixels.data.buffer).some(pixel => pixel !== 0);
  }, name, { polling: "raf", timeout: 2500 });
}

/** 等待全局磨砂玻璃 ConfirmModal 并确认或取消 */
export async function respondConfirm(page: Page, accept = true) {
  const modal = page.locator(".confirm-modal").last();
  await expect(modal).toBeVisible({ timeout: 3000 });
  if (accept) {
    await modal.locator("footer button").last().click();
  } else {
    await modal.getByRole("button", { name: "取消", exact: true }).click();
  }
  await expect(modal).toHaveCount(0);
}

async function selectWheel(dialog: Locator, label: string, value: string) {
  const wheel = dialog.getByRole("spinbutton", { name: label, exact: true });
  await wheel.pressSequentially(value);
  await expect(wheel).toHaveAttribute("aria-valuenow", String(Number(value)));
}

export async function pickDate(page: Page, scope: Locator, triggerLabel: string, dateKey: string) {
  const [year, month, day] = dateKey.split("-");
  await scope.getByRole("button", { name: triggerLabel }).click();
  const dialog = page.locator(".date-picker-modal").last();
  await selectWheel(dialog, "年", year);
  await selectWheel(dialog, "月", month);
  await selectWheel(dialog, "日", day);
  await dialog.getByRole("spinbutton").first().click();
  await expect(dialog).toHaveCount(0);
}

export async function pickTime(page: Page, scope: Locator, triggerLabel: string, timeStr: string) {
  const [hour, minute] = timeStr.split(":");
  await scope.getByRole("button", { name: triggerLabel }).click();
  const dialog = page.locator(".time-picker-modal").last();
  await selectWheel(dialog, "小时", hour);
  await selectWheel(dialog, "分钟", minute);
  await dialog.getByRole("spinbutton").first().click();
  await expect(dialog).toHaveCount(0);
}

export async function pickScore(page: Page, scope: Locator, score: number, label = "评分") {
  await scope.getByRole("button", { name: label, exact: true }).click();
  const modal = page.getByRole("dialog", { name: label, exact: true });
  const [whole, decimal] = score.toFixed(1).split(".");
  await selectWheel(modal, "整数", whole);
  await selectWheel(modal, "小数", decimal);
  await modal.getByRole("spinbutton").first().click();
  await expect(modal).toHaveCount(0);
}

/** 通过主题化 OptionPicker 选择指定选项 */
export async function pickOption(page: Page, scope: Locator, triggerLabel: string, optionLabel: string) {
  await scope.getByRole("button", { name: triggerLabel }).click();
  const dialog = page.locator(".option-picker-modal").last();
  await expect(dialog).toBeVisible({ timeout: 3000 });
  await dialog.getByRole("option", { name: optionLabel }).click();
  await expect(dialog).toHaveCount(0);
}
