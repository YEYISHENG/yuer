import { baiduMarkers, installBaiduFixture } from "./helpers/baiduMapFixture";
import { expect, test, type Page } from "@playwright/test";
import { openPrototypeTab } from "./helpers/v3JourneyPrototype";

async function openDensityMap(page: Page, locations: [string, number][], coordinateSystem = "wgs84") {
  await page.addInitScript(({ locations, coordinateSystem }) => {
    const footprintAreas = locations.map(([name, lng], index) => ({
      id: String(index), name, category: "其他", note: "", createdBy: "me", visibility: "shared",
      source: "manual", litAt: "2026-12-19T10:00:00Z",
      center: { lat: 30.2715, lng, coordinateSystem }
    }));
    localStorage.setItem("shared-memory-space:v1", JSON.stringify({ footprintAreas }));
  }, { locations, coordinateSystem });
  await page.goto("/");
  await openPrototypeTab(page, "足迹");
  return page.getByLabel("足迹纪念地图");
}

test("足迹聚合随缩放拆分，同址的不同地点可单独打开", async ({ page }) => {
  const map = await openDensityMap(page, [["一楼书店", 120.18], ["二楼茶室", 120.18], ["街角公园", 120.1808]]);
  const markers = map.locator(".footprint-marker");
  await expect(markers).toHaveCount(1, { timeout: 3000 });
  await expect(markers).toContainText("3");
  await markers.click();
  await expect(markers).toHaveCount(2);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const park = markers.filter({ hasText: /^👣$/ });
  const width = (await park.boundingBox())!.width;
  await map.locator(".leaflet-control-zoom-in").click();
  await expect.poll(async () => (await park.boundingBox())?.width).toBeGreaterThan(width);
  await markers.filter({ hasText: "2" }).click();
  const list = page.getByRole("dialog", { name: "附近的地点" });
  await expect(list.getByRole("button", { name: /一楼书店/ })).toBeVisible();
  await list.getByRole("button", { name: /二楼茶室/ }).click();
  await expect(page.getByRole("dialog", { name: "二楼茶室" })).toBeVisible();
  await expect(list).toHaveCount(0);
});

test("足迹聚合仅计入视野内地点，放大到上限后仍能查看相邻店铺", async ({ page }) => {
  const map = await openDensityMap(page, [["花店", 120.18], ["面包房", 120.180001], ["隔街商店", 120.2]]);
  const markers = map.locator(".footprint-marker");
  await expect(markers).toHaveCount(1);
  await expect(markers).toContainText("2");
  await markers.click();
  await expect(map.locator(".leaflet-control-zoom-in")).toHaveClass(/leaflet-disabled/);
  await markers.click();
  const list = page.getByRole("dialog", { name: "附近的地点" });
  await expect(list.getByRole("button")).toHaveCount(3);
  await expect(list).not.toContainText("隔街商店");
  await page.keyboard.press("Escape");
  await expect(list).toHaveCount(0);
});

test("足迹聚合在百度地图放大后拆分，底图点击也能选择同址店铺", async ({ page }) => {
  await installBaiduFixture(page);
  await openDensityMap(page, [["一楼书店", 120.18], ["二楼茶室", 120.18], ["街角公园", 120.1802]], "bd09");
  await expect.poll(() => baiduMarkers(page)).toEqual(["👣 3"]);
  await baiduMarkers(page, { symbol: "👣 3", via: "label" });
  await expect.poll(() => baiduMarkers(page)).toEqual(["👣 2", "👣"]);
  await baiduMarkers(page, { symbol: "👣 2", via: "map" });
  const list = page.getByRole("dialog", { name: "附近的地点" });
  await expect(list).not.toContainText("街角公园");
  await list.getByRole("button", { name: /一楼书店/ }).click();
  await expect(page.getByRole("dialog", { name: "一楼书店" })).toBeVisible();
});

test("同址地点从地图打开时关联记录和删除操作跟随编辑地点", async ({ page }) => {
  await page.addInitScript(() => {
    const footprintAreas = ["一楼书店", "二楼茶室"].map((name, i) => ({
      id: String(i), name, category: "其他", note: "", createdBy: "me", visibility: "shared",
      source: "manual", litAt: "2026-12-19T10:00:00Z", relatedRecordId: "r" + i,
      deleteRequestedBy: i ? "partner" : undefined, center: { lat: 30.2715, lng: 120.18, coordinateSystem: "wgs84" }
    }));
    const records = footprintAreas.map(area => ({ id: area.relatedRecordId, content: area.name + "游记",
      author: "me", createdAt: area.litAt, mediaAssetIds: [], memoryCardIds: [] }));
    localStorage.setItem("shared-memory-space:v1", JSON.stringify({ footprintAreas, records }));
  });
  await page.goto("/");
  await openPrototypeTab(page, "足迹");
  await page.getByLabel("足迹纪念地图").locator(".footprint-marker").click();
  await page.getByRole("dialog", { name: "附近的地点" }).getByRole("button", { name: /二楼茶室/ }).click();
  const editor = page.getByRole("dialog", { name: "二楼茶室" });
  await expect(editor.getByLabel("足迹关联内容")).toContainText("二楼茶室游记");
  await expect(editor.getByRole("button", { name: "同意删除" })).toBeVisible();
  await editor.getByRole("button", { name: "查看关联记录" }).click();
  await expect(page.getByLabel("共享记录详情")).toContainText("二楼茶室游记");
});
