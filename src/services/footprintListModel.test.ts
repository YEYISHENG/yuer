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
import { reviewFootprintVisits } from "./footprintVisitReview";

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
    { id: "a4", name: "无地址私藏店" }
  ];

  const regions = extractFootprintAreaRegions(areas);
  assert.deepEqual(regions, [
    { label: "杭州市 · 西湖区", count: 2 },
    { label: "杭州市 · 拱墅区", count: 1 },
    { label: "未标区域", count: 1 }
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
