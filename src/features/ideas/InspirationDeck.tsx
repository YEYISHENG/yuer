import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRef, useState, type ReactElement } from "react";
import { feedback, motionAllowed } from "../../ui/feedback";
import { RollingCount } from "../../ui/RollingCount";
import { useHorizontalDrag } from "../../ui/useHorizontalDrag";

export function InspirationDeck({ children }: { children: ReactElement[] }) {
  const [selected, select] = useState(0);
  const index = Math.min(selected, children.length - 1);
  const [offset, setOffset] = useState(0);
  const up = useRef<number | null>(null);
  const drag = useHorizontalDrag(
    ({ dx, width }) => {
      up.current = null;
      setOffset(Math.tanh(dx / width) * width * 0.45);
    },
    (result) => {
      setOffset(0);
      if (!result || Math.abs(result.dx) < Math.min(88, result.width * 0.28))
        return;
      // 手势和按钮共享操作入口，计划仍须在原弹窗中确认。
      result.element
        .querySelector<HTMLButtonElement>(
          result.dx > 0
            ? ".inspiration-accept-btn"
            : ".inspiration-dismiss-btn",
        )
        ?.click();
    },
  );
  function step(delta: number) {
    feedback("tick", "control");
    select((index + children.length + delta) % children.length);
  }
  if (!children.length) return null;
  const motion = motionAllowed();
  return (
    <div
      className="inspiration-deck"
      data-stacked={children.length > 1}
      data-motion={motion}
    >
      {children.length > 1 && (
        <div className="deck-controls">
          <button
            type="button"
            className="icon-button"
            aria-label="上一条灵感"
            onClick={() => step(-1)}
          >
            <ChevronLeft size={16} />
          </button>
          <small aria-live="polite">
            <RollingCount value={index + 1} /> / {children.length}
          </small>
          <button
            type="button"
            className="icon-button"
            aria-label="下一条灵感"
            onClick={() => step(1)}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      )}
      {children.map((child, i) => (
        <div
          key={child.key}
          hidden={i !== index}
          className="deck-face"
          {...drag}
          style={
            i === index && offset && motion
              ? {
                  transform: `translateX(${offset}px) rotate(${offset / 22}deg)`,
                  transition: "none",
                }
              : undefined
          }
          onTouchStart={(event) => {
            up.current = (event.target as Element).closest(
              "button,a,input,summary",
            )
              ? null
              : event.touches[0].clientY;
          }}
          onTouchEnd={(event) => {
            if (
              up.current !== null &&
              up.current - event.changedTouches[0].clientY > 65
            ) {
              const details = event.currentTarget.querySelector("details");
              if (details) details.open = true;
            }
            up.current = null;
          }}
        >
          {child}
          {i === index && Math.abs(offset) > 18 && (
            <b aria-hidden="true">{offset > 0 ? "接下" : "划掉"}</b>
          )}
        </div>
      ))}
    </div>
  );
}
