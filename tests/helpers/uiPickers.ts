import { expect, type Locator, type Page } from "@playwright/test";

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

/** 通过主题化 DatePicker（含年月快选）选择 YYYY-MM-DD 日期 */
export async function pickDate(page: Page, scope: Locator, triggerLabel: string, dateKey: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) throw new Error(`无效日期：${dateKey}`);
  const targetYear = Number(match[1]);
  const targetMonth = Number(match[2]);
  await scope.getByRole("button", { name: triggerLabel }).click();
  const dialog = page.locator(".date-picker-modal").last();
  await expect(dialog).toBeVisible({ timeout: 3000 });
  const heading = dialog.locator(".date-picker-month-title");
  if ((await heading.textContent())?.trim() !== `${targetYear}年${targetMonth}月`) {
    await dialog.getByRole("button", { name: "切换年份与月份" }).click();
    for (let tries = 0; tries < 10; tries++) {
      const yearBtn = dialog.locator(".date-picker-years").getByRole("button", { name: String(targetYear), exact: true });
      if (await yearBtn.count()) {
        await yearBtn.click();
        break;
      }
      const firstYearText = await dialog.locator(".date-picker-years button").first().textContent();
      const firstYear = Number(firstYearText ?? targetYear);
      await dialog.getByRole("button", { name: targetYear < firstYear ? "更早年份" : "更晚年份" }).click();
    }
    await dialog.locator(".date-picker-months-grid").getByRole("button", { name: `${targetMonth}月`, exact: true }).click();
  }
  await dialog.getByRole("button", { name: dateKey, exact: true }).click();
  await expect(dialog).toHaveCount(0);
}

/** 通过主题化 TimePicker 选择 HH:MM 时间 */
export async function pickTime(page: Page, scope: Locator, triggerLabel: string, timeStr: string) {
  const [hour, minute] = timeStr.split(":");
  await scope.getByRole("button", { name: triggerLabel }).click();
  const dialog = page.locator(".time-picker-modal").last();
  await expect(dialog).toBeVisible({ timeout: 3000 });
  await dialog.getByRole("group", { name: "小时" }).getByRole("button", { name: hour, exact: true }).click();
  await dialog.getByRole("group", { name: "分钟" }).getByRole("button", { name: minute, exact: true }).click();
  await dialog.getByRole("button", { name: "确定", exact: true }).click();
  await expect(dialog).toHaveCount(0);
}

/** 通过主题化 OptionPicker 选择指定选项 */
export async function pickOption(page: Page, scope: Locator, triggerLabel: string, optionLabel: string) {
  await scope.getByRole("button", { name: triggerLabel }).click();
  const dialog = page.locator(".option-picker-modal").last();
  await expect(dialog).toBeVisible({ timeout: 3000 });
  await dialog.getByRole("option", { name: optionLabel }).click();
  await expect(dialog).toHaveCount(0);
}
