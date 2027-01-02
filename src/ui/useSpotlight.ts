import type { PointerEvent } from "react";
import { motionAllowed } from "./feedback";

/**
 * 轻量指针/触控追光辅助（借鉴 React Bits Spotlight Card）。
 * 直接写入元素 CSS 变量 --spot-x / --spot-y，不触发 React 重渲染。
 */
export function spotlightHandlers() {
  const update = (event: PointerEvent<HTMLElement>) => {
    if (!motionAllowed()) return;
    const node = event.currentTarget;
    const rect = node.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = ((event.clientX - rect.left) / rect.width) * 100;
    const y = ((event.clientY - rect.top) / rect.height) * 100;
    node.style.setProperty("--spot-x", `${Math.max(0, Math.min(100, x)).toFixed(1)}%`);
    node.style.setProperty("--spot-y", `${Math.max(0, Math.min(100, y)).toFixed(1)}%`);
    node.dataset.spotActive = "true";
  };

  const clear = (event: PointerEvent<HTMLElement>) => {
    delete event.currentTarget.dataset.spotActive;
  };

  return {
    onPointerMove: update,
    onPointerDown: update,
    onPointerUp: clear,
    onPointerCancel: clear,
    onPointerLeave: clear
  };
}
