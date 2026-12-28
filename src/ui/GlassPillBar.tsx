import {
  useEffect,
  useLayoutEffect,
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
};

type DragState = {
  pointerId: number;
  startX: number;
  isDragging: boolean;
  pillLeft: number;
  pillWidth: number;
  minLeft: number;
  maxLeft: number;
  itemCenters: number[];
  lastSelectedIndex: number;
  suppressClick: boolean;
};

/**
 * 60fps 液态玻璃滑动胶囊控制器：
 * - 通过 ResizeObserver 精确测量当前激活项位置，GPU translate3d 弹簧滑动；
 * - 切换时短暂触发液态拉伸微动效；
 * - 支持横向按住拖动切换（位移 <= 8px 时完全透传给原生点击事件）。
 */
export function useGlidingPill<T extends HTMLElement>({
  activeIndex,
  itemCount,
  onSelectIndex,
}: UseGlidingPillOptions): {
  containerRef: RefObject<T | null>;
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
  const [metrics, setMetrics] = useState<PillMetrics>({ left: 0, width: 0, ready: false });
  const [isGliding, setIsGliding] = useState(false);
  const [dragLeft, setDragLeft] = useState<number | null>(null);
  const prevIndexRef = useRef(activeIndex);
  const glideTimerRef = useRef<number | null>(null);
  const dragRef = useRef<DragState | null>(null);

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
        }, 280);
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
    };
  }, []);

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
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      isDragging: false,
      pillLeft: activeButton.offsetLeft,
      pillWidth: activeButton.offsetWidth,
      minLeft: first.offsetLeft,
      maxLeft: last.offsetLeft + last.offsetWidth - activeButton.offsetWidth,
      itemCenters: buttons.map((button) => button.offsetLeft + button.offsetWidth / 2),
      lastSelectedIndex: activeIndex,
      suppressClick: false,
    };
  }

  function onPointerMove(event: PointerEvent<T>) {
    const drag = dragRef.current;
    const container = containerRef.current;
    if (!drag || !container || drag.pointerId !== event.pointerId) return;
    const delta = event.clientX - drag.startX;
    if (!drag.isDragging) {
      if (Math.abs(delta) <= 8) return;
      drag.isDragging = true;
      drag.suppressClick = true;
      try {
        container.setPointerCapture(event.pointerId);
      } catch {
        // 忽略合成事件不支持 pointer capture 的场景
      }
    }
    const rect = container.getBoundingClientRect();
    const pointerLocalX = event.clientX - rect.left;
    const rawLeft = pointerLocalX - drag.pillWidth / 2;
    const clampedLeft = Math.min(drag.maxLeft, Math.max(drag.minLeft, rawLeft));
    setDragLeft(clampedLeft);

    const pillCenter = clampedLeft + drag.pillWidth / 2;
    let nearest = drag.lastSelectedIndex;
    let nearestDist = Number.POSITIVE_INFINITY;
    drag.itemCenters.forEach((center, index) => {
      const dist = Math.abs(center - pillCenter);
      if (dist < nearestDist) {
        nearestDist = dist;
        nearest = index;
      }
    });
    if (nearest !== drag.lastSelectedIndex) {
      drag.lastSelectedIndex = nearest;
      onSelectIndex?.(nearest);
    }
  }

  function endDrag(event: PointerEvent<T>) {
    const drag = dragRef.current;
    const container = containerRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (drag.isDragging && container) {
      try {
        if (container.hasPointerCapture(event.pointerId)) {
          container.releasePointerCapture(event.pointerId);
        }
      } catch {
        // 忽略释放异常
      }
    }
    const shouldSuppressClick = drag.suppressClick;
    dragRef.current = shouldSuppressClick
      ? { ...drag, pointerId: -1, isDragging: false }
      : null;
    setDragLeft(null);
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

  const effectiveLeft = dragLeft ?? metrics.left;
  const pillStyle = {
    "--pill-x": `${effectiveLeft}px`,
    "--pill-w": `${metrics.width}px`,
  } as CSSProperties;

  return {
    containerRef,
    pillStyle,
    isReady: metrics.ready,
    isGliding,
    isDragging: dragLeft !== null,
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
  style,
  ready,
  gliding,
  dragging,
  variant = "dock",
}: {
  style: CSSProperties;
  ready: boolean;
  gliding: boolean;
  dragging: boolean;
  variant?: "dock" | "segment";
}) {
  return (
    <span
      className={`glass-active-pill glass-active-pill-${variant}`}
      style={style}
      data-ready={ready ? "true" : "false"}
      data-gliding={gliding ? "true" : "false"}
      data-dragging={dragging ? "true" : "false"}
      aria-hidden="true"
    />
  );
}
