export const sandImpactMs = 850;
export const sandDuration = 1300;

type Grain = {
  x: number;
  y: number;
  dx: number;
  dy: number;
  target: number;
  start: number;
  impact: number;
  slide: number;
  bounce: number;
};

export function sandPosition(g: Grain, ms: number, surface: (x: number) => number, local = false) {
  const age = Math.max(0, ms - g.start);
  const spread = local ? 0 : fallProgress(age / 280);
  const elapsed = Math.max(0, ms - g.impact);
  const phase = Math.min(1, elapsed / (local ? 110 : 215));
  // 抛到顶点后由重力加速，再逐渐减速靠近底栏。
  const time = local ? 0 : Math.max(0, Math.min(1, (age - 280) / (g.impact - g.start - 280)));
  const fall = local ? fallProgress(age / (g.impact - g.start)) : time * time * (3 - 2 * time);
  const burstX = g.x + g.dx * spread;
  const burstY = g.y + g.dy * spread;
  const x = burstX + (g.target - burstX) * fall + g.slide * Math.min(1, elapsed / 320);
  const floor = surface(x);
  const height = Math.min(24, Math.max(0, floor - burstY) * g.bounce ** 2);
  const y = burstY + (floor - burstY) * fall - height * 4 * phase * (1 - phase);
  return { x, y, fall, spread };
}

// 三次贝塞尔，纵向控制点为 0、1、1、1。
export function fallProgress(time: number) {
  return 1 - (1 - Math.min(1, Math.max(0, time))) ** 3;
}
