import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type RefObject,
} from "react";

type PillMetrics = {
  left: number;
  width: number;
  ready: boolean;
};

type UseGlidingPillOptions = {
  activeIndex: number;
  itemCount: number;
  onSelectIndex?: (index: number) => void;
  hapticOnSnap?: boolean;
};

type DragState = {
  pointerId: number;
  startX: number;
  isDragging: boolean;
  pillWidth: number;
  minLeft: number;
  maxLeft: number;
  itemLefts: number[];
  itemCenters: number[];
  tabStep: number;
  currentX: number;
  targetX: number;
  currentScaleX: number;
  currentScaleY: number;
  bloomBoost: number;
  lastSnappedIndex: number;
  pendingHaptic: boolean;
  lastFrameTime: number;
  rafId: number | null;
  suppressClick: boolean;
};

function triggerHapticDetent(durationMs = 25): boolean {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return false;
  try {
    return Boolean(navigator.vibrate(durationMs));
  } catch {
    // 忽略浏览器权限或不支持振动时的异常
    return false;
  }
}

/**
 * 60fps 液态玻璃滑动胶囊控制器：
 * - 通过 ResizeObserver 精确测量激活项并用 GPU translate3d 弹簧滑动；
 * - 左右拖动时依据与最近标签中心的距离连续平滑缩小，滑至新标签中心契合时平滑放大复原并触发轻震动反馈；
 * - 位移 <= 6px 时完全透传给原生点击事件。
 */
export function useGlidingPill<T extends HTMLElement>({
  activeIndex,
  itemCount,
  onSelectIndex,
  hapticOnSnap = true,
}: UseGlidingPillOptions): {
  containerRef: RefObject<T | null>;
  pillRef: RefObject<HTMLSpanElement | null>;
  pillStyle: CSSProperties;
  isReady: boolean;
  isGliding: boolean;
  isDragging: boolean;
  pointerHandlers: {
    onPointerDown: (event: PointerEvent<T>) => void;
    onPointerMove: (event: PointerEvent<T>) => void;
    onPointerUp: (event: PointerEvent<T>) => void;
    onPointerCancel: (event: PointerEvent<T>) => void;
    onClickCapture: (event: React.MouseEvent<T>) => void;
  };
} {
  const containerRef = useRef<T | null>(null);
  const pillRef = useRef<HTMLSpanElement | null>(null);
  const [metrics, setMetrics] = useState<PillMetrics>({ left: 0, width: 0, ready: false });
  const [isGliding, setIsGliding] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const prevIndexRef = useRef(activeIndex);
  const glideTimerRef = useRef<number | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const onSelectRef = useRef(onSelectIndex);
  onSelectRef.current = onSelectIndex;

  const measure = () => {
    const container = containerRef.current;
    if (!container) return;
    const buttons = Array.from(container.children).filter(
      (child): child is HTMLButtonElement => child instanceof HTMLButtonElement
    );
    const activeButton = buttons[activeIndex];
    if (!activeButton) {
      setMetrics((current) => (current.ready ? { left: 0, width: 0, ready: false } : current));
      return;
    }
    const left = activeButton.offsetLeft;
    const width = activeButton.offsetWidth;
    setMetrics((current) =>
      current.ready && current.left === left && current.width === width
        ? current
        : { left, width, ready: width > 0 }
    );
  };

  useLayoutEffect(() => {
    measure();
    if (prevIndexRef.current !== activeIndex) {
      prevIndexRef.current = activeIndex;
      if (!dragRef.current?.isDragging) {
        setIsGliding(true);
        if (glideTimerRef.current !== null) window.clearTimeout(glideTimerRef.current);
        glideTimerRef.current = window.setTimeout(() => {
          setIsGliding(false);
          glideTimerRef.current = null;
        }, 300);
      }
    }
  }, [activeIndex, itemCount]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => measure());
    observer.observe(container);
    Array.from(container.children).forEach((child) => {
      if (child instanceof HTMLButtonElement) observer.observe(child);
    });
    return () => observer.disconnect();
  }, [activeIndex, itemCount]);

  useEffect(() => {
    return () => {
      if (glideTimerRef.current !== null) window.clearTimeout(glideTimerRef.current);
      if (dragRef.current?.rafId != null) window.cancelAnimationFrame(dragRef.current.rafId);
    };
  }, []);

  function findNearestTab(centers: number[], pillCenter: number) {
    let nearest = 0;
    let nearestDist = Number.POSITIVE_INFINITY;
    centers.forEach((center, index) => {
      const dist = Math.abs(center - pillCenter);
      if (dist < nearestDist) {
        nearestDist = dist;
        nearest = index;
      }
    });
    return { nearest, nearestDist };
  }

  function applyPillTransform(x: number, scaleX: number, scaleY: number) {
    const pill = pillRef.current;
    if (!pill) return;
    pill.style.setProperty("--pill-x", `${x.toFixed(2)}px`);
    pill.style.setProperty("--pill-scale-x", scaleX.toFixed(4));
    pill.style.setProperty("--pill-scale-y", scaleY.toFixed(4));
  }

  function stepDragFrame(now: number) {
    const drag = dragRef.current;
    if (!drag || !drag.isDragging) return;
    const dt = Math.min(0.05, Math.max(0.004, (now - drag.lastFrameTime) / 1000));
    drag.lastFrameTime = now;

    // 帧率无关的平滑阻尼插值，保证 60Hz/120Hz 下手势与缩放连续流畅
    const posFactor = 1 - Math.exp(-26 * dt);
    const scaleFactor = 1 - Math.exp(-18 * dt);
    drag.currentX += (drag.targetX - drag.currentX) * posFactor;

    const pillCenter = drag.currentX + drag.pillWidth / 2;
    const { nearestDist } = findNearestTab(drag.itemCenters, pillCenter);

    // 归一化离最近标签中心的距离：0=正好契合在文字上，1=处于两个标签正中间
    const halfStep = Math.max(1, drag.tabStep * 0.48);
    const transit = Math.min(1, nearestDist / halfStep);
    const smoothTransit = 0.5 - 0.5 * Math.cos(transit * Math.PI);

    // 拖动离开标签中心时平滑缩小，靠近目标标签中心时平滑放大复原
    const targetScaleX = 1 - 0.22 * smoothTransit;
    const targetScaleY = 1 - 0.24 * smoothTransit;

    drag.bloomBoost *= Math.exp(-13 * dt);
    drag.currentScaleX += (targetScaleX - drag.currentScaleX) * scaleFactor;
    drag.currentScaleY += (targetScaleY - drag.currentScaleY) * scaleFactor;

    applyPillTransform(
      drag.currentX,
      drag.currentScaleX + drag.bloomBoost,
      drag.currentScaleY + drag.bloomBoost
    );

    drag.rafId = window.requestAnimationFrame(stepDragFrame);
  }

  function onPointerDown(event: PointerEvent<T>) {
    if (!onSelectIndex || event.button !== 0) return;
    const container = containerRef.current;
    if (!container) return;
    const buttons = Array.from(container.children).filter(
      (child): child is HTMLButtonElement => child instanceof HTMLButtonElement
    );
    const activeButton = buttons[activeIndex];
    if (!activeButton || buttons.length < 2) return;
    const first = buttons[0];
    const last = buttons[buttons.length - 1];
    const itemLefts = buttons.map((button) => button.offsetLeft);
    const itemCenters = buttons.map((button) => button.offsetLeft + button.offsetWidth / 2);
    const tabStep =
      itemCenters.length > 1
        ? (itemCenters[itemCenters.length - 1] - itemCenters[0]) / (itemCenters.length - 1)
        : activeButton.offsetWidth;
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      isDragging: false,
      pillWidth: activeButton.offsetWidth,
      minLeft: first.offsetLeft,
      maxLeft: last.offsetLeft + last.offsetWidth - activeButton.offsetWidth,
      itemLefts,
      itemCenters,
      tabStep: Math.max(1, tabStep),
      currentX: activeButton.offsetLeft,
      targetX: activeButton.offsetLeft,
      currentScaleX: 1,
      currentScaleY: 1,
      bloomBoost: 0,
      lastSnappedIndex: activeIndex,
      pendingHaptic: false,
      lastFrameTime: performance.now(),
      rafId: null,
      suppressClick: false,
    };
  }

  function onPointerMove(event: PointerEvent<T>) {
    const drag = dragRef.current;
    const container = containerRef.current;
    if (!drag || !container || drag.pointerId !== event.pointerId) return;
    const delta = event.clientX - drag.startX;
    if (!drag.isDragging) {
      if (Math.abs(delta) <= 6) return;
      drag.isDragging = true;
      drag.suppressClick = true;
      drag.lastFrameTime = performance.now();
      setIsDragging(true);
      try {
        container.setPointerCapture(event.pointerId);
      } catch {
        // 忽略合成事件不支持 pointer capture 的场景
      }
      drag.rafId = window.requestAnimationFrame(stepDragFrame);
    }
    const rect = container.getBoundingClientRect();
    const pointerLocalX = event.clientX - rect.left;
    const rawLeft = pointerLocalX - drag.pillWidth / 2;
    drag.targetX = Math.min(drag.maxLeft, Math.max(drag.minLeft, rawLeft));

    // 在原生 pointermove 手势事件中直接检测契合并触发震动，避免 Android Chrome 拦截 rAF 里的 vibrate
    const targetCenter = drag.targetX + drag.pillWidth / 2;
    const { nearest, nearestDist } = findNearestTab(drag.itemCenters, targetCenter);
    if (nearest !== drag.lastSnappedIndex && nearestDist <= drag.tabStep * 0.28) {
      drag.lastSnappedIndex = nearest;
      drag.bloomBoost = 0.05;
      if (hapticOnSnap) {
        const fired = triggerHapticDetent(25);
        drag.pendingHaptic = !fired;
      }
      onSelectRef.current?.(nearest);
    }
  }

  function endDrag(event: PointerEvent<T>) {
    const drag = dragRef.current;
    const container = containerRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (drag.rafId != null) {
      window.cancelAnimationFrame(drag.rafId);
      drag.rafId = null;
    }
    if (drag.isDragging) {
      if (container) {
        try {
          if (container.hasPointerCapture(event.pointerId)) {
            container.releasePointerCapture(event.pointerId);
          }
        } catch {
          // 忽略释放异常
        }
      }
      const pillCenter = drag.targetX + drag.pillWidth / 2;
      const { nearest } = findNearestTab(drag.itemCenters, pillCenter);
      if (nearest !== drag.lastSnappedIndex) {
        drag.lastSnappedIndex = nearest;
        if (hapticOnSnap) triggerHapticDetent(25);
        onSelectRef.current?.(nearest);
      } else if (drag.pendingHaptic && hapticOnSnap) {
        // 首次进入页面尚未完成一次抬手激活时，在 pointerup 补发一次触感反馈
        triggerHapticDetent(25);
      }
      drag.pendingHaptic = false;
      const targetLeft = drag.itemLefts[nearest] ?? metrics.left;
      setIsDragging(false);
      applyPillTransform(targetLeft, 1, 1);
    } else if (hapticOnSnap && event.type === "pointerup") {
      // 点击切换到另一个标签时也给出轻巧触感并尽早激活 Chrome 用户手势态
      const targetButton =
        event.target instanceof Element ? event.target.closest("button") : null;
      if (targetButton && container) {
        const buttons = Array.from(container.children).filter(
          (child): child is HTMLButtonElement => child instanceof HTMLButtonElement
        );
        const clickedIndex = buttons.indexOf(targetButton);
        if (clickedIndex >= 0 && clickedIndex !== activeIndex) {
          triggerHapticDetent(18);
        }
      }
    }
    const shouldSuppressClick = drag.suppressClick;
    dragRef.current = shouldSuppressClick
      ? { ...drag, pointerId: -1, isDragging: false }
      : null;
    if (shouldSuppressClick) {
      window.setTimeout(() => {
        if (dragRef.current?.pointerId === -1) dragRef.current = null;
      }, 60);
    }
  }

  function onClickCapture(event: React.MouseEvent<T>) {
    if (dragRef.current?.suppressClick && dragRef.current.pointerId === -1) {
      event.preventDefault();
      event.stopPropagation();
      dragRef.current = null;
    }
  }

  useLayoutEffect(() => {
    if (isDragging && dragRef.current?.isDragging) {
      const drag = dragRef.current;
      applyPillTransform(
        drag.currentX,
        drag.currentScaleX + drag.bloomBoost,
        drag.currentScaleY + drag.bloomBoost
      );
    }
  }, [isDragging, activeIndex]);

  const pillStyle = useMemo<CSSProperties>(() => {
    if (isDragging) {
      return {
        "--pill-w": `${metrics.width}px`,
      } as CSSProperties;
    }
    return {
      "--pill-x": `${metrics.left}px`,
      "--pill-w": `${metrics.width}px`,
      "--pill-scale-x": "1",
      "--pill-scale-y": "1",
    } as CSSProperties;
  }, [isDragging, metrics.left, metrics.width]);

  return {
    containerRef,
    pillRef,
    pillStyle,
    isReady: metrics.ready,
    isGliding,
    isDragging,
    pointerHandlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: endDrag,
      onPointerCancel: endDrag,
      onClickCapture,
    },
  };
}

export function GlassActivePill({
  pillRef,
  style,
  ready,
  gliding,
  dragging,
  variant = "dock",
}: {
  pillRef?: RefObject<HTMLSpanElement | null>;
  style: CSSProperties;
  ready: boolean;
  gliding: boolean;
  dragging: boolean;
  variant?: "dock" | "segment";
}) {
  return (
    <span
      ref={pillRef}
      className={`glass-active-pill glass-active-pill-${variant}`}
      style={style}
      data-ready={ready ? "true" : "false"}
      data-gliding={gliding ? "true" : "false"}
      data-dragging={dragging ? "true" : "false"}
      aria-hidden="true"
    />
  );
}
