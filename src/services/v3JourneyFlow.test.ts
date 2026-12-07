import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildAcceptV3TodayInspirationOptions,
  buildSaveV3TodayInspirationMemoryOptions,
  createFootprintPlanName,
  createV3ServerInspirationDraft,
  shouldCreateFootprintPlanFromInspiration
} from "./v3JourneyFlow";
import type { V3TodayInspiration } from "./partnerSpaceClient";

describe("v3JourneyFlow", () => {
  it("从附近类今日灵感构建接下请求并生成待探索足迹计划", () => {
    const inspiration = createInspiration({
      title: "河边咖啡支线",
      content: "去附近新地图散步。",
      tags: ["附近", "咖啡"]
    });
    const options = buildAcceptV3TodayInspirationOptions(inspiration, {
      ...createV3ServerInspirationDraft(inspiration),
      proposalTitle: "编辑后的河边支线",
      proposalNote: "  一起走一小段。  ",
      proposalKind: "dlc"
    });

    assert.equal(options.kind, "dlc");
    assert.equal(options.title, "编辑后的河边支线");
    assert.equal(options.note, "一起走一小段。");
    assert.equal(options.footprintPlan?.name, "编辑后的河边附近");
    assert.equal(options.footprintPlan?.confirmShared, true);
    assert.match(options.footprintPlan?.note ?? "", /一起到访后可以点亮为共同足迹/);
  });

  it("非地点类今日灵感不会生成足迹计划，并对空编辑使用候选回退", () => {
    const inspiration = createInspiration({
      title: "日常分享主线",
      content: "各自说一个今天的小事。",
      tags: ["主线"]
    });
    const options = buildAcceptV3TodayInspirationOptions(inspiration, {
      ...createV3ServerInspirationDraft(inspiration),
      proposalTitle: " ",
      proposalNote: " ",
      proposalKind: "main"
    });

    assert.equal(options.title, "日常分享主线");
    assert.match(options.note ?? "", /出现原因：/);
    assert.equal(options.footprintPlan, undefined);
  });

  it("接下说明会被限制长度，避免把编辑内容原样塞进正式提案", () => {
    const inspiration = createInspiration();
    const options = buildAcceptV3TodayInspirationOptions(inspiration, {
      ...createV3ServerInspirationDraft(inspiration),
      proposalNote: "很".repeat(700)
    });

    assert.equal(options.note?.length, 600);
  });

  it("构建存入记忆请求时保留可见性、归类和候选解释", () => {
    const inspiration = createInspiration({
      tags: ["足迹", "附近支线", "候选"]
    });
    const options = buildSaveV3TodayInspirationMemoryOptions(
      inspiration,
      {
        ...createV3ServerInspirationDraft(inspiration),
        memoryTitle: "编辑后的记忆",
        memoryContent: "以后可以再看。",
        memorySheetId: "plans",
        memoryVisibility: "shared"
      },
      "支线"
    );

    assert.equal(options.visibility, "shared");
    assert.equal(options.title, "编辑后的记忆");
    assert.equal(options.content, "以后可以再看。");
    assert.deepEqual(options.tags, ["今日灵感", "支线", "足迹", "附近支线"]);
    assert.equal(options.sheetId, "plans");
    assert.equal(options.confirmShared, true);
  });

  it("足迹计划名称会去掉游戏化尾缀", () => {
    assert.equal(createFootprintPlanName({ title: "夜市甜品 DLC" }), "夜市甜品附近");
    assert.equal(shouldCreateFootprintPlanFromInspiration(createInspiration({ content: "附近走走。" })), true);
  });
});

function createInspiration(overrides: Partial<V3TodayInspiration> = {}): V3TodayInspiration {
  return {
    id: "inspiration-1",
    spaceId: "space-1",
    ownerId: "member-1",
    status: "candidate",
    title: "靠窗咖啡支线",
    content: "一起去附近小店坐一会儿。",
    reason: "来自本地规则回退。",
    kindHint: "side",
    tags: ["本地规则"],
    source: "localRule",
    generatedAt: "2026-07-02T00:00:00.000Z",
    updatedAt: "2026-07-02T00:00:00.000Z",
    ...overrides
  };
}
