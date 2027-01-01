import { animate } from "./effectCanvas";
import { sandMask } from "./sandMask";
import { impactLight, sandDuration, sandImpactMs, sandPosition } from "./sand";
import { feedback, motionAllowed, type Effect, type Scene } from "./feedback";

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
    ghost.querySelectorAll('img,video,audio,iframe,input,textarea,[role="alert"]').forEach((n) => n.remove());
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
    const dark = getComputedStyle(document.documentElement).colorScheme === "dark";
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
        for (let i = 0; i < grains.length * q; i++) {
          const g = grains[Math.floor(i / q)];
          if (dock && ms >= g.impact && ms < g.impact + 200)
            impactLight(ctx, g.target, surface(g.target), ms - g.impact, dark ? g.tint : "#fffefa");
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
