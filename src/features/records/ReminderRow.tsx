import { useRef, useState, type ReactNode } from "react";
import { Pencil } from "lucide-react";
import { useHorizontalDrag } from "../../ui/useHorizontalDrag";
import { motionAllowed } from "../../ui/feedback";

export function ReminderRow({
  children,
  disabled,
  edit,
  complete,
  defer,
  label,
}: {
  children: ReactNode;
  disabled: boolean;
  edit: (row: HTMLElement) => void;
  complete: (element: HTMLElement) => void;
  defer: () => void;
  label: string;
}) {
  const [offset, setOffset] = useState(0);
  const timer = useRef<number>(0);
  const stop = () => window.clearTimeout(timer.current);
  const drag = useHorizontalDrag(
    ({ dx }) => {
      stop();
      if (!disabled) setOffset(Math.max(-88, Math.min(88, dx * 0.7)));
    },
    (result) => {
      setOffset(0);
      if (
        !disabled &&
        result &&
        Math.abs(result.dx) > Math.min(96, result.width * 0.3)
      ) {
        if (result.dx > 0) complete(result.element);
        else defer();
      }
    },
  );
  return (
    <article
      className="home-v2-reminder-item swipe-reminder"
      {...drag}
      onPointerDown={(event) => {
        drag.onPointerDown(event);
        stop();
        if (
          !disabled &&
          event.isPrimary &&
          !(event.target as Element).closest("button")
        ) {
          const node = event.currentTarget;
          timer.current = window.setTimeout(() => {
            if (node.isConnected) {
              drag.onPointerCancel();
              edit(node);
            }
          }, 550);
        }
      }}
      onPointerUp={(e) => {
        stop();
        drag.onPointerUp(e);
      }}
      onPointerCancel={() => {
        stop();
        drag.onPointerCancel();
      }}
      onPointerLeave={stop}
      onContextMenu={(e) => e.preventDefault()}
    >
      {offset !== 0 && (
        <small
          className="swipe-hint"
          style={{ [offset > 0 ? "left" : "right"]: 0 }}
        >
          {offset > 0 ? label : "延后一天"}
        </small>
      )}
      <div
        className="reminder-row-body"
        style={{
          transform:
            offset && motionAllowed() ? `translateX(${offset}px)` : undefined,
        }}
      >
        {children}
        <button
          type="button"
          className="icon-button"
          aria-label="编辑提醒"
          disabled={disabled}
          onClick={(event) => edit(event.currentTarget.closest("article")!)}
        >
          <Pencil size={15} />
        </button>
      </div>
    </article>
  );
}
