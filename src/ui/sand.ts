export const sandImpactMs = 1300;
export const sandDuration = 2000;

export function impactLight(ctx: CanvasRenderingContext2D, x: number, y: number, age: number, tint: string) {
  if (age < 0 || age >= 200) return;
  const intensity = (1 - age / 200) ** 2;
  ctx.fillStyle = tint;
  ctx.globalAlpha = 0.035 * intensity;
  ctx.fillRect(x - 2, y - 1, 4, 2);
  ctx.globalAlpha = 0.14 * intensity;
  ctx.fillRect(x - 0.75, y - 0.75, 1.5, 1.5);
}

type Grain = {
  x: number;
  y: number;
  lift: number;
  target: number;
  start: number;
  impact: number;
  slide: number;
  bounce: number;
};

export function sandPosition(g: Grain, ms: number, surface: (x: number) => number, local = false) {
  const age = Math.max(0, ms - g.start);
  const t = Math.min(1, age / (g.impact - g.start));
  const elapsed = Math.max(0, ms - g.impact);
  const period = local ? 110 : 135 + g.bounce * 500;
  const rebound = !local && elapsed > period;
  const phase = Math.min(1, rebound ? (elapsed - period) / (period * 0.42) : elapsed / period);
  // 水平速度指数衰减，竖直方向按落点反求恒定加速度。局部勾选保持短程消散。
  const fall = local ? fallProgress(t) : t * t;
  const drift = local ? fall : Math.expm1(-2.8 * t) / Math.expm1(-2.8);
  const x = g.x + (g.target - g.x) * drift + g.slide * Math.min(1, elapsed / 320);
  const floor = surface(elapsed ? x : g.target);
  const height = Math.min(32, Math.max(0, floor - g.y) * g.bounce ** 2) * (rebound ? 0.42 ** 2 : 1);
  const y = g.y + (floor - g.y) * fall - g.lift * t * (1 - t) - height * 4 * phase * (1 - phase);
  return { x, y, fall };
}

// 三次贝塞尔，纵向控制点为 0、1、1、1。
export function fallProgress(time: number) {
  return 1 - (1 - Math.min(1, Math.max(0, time))) ** 3;
}
