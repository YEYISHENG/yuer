import { test } from "node:test";
import assert from "node:assert/strict";
import { memoryReviewSchema } from "../../shared/memoryJournal";
import { footprintVisitFieldsSchema } from "../../server/space/footprintSchemas";

test("到访和书影音支持 0.1 分刻度，拒绝越界和额外精度", () => {
  for (const schema of [memoryReviewSchema.shape.score, footprintVisitFieldsSchema.shape.rating]) {
    for (const value of [0.5, 1.1, 4.5, 4.7, 5]) assert.ok(schema.safeParse(value).success);
    for (const value of [0.4, 4.75, 5.1]) assert.equal(schema.safeParse(value).success, false);
  }
});

import { wheelDate, moveScore } from "./wheelValues";
test("日期自动限位但保留用户原日，闰年和世纪年遵守公历", () => {
  assert.equal(wheelDate(2028, 2, 31), "2028-02-29");
  assert.equal(wheelDate(2100, 2, 31), "2100-02-28");
  assert.equal(wheelDate(2028, 3, 31), "2028-03-31");
  assert.equal(moveScore(49, 1), 50);
  assert.equal(moveScore(50, 1), 50);
  assert.equal(moveScore(10, -1), 9);
  assert.equal(moveScore(5, -1), 5);
});

import { createFeedback, defaults } from "./feedback";
test("按设备和场景关闭触感，限频刻度，强度只缩放振动不拉长停顿", () => {
  const calls: number[][] = [];
  const play = createFeedback((p) => {
    calls.push(p);
    return true;
  });
  play("tick", "control", defaults, 100);
  play("tick", "control", defaults, 108);
  play("snap", "navigation", { ...defaults, navigation: false }, 200);
  play("achievement", "task", { ...defaults, enabled: false }, 300);
  play("success", "task", { ...defaults, strength: 1.5 }, 400);
  assert.deepEqual(calls, [[15], [38, 45, 60]]);
});
