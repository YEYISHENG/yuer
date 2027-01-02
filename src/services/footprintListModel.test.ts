import assert from "node:assert/strict";
import test from "node:test";
import {
  FOOTPRINT_AREA_ALL_BATCH_SIZE,
  FOOTPRINT_AREA_PREVIEW_LIMIT,
  FOOTPRINT_VISIT_GROUP_BATCH_SIZE,
  expandMoreVisitsInGroup,
  extractFootprintAreaRegions,
  filterFootprintAreas,
  getVisitGroupVisibleCount,
  isVisitGroupExpanded,
  sortFootprintAreasByRecency,
  toggleVisitGroup,
  type VisitGroupDisclosure
} from "./footprintListModel";
import {
  mergeRegionIntoPlace,
  parseVisitRegion,
  reviewFootprintVisits,
  summarizeFootprintVisits
} from "./footprintVisitReview";
import { niceAxisCeiling } from "../ui/timeScale";

test("地点列表按最近到访倒序排列，未到访地点紧随其后且可完整保留", () => {
  const areas = [
    { id: "a1", name: "老书店", city: "杭州市", address: "西湖区文三路 1 号", updatedAt: "2026-06-05T10:00:00Z" },
    { id: "a2", name: "未到访美术馆", city: "杭州市", address: "拱墅区运河路 2 号", updatedAt: "2026-06-28T10:00:00Z" },
    { id: "a3", name: "高频咖啡馆", city: "杭州市", address: "西湖区曙光路 3 号", updatedAt: "2026-06-01T10:00:00Z" },
    { id: "a4", name: "待删小馆", city: "杭州市", address: "上城区南山路 4 号", updatedAt: "2026-06-10T10:00:00Z", deleteRequestedBy: "partner" },
    { id: "a5", name: "新开面馆", city: "上海市", address: "静安区愚园路 5 号", updatedAt: "2026-06-25T10:00:00Z" }
  ];
  const visits = [
    { visit: { footprintAreaId: "a1", visitedOn: "2026-06-12", visitedTime: "10:00" }, createdAt: "2026-06-12T10:00:00Z" },
    { visit: { footprintAreaId: "a3", visitedOn: "2026-06-10", visitedTime: "09:00" }, createdAt: "2026-06-10T09:00:00Z" },
    { visit: { footprintAreaId: "a3", visitedOn: "2026-06-26", visitedTime: "18:30" }, createdAt: "2026-06-26T18:30:00Z" },
    { visit: { footprintAreaId: "a5", visitedOn: "2026-06-26", visitedTime: "12:00" }, createdAt: "2026-06-26T12:00:00Z" }
  ];

  const sorted = sortFootprintAreasByRecency(areas, visits);
  assert.deepEqual(sorted.map((item) => item.id), ["a3", "a5", "a1", "a2", "a4"]);
  assert.equal(FOOTPRINT_AREA_PREVIEW_LIMIT, 4);
  assert.equal(FOOTPRINT_AREA_ALL_BATCH_SIZE, 12);
});

test("地点列表支持按店名/地址/分类搜索与按区域筛选，覆盖未到访与待删地点", () => {
  const areas = [
    { id: "a1", name: "河边咖啡", city: "杭州市", address: "杭州市西湖区北山街 8 号", category: "餐饮;咖啡厅" },
    { id: "a2", name: "拱墅面包房", city: "杭州市", address: "杭州市拱墅区桥西路 6 号", category: "餐饮;烘焙" },
    { id: "a3", name: "西湖书屋", city: "杭州市", address: "杭州市西湖区曙光路 9 号", category: "购物;书店", deleteRequestedBy: "me" },
    { id: "a4", name: "无地址私藏店" },
    { id: "a5", name: "静安茶馆", city: "上海市", address: "上海市静安区愚园路 2 号", category: "餐饮;茶馆" }
  ];

  const regions = extractFootprintAreaRegions(areas);
  assert.deepEqual(regions, [
    { key: "杭州市 · 西湖区", label: "杭州市 · 西湖区", count: 2 },
    { key: "杭州市 · 拱墅区", label: "杭州市 · 拱墅区", count: 1 },
    { key: "上海市 · 静安区", label: "上海市 · 静安区", count: 1 },
    { key: "未标区域", label: "未标区域", count: 1 }
  ]);

  assert.deepEqual(
    filterFootprintAreas(areas, { query: "书屋", region: "all" }).map((item) => item.id),
    ["a3"]
  );
  assert.deepEqual(
    filterFootprintAreas(areas, { query: "咖啡", region: "杭州市 · 西湖区" }).map((item) => item.id),
    ["a1"]
  );
  assert.deepEqual(
    filterFootprintAreas(areas, { query: "", region: "未标区域" }).map((item) => item.id),
    ["a4"]
  );
  assert.deepEqual(
    filterFootprintAreas(areas, { query: "桥西路", region: "all" }).map((item) => item.id),
    ["a2"]
  );
});

test("区域归一化合并多地图源的海淀区格式、过滤北京城区占位词，并在同城时省略重复城市前缀", () => {
  const areas = [
    { id: "hd-amap", name: "高德海淀店", city: "北京市", address: "北京市 海淀区 知春路 1 号" },
    { id: "hd-osm", name: "OSM海淀店", city: "海淀区", address: "中关村大街 2 号" },
    { id: "hd-nocity", name: "无城市连写店", city: "", address: "北京市海淀区北神路 3 号" },
    { id: "hd-joinedcity", name: "城市连写区店", city: "北京市海淀区", address: "学院路 4 号" },
    { id: "dc-real", name: "东城老馆", city: "北京市", address: "北京市 东城区 灯市口大街 5 号" },
    { id: "bj-urban", name: "北京城区占位店", city: "北京市", address: "北京市 北京城区 某街道 6 号" },
    { id: "bj-urban-city", name: "城市为北京城区店", city: "北京城区", address: "某路 7 号" },
    { id: "bj-plain", name: "仅市无区店", city: "北京市", address: "长安街 8 号" }
  ];

  const regions = extractFootprintAreaRegions(areas);
  assert.deepEqual(regions, [
    { key: "北京市 · 海淀区", label: "海淀区", count: 4 },
    { key: "北京市 · 东城区", label: "东城区", count: 1 },
    { key: "北京市", label: "北京市", count: 3 }
  ]);

  // 选中海淀区 key 时，4 种历史格式全部被筛出
  assert.deepEqual(
    filterFootprintAreas(areas, { query: "", region: "北京市 · 海淀区" }).map((item) => item.id),
    ["hd-amap", "hd-osm", "hd-nocity", "hd-joinedcity"]
  );
  // 北京城区占位词不再产生「城区」，而是归入北京市
  assert.deepEqual(
    filterFootprintAreas(areas, { query: "", region: "北京市" }).map((item) => item.id),
    ["bj-urban", "bj-urban-city", "bj-plain"]
  );

  // 到访记录按区域分组同样归并，不分裂出「海淀区」「北京市海淀区」「北京市 · 城区」
  const visits = areas.map((area, index) => ({
    createdAt: `2026-12-${String(20 - index).padStart(2, "0")}T12:00:00Z`,
    visit: { footprintAreaId: area.id, placeName: area.name, visitedOn: `2026-12-${String(20 - index).padStart(2, "0")}` }
  }));
  const review = reviewFootprintVisits(visits, areas, "region", "recent");
  assert.deepEqual(
    review.groups.map((group) => [group.label, group.entries.length]),
    [
      ["北京市 · 海淀区", 4],
      ["北京市 · 东城区", 1],
      ["北京市", 3]
    ]
  );
});

test("到访分组默认仅展开首组、首批 6 条，并支持折叠切换与分批继续查看", () => {
  let state: VisitGroupDisclosure = { expandedOverrides: {}, visibleCounts: {} };

  assert.equal(FOOTPRINT_VISIT_GROUP_BATCH_SIZE, 6);
  assert.equal(isVisitGroupExpanded(state, "2026-06", true), true);
  assert.equal(isVisitGroupExpanded(state, "2026-05", false), false);
  assert.equal(getVisitGroupVisibleCount(state, "2026-06"), 6);

  // 折叠首组、展开旧月份
  state = toggleVisitGroup(state, "2026-06", true);
  state = toggleVisitGroup(state, "2026-05", false);
  assert.equal(isVisitGroupExpanded(state, "2026-06", true), false);
  assert.equal(isVisitGroupExpanded(state, "2026-05", false), true);

  // 展开旧月份更多记录
  state = expandMoreVisitsInGroup(state, "2026-05");
  assert.equal(getVisitGroupVisibleCount(state, "2026-05"), 12);
  state = expandMoreVisitsInGroup(state, "2026-05");
  assert.equal(getVisitGroupVisibleCount(state, "2026-05"), 18);
});

test("按出行分组时，同日命名出行排在未命名按日分组之前", () => {
  const review = reviewFootprintVisits(
    [
      {
        createdAt: "2026-06-27T20:00:00Z",
        visit: { footprintAreaId: "p2", placeName: "城北书店", visitedOn: "2026-06-27" }
      },
      {
        createdAt: "2026-06-27T12:00:00Z",
        visit: { footprintAreaId: "p1", placeName: "河边咖啡", visitedOn: "2026-06-27", outingName: "六月散步" }
      },
      {
        createdAt: "2026-06-20T12:00:00Z",
        visit: { footprintAreaId: "p1", placeName: "河边咖啡", visitedOn: "2026-06-20", outingName: "六月散步" }
      }
    ],
    [],
    "outing",
    "recent"
  );

  assert.deepEqual(review.groups.map((group) => group.label), ["六月散步", "2026年6月27日"]);
});

test("趋势图纵轴上限取整为整洁刻度，跨年到访按年份封顶 12 个月", () => {
  assert.equal(niceAxisCeiling(50.83), 60);
  assert.equal(niceAxisCeiling(102), 120);
  assert.equal(niceAxisCeiling(185), 200);
  assert.equal(niceAxisCeiling(0), 10);

  const entries = [
    { createdAt: "2024-03-10T12:00:00Z", visit: { placeName: "老茶馆", visitedOn: "2024-03-10", rating: 4, pricePerPerson: 45 } },
    { createdAt: "2025-05-11T12:00:00Z", visit: { placeName: "河边咖啡", visitedOn: "2025-05-11", rating: 5, pricePerPerson: 60 } },
    { createdAt: "2025-11-12T12:00:00Z", visit: { placeName: "小书店", visitedOn: "2025-11-12", rating: 4.5, pricePerPerson: 80 } },
    { createdAt: "2026-10-12T12:00:00Z", visit: { placeName: "面馆", visitedOn: "2026-10-12", rating: 4.8, pricePerPerson: 52 } }
  ];
  const recent = summarizeFootprintVisits(entries, [], new Date("2026-12-27T12:00:00Z"), "recent12");
  assert.deepEqual(recent.availableYears, ["2026", "2025", "2024"]);
  assert.equal(recent.months.length, 12);

  const year2025 = summarizeFootprintVisits(entries, [], new Date("2026-12-27T12:00:00Z"), "2025");
  assert.equal(year2025.months.length, 12);
  assert.equal(year2025.months[0].key, "2025-01");
  assert.equal(year2025.months[11].key, "2025-12");
  assert.equal(year2025.months[4].averageRating, 5);
  assert.equal(year2025.months[10].averagePrice, 80);
});

test("区域解析兼容重复直辖市前缀、倒序和括号区名，过滤小区园区误判，且回顾页同城缺区标为未标区", () => {
  assert.deepEqual(
    parseVisitRegion({ city: "北京市", address: "北京市 北京市 朝阳区三里屯路19号" }),
    { city: "北京市", district: "朝阳区" }
  );
  assert.deepEqual(
    parseVisitRegion({ city: "北京市", address: "北京市 北京市海淀区中关村大街1号" }),
    { city: "北京市", district: "海淀区" }
  );
  assert.deepEqual(
    parseVisitRegion({ city: "北京市", address: "海淀区, 北京市, 中国" }),
    { city: "北京市", district: "海淀区" }
  );
  assert.deepEqual(
    parseVisitRegion({ city: "北京市", address: "北京市 三里屯(朝阳区)" }),
    { city: "北京市", district: "朝阳区" }
  );
  assert.deepEqual(
    parseVisitRegion({ city: "北京市", address: "北京市 石景山区首钢园区" }),
    { city: "北京市", district: "石景山区" }
  );
  assert.deepEqual(
    parseVisitRegion({ city: "北京市", address: "北京市 首钢园区 8 号" }),
    { city: "北京市", district: undefined }
  );
  assert.deepEqual(
    parseVisitRegion({ city: "北京市", address: "北京市 长安街小区 1 号" }),
    { city: "北京市", district: undefined }
  );

  // mergeRegionIntoPlace 仅补齐缺失区县且避免重复市名
  assert.deepEqual(
    mergeRegionIntoPlace({ city: "北京市", address: "北京市 三里屯SOHO" }, { city: "北京市", district: "朝阳区" }),
    { city: "北京市", address: "北京市 朝阳区 三里屯SOHO" }
  );
  assert.deepEqual(
    mergeRegionIntoPlace({ city: "", address: "39.9350, 116.4540" }, { city: "北京市", district: "朝阳区" }),
    { city: "北京市", address: "北京市 朝阳区" }
  );

  // 回顾页常去区域：同城已有海淀区时，缺区县的北京记录标为「北京市 · 未标区」且排在具体区县后；单城无区保持简洁城市名
  const places = [
    { id: "p-hd", city: "北京市", address: "北京市 海淀区 知春路 1 号" },
    { id: "p-bj-nodist", city: "北京市", address: "三里屯路 19 号" },
    { id: "p-lasa", city: "拉萨市", address: "八廓街" }
  ];
  const entries = [
    { createdAt: "2026-12-20T12:00:00Z", visit: { footprintAreaId: "p-hd", placeName: "海淀店", visitedOn: "2026-12-20" } },
    { createdAt: "2026-12-19T12:00:00Z", visit: { footprintAreaId: "p-bj-nodist", placeName: "无区北京店1", visitedOn: "2026-12-19" } },
    { createdAt: "2026-12-18T12:00:00Z", visit: { footprintAreaId: "p-bj-nodist", placeName: "无区北京店2", visitedOn: "2026-12-18" } },
    { createdAt: "2026-12-17T12:00:00Z", visit: { footprintAreaId: "p-lasa", placeName: "拉萨茶馆", visitedOn: "2026-12-17" } }
  ];
  const summary = summarizeFootprintVisits(entries, places, new Date("2026-12-27T12:00:00Z"));
  assert.deepEqual(summary.regions, [
    { label: "北京市 · 海淀区", count: 1 },
    { label: "拉萨市", count: 1 },
    { label: "北京市 · 未标区", count: 2 }
  ]);
});
