import { test, expect } from "@playwright/test";
import { createTwoPersonSpace } from "./helpers/settings";
import { openPrototypeTab } from "./helpers/v3JourneyPrototype";

test("照片已上传但回执丢失时重放复用同一个文件", async ({ page }) => {
  await page.goto("/");
  await openPrototypeTab(page, "设置");
  await createTwoPersonSpace(page, "重传", "小叶");
  const { spaceId, token } = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("shared-memory-space:v2-session")!)
  );
  const clientId = crypto.randomUUID();
  const send = () =>
    page.request.post("/api/v2/spaces/" + spaceId + "/media-assets/upload", {
      headers: { Authorization: "Bearer " + token },
      data: {
        clientId,
        filename: "visit.png",
        kind: "image",
        mimeType: "image/png",
        dataBase64: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p6kAAAAASUVORK5CYII="
      }
    });
  const first = (await (await send()).json()).mediaAsset;
  const second = (await (await send()).json()).mediaAsset;
  expect(second.id).toBe(first.id);
  expect(second.filename).toBe(first.filename);
});

test("断网保存计划，刷新复原，重连后只写入一次", async ({ page }) => {
  await page.goto("/");
  await openPrototypeTab(page, "设置");
  await createTwoPersonSpace(page, "断网恢复", "小叶");
  await openPrototypeTab(page, "记忆");
  const privateTab = page.getByRole("group", { name: "记忆可见范围" }).getByRole("button", { name: "私密" });
  await privateTab.click();
  await page.getByRole("button", { name: "新建记忆" }).click();
  const form = page.getByRole("dialog", { name: "新建记忆" });
  await form.getByRole("group", { name: "记忆分类" }).getByRole("button", { name: "计划", exact: true }).click();
  await form.getByLabel("标题", { exact: true }).fill("下周看海");
  await form.getByLabel("备注", { exact: true }).fill("带相机");
  await page.addInitScript(() => Object.defineProperty(navigator, "onLine", { configurable: true, value: false }));
  await page.evaluate(() => Object.defineProperty(navigator, "onLine", { configurable: true, value: false }));
  await page.route("**/api/**", (r) => r.abort());
  await form.getByRole("button", { name: "保存", exact: true }).click();
  await expect(form).toHaveCount(0, { timeout: 1200 });
  await expect(page.getByText(/待同步/).first()).toBeVisible();
  await page.reload();
  await openPrototypeTab(page, "记忆");
  await privateTab.click();
  await expect(page.getByText("下周看海", { exact: true })).toBeVisible();
  await page.unroute("**/api/**");
  await page.route(
    "**/memories",
    async (route) => {
      await route.fetch();
      await route.abort();
    },
    { times: 1 }
  );
  await page.evaluate(() => {
    Object.defineProperty(navigator, "onLine", { value: true });
    window.dispatchEvent(new Event("online"));
  });
  await expect(page.getByText(/待同步/)).toHaveCount(0, { timeout: 15000 });
  const { spaceId, token } = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("shared-memory-space:v2-session")!)
  );
  const res = await page.request.get("/api/v2/spaces/" + spaceId + "/content", {
    headers: { Authorization: "Bearer " + token }
  });
  expect(
    (await res.json()).content.memories.filter((m: { title: string }) => m.title === "下周看海")
  ).toHaveLength(1);
});
