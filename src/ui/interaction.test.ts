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

import { advanceWheel, WHEEL_RUBBER_LIMIT, wheelDate, moveScore } from "./wheelValues";
test("日期自动限位但保留用户原日，闰年和世纪年遵守公历", () => {
  assert.equal(wheelDate(2028, 2, 31), "2028-02-29");
  assert.equal(wheelDate(2100, 2, 31), "2100-02-28");
  assert.equal(wheelDate(2028, 3, 31), "2028-03-31");
  assert.equal(moveScore(49, 1), 50);
  assert.equal(moveScore(50, 1), 50);
  assert.equal(moveScore(10, -1), 9);
  assert.equal(moveScore(5, -1), 5);
});

test("滚轮触底或触顶大幅拉动时保持单调平滑阻尼，不发生跳变抖动", () => {
  const bounds = { min: 0, max: 5, step: 1, loop: false };
  // 1. 已在底部 (max=5) 连续大幅向上拉动：offset 严格单调递增且收敛于上限内，绝不出现 0.5 -> 0.28 回跳
  let state = { value: 5, raw: 0, over: 0 };
  let prevOffset = 0;
  for (let i = 0; i < 20; i++) {
    const next = advanceWheel(state, 0.25, bounds);
    assert.equal(next.value, 5);
    assert.equal(next.hitEdge, true);
    assert.ok(next.offset > prevOffset, `offset 应单调递增: ${next.offset} vs ${prevOffset}`);
    assert.ok(next.offset <= WHEEL_RUBBER_LIMIT);
    prevOffset = next.offset;
    state = next;
  }

  // 2. 已在顶部 (min=0) 连续大幅向下拉动：offset 严格单调递减且不回跳
  state = { value: 0, raw: 0, over: 0 };
  prevOffset = 0;
  for (let i = 0; i < 20; i++) {
    const next = advanceWheel(state, -0.25, bounds);
    assert.equal(next.value, 0);
    assert.equal(next.hitEdge, true);
    assert.ok(next.offset < prevOffset, `offset 应单调递减: ${next.offset} vs ${prevOffset}`);
    assert.ok(next.offset >= -WHEEL_RUBBER_LIMIT);
    prevOffset = next.offset;
    state = next;
  }

  // 3. 高速单帧跨格直撞底边：只扣除实际移动格数，绝不倒退抽动
  const fastHit = advanceWheel({ value: 4, raw: 0, over: 0 }, 2.6, bounds);
  assert.equal(fastHit.value, 5);
  assert.equal(fastHit.moved, true);
  assert.equal(fastHit.hitEdge, true);
  assert.ok(fastHit.offset > 0 && fastHit.offset <= WHEEL_RUBBER_LIMIT);

  // 4. 边界拉扯后反向拉回：无缝回到正常区间并可继续切回上一格
  const pulled = advanceWheel({ value: 5, raw: 0, over: 0 }, 0.8, bounds);
  const releasedBack = advanceWheel(pulled, -1.6, bounds);
  assert.equal(releasedBack.value, 4);
  assert.equal(releasedBack.hitEdge, false);
  assert.equal(releasedBack.over, 0);

  // 5. 循环滚轮（月份 / 小时 / 分钟）跨界无缝循环
  const wrapped = advanceWheel({ value: 12, raw: 0, over: 0 }, 0.8, { min: 1, max: 12, step: 1, loop: true });
  assert.equal(wrapped.value, 1);
  assert.equal(wrapped.hitEdge, false);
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

test("流沙爆开后留白，触底后五次短振逐渐减弱", () => {
  assert.equal(new Set(Object.values(patterns).map((p) => p.join(","))).size, Object.keys(patterns).length);
  assert.deepEqual(patterns.clash, [22, 165, 34]);
  assert.ok(patterns.snap.length >= 3 && patterns.confirm.length >= 3);
  assert.deepEqual(patterns.sand, [85, 1215, 45, 46, 30, 68, 20, 95, 13, 120, 8]);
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
        .slice(0, 2)
        .reduce((a, b) => a + b, 0),
      1300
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
test("笔画脱落后加速下落，在导航上沿连续回弹并滑开", () => {
  const grain = { x: 150, y: 200, lift: 1000, start: 0, impact: 1500, target: 30, slide: -20, bounce: 0.16 };
  const at = (ms: number) => sandPosition(grain, ms, () => 700);
  assert.ok(at(120).x > 110 && at(120).y < 150);
  assert.ok(at(400).x > at(500).x && at(500).x > at(600).x);
  assert.ok(at(400).y > at(500).y && at(500).y < at(600).y);
  for (let t = 700; t < 1500; t += 100)
    assert.ok(at(t + 100).y - at(t).y > at(t).y - at(t - 100).y);
  assert.equal(at(1500).y, 700);
  assert.ok(at(1600).y < 700 && at(1600).x < 30);
  assert.ok(at(1760).y < 700 && at(1760).y > at(1600).y);
  assert.equal(at(1900).y, 700);
});
test("细沙起步最快，逐渐减速，到达底栏后停止下落", () => {
  const points = [0, 0.25, 0.5, 0.75, 1, 1.2].map(fallProgress);
  assert.equal(points[0], 0);
  assert.ok(points[1] > 0.5);
  assert.ok(points[2] - points[1] > points[3] - points[2]);
  assert.deepEqual(points.slice(-2), [1, 1]);
});
