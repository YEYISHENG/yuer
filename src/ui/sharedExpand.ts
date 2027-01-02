import { motionAllowed } from "./feedback";

/**
 * 卡片原地展开与折叠引擎（移植自 Stringers `shared-element-card-expand` 四边独立二阶弹簧物理）。
 *
 * 核心物理：
 * - 四条边 (l, t, r, b) 各自独立弹簧：行程远的一侧先导抵达 (r=0.44, d=0.78)，锚定一侧后发呼出 (r=0.56, d=0.68)。
 * - 用精确采样的 WAAPI `clip-path: inset(...)` 关键帧驱动 GPU 合成层展开与折叠，不压扁文字，且天然被 `AppModal` 的 `getAnimations()` 感知。
 * - 支持封面海报共享元素（Shared-Element Hero）：打开时从原海报矩形弹簧飞跃至详情头卡封面，关闭时精准折回原位。
 */

export type ExpandRect = {
  left: number;
  top: number;
  width: number;
  height: number;
  radius: number;
};

export type SharedExpandOrigin = {
  cardEl?: HTMLElement | null;
  cardRect: ExpandRect;
  heroEl?: HTMLElement | null;
  heroRect?: ExpandRect;
};

type Spring = { x: number; v: number; to: number; r: number; d: number };

function stepSpring(s: Spring, dt: number) {
  const w = (2 * Math.PI) / s.r;
  s.v += (w * w * (s.to - s.x) - 2 * s.d * w * s.v) * dt;
  s.x += s.v * dt;
}

function clamp(x: number, min: number, max: number) {
  return Math.min(Math.max(x, min), max);
}

export function readElementRect(el: HTMLElement | null | undefined, fallbackRadius = 16): ExpandRect | undefined {
  if (!el || !el.isConnected) return undefined;
  const r = el.getBoundingClientRect();
  if (r.width < 8 || r.height < 8) return undefined;
  const parsedRadius = parseFloat(getComputedStyle(el).borderRadius);
  return {
    left: r.left,
    top: r.top,
    width: r.width,
    height: r.height,
    radius: Number.isFinite(parsedRadius) && parsedRadius > 0 ? parsedRadius : fallbackRadius
  };
}

/**
 * 捕获点击触发的源卡片与可选封面元素（如海报 `.journal-cover`）的精确屏幕几何。
 */
export function captureExpandOrigin(triggerEl: HTMLElement | null | undefined, heroSelector?: string): SharedExpandOrigin | undefined {
  const cardRect = readElementRect(triggerEl, 16);
  if (!triggerEl || !cardRect) return undefined;
  const heroEl = heroSelector ? triggerEl.querySelector<HTMLElement>(heroSelector) : null;
  const heroRect = readElementRect(heroEl, 12);
  return {
    cardEl: triggerEl,
    cardRect,
    heroEl,
    heroRect
  };
}

function sampleFourEdgeFrames(
  from: ExpandRect,
  to: ExpandRect,
  panelRect: DOMRect,
  mode: "open" | "close",
  steps = 28
): Keyframe[] {
  const durationSec = mode === "open" ? 0.48 : 0.34;
  const tune = (start: number, end: number): Spring => {
    if (mode === "close") {
      return { x: start, v: 0, to: end, r: 0.38, d: 0.84 };
    }
    const far = Math.abs(end - start) > 60;
    return { x: start, v: 0, to: end, r: far ? 0.44 : 0.56, d: far ? 0.78 : 0.68 };
  };

  const l = tune(from.left, to.left);
  const t = tune(from.top, to.top);
  const r = tune(from.left + from.width, to.left + to.width);
  const b = tune(from.top + from.height, to.top + to.height);
  const rad: Spring = { x: from.radius, v: 0, to: to.radius, r: mode === "open" ? 0.46 : 0.36, d: 0.82 };

  const frames: Keyframe[] = [];
  const substeps = 8;
  const dt = durationSec / steps / substeps;

  for (let i = 0; i <= steps; i++) {
    const progress = i / steps;
    const curL = i === steps ? to.left : l.x;
    const curT = i === steps ? to.top : t.x;
    const curR = i === steps ? to.left + to.width : r.x;
    const curB = i === steps ? to.top + to.height : b.x;
    const curRad = i === steps ? to.radius : Math.max(0, rad.x);

    const insetTop = clamp(curT - panelRect.top, 0, panelRect.height - 2);
    const insetRight = clamp(panelRect.right - curR, 0, panelRect.width - 2);
    const insetBottom = clamp(panelRect.bottom - curB, 0, panelRect.height - 2);
    const insetLeft = clamp(curL - panelRect.left, 0, panelRect.width - 2);

    // 卡片中心轻微随动，强化从点击处弹出的方向感
    const curCx = (curL + curR) / 2;
    const curCy = (curT + curB) / 2;
    const panelCx = panelRect.left + panelRect.width / 2;
    const panelCy = panelRect.top + panelRect.height / 2;
    const shiftWeight = mode === "open" ? Math.max(0, 1 - progress * 1.45) * 0.14 : progress * 0.14;
    const dx = (curCx - panelCx) * shiftWeight;
    const dy = (curCy - panelCy) * shiftWeight;

    const opacity =
      mode === "open"
        ? Math.min(1, 0.35 + progress * 2.4)
        : Math.max(0, 1 - Math.max(0, progress - 0.55) / 0.45);

    frames.push({
      clipPath: `inset(${insetTop.toFixed(1)}px ${insetRight.toFixed(1)}px ${insetBottom.toFixed(1)}px ${insetLeft.toFixed(1)}px round ${curRad.toFixed(1)}px)`,
      transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`,
      opacity: Number(opacity.toFixed(3))
    });

    if (i < steps) {
      for (let s = 0; s < substeps; s++) {
        stepSpring(l, dt);
        stepSpring(t, dt);
        stepSpring(r, dt);
        stepSpring(b, dt);
        stepSpring(rad, dt);
      }
    }
  }
  return frames;
}

function animateHeroFlight(
  sourceEl: HTMLElement | null | undefined,
  from: ExpandRect,
  to: ExpandRect,
  targetEl: HTMLElement | null | undefined,
  durationMs: number
): (() => void) | undefined {
  if (!sourceEl || typeof document === "undefined") return;
  // 清理同页面可能残留的上一次飞行幽灵（兼容 React StrictMode 双次挂载）
  document.querySelectorAll("[data-shared-hero-clone='true']").forEach((node) => node.remove());

  const clone = sourceEl.cloneNode(true) as HTMLElement;
  clone.dataset.sharedHeroClone = "true";
  clone.style.position = "fixed";
  clone.style.left = "0px";
  clone.style.top = "0px";
  clone.style.width = `${from.width}px`;
  clone.style.height = `${from.height}px`;
  clone.style.margin = "0";
  clone.style.zIndex = "9999";
  clone.style.pointerEvents = "none";
  clone.style.transformOrigin = "top left";
  clone.style.borderRadius = `${from.radius}px`;
  clone.style.boxShadow = "0 18px 42px rgba(0, 0, 0, 0.28)";
  clone.style.willChange = "transform, border-radius, opacity";

  document.body.appendChild(clone);
  if (targetEl) targetEl.dataset.heroFlying = "true";

  const sx: Spring = { x: from.left, v: 0, to: to.left, r: 0.44, d: 0.78 };
  const sy: Spring = { x: from.top, v: 0, to: to.top, r: 0.48, d: 0.76 };
  const sw: Spring = { x: from.width, v: 0, to: to.width, r: 0.46, d: 0.78 };
  const sh: Spring = { x: from.height, v: 0, to: to.height, r: 0.46, d: 0.78 };

  const steps = 26;
  const substeps = 8;
  const dt = durationMs / 1000 / steps / substeps;
  const frames: Keyframe[] = [];
  for (let i = 0; i <= steps; i++) {
    const cx = i === steps ? to.left : sx.x;
    const cy = i === steps ? to.top : sy.x;
    const cw = Math.max(8, i === steps ? to.width : sw.x);
    const ch = Math.max(8, i === steps ? to.height : sh.x);
    const scaleX = cw / Math.max(1, from.width);
    const scaleY = ch / Math.max(1, from.height);
    frames.push({
      transform: `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0) scale(${scaleX.toFixed(4)}, ${scaleY.toFixed(4)})`,
      borderRadius: `${(from.radius + (to.radius - from.radius) * (i / steps)).toFixed(1)}px`
    });
    if (i < steps) {
      for (let s = 0; s < substeps; s++) {
        stepSpring(sx, dt);
        stepSpring(sy, dt);
        stepSpring(sw, dt);
        stepSpring(sh, dt);
      }
    }
  }

  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    clone.remove();
    if (targetEl) delete targetEl.dataset.heroFlying;
  };
  const anim = clone.animate(frames, { duration: durationMs, easing: "linear", fill: "forwards" });
  anim.addEventListener("finish", cleanup, { once: true });
  anim.addEventListener("cancel", cleanup, { once: true });
  return () => {
    anim.cancel();
    cleanup();
  };
}

/**
 * 执行卡片原地弹簧展开（挂载后调用）。返回清理函数兼容 React StrictMode。
 */
export function playSharedExpandOpen(
  panel: HTMLElement,
  origin: SharedExpandOrigin | undefined,
  targetHeroSelector?: string
): (() => void) | undefined {
  if (!origin || !motionAllowed()) return;
  const panelRect = panel.getBoundingClientRect();
  if (panelRect.width < 40 || panelRect.height < 40) return;

  const panelRadius = parseFloat(getComputedStyle(panel).borderRadius) || 24;
  const targetRect: ExpandRect = {
    left: panelRect.left,
    top: panelRect.top,
    width: panelRect.width,
    height: panelRect.height,
    radius: panelRadius
  };
  const liveCardRect = readElementRect(origin.cardEl, origin.cardRect.radius) ?? origin.cardRect;
  const frames = sampleFourEdgeFrames(liveCardRect, targetRect, panelRect, "open");
  const panelAnim = panel.animate(frames, { duration: 480, easing: "linear", fill: "none" });

  let cancelHero: (() => void) | undefined;
  if (targetHeroSelector && origin.heroEl && origin.heroRect) {
    const targetHero = panel.querySelector<HTMLElement>(targetHeroSelector);
    const targetHeroRect = readElementRect(targetHero, 12);
    if (targetHero && targetHeroRect) {
      const liveHeroRect = readElementRect(origin.heroEl, origin.heroRect.radius) ?? origin.heroRect;
      cancelHero = animateHeroFlight(origin.heroEl, liveHeroRect, targetHeroRect, targetHero, 440);
    }
  }
  return () => {
    panelAnim.cancel();
    cancelHero?.();
  };
}

/**
 * 执行详情页反向弹簧折叠回原卡片（关闭前调用）。
 * 动画直接挂在 `panel` 上，可被 `AppModal` 的 `panel.getAnimations()` 自动等待完成后卸载。
 */
export function playSharedExpandClose(
  panel: HTMLElement,
  origin: SharedExpandOrigin | undefined,
  targetHeroSelector?: string
): boolean {
  if (!origin || !motionAllowed()) return false;
  const panelRect = panel.getBoundingClientRect();
  if (panelRect.width < 40 || panelRect.height < 40) return false;

  const liveCardRect = readElementRect(origin.cardEl, origin.cardRect.radius) ?? origin.cardRect;
  // 若原卡片已滚出视口很远，退回普通优雅关闭
  if (liveCardRect.top > window.innerHeight + 120 || liveCardRect.top + liveCardRect.height < -120) {
    return false;
  }

  const panelRadius = parseFloat(getComputedStyle(panel).borderRadius) || 24;
  const fromRect: ExpandRect = {
    left: panelRect.left,
    top: panelRect.top,
    width: panelRect.width,
    height: panelRect.height,
    radius: panelRadius
  };
  const frames = sampleFourEdgeFrames(fromRect, liveCardRect, panelRect, "close");
  panel.animate(frames, { duration: 340, easing: "linear", fill: "forwards" });

  if (targetHeroSelector && origin.heroEl) {
    const currentHero = panel.querySelector<HTMLElement>(targetHeroSelector);
    const currentHeroRect = readElementRect(currentHero, 12);
    const destHeroRect = readElementRect(origin.heroEl, origin.heroRect?.radius ?? 12);
    if (currentHero && currentHeroRect && destHeroRect) {
      animateHeroFlight(currentHero, currentHeroRect, destHeroRect, currentHero, 320);
    }
  }
  return true;
}
