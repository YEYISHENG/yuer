import { buildTodayInspirationSeeds } from "../shared/todayInspirationRules.js";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildFootprintAreaInspirationSeed,
  footprintModeKey,
  footprintModeNote
} from "./v3JourneyStore";

describe("v3JourneyStore", () => {
  it("生成今日灵感本地候选时优先使用共享记忆、已点亮足迹和城市偏好", () => {
    const seeds = buildTodayInspirationSeeds({
      city: "苏州",
      preference: "夜游和甜品",
      sharedRecords: [{ content: "下次周末想去附近新店。" }],
      sharedMemories: [
        {
          title: "河边咖啡片区",
          content: "我们想再去散步。",
          tags: ["咖啡", "散步"]
        }
      ],
      acceptedProposals: [{ title: "周末散步支线" }],
      sharedFootprintAreas: [{ name: "老街桥边" }]
    });

    assert.equal(seeds.length, 8);
    assert.equal(seeds[0]?.title, "河边咖啡片区附近支线");
    assert.match(seeds[1]?.title ?? "", /老街桥边/);
    assert.match(seeds[2]?.content ?? "", /周末散步支线/);
    assert.match(seeds[5]?.title ?? "", /苏州/);
    assert.match(seeds[5]?.content ?? "", /夜游和甜品/);
  });

  it("从已点亮足迹生成附近支线候选时保持候选边界", () => {
    const seed = buildFootprintAreaInspirationSeed({ name: "河边咖啡片区" });

    assert.equal(seed.title, "河边咖啡片区附近支线");
    assert.equal(seed.kindHint, "side");
    assert.deepEqual(seed.tags, ["足迹", "附近支线", "候选"]);
    assert.match(seed.reason, /候选列表/);
  });

  it("足迹模式说明保持透明但不吓人", () => {
    assert.equal(footprintModeKey("space-1", "member-1"), "space-1:member-1");
    assert.match(footprintModeNote("realtimeOff"), /默认未开启/);
    assert.match(footprintModeNote("realtime"), /明确授权/);
    assert.match(footprintModeNote("permissionUnavailable"), /真实地图/);
    assert.match(footprintModeNote("paused"), /克制状态/);
  });
});
