import { uiThemeIds } from "../src/components/ThemeService";
import { expect, test, type Page } from "@playwright/test";
import { acceptSpaceInvitation, createTwoPersonSpace, getSpaceInvitation } from "./helpers/settings";
import { openPrototypeTab } from "./helpers/v3JourneyPrototype";

function buildLongListSeed() {
  const footprintAreas = [
    // 最近到访的 4 个（按到访日期倒序：place-01, place-02, place-03, place-04）
    {
      id: "place-01",
      name: "北山街咖啡馆",
      city: "杭州市",
      address: "杭州市西湖区北山街 12 号",
      category: "餐饮;咖啡厅",
      note: "看湖发呆",
      createdBy: "me",
      visibility: "shared",
      source: "manual",
      litAt: "2026-10-01T08:00:00Z",
      center: { lat: 30.2715, lng: 120.18, coordinateSystem: "wgs84" }
    },
    {
      id: "place-02",
      name: "运河旧书店",
      city: "杭州市",
      address: "杭州市拱墅区桥西直街 8 号",
      category: "购物;书店",
      note: "淘二手书",
      createdBy: "me",
      visibility: "shared",
      source: "manual",
      litAt: "2026-10-02T08:00:00Z",
      center: { lat: 30.2716, lng: 120.1802, coordinateSystem: "wgs84" }
    },
    {
      id: "place-03",
      name: "南山路面馆",
      city: "杭州市",
      address: "杭州市上城区南山路 66 号",
      category: "餐饮;面馆",
      note: "片儿川不错",
      createdBy: "me",
      visibility: "shared",
      source: "manual",
      litAt: "2026-10-03T08:00:00Z",
      center: { lat: 30.2717, lng: 120.1804, coordinateSystem: "wgs84" }
    },
    {
      id: "place-04",
      name: "曙光路面包房",
      city: "杭州市",
      address: "杭州市西湖区曙光路 99 号",
      category: "餐饮;烘焙",
      note: "碱水球",
      createdBy: "me",
      visibility: "shared",
      source: "manual",
      litAt: "2026-10-04T08:00:00Z",
      center: { lat: 30.2718, lng: 120.1806, coordinateSystem: "wgs84" }
    },
    // 较早到访的地点
    {
      id: "place-05",
      name: "拱墅茶馆",
      city: "杭州市",
      address: "杭州市拱墅区小河直街 18 号",
      category: "餐饮;茶馆",
      note: "桂花龙井",
      createdBy: "me",
      visibility: "shared",
      source: "manual",
      litAt: "2026-10-05T08:00:00Z",
      center: { lat: 30.2714, lng: 120.1798, coordinateSystem: "wgs84" }
    },
    {
      id: "place-06",
      name: "湖滨甜品铺",
      city: "杭州市",
      address: "杭州市上城区东坡路 22 号",
      category: "餐饮;甜品",
      note: "提拉米苏",
      createdBy: "me",
      visibility: "shared",
      source: "manual",
      litAt: "2026-10-06T08:00:00Z",
      center: { lat: 30.2713, lng: 120.1796, coordinateSystem: "wgs84" }
    },
    // 7..13 共 7 个常规已点亮地点（含无地址），凑足超过 12 个
    ...Array.from({ length: 7 }, (_, index) => {
      const seq = index + 7;
      return {
        id: `place-${String(seq).padStart(2, "0")}`,
        name: `街角小店 ${seq}`,
        city: seq % 2 === 0 ? "杭州市" : "上海市",
        address: seq % 2 === 0 ? `杭州市西湖区文三路 ${seq} 号` : `上海市静安区愚园路 ${seq} 号`,
        category: "生活;小店",
        note: `备注 ${seq}`,
        createdBy: "me",
        visibility: "shared",
        source: "manual",
        litAt: `2026-10-${String(seq).padStart(2, "0")}T08:00:00Z`,
        center: { lat: 30.2712 + index * 0.0001, lng: 120.1795 + index * 0.0001, coordinateSystem: "wgs84" }
      };
    }),
    // 未记录到访的地点
    {
      id: "place-unvisited",
      name: "还没去过的植物园",
      city: "杭州市",
      address: "杭州市西湖区桃源岭 1 号",
      category: "公园;植物园",
      note: "等秋天去看桂花",
      createdBy: "me",
      visibility: "shared",
      source: "manual",
      litAt: "2026-10-18T08:00:00Z",
      center: { lat: 30.2719, lng: 120.1808, coordinateSystem: "wgs84" }
    },
    // 等待确认删除的地点
    {
      id: "place-deleting",
      name: "待删老饭馆",
      city: "杭州市",
      address: "杭州市拱墅区湖墅南路 5 号",
      category: "餐饮;中餐",
      note: "已停业",
      createdBy: "me",
      visibility: "shared",
      source: "manual",
      deleteRequestedBy: "partner",
      litAt: "2026-10-19T08:00:00Z",
      center: { lat: 30.272, lng: 120.181, coordinateSystem: "wgs84" }
    }
  ];

  // 跨 3 个月共 19 条到访：2026-12 有 8 条、2026-11 有 9 条、2026-10 有 2 条
  // 其中 place-01 有 4 次到访，用于验证「同一地点多次到访」与单地点到访历史
  const records = [
    // 2026-12（8 条）
    { id: "v-12-08", createdAt: "2026-12-26T18:00:00Z", author: "me", content: "十二月第8次", memoryCardIds: [], mediaAssetIds: [],
      visit: { footprintAreaId: "place-01", placeName: "北山街咖啡馆", visitedOn: "2026-12-26", visitedTime: "18:00", rating: 5, pricePerPerson: 48, category: "餐饮", subcategory: "咖啡厅", outingName: "冬日环湖" } },
    { id: "v-12-07", createdAt: "2026-12-24T15:00:00Z", author: "partner", content: "十二月第7次", memoryCardIds: [], mediaAssetIds: [],
      visit: { footprintAreaId: "place-02", placeName: "运河旧书店", visitedOn: "2026-12-24", visitedTime: "15:00", rating: 4.5, pricePerPerson: 65, category: "购物", subcategory: "书店", outingName: "运河漫步" } },
    { id: "v-12-06", createdAt: "2026-12-20T12:30:00Z", author: "me", content: "十二月第6次", memoryCardIds: [], mediaAssetIds: [],
      visit: { footprintAreaId: "place-03", placeName: "南山路面馆", visitedOn: "2026-12-20", visitedTime: "12:30", rating: 4, pricePerPerson: 36, category: "餐饮", subcategory: "面馆" } },
    { id: "v-12-05", createdAt: "2026-12-18T09:30:00Z", author: "me", content: "十二月第5次", memoryCardIds: [], mediaAssetIds: [],
      visit: { footprintAreaId: "place-04", placeName: "曙光路面包房", visitedOn: "2026-12-18", visitedTime: "09:30", rating: 4.5, pricePerPerson: 32, category: "餐饮", subcategory: "烘焙" } },
    { id: "v-12-04", createdAt: "2026-12-15T14:00:00Z", author: "partner", content: "十二月第4次", memoryCardIds: [], mediaAssetIds: [],
      visit: { footprintAreaId: "place-01", placeName: "北山街咖啡馆", visitedOn: "2026-12-15", visitedTime: "14:00", rating: 4.5, pricePerPerson: 42, category: "餐饮", subcategory: "咖啡厅" } },
    { id: "v-12-03", createdAt: "2026-12-12T16:00:00Z", author: "me", content: "十二月第3次", memoryCardIds: [], mediaAssetIds: [],
      visit: { footprintAreaId: "place-05", placeName: "拱墅茶馆", visitedOn: "2026-12-12", visitedTime: "16:00", rating: 5, pricePerPerson: 118, category: "餐饮", subcategory: "茶馆" } },
    { id: "v-12-02", createdAt: "2026-12-08T19:00:00Z", author: "me", content: "十二月第2次", memoryCardIds: [], mediaAssetIds: [],
      visit: { footprintAreaId: "place-06", placeName: "湖滨甜品铺", visitedOn: "2026-12-08", visitedTime: "19:00", rating: 3.5, pricePerPerson: 52, category: "餐饮", subcategory: "甜品" } },
    { id: "v-12-01", createdAt: "2026-12-02T11:00:00Z", author: "partner", content: "十二月第1次", memoryCardIds: [], mediaAssetIds: [],
      visit: { footprintAreaId: "place-01", placeName: "北山街咖啡馆", visitedOn: "2026-12-02", visitedTime: "11:00", rating: 4, pricePerPerson: 40, category: "餐饮", subcategory: "咖啡厅" } },

    // 2026-11（9 条）
    ...Array.from({ length: 9 }, (_, index) => {
      const day = String(25 - index * 2).padStart(2, "0");
      const placeIndex = index === 7 ? "place-05" : index % 2 === 0 ? "place-02" : "place-04";
      const placeName = placeIndex === "place-05" ? "拱墅茶馆" : placeIndex === "place-02" ? "运河旧书店" : "曙光路面包房";
      const category = placeIndex === "place-02" ? "购物" : "餐饮";
      const subcategory = placeIndex === "place-02" ? "书店" : placeIndex === "place-05" ? "茶馆" : "烘焙";
      return {
        id: `v-11-${String(9 - index).padStart(2, "0")}`,
        createdAt: `2026-11-${day}T15:00:00Z`,
        author: index % 2 === 0 ? "me" : "partner",
        content: `十一月旧记录 ${9 - index}`,
        memoryCardIds: [],
        mediaAssetIds: [],
        visit: {
          footprintAreaId: placeIndex,
          placeName,
          visitedOn: `2026-11-${day}`,
          visitedTime: "15:00",
          rating: 4,
          pricePerPerson: 30 + index * 5,
          category,
          subcategory
        }
      };
    }),

    // 2026-10（2 条）
    { id: "v-10-02", createdAt: "2026-10-20T10:00:00Z", author: "me", content: "十月旧记录 2", memoryCardIds: [], mediaAssetIds: [],
      visit: { footprintAreaId: "place-01", placeName: "北山街咖啡馆", visitedOn: "2026-10-20", visitedTime: "10:00", rating: 4.5, pricePerPerson: 45, category: "餐饮", subcategory: "咖啡厅" } },
    { id: "v-10-01", createdAt: "2026-10-10T10:00:00Z", author: "partner", content: "十月旧记录 1", memoryCardIds: [], mediaAssetIds: [],
      visit: { footprintAreaId: "place-07", placeName: "街角小店 7", visitedOn: "2026-10-10", visitedTime: "10:00", rating: 4, pricePerPerson: 28, category: "生活", subcategory: "小店" } }
  ];

  return { footprintAreas, records };
}

async function seedLongFootprintData(page: Page) {
  const seed = buildLongListSeed();
  await page.addInitScript((data) => {
    localStorage.setItem("shared-memory-space:v1", JSON.stringify(data));
  }, seed);
  await page.goto("/");
  await openPrototypeTab(page, "足迹");
}

test("地图下地点仅展示最近 4 个，查看全部支持搜索、区域筛选与分批加载", async ({ page }) => {
  await seedLongFootprintData(page);

  const section = page.getByLabel("已点亮区域");
  await expect(section.locator(".footprint-area-group-head")).toContainText("15");
  const previewCards = section.locator(".area-card");
  await expect(previewCards).toHaveCount(4);

  // 最近到访的 4 个按顺序排在前列
  await expect(previewCards.nth(0)).toContainText("北山街咖啡馆");
  await expect(previewCards.nth(1)).toContainText("运河旧书店");
  await expect(previewCards.nth(2)).toContainText("南山路面馆");
  await expect(previewCards.nth(3)).toContainText("曙光路面包房");

  // 仍保持两列布局
  const [box0, box1] = await Promise.all([previewCards.nth(0).boundingBox(), previewCards.nth(1).boundingBox()]);
  expect(box0 && box1).toBeTruthy();
  expect(Math.abs(box0!.y - box1!.y)).toBeLessThan(6);
  expect(box1!.x).toBeGreaterThan(box0!.x + box0!.width - 2);

  // 地图聚合计数不受列表收起影响（15 个地点均在地图聚合结果中）
  const markers = page.getByLabel("足迹纪念地图").locator(".footprint-marker");
  await expect(markers.first()).toBeVisible();
  await expect.poll(async () => {
    const texts = await markers.allInnerTexts();
    return texts.reduce((sum, text) => {
      const matched = text.match(/\d+/);
      return sum + (matched ? Number(matched[0]) : 1);
    }, 0);
  }).toBe(15);

  // 打开查看全部：首批 12 个 + 加载更多（剩余 3 个）
  await section.getByRole("button", { name: /查看全部/ }).click();
  const modal = page.getByRole("dialog", { name: "全部已点亮区域" });
  await expect(modal).toBeVisible();
  await expect(modal.locator(".area-card")).toHaveCount(12);
  const loadMore = modal.getByRole("button", { name: /加载更多.*3/ });
  await expect(loadMore).toBeVisible();
  await loadMore.click();
  await expect(modal.locator(".area-card")).toHaveCount(15);

  // 覆盖未记录到访和等待确认删除的地点
  await expect(modal.locator(".area-card", { hasText: "还没去过的植物园" })).toContainText("未记录到访");
  await expect(modal.locator(".area-card", { hasText: "待删老饭馆" })).toContainText("等待确认删除");

  // 按区域筛选
  await modal.getByRole("group", { name: "按区域筛选" }).getByRole("button", { name: /杭州市 · 拱墅区/ }).click();
  await expect(modal.locator(".area-card")).toHaveCount(3);
  await expect(modal).toContainText("运河旧书店");
  await expect(modal).toContainText("拱墅茶馆");
  await expect(modal).toContainText("待删老饭馆");

  // 叠加店名搜索
  await modal.getByLabel("搜索地点名称").fill("待删");
  await expect(modal.locator(".area-card")).toHaveCount(1);
  await expect(modal.locator(".area-card")).toContainText("待删老饭馆");

  // 从查看全部打开地点详情再关闭，保留查看全部弹层及当前筛选
  await modal.locator(".area-card").first().click();
  const editor = page.getByRole("dialog", { name: "待删老饭馆" });
  await expect(editor).toBeVisible();
  await editor.getByRole("button", { name: "关闭弹窗" }).click();
  await expect(editor).toHaveCount(0);
  await expect(modal).toBeVisible();
  await expect(modal.getByLabel("搜索地点名称")).toHaveValue("待删");

  // 清空搜索并切回全部区域，验证单地点到访历史（北山街咖啡馆 4 次到访）
  await modal.getByLabel("搜索地点名称").fill("");
  await modal.getByRole("group", { name: "按区域筛选" }).getByRole("button", { name: /^全部/ }).click();
  await modal.locator(".area-card", { hasText: "北山街咖啡馆" }).click();
  const cafeEditor = page.getByRole("dialog", { name: "北山街咖啡馆" });
  const history = cafeEditor.getByLabel("到访历史");
  await expect(history.getByRole("article")).toHaveCount(3);
  await history.getByRole("button", { name: /加载更多.*1 条/ }).click();
  await expect(history.getByRole("article")).toHaveCount(4);
  await expect(history.getByRole("button", { name: /加载更多/ })).toHaveCount(0);
});

test("到访记录默认仅展开最近月份首批 6 条，折叠、分组排序与详情返回均保留状态与位置", async ({ page }) => {
  await seedLongFootprintData(page);
  await page.getByRole("tab", { name: "到访记录" }).click();

  const review = page.getByLabel("全部到访");
  // 全量统计准确（独立于折叠范围）：7 个有到访地点，19 次到访
  await expect(review.getByLabel("到访统计")).toContainText("7 个地点 · 19 次到访");

  const dec = review.getByRole("region", { name: "2026年12月", exact: true });
  const nov = review.getByRole("region", { name: "2026年11月", exact: true });
  const oct = review.getByRole("region", { name: "2026年10月", exact: true });

  // 默认仅最近月份展开且首批 6 条，其余月份折叠并显示各自到访数
  await expect(dec.getByRole("button", { name: /2026年12月/ })).toHaveAttribute("aria-expanded", "true");
  await expect(dec.getByRole("button", { name: /2026年12月/ })).toContainText("8 次到访");
  await expect(dec.getByRole("article")).toHaveCount(6);
  await expect(dec.getByRole("button", { name: /继续查看.*2/ })).toBeVisible();

  await expect(nov.getByRole("button", { name: /2026年11月/ })).toHaveAttribute("aria-expanded", "false");
  await expect(nov.getByRole("button", { name: /2026年11月/ })).toContainText("9 次到访");
  await expect(nov.getByRole("article")).toHaveCount(0);

  await expect(oct.getByRole("button", { name: /2026年10月/ })).toHaveAttribute("aria-expanded", "false");
  await expect(oct.getByRole("button", { name: /2026年10月/ })).toContainText("2 次到访");
  await expect(oct.getByRole("article")).toHaveCount(0);

  // 展开 12 月剩余 2 条
  await dec.getByRole("button", { name: /继续查看.*2/ }).click();
  await expect(dec.getByRole("article")).toHaveCount(8);

  // 展开旧月份 11 月 -> 首批 6 条 -> 继续查看剩余 3 条
  await nov.getByRole("button", { name: /2026年11月/ }).click();
  await expect(nov.getByRole("article")).toHaveCount(6);
  await nov.getByRole("button", { name: /继续查看.*3/ }).click();
  await expect(nov.getByRole("article")).toHaveCount(9);

  // 滚动到旧月份较深位置，进入详情并返回，验证展开状态与滚动位置均保留
  const deepVisit = nov.getByRole("button", { name: /2026-11-11/ });
  await deepVisit.scrollIntoViewIfNeeded();
  const scrollBefore = await page.locator(".phone-content").evaluate((el) => el.scrollTop);
  expect(scrollBefore).toBeGreaterThan(120);

  await deepVisit.click();
  await expect(page.getByLabel("到访详情")).toBeVisible();
  await page.getByRole("button", { name: "返回到访列表" }).click();

  await expect(review).toBeVisible();
  await expect(dec.getByRole("article")).toHaveCount(8);
  await expect(nov.getByRole("article")).toHaveCount(9);
  await expect.poll(() => page.locator(".phone-content").evaluate((el) => el.scrollTop)).toBeGreaterThan(100);

  // 切换到非时间分组（按区域）：默认仅展开第 1 个分组（首批最多 6 条），其余折叠
  const groupTrigger = review.getByRole("button", { name: /切换分组维度/ });
  await groupTrigger.click();
  await review.getByRole("button", { name: "按区域", exact: true }).click();
  const regionGroups = review.locator(".footprint-visit-day");
  const regionCount = await regionGroups.count();
  expect(regionCount).toBeGreaterThanOrEqual(3);
  await expect(regionGroups.nth(0).locator(".footprint-visit-group-toggle")).toHaveAttribute("aria-expanded", "true");
  await expect(regionGroups.nth(0).getByRole("article")).toHaveCount(6);
  await expect(regionGroups.nth(1).locator(".footprint-visit-group-toggle")).toHaveAttribute("aria-expanded", "false");
  await expect(regionGroups.nth(1).getByRole("article")).toHaveCount(0);

  // 切换排序（一键循环：最近 -> 高分 -> 人均）：统计不变，首条变为消费最高记录（拱墅茶馆 ¥118）
  await groupTrigger.click();
  await review.getByRole("button", { name: "按时间", exact: true }).click();
  const sortToggle = review.getByLabel("到访排序");
  await sortToggle.click();
  await expect(sortToggle).toHaveAttribute("data-sort", "rating");
  await sortToggle.click();
  await expect(sortToggle).toHaveAttribute("data-sort", "price");
  await expect(review.getByLabel("到访统计")).toContainText("7 个地点 · 19 次到访");
  await expect(dec.getByRole("article").first()).toContainText("拱墅茶馆");
});

test("双人空间共同足迹与私密地点各自收起并隔离可见性", async ({ page, browser }) => {
  const spaceName = "长列表隔离验证";
  await page.goto("/");
  await openPrototypeTab(page, "设置");
  await createTwoPersonSpace(page, spaceName, "小周");
  const inviteCode = await getSpaceInvitation(page);

  const session = await page.evaluate(() => JSON.parse(localStorage.getItem("shared-memory-space:v2-session") || "{}"));
  for (let i = 1; i <= 5; i++) {
    const sharedRes = await page.request.post(`/api/v2/spaces/${session.spaceId}/footprint-areas`, {
      headers: { Authorization: `Bearer ${session.token}` },
      data: {
        name: `共享咖啡 ${i}`,
        visibility: "shared",
        confirmShared: true,
        source: "manual",
        city: "杭州市",
        address: `杭州市西湖区共享路 ${i} 号`,
        center: { lat: 30.25 + i * 0.001, lng: 120.15 + i * 0.001 }
      }
    });
    expect(sharedRes.status()).toBe(201);
    const privateRes = await page.request.post(`/api/v2/spaces/${session.spaceId}/footprint-areas`, {
      headers: { Authorization: `Bearer ${session.token}` },
      data: {
        name: `私密小店 ${i}`,
        visibility: "private",
        source: "manual",
        city: "杭州市",
        address: `杭州市拱墅区私密路 ${i} 号`,
        center: { lat: 30.28 + i * 0.001, lng: 120.16 + i * 0.001 }
      }
    });
    expect(privateRes.status()).toBe(201);
  }

  await page.reload();
  await openPrototypeTab(page, "足迹");

  const sharedGroup = page.getByLabel("共同足迹");
  const privateGroup = page.getByLabel("私密地点");
  await expect(sharedGroup.locator(".footprint-area-group-head")).toContainText("5");
  await expect(sharedGroup.locator(".area-card")).toHaveCount(4);
  await expect(privateGroup.locator(".footprint-area-group-head")).toContainText("5");
  await expect(privateGroup.locator(".area-card")).toHaveCount(4);

  // 共同足迹查看全部不包含私密地点
  await sharedGroup.getByRole("button", { name: /查看全部/ }).click();
  const sharedModal = page.getByRole("dialog", { name: "全部共同足迹" });
  await expect(sharedModal.locator(".area-card")).toHaveCount(5);
  await expect(sharedModal).not.toContainText("私密小店");
  await sharedModal.getByRole("button", { name: "关闭弹窗" }).click();

  // 私密地点查看全部仅展示私密地点，不包含共同足迹
  await privateGroup.getByRole("button", { name: /查看全部/ }).click();
  const privateModal = page.getByRole("dialog", { name: "全部私密地点" });
  await expect(privateModal.locator(".area-card")).toHaveCount(5);
  await expect(privateModal).toContainText("私密小店 1");
  await expect(privateModal).not.toContainText("共享咖啡");
  await privateModal.getByRole("button", { name: "关闭弹窗" }).click();

  // 伴侣加入后仅可见共同足迹，看不到私密地点
  const partnerContext = await browser.newContext({
    ...test.info().project.use,
    storageState: { cookies: [], origins: [] }
  });
  const partner = await partnerContext.newPage();
  await partner.goto("/");
  await openPrototypeTab(partner, "设置");
  await acceptSpaceInvitation(partner, "小陈", inviteCode);
  await expect(partner.getByRole("region", { name: "双人空间" })).toContainText(spaceName);
  await openPrototypeTab(partner, "足迹");
  await expect(partner.getByLabel("共同足迹").locator(".area-card")).toHaveCount(4);
  await expect(partner.getByLabel("私密地点")).toHaveCount(0);
  await partnerContext.close();
});

test("手机视口底栏无遮挡，全部主题下长列表控件无横向溢出", async ({ page }) => {
  await seedLongFootprintData(page);

  for (const theme of uiThemeIds) {
    await page.evaluate((value) => {
      document.documentElement.dataset.theme = value;
    }, theme);

    // 地图页查看全部按钮可达且不溢出
    const viewAll = page.getByLabel("已点亮区域").getByRole("button", { name: /查看全部/ });
    await viewAll.scrollIntoViewIfNeeded();
    await expect(viewAll).toBeVisible();
    await expect.poll(() => page.locator(".phone-content").evaluate(el => el.scrollWidth - el.clientWidth),
      { message: `地图页在主题 ${theme} 不应横向溢出` }).toBeLessThanOrEqual(2);

    // 到访记录页折叠按钮与继续查看按钮可达，不被底栏遮挡
    await page.getByRole("tab", { name: "到访记录" }).click();
    const continueBtn = page.getByRole("region", { name: "2026年12月", exact: true }).getByRole("button", { name: /继续查看/ });
    await continueBtn.scrollIntoViewIfNeeded();
    const btnBox = await continueBtn.boundingBox();
    const navBox = await page.getByLabel("空间视图").boundingBox();
    expect(btnBox && navBox).toBeTruthy();
    expect(btnBox!.y + btnBox!.height).toBeLessThanOrEqual(navBox!.y + 2);

    await expect.poll(() => page.locator(".phone-content").evaluate(el => el.scrollWidth - el.clientWidth),
      { message: `到访页在主题 ${theme} 不应横向溢出` }).toBeLessThanOrEqual(2);

    await page.getByRole("tab", { name: "地图" }).click();
  }
});

test("同城混杂历史地址归一化合并，查看全部区域筛选保持单行横滑不换行", async ({ page }) => {
  await page.addInitScript(() => {
    const footprintAreas = [
      { id: "b1", name: "邻家小馆", city: "北京市", address: "北京市 海淀区 北神路 1 号", note: "", createdBy: "me", visibility: "shared", source: "manual", litAt: "2026-12-26T08:00:00Z", center: { lat: 39.95, lng: 116.3, coordinateSystem: "wgs84" } },
      { id: "b2", name: "五道口咖啡", city: "海淀区", address: "成府路 2 号", note: "", createdBy: "me", visibility: "shared", source: "manual", litAt: "2026-12-25T08:00:00Z", center: { lat: 39.96, lng: 116.31, coordinateSystem: "wgs84" } },
      { id: "b3", name: "学院路面馆", city: "", address: "北京市海淀区学院路 3 号", note: "", createdBy: "me", visibility: "shared", source: "manual", litAt: "2026-12-24T08:00:00Z", center: { lat: 39.97, lng: 116.32, coordinateSystem: "wgs84" } },
      { id: "b4", name: "亮马桥汉堡", city: "北京市", address: "北京市 朝阳区 亮马桥路 4 号", note: "", createdBy: "me", visibility: "shared", source: "manual", litAt: "2026-12-23T08:00:00Z", center: { lat: 39.94, lng: 116.45, coordinateSystem: "wgs84" } },
      { id: "b5", name: "石景山拌饭", city: "北京市", address: "北京市 石景山区 鲁谷路 5 号", note: "", createdBy: "me", visibility: "shared", source: "manual", litAt: "2026-12-22T08:00:00Z", center: { lat: 39.9, lng: 116.22, coordinateSystem: "wgs84" } },
      { id: "b6", name: "灯市口茶馆", city: "北京市", address: "北京市 东城区 灯市口 6 号", note: "", createdBy: "me", visibility: "shared", source: "manual", litAt: "2026-12-21T08:00:00Z", center: { lat: 39.92, lng: 116.41, coordinateSystem: "wgs84" } },
      { id: "b7", name: "城区测试店", city: "北京市", address: "北京市 北京城区 某街道 7 号", note: "", createdBy: "me", visibility: "shared", source: "manual", litAt: "2026-12-20T08:00:00Z", center: { lat: 39.91, lng: 116.39, coordinateSystem: "wgs84" } },
      { id: "b8", name: "怀柔农家菜", city: "北京市", address: "北京市 怀柔区 雁栖路 8 号", note: "", createdBy: "me", visibility: "shared", source: "manual", litAt: "2026-12-19T08:00:00Z", center: { lat: 40.32, lng: 116.63, coordinateSystem: "wgs84" } }
    ];
    localStorage.setItem("shared-memory-space:v1", JSON.stringify({ footprintAreas }));
  });
  await page.goto("/");
  await openPrototypeTab(page, "足迹");
  await page.getByLabel("已点亮区域").getByRole("button", { name: /查看全部/ }).click();

  const modal = page.getByRole("dialog", { name: "全部已点亮区域" });
  const regionGroup = modal.getByRole("group", { name: "按区域筛选" });
  await expect(regionGroup.getByRole("button", { name: "海淀区 · 3", exact: true })).toBeVisible();
  await expect(regionGroup.getByRole("button", { name: "朝阳区 · 1", exact: true })).toBeVisible();
  await expect(regionGroup.getByRole("button", { name: "东城区 · 1", exact: true })).toBeVisible();
  await expect(regionGroup).not.toContainText("北京市 · 海淀区");
  await expect(regionGroup).not.toContainText("北京市海淀区");
  await expect(regionGroup.getByRole("button", { name: /^城区 ·/ })).toHaveCount(0);
  await expect(regionGroup.getByRole("button", { name: /北京城区/ })).toHaveCount(0);

  // 验证筛选栏为单行横向滚动，不换行堆高
  const regionBarBox = await regionGroup.boundingBox();
  expect(regionBarBox).toBeTruthy();
  expect(regionBarBox!.height).toBeLessThan(48);

  // 点击海淀区命中全部 3 种历史格式的地点
  await regionGroup.getByRole("button", { name: "海淀区 · 3", exact: true }).click();
  await expect(modal.locator(".area-card")).toHaveCount(3);
  await expect(modal).toContainText("邻家小馆");
  await expect(modal).toContainText("五道口咖啡");
  await expect(modal).toContainText("学院路面馆");
});

async function expectTrendAlignedWithMonthBars(page: Page, title: string) {
  const centers = (selector: string, scope: string) => page.getByRole("region", { name: scope }).locator(selector)
    .evaluateAll(nodes => nodes.map(node => {
      const box = node.getBoundingClientRect();
      return box.left + box.width / 2;
    }));
  const barCenters = await centers(".time-bar-period", "最近十二个月到访");
  const trendCenters = await centers(".time-trend-month", title);
  expect(trendCenters).toHaveLength(barCenters.length);
  trendCenters.forEach((center, index) => expect(Math.abs(center - barCenters[index])).toBeLessThanOrEqual(1));
  await expect.poll(async () => {
    const dotCenters = await centers(".time-trend-dot", title);
    const monthTexts = await page.getByRole("region", { name: title }).locator(".time-trend-month[data-recorded]").evaluateAll(nodes =>
      nodes.map(node => {
        const box = node.getBoundingClientRect();
        return box.left + box.width / 2;
      }));
    if (dotCenters.length !== monthTexts.length) return Number.POSITIVE_INFINITY;
    return Math.max(0, ...dotCenters.map((center, index) => Math.abs(center - monthTexts[index])));
  }).toBeLessThanOrEqual(1);
}

test.describe("足迹回顾", () => {
  test.use({ timezoneId: "America/New_York" });

  test("本周到访以到访日统计，点有记录的一天可打开到访详情", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-12-27T02:30:00Z"));
    const seed = buildLongListSeed();
    const backfilled = seed.records.find(record => record.id === "v-12-07")!;
    backfilled.createdAt = "2026-12-26T20:00:00Z";
    await page.addInitScript(data => {
      localStorage.setItem("shared-memory-space:v1", JSON.stringify(data));
    }, seed);

    await page.goto("/");
    await openPrototypeTab(page, "足迹");
    const tablist = page.getByRole("tablist", { name: "足迹视图" });
    const heading = page.getByRole("heading", { name: "足迹", exact: true });
    await page.getByRole("tab", { name: "想去清单", exact: true }).click();
    await expect(heading).toBeVisible();
    const wishlistTabsTop = await tablist.evaluate((el) => Math.round(el.getBoundingClientRect().top));
    await page.getByRole("tab", { name: "回顾", exact: true }).click();
    await expect(heading).toBeVisible();
    const reviewTabsTop = await tablist.evaluate((el) => Math.round(el.getBoundingClientRect().top));
    expect(reviewTabsTop).toBe(wishlistTabsTop);

    const week = page.getByRole("region", { name: "本周到访" });
    await expect(week).toContainText("12月21日–12月27日");
    await expect(week).toContainText("2 次");
    await expect(week.getByRole("button", { name: "12月26日，今天，1 次到访" })).toBeVisible();
    const thursday = week.getByRole("button", { name: "12月24日，1 次到访" });
    await thursday.click();
    await expect(thursday).toHaveAttribute("aria-expanded", "true");
    await expect(week.getByRole("button", { name: /北山街咖啡馆/ })).toHaveCount(0);

    const bookshop = week.getByRole("button", { name: /运河旧书店/ });
    await expect(bookshop).toBeVisible();
    await page.screenshot({ path: test.info().outputPath("足迹回顾-选中周四.png"), scale: "css" });
    await bookshop.click();
    await expect(page.getByRole("heading", { name: "运河旧书店", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "返回回顾" }).click();
    await expect(thursday).toHaveAttribute("aria-expanded", "true");
    await expect(bookshop).toBeVisible();

    await page.evaluate(() => { document.documentElement.dataset.theme = "night"; });
    await page.screenshot({ path: test.info().outputPath("足迹回顾-夜间.png"), scale: "css" });
    await page.setViewportSize({ width: 320, height: 760 });
    const months = page.getByRole("region", { name: "最近十二个月到访" });
    await expect(months.getByRole("listitem")).toHaveCount(12);
    expect(await months.evaluate(el => el.scrollWidth - el.clientWidth)).toBe(0);
    const monthLabels = months.locator(".time-bar-period");
    const gaps = await monthLabels.evaluateAll(labels => {
      const bounds = labels.map(label => label.getBoundingClientRect());
      return bounds.slice(1).map((bound, index) => bound.left - bounds[index].right);
    });
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(0);
    const trend = page.getByRole("region", { name: "评分趋势" });
    await expect(trend).toContainText("单位：分");
    await expect(trend.locator(".time-trend-axis-label")).toHaveText(["5.0", "3.0", "1.0"]);
    await expectTrendAlignedWithMonthBars(page, "评分趋势");
    await expect(trend.locator(".time-trend-empty")).toHaveCount(9);
    await expect(trend.locator(".time-trend-month[data-focused]")).toHaveText("12");
    const focusDot = trend.locator(".time-trend-focus-dot");
    const initialDotX = Number(await focusDot.getAttribute("cx"));
    const initialPillX = await trend.locator(".time-trend-month-pill").evaluate((el) => getComputedStyle(el).getPropertyValue("--trend-pill-x"));
    await trend.getByRole("button", { name: /^2026年10月/ }).click();
    await expect(trend.locator(".time-trend-readout")).toHaveText("2026年10月 · 4.3 分");
    await expect(trend.locator(".time-trend-month[data-focused]")).toHaveText("10");
    await expect.poll(async () => Number(await focusDot.getAttribute("cx"))).toBeLessThan(initialDotX - 20);
    const movedPillX = await trend.locator(".time-trend-month-pill").evaluate((el) => getComputedStyle(el).getPropertyValue("--trend-pill-x"));
    expect(movedPillX).not.toBe(initialPillX);
    await trend.getByText("查看每月数据").click();
    await expect(trend.locator("dt")).toHaveText(["2026年12月", "2026年11月", "2026年10月"]);
    await expect(trend.getByText("2026年10月", { exact: true }).locator("..")).toContainText("4.3 分");
    await expect(trend).toContainText("其余 9 个月暂无记录");
    const tableHeight = await trend.locator(".time-trend-table").evaluate((el) => el.getBoundingClientRect().height);
    expect(tableHeight).toBeLessThanOrEqual(220);

    const priceTrend = page.getByRole("region", { name: "人均消费趋势" });
    await expect(priceTrend).toContainText("单位：元/人");
    await expect(priceTrend.locator(".time-trend-axis-label").first()).toContainText("¥");
    await expectTrendAlignedWithMonthBars(page, "人均消费趋势");
    await page.screenshot({ path: test.info().outputPath("足迹回顾-窄屏.png"), scale: "css" });

    const axisLabelHeight = () => trend.locator(".time-trend-axis-label").first()
      .evaluate(el => el.getBoundingClientRect().height);
    const narrowHeight = await axisLabelHeight();
    await page.setViewportSize({ width: 760, height: 900 });
    await expectTrendAlignedWithMonthBars(page, "评分趋势");
    expect(Math.abs(await axisLabelHeight() - narrowHeight)).toBeLessThanOrEqual(1);
    await trend.scrollIntoViewIfNeeded();
    await page.screenshot({ path: test.info().outputPath("足迹回顾-宽屏趋势.png"), scale: "css" });
  });

  test("跨年多月记录支持按年切换且月度明细保持限高", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-12-27T12:00:00Z"));
    const records = [
      ...Array.from({ length: 12 }, (_, index) => {
        const month = String(index + 1).padStart(2, "0");
        return {
          id: `y2025-${month}`,
          author: "me",
          createdAt: `2025-${month}-12T12:00:00Z`,
          content: `2025 年 ${index + 1} 月记录`,
          memoryCardIds: [],
          mediaAssetIds: [],
          visit: {
            placeName: `2025小馆${index + 1}`,
            visitedOn: `2025-${month}-12`,
            rating: 4 + (index % 2) * 0.5,
            pricePerPerson: 48 + index * 5
          }
        };
      }),
      {
        id: "y2026-10",
        author: "me",
        createdAt: "2026-10-12T12:00:00Z",
        content: "2026 年 10 月记录",
        memoryCardIds: [],
        mediaAssetIds: [],
        visit: { placeName: "2026书店", visitedOn: "2026-10-12", rating: 4.8, pricePerPerson: 62 }
      },
      {
        id: "y2026-12",
        author: "me",
        createdAt: "2026-12-12T12:00:00Z",
        content: "2026 年 12 月记录",
        memoryCardIds: [],
        mediaAssetIds: [],
        visit: { placeName: "2026咖啡", visitedOn: "2026-12-12", rating: 4.5, pricePerPerson: 54 }
      }
    ];
    await page.addInitScript(data => {
      localStorage.setItem("shared-memory-space:v1", JSON.stringify(data));
    }, { records });

    await page.goto("/");
    await openPrototypeTab(page, "足迹");
    await page.getByRole("tab", { name: "回顾", exact: true }).click();
    const periods = page.getByRole("group", { name: "月度统计范围" });
    await expect(periods).toBeVisible();
    await periods.getByRole("button", { name: "2025 年" }).click();
    const trend = page.getByRole("region", { name: "评分趋势" });
    await trend.getByText("查看每月数据").click();
    await expect(trend.locator("dt")).toHaveCount(12);
    const tableMetrics = await trend.locator(".time-trend-table").evaluate((el) => ({
      height: el.getBoundingClientRect().height,
      scrollHeight: el.scrollHeight
    }));
    expect(tableMetrics.height).toBeLessThanOrEqual(220);
    expect(tableMetrics.scrollHeight).toBeGreaterThan(tableMetrics.height);
  });

  test("到访记录支持列表与海报画廊一键切换，记忆页右置闭眼开关可切换共享与私密", async ({ page }) => {
    const seed = buildLongListSeed();
    await page.addInitScript((data) => {
      localStorage.setItem("shared-memory-space:v1", JSON.stringify(data));
    }, seed);

    await page.goto("/");
    await openPrototypeTab(page, "足迹");
    await page.getByRole("tab", { name: "到访记录", exact: true }).click();

    const review = page.getByLabel("全部到访");
    await expect(review.locator(".visit-compact-row").first()).toBeVisible();
    await review.getByRole("button", { name: "切换海报画廊视图" }).click();
    await expect(review.locator(".footprint-visit-poster-card").first()).toBeVisible();
    // 画廊模式采用无打断连续双列照片墙，不展示月份分组标题
    await expect(review.locator(".footprint-visit-day")).toHaveCount(0);
    await review.locator(".footprint-visit-poster-card button").first().click();
    await expect(page.getByLabel("到访详情")).toBeVisible();
    await page.getByRole("button", { name: "返回到访列表" }).click();

    // 进入双人空间验证记忆页分类行最右侧的闭眼私密开关
    await openPrototypeTab(page, "设置");
    await createTwoPersonSpace(page, "闭眼开关验证", "小周");
    await openPrototypeTab(page, "记忆");
    const eyeSwitch = page.getByRole("switch", { name: "私密记忆" });
    await expect(eyeSwitch).toBeVisible();
    await expect(eyeSwitch).toHaveAttribute("aria-checked", "false");
    await eyeSwitch.click();
    await expect(eyeSwitch).toHaveAttribute("aria-checked", "true");
    await expect(eyeSwitch).toHaveAttribute("data-scope", "private");
    await eyeSwitch.click();
    await expect(eyeSwitch).toHaveAttribute("aria-checked", "false");
    await expect(eyeSwitch).toHaveAttribute("data-scope", "shared");
  });

  test("回顾页自动按坐标补全历史缺区县地点，实在缺区时标为未标区并缓存结果", async ({ page }) => {
    let reverseCalls = 0;
    await page.route("https://nominatim.openstreetmap.org/reverse**", async (route) => {
      reverseCalls += 1;
      const url = new URL(route.request().url());
      const lat = Number(url.searchParams.get("lat"));
      if (Math.abs(lat - 39.935) < 0.01) {
        await route.fulfill({
          json: {
            place_id: 901,
            lat: "39.935",
            lon: "116.454",
            name: "三里屯小馆",
            address: {
              "ISO3166-2-lvl4": "CN-BJ",
              city: "北京城区",
              city_district: "朝阳区",
              road: "三里屯路"
            }
          }
        });
        return;
      }
      await route.fulfill({
        json: {
          place_id: 902,
          lat: "39.908",
          lon: "116.397",
          name: "无区标记点",
          address: {
            "ISO3166-2-lvl4": "CN-BJ",
            city: "北京城区"
          }
        }
      });
    });

    await page.addInitScript(() => {
      const footprintAreas = [
        {
          id: "area-hd",
          name: "五道口咖啡",
          city: "北京市",
          address: "北京市 海淀区 成府路 1 号",
          note: "",
          createdBy: "me",
          visibility: "shared",
          source: "manual",
          litAt: "2026-12-26T08:00:00Z",
          center: { lat: 39.992, lng: 116.338, coordinateSystem: "wgs84" }
        },
        {
          id: "area-slt",
          name: "三里屯小馆",
          city: "北京市",
          address: "三里屯SOHO 3号楼",
          note: "",
          createdBy: "me",
          visibility: "shared",
          source: "manual",
          litAt: "2026-12-25T08:00:00Z",
          center: { lat: 39.935, lng: 116.454, coordinateSystem: "wgs84" }
        },
        {
          id: "area-nodist",
          name: "广场散步",
          city: "北京市",
          address: "长安街 1 号",
          note: "",
          createdBy: "me",
          visibility: "shared",
          source: "manual",
          litAt: "2026-12-24T08:00:00Z",
          center: { lat: 39.908, lng: 116.397, coordinateSystem: "wgs84" }
        }
      ];
      const records = [
        {
          id: "rec-hd",
          author: "me",
          content: "海淀喝咖啡",
          createdAt: "2026-12-26T10:00:00Z",
          memoryCardIds: [],
          mediaAssetIds: [],
          visit: { footprintAreaId: "area-hd", placeName: "五道口咖啡", visitedOn: "2026-12-26", rating: 4.5 }
        },
        {
          id: "rec-slt",
          author: "me",
          content: "三里屯吃烧饼",
          createdAt: "2026-12-25T10:00:00Z",
          memoryCardIds: [],
          mediaAssetIds: [],
          visit: { footprintAreaId: "area-slt", placeName: "三里屯小馆", visitedOn: "2026-12-25", rating: 4.8 }
        },
        {
          id: "rec-nodist",
          author: "me",
          content: "长安街路过",
          createdAt: "2026-12-24T10:00:00Z",
          memoryCardIds: [],
          mediaAssetIds: [],
          visit: { footprintAreaId: "area-nodist", placeName: "广场散步", visitedOn: "2026-12-24", rating: 4.0 }
        }
      ];
      localStorage.setItem("shared-memory-space:v1", JSON.stringify({ footprintAreas, records }));
    });

    await page.goto("/");
    await openPrototypeTab(page, "足迹");
    await page.getByRole("tab", { name: "回顾", exact: true }).click();

    const regionSheet = page.locator(".footprint-review-sheet").filter({ hasText: "常去区域" });
    await expect(regionSheet.locator("li", { hasText: "北京市 · 朝阳区" })).toBeVisible();
    await expect(regionSheet.locator("li", { hasText: "北京市 · 海淀区" })).toBeVisible();
    await expect(regionSheet.locator("li", { hasText: "北京市 · 未标区" })).toBeVisible();
    // 不再出现裸「北京市」让人误解为全市总计
    await expect(regionSheet.locator("li > span").filter({ hasText: /^北京市$/ })).toHaveCount(0);

    // 刷新后，已成功查出的三里屯朝阳区直接命中本地缓存，不再重复请求该坐标
    const callsAfterFirstLoad = reverseCalls;
    await page.reload();
    await openPrototypeTab(page, "足迹");
    await page.getByRole("tab", { name: "回顾", exact: true }).click();
    await expect(regionSheet.locator("li", { hasText: "北京市 · 朝阳区" })).toBeVisible();
    await expect.poll(() => reverseCalls - callsAfterFirstLoad).toBeLessThanOrEqual(1);
  });
});
