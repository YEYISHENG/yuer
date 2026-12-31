export const sandImpactMs = 760;
export const patterns = {
  tick: [15],
  selection: [45],
  snap: [20, 55, 55],
  confirm: [65, 70, 18],
  success: [18, 60, 18, 85, 80],
  achievement: [20, 65, 50, 85, 20, 110, 120],
  warning: [110, 170, 110],
  sand: [50, 50, 18, 48, 18, 56, 18, 72, 18, 102, 18, 142, 18, 132, 48, 95, 20]
};
export const scenes = {
  navigation: "导航与滑动",
  control: "按钮与选择",
  action: "操作确认",
  task: "任务与成就",
  danger: "重要操作警示"
};
export type Scene = keyof typeof scenes;
export type Effect = keyof typeof patterns;
export const defaults = {
  enabled: true,
  strength: 1,
  navigation: true,
  control: true,
  action: true,
  task: true,
  danger: true,
  motion: true
};
const key = "yuer:feedback";
export function preferences() {
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(key) ?? "{}") } as typeof defaults;
  } catch {
    return defaults;
  }
}
let current = preferences();
export function savePreferences(next: typeof defaults) {
  const stop = current.enabled && !next.enabled;
  current = next;
  try {
    localStorage.setItem(key, JSON.stringify(next));
  } catch {
    /* 本次会话仍可使用 */
  }
  if (stop) vibrate([0]);
}
export function motionAllowed() {
  return current.motion && !matchMedia("(prefers-reduced-motion: reduce)").matches && !document.hidden;
}
function vibrate(pattern: number[]) {
  try {
    return !document.hidden && !!navigator.vibrate?.(pattern.length === 1 ? pattern[0] : pattern);
  } catch {
    return false;
  }
}
export function createFeedback(send: (pattern: number[]) => boolean) {
  let last = -Infinity;
  function start(effect: Effect, scene: Scene, settings = current, now = performance.now()) {
    if (!settings.enabled || !settings[scene]) return;
    if (now - last < (effect === "tick" ? 46 : 32)) return;
    const pattern = patterns[effect].map((v, i) => (i % 2 ? v : Math.round(v * settings.strength)));
    // 流沙不同强度共用触底时刻，用触底前的留白补偿脉冲长度。
    if (effect === "sand")
      pattern[pattern.length - 4] = sandImpactMs - pattern.slice(0, -4).reduce((a, b) => a + b, 0);
    const sent = send(pattern);
    if (!sent) return;
    last = now;
    return () => {
      if (last !== now) return;
      send([0]);
      last = -Infinity;
    };
  }
  return Object.assign((...args: Parameters<typeof start>) => Boolean(start(...args)), { start });
}
export const feedback = createFeedback(vibrate);
