import { Minus, Plus } from "lucide-react";
import { useEffect, useRef } from "react";
import { feedback, motionAllowed } from "./feedback";
import { RollingCount } from "./RollingCount";
import "./glassPrimitives.css";

/**
 * 液态海浪水位进度卡（移植自 Stringers `liquid-wave-fill-counter` 物理引擎）。
 * - 1D 阻尼波动方程仿真（COLS 列水柱 + 前后双层透视波面）
 * - 水位高度二阶弹簧（level spring）+ 大数字微弹跳（hop spring）
 * - 顶部凝聚水滴坠落 -> 撞击水面皇冠水花 -> 反弹水柱 -> 上浮气泡 -> 水下焦散光柱
 * - 手指/指针左右划水实时搅动波浪；点击水面或 + 按钮注水推进进度；- 按钮旋涡回落
 */

const COLS = 72;
const TAU = Math.PI * 2;

type Spring = { x: number; v: number; t: number; w: number; z: number };
type Drop = { x: number; y: number; vx: number; vy: number; r: number; main: boolean; age: number };
type Bubble = { x: number; y: number; r: number; seed: number };
type Task = { at: number; x: number };

function makeSpring(x: number, w: number, z: number): Spring {
  return { x, v: 0, t: x, w, z };
}
function relax(s: Spring, dt: number) {
  s.v += (s.w * s.w * (s.t - s.x) - 2 * s.z * s.w * s.v) * dt;
  s.x += s.v * dt;
}
function clamp(x: number, a: number, b: number) {
  return Math.min(Math.max(x, a), b);
}
function rnd(a: number, b: number) {
  return a + (b - a) * Math.random();
}

/** 将 [0, 1] 进度映射为水面占容器高度比例（0% 留 10% 底液光泽，100% 满至 24% 处保留顶部标题与浪峰呼吸） */
function waterlineForRatio(ratio: number) {
  return 0.88 - clamp(ratio, 0, 1) * 0.64;
}

type Rgb = [number, number, number];

function parseColorRgb(color: string, fallback: Rgb): Rgb {
  const m = color.match(/rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i);
  if (m) return [Number(m[1]), Number(m[2]), Number(m[3])];
  const hex = color.trim();
  if (/^#[\da-f]{6}$/i.test(hex)) {
    return [
      parseInt(hex.slice(1, 3), 16),
      parseInt(hex.slice(3, 5), 16),
      parseInt(hex.slice(5, 7), 16)
    ];
  }
  return fallback;
}

function mixRgb(a: Rgb, b: Rgb, t: number): Rgb {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t)
  ];
}

function rgba(c: Rgb, a: number) {
  return `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;
}

type OceanState = {
  W: number;
  H: number;
  h: Float32Array;
  v: Float32Array;
  a: Float32Array;
  level: Spring;
  hop: Spring;
  drain: number;
  clock: number;
  drops: Drop[];
  bubbles: Bubble[];
  tasks: Task[];
  palette: {
    dark: boolean;
    accent: Rgb;
    accentDeep: Rgb;
    accentBright: Rgb;
    backWave: Rgb;
    surface: Rgb;
    ink: Rgb;
    muted: Rgb;
  };
};

function readThemePalette(el: HTMLElement) {
  const cs = getComputedStyle(el);
  const rootCs = getComputedStyle(document.documentElement);
  const dark = rootCs.colorScheme === "dark" || document.documentElement.dataset.theme === "rose" || document.documentElement.dataset.theme === "night";
  const accent = parseColorRgb(cs.getPropertyValue("--accent").trim() || rootCs.getPropertyValue("--accent").trim(), [240, 155, 176]);
  const paper = parseColorRgb(rootCs.getPropertyValue("--paper").trim(), dark ? [27, 21, 35] : [242, 237, 228]);
  const ink = parseColorRgb(rootCs.getPropertyValue("--ink").trim(), dark ? [255, 240, 243] : [30, 27, 24]);
  const muted = parseColorRgb(rootCs.getPropertyValue("--muted").trim(), dark ? [210, 193, 212] : [96, 89, 79]);
  const white: Rgb = [255, 255, 255];
  const deepBase: Rgb = dark ? mixRgb(paper, accent, 0.34) : mixRgb(accent, [28, 22, 34], 0.32);
  return {
    dark,
    accent,
    accentDeep: deepBase,
    accentBright: mixRgb(accent, white, dark ? 0.42 : 0.34),
    backWave: mixRgb(accent, white, dark ? 0.28 : 0.48),
    surface: paper,
    ink,
    muted
  };
}

function createOcean(W: number, H: number, ratio: number, palette: OceanState["palette"]): OceanState {
  const bubbles: Bubble[] = [];
  const waterY = waterlineForRatio(ratio) * H;
  for (let i = 0; i < 9; i++) {
    bubbles.push({
      x: rnd(0.08, 0.92) * W,
      y: rnd(Math.min(waterY + 12, H - 6), H - 2),
      r: rnd(1.5, 4.2),
      seed: rnd(0, 9)
    });
  }
  return {
    W,
    H,
    h: new Float32Array(COLS),
    v: new Float32Array(COLS),
    a: new Float32Array(COLS),
    level: makeSpring(waterlineForRatio(ratio), 7.2, 0.46),
    hop: makeSpring(0, 15, 0.42),
    drain: 0,
    clock: rnd(0, 3),
    drops: [],
    bubbles,
    tasks: [],
    palette
  };
}

function surfaceAt(S: OceanState, x: number) {
  const f = clamp(x / Math.max(1, S.W), 0, 1) * (COLS - 1);
  const i = Math.min(Math.floor(f), COLS - 2);
  return S.level.x * S.H + S.h[i] + (S.h[i + 1] - S.h[i]) * (f - i);
}

function frontAt(S: OceanState, i: number) {
  const x = i / (COLS - 1);
  const t = (S.clock * TAU) / 5;
  return S.h[i] + 4.4 * Math.sin(x * 6.4 - t * 2.8) + 2.5 * Math.sin(x * 11.5 + t * 3.8);
}

function backAt(S: OceanState, i: number) {
  const x = i / (COLS - 1);
  const t = (S.clock * TAU) / 5;
  return 0.28 * S.h[COLS - 1 - i] + 0.36 * S.h[i] + 4.2 * Math.sin(x * 5.2 + t * 2.0 + 1.4) + 2.0 * Math.sin(x * 12.6 - t * 3.0);
}

function kick(S: OceanState, x: number, amp: number, width: number) {
  for (let i = 0; i < COLS; i++) {
    const q = ((i / (COLS - 1)) * S.W - x) / width;
    if (q > -6 && q < 6) {
      S.v[i] += amp * (1 - 0.85 * q * q) * Math.exp(-q * q * 0.5);
    }
  }
}

function impactDrop(S: OceanState, d: Drop) {
  if (!d.main) {
    kick(S, d.x, d.r * 22, 10 + d.r);
    return;
  }
  kick(S, d.x, 760, 32);
  S.level.v -= 0.14;
  S.hop.v = -220;
  const sy = surfaceAt(S, d.x);
  for (let k = 0; k < 10; k++) {
    const a = (k - 4.5) / 4.5 + rnd(-0.08, 0.08);
    S.drops.push({
      x: d.x + a * 22,
      y: sy - 2,
      vx: a * rnd(95, 220),
      vy: -rnd(260, 520) * (1 - 0.28 * Math.abs(a)),
      r: rnd(1.8, 5.2),
      main: false,
      age: 0
    });
  }
  S.tasks.push({ at: S.clock + 0.16, x: d.x });
  for (let k = 0; k < 7; k++) {
    S.bubbles.push({
      x: d.x + rnd(-34, 34),
      y: Math.min(S.H - 4, sy + rnd(18, 72)),
      r: rnd(1.6, 5.2),
      seed: rnd(0, 9)
    });
  }
}

function stepOcean(S: OceanState, dt: number) {
  relax(S.level, dt);
  relax(S.hop, dt);
  S.drain = Math.max(0, S.drain - dt * 1.25);

  const { h, v, a, W } = S;
  const dx2 = Math.max(4, (W / (COLS - 1)) ** 2);
  const c2 = (290 * 290) / dx2;
  const visc = 620 / dx2;

  for (let i = 0; i < COLS; i++) {
    const l = i > 0 ? i - 1 : 0;
    const r = i < COLS - 1 ? i + 1 : i;
    a[i] = c2 * (h[l] + h[r] - 2 * h[i]) - 15 * h[i] - 1.95 * v[i] + visc * (v[l] + v[r] - 2 * v[i]);
    if (S.drain > 0) {
      const q = (i / (COLS - 1) - 0.5) / 0.14;
      a[i] += 1100 * S.drain * Math.exp(-q * q);
    }
  }
  let mean = 0;
  for (let i = 0; i < COLS; i++) {
    v[i] += a[i] * dt;
    h[i] += v[i] * dt;
    mean += h[i];
  }
  mean = (mean / COLS) * 0.02;
  for (let i = 0; i < COLS; i++) h[i] -= mean;

  const hits: Drop[] = [];
  for (const d of S.drops) {
    d.age += dt;
    if (d.main && d.age < 0.15) {
      const q = d.age / 0.15;
      d.y = 8 + 18 * q * q;
      d.vy = 180 * q;
    } else {
      d.vy += (d.main ? 3200 : 2100) * dt;
      d.y += d.vy * dt;
      d.x += d.vx * dt;
    }
    if (d.vy > 0 && d.y > surfaceAt(S, d.x) + d.r * 0.35) hits.push(d);
  }
  if (hits.length) {
    S.drops = S.drops.filter((d) => !hits.includes(d) && d.x > -20 && d.x < W + 20);
    for (const d of hits) impactDrop(S, d);
  } else if (S.drops.length) {
    S.drops = S.drops.filter((d) => d.x > -20 && d.x < W + 20 && d.y < S.H + 30);
  }

  for (const b of S.bubbles) {
    b.y -= (24 + b.r * 12) * dt;
    b.x += Math.sin(S.clock * 3.2 + b.seed * 5) * 14 * dt;
  }
  S.bubbles = S.bubbles.filter((b) => b.y >= surfaceAt(S, b.x) + b.r + 2);
  const waterDepth = S.H - S.level.x * S.H;
  if (waterDepth > 24 && S.bubbles.length < 10) {
    S.bubbles.push({ x: rnd(20, W - 26), y: S.H + 6, r: rnd(1.4, 4.0), seed: rnd(0, 9) });
  }
}

function advanceOcean(S: OceanState, elapsedSec: number) {
  const dt = clamp(elapsedSec, 0, 0.05);
  if (dt <= 0) return;
  const substeps = Math.max(1, Math.ceil(dt * 180));
  const h = dt / substeps;
  for (let i = 0; i < substeps; i++) {
    S.clock += h;
    if (S.tasks.length) {
      const due = S.tasks.filter((t) => t.at <= S.clock);
      if (due.length) {
        S.tasks = S.tasks.filter((t) => t.at > S.clock);
        for (const task of due) {
          kick(S, task.x, -820, 15);
          const y = surfaceAt(S, task.x);
          for (let k = 0; k < 3; k++) {
            S.drops.push({
              x: task.x + rnd(-3, 3),
              y: y - 5 - k * 6,
              vx: rnd(-18, 18),
              vy: -360 - k * 90,
              r: 4.8 - k * 1.1,
              main: false,
              age: 0
            });
          }
        }
      }
    }
    stepOcean(S, h);
  }
}

function drawOcean(ctx: CanvasRenderingContext2D, S: OceanState) {
  const { W, H, palette } = S;
  const baseLine = S.level.x * H;
  ctx.clearRect(0, 0, W, H);

  // 1. 远端浪面（半透明玻璃液面背侧，营造 3D 立体纵深）
  ctx.beginPath();
  for (let i = 0; i < COLS; i++) {
    const x = (i / (COLS - 1)) * W;
    const y = baseLine - 9 + backAt(S, i);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();

  const backGrad = ctx.createLinearGradient(0, Math.max(0, baseLine - 16), 0, H);
  backGrad.addColorStop(0, rgba(palette.backWave, palette.dark ? 0.42 : 0.46));
  backGrad.addColorStop(0.5, rgba(palette.accent, palette.dark ? 0.28 : 0.3));
  backGrad.addColorStop(1, rgba(palette.accentDeep, palette.dark ? 0.45 : 0.38));
  ctx.fillStyle = backGrad;
  ctx.fill();

  // 远端液面高光脊线
  ctx.beginPath();
  for (let i = 0; i < COLS; i++) {
    const x = (i / (COLS - 1)) * W;
    const y = baseLine - 9 + backAt(S, i);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = rgba([255, 255, 255], palette.dark ? 0.34 : 0.65);
  ctx.lineWidth = 1.25;
  ctx.stroke();

  // 2. 近端主水体路径（同时用于裁剪焦散光柱与气泡）
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < COLS; i++) {
    const x = (i / (COLS - 1)) * W;
    const y = baseLine + frontAt(S, i);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();

  const bodyGrad = ctx.createLinearGradient(0, Math.max(0, baseLine - 10), 0, H);
  bodyGrad.addColorStop(0, rgba(palette.accentBright, palette.dark ? 0.72 : 0.66));
  bodyGrad.addColorStop(0.32, rgba(palette.accent, palette.dark ? 0.62 : 0.56));
  bodyGrad.addColorStop(1, rgba(palette.accentDeep, palette.dark ? 0.82 : 0.68));
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  ctx.clip();

  // 2a. 水下斜向焦散光柱（light shafts）
  for (let r = 0; r < 5; r++) {
    const phase = S.clock * (0.42 + r * 0.09) + r * 1.6;
    const rx = ((r + 0.5) / 5) * W + Math.sin(phase) * 28;
    const rayW = 24 + Math.sin(phase * 1.3) * 10;
    const slant = 42;
    const rayGrad = ctx.createLinearGradient(rx, baseLine - 4, rx - slant, H);
    rayGrad.addColorStop(0, rgba([255, 255, 255], palette.dark ? 0.24 : 0.36));
    rayGrad.addColorStop(0.55, rgba(palette.accentBright, palette.dark ? 0.14 : 0.2));
    rayGrad.addColorStop(1, "rgba(255,255,255,0)");

    ctx.beginPath();
    ctx.moveTo(rx - rayW * 0.5, baseLine - 8);
    ctx.lineTo(rx + rayW * 0.5, baseLine - 8);
    ctx.lineTo(rx + rayW * 0.75 - slant, H + 8);
    ctx.lineTo(rx - rayW * 0.75 - slant, H + 8);
    ctx.closePath();
    ctx.fillStyle = rayGrad;
    ctx.fill();
  }

  // 2b. 液面下散射柔光带（scattering under the lip）
  ctx.beginPath();
  for (let i = 0; i < COLS; i++) {
    const x = (i / (COLS - 1)) * W;
    const y = baseLine + frontAt(S, i);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = rgba(palette.accentBright, palette.dark ? 0.52 : 0.65);
  ctx.lineWidth = 7;
  ctx.stroke();

  // 2c. 晶莹上浮气泡
  for (const b of S.bubbles) {
    if (b.r < 0.8) continue;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, TAU);
    ctx.fillStyle = rgba([255, 255, 255], palette.dark ? 0.12 : 0.18);
    ctx.fill();
    ctx.strokeStyle = rgba([255, 255, 255], palette.dark ? 0.48 : 0.68);
    ctx.lineWidth = 1;
    ctx.stroke();

    // 左上高光点
    ctx.beginPath();
    ctx.arc(b.x - b.r * 0.34, b.y - b.r * 0.34, Math.max(0.7, b.r * 0.24), 0, TAU);
    ctx.fillStyle = "rgba(255,255,255,0.88)";
    ctx.fill();
  }
  ctx.restore();

  // 3. 近端液面锐利玻璃折光亮边
  ctx.beginPath();
  for (let i = 0; i < COLS; i++) {
    const x = (i / (COLS - 1)) * W;
    const y = baseLine + frontAt(S, i);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = rgba([255, 255, 255], palette.dark ? 0.72 : 0.9);
  ctx.lineWidth = 1.75;
  ctx.stroke();

  // 4. 自由水滴与飞溅水花（drops & crown）
  for (const d of S.drops) {
    const grow = d.main ? clamp(d.age / 0.15, 0.3, 1) : 1;
    const r = d.r * grow;
    if (r < 0.6) continue;
    const tail = d.main ? 10 * grow + 8 * clamp(d.vy / 1200, 0, 1) : clamp((Math.abs(d.vy) - 200) / 80, 0, 4);

    ctx.save();
    ctx.beginPath();
    if (tail > 1.2) {
      ctx.moveTo(d.x, d.y - r - tail);
      ctx.quadraticCurveTo(d.x + r * 1.05, d.y - r * 0.15, d.x, d.y + r);
      ctx.quadraticCurveTo(d.x - r * 1.05, d.y - r * 0.15, d.x, d.y - r - tail);
    } else {
      ctx.arc(d.x, d.y, r, 0, TAU);
    }
    const dg = ctx.createRadialGradient(d.x - r * 0.3, d.y - r * 0.3, r * 0.1, d.x, d.y, r * 1.2);
    dg.addColorStop(0, "rgba(255,255,255,0.92)");
    dg.addColorStop(0.42, rgba(palette.accentBright, 0.9));
    dg.addColorStop(1, rgba(palette.accent, 0.85));
    ctx.fillStyle = dg;
    ctx.fill();
    ctx.restore();
  }
}

/**
 * 统一液态海浪水位进度原语：
 * 真实 1D 波动方程 + 焦散光柱 + 气泡 + 滴水溅花 + 右侧刻度尺 + 手指划水交互。
 */
export function GlassProgress({
  label,
  value,
  max,
  unit,
  step = 1,
  disabled = false,
  onStep
}: {
  label: string;
  value: number;
  max: number;
  unit: "%" | "集";
  step?: number;
  disabled?: boolean;
  onStep?: (nextValue: number) => Promise<void> | void;
}) {
  const safeMax = Math.max(1, max);
  const clamped = Math.max(0, Math.min(safeMax, value));
  const ratio = clamped / safeMax;
  const displaySuffix = unit === "%" ? "%" : max > 0 ? ` / ${max} 集` : " 集";

  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const heroNumRef = useRef<HTMLDivElement>(null);
  const oceanRef = useRef<OceanState | null>(null);
  const prevValueRef = useRef(clamped);
  const pointerRef = useRef<{ active: boolean; x: number; startX: number; startY: number; moved: boolean }>({
    active: false,
    x: 0,
    startX: 0,
    startY: 0,
    moved: false
  });

  // 同步外部进度变化到水箱物理状态
  useEffect(() => {
    const S = oceanRef.current;
    const prev = prevValueRef.current;
    prevValueRef.current = clamped;
    if (!S) return;

    const nextTarget = waterlineForRatio(clamped / safeMax);
    if (clamped > prev) {
      S.level.w = 7.2;
      S.level.z = 0.44;
      S.level.t = nextTarget;
      S.drops.push({ x: S.W * 0.5 + rnd(-24, 24), y: 8, vx: 0, vy: 0, r: 9.5, main: true, age: 0 });
    } else if (clamped < prev) {
      S.drain = 0.9;
      S.level.w = 5.8;
      S.level.z = 0.62;
      S.level.t = nextTarget;
      S.hop.v = 140;
    } else {
      S.level.t = nextTarget;
    }
  }, [clamped, safeMax]);

  // 60fps 波动方程循环 + 主题色实时同步
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId: number | null = null;
    let lastTime = performance.now();

    const syncSize = () => {
      const rect = container.getBoundingClientRect();
      const W = Math.max(200, Math.round(rect.width));
      const H = Math.max(120, Math.round(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const palette = readThemePalette(container);
      if (!oceanRef.current) {
        oceanRef.current = createOcean(W, H, prevValueRef.current / safeMax, palette);
      } else {
        oceanRef.current.W = W;
        oceanRef.current.H = H;
        oceanRef.current.palette = palette;
      }
      drawOcean(ctx, oceanRef.current);
    };

    syncSize();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(syncSize) : null;
    ro?.observe(container);
    const mo = new MutationObserver(() => {
      if (oceanRef.current) {
        oceanRef.current.palette = readThemePalette(container);
        drawOcean(ctx, oceanRef.current);
      }
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    if (!motionAllowed()) {
      return () => {
        ro?.disconnect();
        mo.disconnect();
      };
    }

    const tick = (now: number) => {
      const elapsed = (now - lastTime) / 1000;
      lastTime = now;
      const S = oceanRef.current;
      if (S) {
        advanceOcean(S, elapsed);
        drawOcean(ctx, S);
        if (heroNumRef.current) {
          const hop = S.hop.x;
          if (Math.abs(hop) > 0.15) {
            const sx = 1 + hop * 0.0018;
            const sy = 1 - hop * 0.0024;
            heroNumRef.current.style.transform = `translate3d(0, ${hop.toFixed(2)}px, 0) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
          } else if (heroNumRef.current.style.transform) {
            heroNumRef.current.style.transform = "";
          }
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      ro?.disconnect();
      mo.disconnect();
    };
  }, [safeMax]);

  function handleDelta(delta: number, dropX?: number) {
    if (!onStep || disabled) return;
    const next = Math.max(0, Math.min(safeMax, clamped + delta));
    if (next === clamped) {
      if (oceanRef.current) kick(oceanRef.current, dropX ?? oceanRef.current.W * 0.5, 420, 32);
      return;
    }
    feedback(next >= safeMax ? "success" : "tick", "action");
    if (delta > 0 && oceanRef.current && dropX !== undefined) {
      oceanRef.current.drops.push({ x: dropX, y: 8, vx: 0, vy: 0, r: 9.5, main: true, age: 0 });
    }
    void onStep(next);
  }

  // 右侧刻度标尺（与 Stringers 水箱右侧标尺呼应）
  const rulerTicks = unit === "%"
    ? [
        { label: "100%", pct: 1 },
        { label: "75%", pct: 0.75 },
        { label: "50%", pct: 0.5 },
        { label: "25%", pct: 0.25 }
      ]
    : [1, 0.75, 0.5, 0.25].map((pct) => ({
        label: String(Math.max(1, Math.round(safeMax * pct))),
        pct
      }));

  return (
    <div
      ref={containerRef}
      className="glass-panel glass-liquid-tank"
      data-complete={ratio >= 0.999 ? "true" : undefined}
      onPointerDown={(event) => {
        if ((event.target as HTMLElement).closest("button")) return;
        const rect = event.currentTarget.getBoundingClientRect();
        const x = event.clientX - rect.left;
        pointerRef.current = { active: true, x, startX: x, startY: event.clientY - rect.top, moved: false };
      }}
      onPointerMove={(event) => {
        const state = pointerRef.current;
        const S = oceanRef.current;
        if (!state.active || !S) return;
        const rect = event.currentTarget.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const dx = x - state.x;
        state.x = x;
        if (Math.abs(x - state.startX) + Math.abs(event.clientY - rect.top - state.startY) > 6) {
          state.moved = true;
          kick(S, x, clamp(Math.abs(dx) * 16, 40, 260), 30);
        }
      }}
      onPointerUp={(event) => {
        const state = pointerRef.current;
        if (!state.active) return;
        state.active = false;
        const rect = event.currentTarget.getBoundingClientRect();
        const x = event.clientX - rect.left;
        if (!state.moved && onStep && !disabled) {
          handleDelta(step, x);
        } else if (!state.moved && oceanRef.current) {
          kick(oceanRef.current, x, 540, 32);
        }
      }}
      onPointerCancel={() => {
        pointerRef.current.active = false;
      }}
      onPointerLeave={() => {
        pointerRef.current.active = false;
      }}
    >
      <canvas ref={canvasRef} className="glass-liquid-canvas" aria-hidden="true" />

      <progress
        className="glass-progress-native"
        aria-label={label}
        value={clamped}
        max={safeMax}
      />

      <div className="glass-liquid-header">
        <span className="glass-liquid-title">{label}</span>
        <span className="glass-liquid-readout glass-progress-value">
          <RollingCount value={clamped} />
          {displaySuffix}
        </span>
      </div>

      <div className="glass-liquid-center" ref={heroNumRef}>
        <strong className="glass-liquid-hero-num">
          <RollingCount value={clamped} />
          <span className="glass-liquid-hero-unit">{unit}</span>
        </strong>
      </div>

      <div className="glass-liquid-ruler" aria-hidden="true">
        {rulerTicks.map((tick) => (
          <div
            key={tick.label}
            className="glass-liquid-tick"
            style={{ top: `${(waterlineForRatio(tick.pct) * 100).toFixed(1)}%` }}
          >
            <span>{tick.label}</span>
            <i />
          </div>
        ))}
      </div>

      {onStep && (
        <div className="glass-liquid-controls" role="group" aria-label={`调整${label}`}>
          <button
            type="button"
            className="glass-liquid-pill-btn"
            aria-label={`减少${label}`}
            disabled={disabled || clamped <= 0}
            onClick={(event) => {
              event.stopPropagation();
              handleDelta(-step);
            }}
          >
            <Minus size={13} aria-hidden="true" />
            <span>{step}{unit}</span>
          </button>
          <button
            type="button"
            className="glass-liquid-pill-btn is-primary"
            aria-label={`增加${label}`}
            disabled={disabled || clamped >= safeMax}
            onClick={(event) => {
              event.stopPropagation();
              handleDelta(step);
            }}
          >
            <Plus size={13} aria-hidden="true" />
            <span>{step}{unit}</span>
          </button>
        </div>
      )}
    </div>
  );
}
