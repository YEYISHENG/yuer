export const patterns = {
  tick: [15],
  selection: [25],
  snap: [30],
  confirm: [40],
  success: [25, 45, 40],
  achievement: [30, 55, 45, 65, 60],
  warning: [55, 60, 55],
  sand: [34, 28, 12, 26, 12, 34, 15, 48, 12, 70, 11, 100, 25]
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
  return (effect: Effect, scene: Scene, settings = current, now = performance.now()) => {
    if (!settings.enabled || !settings[scene]) return false;
    if (now - last < (effect === "tick" ? 46 : 32)) return false;
    const sent = send(patterns[effect].map((v, i) => (i % 2 ? v : Math.round(v * settings.strength))));
    if (sent) last = now;
    return sent;
  };
}
export const feedback = createFeedback(vibrate);
