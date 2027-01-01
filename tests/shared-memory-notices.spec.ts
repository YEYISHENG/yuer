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
    await partner.reload();
    await openPrototypeTab(partner, "记忆");
    await expect(partner.getByText(/分享了一张记忆卡片/)).toHaveCount(0);
    await expect(partner.getByRole("button", { name: /全部纪念日/ })).toHaveCount(0);
    const tab = partner.getByRole("button", { name: "纪念日", exact: true });
    await expect(tab).toHaveAttribute("data-fresh", "true");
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
