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

import { createFeedback, defaults, patterns } from "./feedback";
test("按设备和场景关闭触感，限频刻度，强度只缩放振动不拉长停顿", () => {
  const calls: number[][] = [];
  const play = createFeedback((p) => {
    calls.push(p);
    return true;
  });
  play("tick", "control", defaults, 100);
  play("tick", "control", defaults, 108);
  play("tick", "control", defaults, 128);
  play("snap", "navigation", { ...defaults, navigation: false }, 200);
  play("achievement", "task", { ...defaults, enabled: false }, 300);
  play("success", "task", { ...defaults, strength: 1.5 }, 400);
  assert.deepEqual(calls, [[8], [8], [27, 60, 27, 85, 120]]);
});

test("转筒每隔至少 28 毫秒振一次，吸附与普通刻度分开", () => {
  const calls: number[][] = [];
  const play = createFeedback((p) => Boolean(calls.push(p)));
  for (const t of [0, 27, 28]) play("wheelTick", "control", defaults, t);
  play("wheelLock", "control", defaults, 218);
  play("tick", "control", defaults, 300);
  assert.deepEqual(calls, [[13], [13], [22], [8]]);
});

test("八种触感节奏可区分，流沙触底主拍在 850 毫秒", () => {
  assert.equal(new Set(Object.values(patterns).map((p) => p.join(","))).size, 8);
  assert.ok(patterns.snap.length >= 3 && patterns.confirm.length >= 3);
  assert.equal(
    patterns.sand.slice(0, -3).reduce((a, b) => a + b, 0),
    850
  );
});

test("流沙三档强度保持落点，撤销不会中断后续触感", () => {
  const sent: number[][] = [];
  const play = createFeedback((p) => {
    sent.push(p);
    return true;
  });
  for (const strength of [0.7, 1, 1.5]) {
    const stop = play.start("sand", "task", { ...defaults, strength }, strength * 1000);
    assert.equal(
      sent
        .at(-1)!
        .slice(0, -3)
        .reduce((a, b) => a + b, 0),
      850
    );
    stop?.();
    assert.deepEqual(sent.at(-1), [0]);
  }
  const stop = play.start("sand", "task", defaults, 2000);
  play("selection", "control", defaults, 2100);
  stop?.();
  assert.deepEqual(sent.at(-1), patterns.selection);
});

import { fallProgress, sandPosition } from "./sand";
test("白沙先向外上抛，再落到导航上沿反弹并滑开", () => {
  const grain = { x: 150, y: 200, dx: -100, dy: -80, start: 0, impact: 850, target: 80, slide: -20, bounce: 0.16 };
  const at = (ms: number) => sandPosition(grain, ms, () => 700);
  assert.ok(at(120).x < 90 && at(120).y < 150);
  assert.ok(at(280).x < at(120).x && at(280).y < at(120).y);
  assert.ok(at(550).y > 300 && at(550).y < 700);
  assert.equal(at(850).y, 700);
  assert.ok(at(950).y < 700 && at(950).x < 80);
  assert.equal(at(1200).y, 700);
});
test("细沙起步最快，逐渐减速，到达底栏后停止下落", () => {
  const points = [0, 0.25, 0.5, 0.75, 1, 1.2].map(fallProgress);
  assert.equal(points[0], 0);
  assert.ok(points[1] > 0.5);
  assert.ok(points[2] - points[1] > points[3] - points[2]);
  assert.deepEqual(points.slice(-2), [1, 1]);
});
