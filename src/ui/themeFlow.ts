import { flushSync } from "react-dom";
import type { UiThemeId } from "../components/ThemeService";
import { motionAllowed } from "./feedback";
import { animate } from "./effectCanvas";

const tau = Math.PI * 2;
const profiles = {
  warm: { bend: 0.056, soft: 0.23, count: 0 },
  sage: { bend: 0.085, soft: 0.16, count: 3 },
  sakura: { bend: 0.065, soft: 0.21, count: 7 },
  rose: { bend: 0.115, soft: 0.18, count: 5 },
  night: { bend: 0.012, soft: 0.087, count: 0 },
} satisfies Record<UiThemeId, { bend: number; soft: number; count: number }>;

function smooth(v: number) {
  const t = Math.max(0, Math.min(v, 1));
  return t * t * (3 - 2 * t);
}

// 同一次采样生成换色遮罩与透明光带，避免两个波前错位。
function textures(theme: UiThemeId, palette: string[]) {
  const { bend, soft } = profiles[theme];
  const size = 256;
  const mask = document.createElement("canvas"),
    mist = document.createElement("canvas");
  mask.width = mask.height = mist.width = mist.height = size;
  const m = mask.getContext("2d"),
    f = mist.getContext("2d");
  if (!m || !f) return;
  const a = m.createImageData(size, size),
    b = f.createImageData(size, size);
  const colors = palette.map((c) =>
    [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)),
  );
  for (let i = 0; i < size * size; i++) {
    const x = ((i % size) + 0.5) / size - 0.5,
      y = (Math.floor(i / size) + 0.5) / size - 0.5;
    const angle = Math.atan2(y, x);
    const radius =
      0.33 +
      bend *
        (0.38 * Math.sin(3 * angle) +
          0.24 * Math.sin(5 * angle + 1) +
          0.13 * Math.sin(9 * angle + 3));
    const d = Math.sqrt(x * x + y * y) - radius;
    a.data[4 * i + 3] = 255 * smooth(0.5 - d / soft);
    const wave = Math.sin(
      8 * angle + 21 * d + 1.6 * Math.sin(3 * angle + 33 * d),
    );
    const light =
      theme === "night"
        ? Math.exp(-14500 * d * d)
        : Math.exp(-950 * (d + 0.019 * wave) ** 2);
    const glow =
      Math.exp(-2.8 * (d / soft) ** 2) * smooth((0.49 - radius - d) * 18);
    const shade = 0.5 + 0.48 * Math.sin(angle * 5 + wave + 26 * d);
    for (let j = 0; j < 3; j++) {
      const tone = colors[0][j] * (1 - shade) + colors[1][j] * shade;
      b.data[4 * i + j] = tone + (colors[2][j] - tone) * light * 0.85;
    }
    b.data[4 * i + 3] = 255 * (0.34 * light + glow * (0.34 + 0.12 * wave));
  }
  m.putImageData(a, 0, 0);
  f.putImageData(b, 0, 0);
  return { mask: mask.toDataURL(), mist };
}

function botanical(
  ctx: CanvasRenderingContext2D,
  theme: UiThemeId,
  palette: string[],
  t: number,
  x: number,
  y: number,
) {
  const count = profiles[theme].count;
  for (let i = 0; i < count; i++) {
    const p = Math.max(0, Math.min(1, (t - 0.085 - i * 0.023) / 0.74));
    if (!p || p === 1) continue;
    const ease = 1 - (1 - p) ** 3;
    const leaf = theme === "sage",
      pink = theme === "sakura";
    const size =
      (pink ? 8 : leaf ? 17 : 13) * (i === 2 ? 1.44 : 0.85) * smooth(p * 5);
    const u =
      x +
      ((0.12 + ((i * 0.37) % 0.8)) * innerWidth - x) * ease +
      32 * Math.sin(p * 6 + i) * p;
    const v =
      y +
      ((0.12 + 0.42 * ((i * 0.63) % 1)) * innerHeight - y) * ease +
      innerHeight * (pink ? 0.42 : 0.28) * p * p;
    ctx.save();
    ctx.translate(u, v);
    ctx.rotate(i + 2.8 * p + 0.5 * Math.sin(6 * p));
    ctx.scale(size * (0.2 + 0.8 * Math.abs(Math.cos(i + p * 5))), size);
    ctx.globalAlpha = smooth(p * 4) * smooth((1 - p) * 2.4) * 0.88;
    const silk = ctx.createLinearGradient(-0.9, -0.8, 0.85, 0.7);
    silk.addColorStop(0, palette[2]);
    silk.addColorStop(0.45, palette[1]);
    silk.addColorStop(1, palette[0]);
    ctx.fillStyle = silk;
    ctx.beginPath();
    if (leaf) {
      ctx.moveTo(-0.14, 1.25);
      ctx.quadraticCurveTo(-1.2, 0, 0.34, -1.4);
      ctx.quadraticCurveTo(1.1, 0, -0.14, 1.25);
    } else {
      ctx.moveTo(0.14, 1.05);
      ctx.bezierCurveTo(-1.25, 0.16, -1, -1.3, 0, pink ? -0.58 : -0.91);
      ctx.bezierCurveTo(0.95, -1.32, 1, 0.35, 0.14, 1.05);
    }
    ctx.fill();
    ctx.restore();
  }
}

let cancel: (() => void) | undefined;
export function revealTheme(
  theme: UiThemeId,
  button: HTMLElement,
  apply: () => void,
) {
  cancel?.();
  if (!motionAllowed()) {
    apply();
    return;
  }
  const sample = button.querySelector(".theme-miniature") ?? button;
  const box = sample.getBoundingClientRect();
  const x = box.left + box.width / 2,
    y = box.top + box.height / 2;
  const root = document.documentElement;
  const palette = getComputedStyle(sample)
    .getPropertyValue("--motif-colors")
    .trim()
    .split(/\s+/);
  const maps = textures(theme, palette);
  if (!maps) {
    apply();
    return;
  }
  const { mask, mist } = maps;
  const reach = Math.hypot(
    Math.max(x, innerWidth - x),
    Math.max(y, innerHeight - y),
  );
  const size = reach * (theme === "night" ? 3.85 : 5.1);
  let transition: ViewTransition | undefined;
  let stop: (() => void) | undefined;
  function cleanup() {
    if (cancel !== cleanup) return;
    cancel = undefined;
    const finish = stop;
    stop = undefined;
    finish?.();
    transition?.skipTransition();
    for (const key of ["mask", "size", "origin"])
      root.style.removeProperty("--theme-" + key);
    window.removeEventListener("pagehide", cleanup);
    document.removeEventListener("visibilitychange", cleanup);
  }
  cancel = cleanup;
  window.addEventListener("pagehide", cleanup);
  document.addEventListener("visibilitychange", cleanup);
  function update() {
    flushSync(apply);
    if (cancel !== cleanup) return;
    root.style.setProperty("--theme-mask", `url("${mask}")`);
    root.style.setProperty("--theme-size", size + "px");
    root.style.setProperty(
      "--theme-origin",
      `calc(50% + ${x - innerWidth / 2}px) calc(50% + ${y - innerHeight / 2}px)`,
    );
    const dock = document
      .querySelector("nav.view-tabs")
      ?.getBoundingClientRect();
    const accent = getComputedStyle(root).getPropertyValue("--accent");
    const duration = 1800;
    stop = animate(
      theme,
      duration,
      (ctx, t, _, quality) => {
        // 读取浏览器的插值结果，光带始终贴合实际遮罩。
        const width = transition
          ? parseFloat(
              getComputedStyle(root, "::view-transition-new(root)").maskSize,
            )
          : size * smooth((t - 0.045) / 0.66);
        const fade = smooth(t * 6) * smooth((0.74 - t) * 4);
        if (width > 0 && fade) {
          ctx.globalAlpha = fade;
          ctx.drawImage(mist, x - width / 2, y - width / 2, width, width);
          if (theme === "night") {
            for (let i = 1; i <= 2; i++) {
              ctx.beginPath();
              ctx.arc(x, y, width * (0.33 - i * 0.034), 0, tau);
              ctx.strokeStyle = palette[1];
              ctx.lineWidth = 2.5 - i * 0.6;
              ctx.globalAlpha = (fade * 0.26) / i;
              ctx.stroke();
            }
          }
        }
        const flash = smooth(t * 18) * smooth((0.23 - t) * 6);
        ctx.globalAlpha = flash;
        ctx.strokeStyle = palette[2];
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(x, y, 9 + 105 * t, 0, tau);
        ctx.stroke();
        const light = ctx.createRadialGradient(x, y, 0, x, y, 56);
        light.addColorStop(0, palette[2]);
        light.addColorStop(1, palette[1] + "00");
        ctx.fillStyle = light;
        ctx.fillRect(x - 56, y - 56, 112, 112);
        if (theme === "warm" && t < 0.83) {
          const cx = innerWidth * (1.6 * t - 0.18);
          const sun = ctx.createLinearGradient(cx - 180, 0, cx + 180, 110);
          sun.addColorStop(0, palette[0] + "00");
          sun.addColorStop(0.5, palette[1]);
          sun.addColorStop(1, palette[2] + "00");
          ctx.fillStyle = sun;
          ctx.globalAlpha = 0.38 * Math.sin((Math.PI * t) / 0.83);
          ctx.fillRect(0, 0, innerWidth, innerHeight);
        }
        botanical(ctx, theme, palette, t, x, y);
        const dust = theme === "warm",
          night = theme === "night";
        ctx.fillStyle = night ? accent : palette[2];
        for (let i = 0; i < (dust ? 66 : night ? 42 : 18) * quality; i++) {
          const p = (t - 0.06 - (i % 11) * 0.025) / 0.68;
          if (p <= 0 || p >= 1) continue;
          const angle = i * 2.4,
            r = (1 - (1 - p) ** 3) * reach * (0.17 + 0.71 * ((i * 0.618) % 1));
          ctx.globalAlpha =
            Math.sin(p * Math.PI) ** 2 * (0.44 + 0.3 * Math.sin(i + 12 * p));
          ctx.beginPath();
          ctx.arc(
            x + Math.cos(angle) * r,
            y + Math.sin(angle) * r - (dust ? 170 : 49) * p,
            0.85 + 0.55 * Math.cos(i),
            0,
            tau,
          );
          ctx.fill();
        }
        if (dock && t > 0.42) {
          const p = smooth((t - 0.42) / 0.56),
            cx = dock.left + (1.6 * p - 0.3) * dock.width;
          const shine = ctx.createRadialGradient(
            cx,
            dock.top,
            0,
            cx,
            dock.top,
            dock.width * 0.3,
          );
          shine.addColorStop(0, palette[2]);
          shine.addColorStop(1, palette[1] + "00");
          ctx.globalAlpha = Math.sin(p * Math.PI) * 0.8;
          ctx.beginPath();
          ctx.roundRect(
            dock.left,
            dock.top,
            dock.width,
            dock.height,
            dock.height / 2,
          );
          ctx.strokeStyle = shine;
          ctx.lineWidth = 1.6;
          ctx.stroke();
          ctx.globalAlpha *= 0.24;
          ctx.fillStyle = shine;
          ctx.fill();
        }
      },
      undefined,
      () => {
        stop = undefined;
        cleanup();
      },
    );
  }
  if (
    !document.startViewTransition ||
    !CSS.supports("mask-image", "linear-gradient(black, transparent)")
  ) {
    update();
    return;
  }
  transition = document.startViewTransition(update);
  void transition.ready.catch(() => {
    transition = undefined;
  });
}
