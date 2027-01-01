import { useRef, type PointerEvent } from "react";

type Drag = {
  clientX: number;
  dx: number;
  width: number;
  velocity: number;
  element: HTMLElement;
};

// 仅在水平意图明确后捕获指针。纵向滚动和双指缩放交给浏览器。
export function useHorizontalDrag(
  move: (drag: Drag) => void,
  finish: (drag: Drag | null) => void,
  ignore = "button,input,a,textarea,select,summary",
) {
  const start = useRef<
    | { id: number; x: number; y: number; time: number; active: boolean }
    | undefined
  >(undefined);
  function cancel() {
    if (start.current?.active) finish(null);
    start.current = undefined;
  }
  function read(event: PointerEvent<HTMLElement>): Drag | null {
    const point = start.current;
    if (!point || point.id !== event.pointerId) return null;
    const dx = event.clientX - point.x;
    const dy = event.clientY - point.y;
    const element = event.currentTarget;
    if (!point.active) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 7) return null;
      if (Math.abs(dx) <= Math.abs(dy) * 1.2) {
        cancel();
        return null;
      }
      point.active = true;
      if (event.type === "pointermove")
        element.setPointerCapture(event.pointerId);
    }
    return {
      clientX: event.clientX,
      dx,
      width: element.clientWidth,
      velocity: dx / Math.max(1, event.timeStamp - point.time),
      element,
    };
  }
  return {
    onPointerDown(event: PointerEvent<HTMLElement>) {
      cancel();
      if (
        !event.isPrimary ||
        event.button !== 0 ||
        (event.target as Element).closest(ignore)
      )
        return;
      start.current = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        time: event.timeStamp,
        active: false,
      };
    },
    onPointerMove(event: PointerEvent<HTMLElement>) {
      const drag = read(event);
      if (drag) move(drag);
    },
    onPointerUp(event: PointerEvent<HTMLElement>) {
      const drag = read(event);
      start.current = undefined;
      if (drag) finish(drag);
    },
    onLostPointerCapture(event: PointerEvent<HTMLElement>) {
      if (event.target === event.currentTarget) cancel();
    },
    onPointerCancel: cancel,
  };
}
