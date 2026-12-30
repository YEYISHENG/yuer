import { it } from "node:test";
import assert from "node:assert/strict";
import { availability, planSeed } from "./planner.js";
import { scheduleSchema } from "../shared/planner.js";

const now = new Date("2026-12-28T06:00:00Z");
const mine = scheduleSchema.parse({
  zone: "Asia/Shanghai",
  rules: [
    { day: 1, start: "15:00", end: "18:00", busy: false },
    { date: "2026-12-28", start: "15:30", end: "16:30", busy: true, title: "私事" }
  ]
});
const other = scheduleSchema.parse({
  zone: "UTC",
  rules: [{ day: 1, start: "07:15", end: "09:00", busy: false }]
});
it("跨时区取交集，临时忙碌扣除，未共享时间不假定有空", () => {
  const slots = availability(mine, other, now);
  assert.deepEqual(
    slots.filter((s) => s.who === "双方").map((s) => [s.start, s.minutes]),
    [
      ["2026-12-28T15:15", 15],
      ["2026-12-28T16:30", 30]
    ]
  );
  assert.equal(
    availability(mine, undefined, now).some((s) => s.who === "双方"),
    false
  );
  assert.equal(JSON.stringify(slots).includes("私事"), false);
});
it("缺少气象依据时不虚构天气，AI 只能选择有效时段", async () => {
  const seed = await planSeed(
    { title: "露营", private: false, memoryId: "m", steps: ["准备帐篷"], done: [] },
    availability(mine, other, now),
    [],
    async () => JSON.stringify({ title: "看帐篷", slot: 1000, minutes: 20, reason: "晴天" })
  );
  assert.equal(seed.plan?.when, "2026-12-28T15:15");
  assert.doesNotMatch(seed.reason, /晴天/);
});
it("天气与节假日进入模型，有效建议保留时段与来源，模型不得替换已有步骤", async () => {
  const result = await planSeed(
    { title: "旅行", proposalId: "p", stepId: "s", private: false, steps: ["备雨伞"], done: ["订票"] },
    [{ start: "2026-10-01T10:30", minutes: 60, holiday: "国庆节", who: "双方" }],
    [{ city: "上海", date: "2026-10-01", rain: 90, high: 27 }],
    async (prompt) => {
      assert.match(prompt, /国庆节/);
      assert.match(prompt, /订票/);
      assert.match(prompt, /上海/);
      return JSON.stringify({ slot: 0, minutes: 20, title: "改行程" });
    }
  );
  assert.equal(result.source, "ai");
  assert.equal(result.title, "备雨伞");
  assert.match(result.plan!.weather!, /90%/);
  assert.equal(result.plan?.when, "2026-10-01T10:30");
});
it("雨天提示改期，临时安排冲突时仅提示", async () => {
  const { adjustment } = await import("./planner.js");
  const slots = availability(mine, other, now);
  const weather = [{ date: "2026-12-28", rain: 85, high: 26, city: "杭州" }];
  const seed = await planSeed({ title: "周末远足", private: false, steps: ["去公园"], done: [] }, slots, weather);
  assert.match(seed.reason, /改期/);
  const planned = { ...seed.plan!, when: "2026-12-28T15:45", zone: "Asia/Shanghai" };
  assert.match(adjustment(planned, mine, other, weather, now) ?? "", /冲突/);
  assert.equal(planned.when, "2026-12-28T15:45");
});
it("AI 能从待完成步骤里选择与时间天气相符的一步，标题与编号始终来自同一条", async () => {
  const seed = await planSeed(
    {
      title: "看海",
      private: false,
      proposalId: "p",
      stepId: "a",
      stepIds: ["a", "b"],
      steps: ["去海边", "整理装备"],
      done: []
    },
    [{ who: "自己", minutes: 20, start: "2026-10-01T10:00" }],
    [],
    async () => JSON.stringify({ title: "不能改写", step: 1, slot: 0, minutes: 15 })
  );
  assert.equal(seed.title, "整理装备");
  assert.equal(seed.plan?.stepId, "b");
});
