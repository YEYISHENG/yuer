import { minTenths, maxTenths } from "../../shared/rating";
export const twoDigits = (value: number) => String(value).padStart(2, "0");
export const monthDays = (year: number, month: number) => new Date(year, month, 0, 12).getDate();
export function wheelDate(year: number, month: number, preferred: number) {
  return [year, twoDigits(month), twoDigits(Math.min(preferred, monthDays(year, month)))].join("-");
}
export const moveScore = (tenths: number, delta: number) =>
  Math.max(minTenths, Math.min(maxTenths, tenths + delta));

export const WHEEL_RUBBER_LIMIT = 0.32;

export function rubberBandOffset(pull: number, limit = WHEEL_RUBBER_LIMIT) {
  return limit * Math.tanh(pull / (limit * 2.2));
}

export type WheelMotionState = {
  value: number;
  raw: number;
  over: number;
};

export function advanceWheel(
  state: WheelMotionState,
  distance: number,
  bounds: { min: number; max: number; step: number; loop: boolean }
): WheelMotionState & { offset: number; moved: boolean; hitEdge: boolean } {
  const { min, max, step, loop } = bounds;
  const span = max - min + step;
  const wrap = (n: number) => min + ((((n - min) % span) + span) % span);
  let { value, raw, over } = state;
  let remaining = distance;
  let moved = false;

  // 边界拉扯态下保持连续单调阻尼，反向越过 0 后无缝回到正常滚动
  if (!loop && over !== 0) {
    const nextOver = over + remaining;
    if (Math.sign(nextOver) === Math.sign(over) && nextOver !== 0) {
      return { value, raw: 0, over: nextOver, offset: rubberBandOffset(nextOver), moved: false, hitEdge: true };
    }
    remaining = nextOver;
    over = 0;
    raw = 0;
  }

  // 在边界处向界外拉动时立刻进入平滑阻尼，避免累积到 0.5 格后瞬移回弹产生抖动
  if (!loop && ((value >= max && raw + remaining > 0) || (value <= min && raw + remaining < 0))) {
    const nextOver = raw + remaining;
    return { value, raw: 0, over: nextOver, offset: rubberBandOffset(nextOver), moved: false, hitEdge: true };
  }

  raw += remaining;
  const crossed = Math.round(raw);
  if (crossed !== 0) {
    const target = value + crossed * step;
    const next = loop ? wrap(target) : Math.max(min, Math.min(max, target));
    const actualSteps = loop ? crossed : (next - value) / step;
    if (next !== value) {
      value = next;
      moved = true;
    }
    raw -= actualSteps;
  }

  if (!loop && ((value >= max && raw > 0) || (value <= min && raw < 0))) {
    return { value, raw: 0, over: raw, offset: rubberBandOffset(raw), moved, hitEdge: true };
  }

  return { value, raw, over: 0, offset: raw, moved, hitEdge: false };
}
