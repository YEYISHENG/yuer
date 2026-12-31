import { sandMask } from "./sandMask";
import { sandDuration, sandImpactMs, sandPosition } from "./sand";
import { flushSync } from "react-dom";
import type { UiThemeId } from "../components/ThemeService";
import { feedback, motionAllowed, type Effect, type Scene } from "./feedback";

let release: (() => void) | undefined;
type Paint = (ctx: CanvasRenderingContext2D, t: number, dt: number, quality: number) => void;
function animate(name: string, duration: number, paint: Paint, ghost?: HTMLElement) {
  release?.();
  const layer = document.createElement("canvas");
  const ctx = layer.getContext("2d");
  if (!ctx) return;
  const ratio = Math.min(devicePixelRatio, 1.6);
  layer.width = Math.ceil(innerWidth * ratio);
  layer.height = Math.ceil(innerHeight * ratio);
  layer.dataset.effect = name;
  layer.ariaHidden = "true";
  layer.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:2147483646";
  if (name !== "sand") layer.style.viewTransitionName = "motif";
  ctx.scale(ratio, ratio);
  if (ghost) document.body.append(ghost);
  document.body.append(layer);
  let frame = 0,
    previous = performance.now(),
    quality = 1;
  const start = previous;
  function finish() {
    cancelAnimationFrame(frame);
    layer.remove();
    ghost?.remove();
    document.removeEventListener("visibilitychange", finish);
    window.removeEventListener("pagehide", finish);
    if (release === finish) release = undefined;
  }
  release = finish;
  document.addEventListener("visibilitychange", finish);
  window.addEventListener("pagehide", finish);
  const draw = (now: number) => {
    const t = (now - start) / duration,
      dt = Math.max(0, now - previous);
    previous = now;
    if (t >= 1 || document.hidden) {
      finish();
      return;
    }
    if (dt > 38) quality = Math.max(0.42, quality * 0.85);
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    paint(ctx, Math.max(0, t), Math.min(dt, 45) / 1000, quality);
    frame = requestAnimationFrame(draw);
  };
  draw(start);
  return finish;
}

// 在移除前记录位置。返回的清理函数只取消这一轮动画。
export function prepareSand(
  element: Element | null,
  effect: Effect = "sand",
  scene: Scene = "task",
  local = false
) {
  const box = element?.getBoundingClientRect();
  const following: [Element, number][] = [];
  if (element && !local && motionAllowed()) {
    let next = element.nextElementSibling;
    while (next && following.length < 12) {
      const top = next.getBoundingClientRect().top;
      if (top >= innerHeight) break;
      following.push([next, top]);
      next = next.nextElementSibling;
    }
  }
  const accent = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim();
  const ghost = element && box && !local && motionAllowed() ? (element.cloneNode(true) as HTMLElement) : undefined;
  const points = ghost && element && box ? sandMask(element, box) : [];
  if (ghost && box) {
    ghost.inert = true;
    ghost.ariaHidden = "true";
    ghost.removeAttribute("role");
    ghost.removeAttribute("aria-label");
    ghost.removeAttribute("id");
    ghost.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
    ghost.querySelectorAll('img,video,audio,iframe,[role="alert"]').forEach((n) => n.remove());
    Object.assign(ghost.style, {
      position: "fixed",
      left: box.left + "px",
      top: box.top + "px",
      width: box.width + "px",
      height: box.height + "px",
      margin: "0",
      pointerEvents: "none",
      zIndex: "2147483645",
      animation: "none",
      transform: "none",
      overflow: "hidden"
    });
  }
  return () => {
    const stopFeedback = feedback.start(effect, scene);
    if (!box || !box.width || !motionAllowed()) return stopFeedback;
    if (following.length)
      requestAnimationFrame(() => {
        for (const [sibling, top] of following) {
          if (!sibling.isConnected) continue;
          const dy = top - sibling.getBoundingClientRect().top;
          if (dy > 1)
            sibling.animate([{ translate: "0 " + dy + "px" }, { translate: "0 0" }], {
              duration: 360,
              delay: 120,
              fill: "backwards",
              easing: "cubic-bezier(.2,.8,.2,1)"
            });
        }
      });
    const dock = local ? undefined : document.querySelector("nav.view-tabs")?.getBoundingClientRect();
    const floor = dock?.top ?? (local ? box.bottom + 16 : innerHeight - 8);
    const duration = local ? 530 : sandDuration;
    const radius = dock ? Math.min(dock.height, dock.width) / 2 : 0;
    const left = dock?.left ?? 0,
      right = dock?.right ?? innerWidth;
    const surface = (x: number) => {
      const edge = Math.max(0, left + radius - x, x - right + radius);
      return floor + radius - Math.sqrt(Math.max(0, radius * radius - edge * edge));
    };
    const center = Math.min(right - radius, Math.max(left + radius, box.left + box.width / 2));
    const grains = Array.from(
      { length: points.length || (local ? 100 : 600) },
      (_, i) => {
        const point = points[i];
        const x = point?.x ?? box.left + Math.random() * box.width;
        const y = Math.min(floor - 4, point?.y ?? box.top + Math.random() * box.height);
        const depth = Math.max(0, (y - box.top) / box.height);
        const dx = local ? (Math.random() - 0.5) * 72 : (Math.random() - 0.5) * 194 + 30 * Math.sin(x * 0.14 + y * 0.1);
        const lift = local ? 0 : (0.66 - Math.random()) * 230;
        const target = Math.max(left + 2, Math.min(right - 2, x + dx));
        return {
          x,
          y,
          lift,
          target,
          impact: local ? 320 : sandImpactMs + Math.random() * 310,
          start: local ? depth * 148 : 45 + depth * 160 + Math.random() * 130 + 43 * Math.sin(x * 0.094 + y * 0.12),
          slide: target < center
            ? -Math.min(target - left, 6 + Math.random() * 32)
            : Math.min(right - target, 6 + Math.random() * 32),
          r: 0.35 + Math.random() * 0.68,
          source: point?.tint,
          tint: Math.random() < 0.35 ? accent : "#fffaf1",
          bounce: 0.105 + Math.random() * 0.16
        };
      }
    );
    const stopAnimation = animate(
      "sand",
      duration,
      (ctx, t, _, q) => {
        const ms = t * duration;
        if (ghost) {
          ghost.style.opacity = String(Math.max(0, 1 - ms / 400));
        }
        if (dock && ms > sandImpactMs) {
          const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
          glow.addColorStop(0, "#fffaf1");
          glow.addColorStop(0.45, accent);
          glow.addColorStop(1, "transparent");
          ctx.save();
          ctx.globalAlpha = 0.48 * Math.sin((Math.PI * (ms - sandImpactMs)) / (duration - sandImpactMs));
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.roundRect(left, floor, dock.width, dock.height, radius);
          ctx.clip();
          ctx.translate(center, floor);
          ctx.scale(105, 16);
          ctx.fillRect(-1, 0, 2, 1);
          ctx.restore();
        }
        for (let i = 0; i < grains.length * q; i++) {
          const g = grains[Math.floor(i / q)];
          if (ms < g.start && !g.source) continue;
          const { x, y, fall } = sandPosition(g, ms, surface, local);
          const r = g.r * (1 - 0.38 * fall);
          const resting = ms < g.start;
          ctx.fillStyle = resting && g.source ? g.source : g.tint;
          ctx.globalAlpha = resting ? 0.58 : Math.min(0.95, (1 - t) * 3.4);
          ctx.fillRect(x, y, resting ? 1 : r * 1.55, resting ? 1 : r * 1.55);
          if (!local && fall > 0.18 && ms < g.impact && q > 0.65) {
            ctx.globalAlpha = 0.16;
            ctx.fillRect(x, y - fall * 3, r, fall * 3);
          }
        }
        ctx.globalAlpha = 1;
      },
      ghost
    );
    return () => {
      stopAnimation?.();
      stopFeedback?.();
    };
  };
}

export function revealTheme(theme: UiThemeId, button: HTMLElement, apply: () => void) {
  if (!motionAllowed()) {
    apply();
    return;
  }
  const rect = button.getBoundingClientRect(),
    x = rect.left + rect.width / 2,
    y = rect.top + rect.height / 2;
  const root = document.documentElement;
  root.style.setProperty("--reveal-point", x + "px " + y + "px");
  function update() {
    flushSync(apply);
    const palette = getComputedStyle(root).getPropertyValue("--motif-colors").trim().split(/\s+/),
      dust = theme === "warm" || theme === "night";
    const pieces = Array.from({ length: dust ? 144 : 62 }, (_, i) => ({
      a: Math.random() * Math.PI * 2,
      spin: Math.random() * 8 - 4,
      size: (dust ? 1.8 : 12) * (0.4 + Math.random()),
      distance: Math.random() ** 0.7 * Math.hypot(innerWidth, innerHeight) * 0.66,
      shade: palette[i % 3]
    }));
    animate(theme, 1080, (ctx, t, _, q) => {
      const ease = 1 - (1 - t) ** 3,
        fade = Math.sin(t * Math.PI) ** 0.72;
      const radius = Math.max(1, ease * Math.max(innerWidth, innerHeight));
      const mist = ctx.createRadialGradient(x, y, 0, x, y, radius);
      mist.addColorStop(0, palette[1] + "55");
      mist.addColorStop(0.52, palette[0] + "66");
      mist.addColorStop(1, palette[0] + "00");
      ctx.globalAlpha = fade;
      ctx.fillStyle = mist;
      ctx.fillRect(0, 0, innerWidth, innerHeight);
      if (theme === "night") {
        for (const offset of [0, 0.12, 0.24]) {
          if (t < offset) continue;
          ctx.beginPath();
          ctx.ellipse(x, y, (t - offset) * innerWidth * 1.4, (t - offset) * innerHeight * 0.74, 0, 0, Math.PI * 2);
          ctx.strokeStyle = palette[1] + "99";
          ctx.lineWidth = 2 - t;
          ctx.stroke();
        }
      }
      for (let i = 0; i < pieces.length * q; i++) {
        const p = pieces[i],
          d = p.distance * ease;
        ctx.save();
        ctx.translate(
          x + Math.cos(p.a) * d + Math.sin(p.a + 6 * t) * t * 45,
          y + Math.sin(p.a) * d + (theme === "warm" ? -120 : 170) * t * t
        );
        ctx.rotate(p.a + p.spin * t);
        ctx.scale(p.size * Math.cos(p.a + t * 5), p.size);
        ctx.fillStyle = p.shade;
        ctx.globalAlpha = fade * (0.55 + 0.4 * Math.cos(p.a + t * 4));
        ctx.beginPath();
        if (dust) ctx.arc(0, 0, 1, 0, Math.PI * 2);
        else if (theme === "sage") {
          ctx.moveTo(0, -1.6);
          ctx.quadraticCurveTo(1.2, -0.1, 0, 1.6);
          ctx.quadraticCurveTo(-1.1, 0, 0, -1.6);
        } else {
          ctx.moveTo(0, 1.2);
          ctx.bezierCurveTo(-1.7, 0.15, -1.1, -1.45, 0, theme === "rose" ? -0.98 : -0.54);
          ctx.bezierCurveTo(1, -1.5, 1.7, 0.1, 0, 1.2);
        }
        if (!dust) {
          const silk = ctx.createLinearGradient(-1, -1, 1, 1);
          silk.addColorStop(0, palette[2]);
          silk.addColorStop(0.53, p.shade);
          silk.addColorStop(1, palette[0]);
          ctx.fillStyle = silk;
        }
        ctx.fill();
        ctx.restore();
      }
    });
  }
  if (!document.startViewTransition) {
    update();
    return;
  }
  const transition = document.startViewTransition(update);
  void transition.ready.catch(() => {});
}
