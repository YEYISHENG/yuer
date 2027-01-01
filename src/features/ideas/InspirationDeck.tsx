import { useRef, useState, type ReactElement, type PointerEvent } from "react";
import { feedback, motionAllowed } from "../../ui/feedback";
import { proposalLabels } from "../shared/presentation";
import type { TodayInspiration } from "../../domain";

type Cover = Pick<TodayInspiration, "id" | "title" | "kindHint">;

export function InspirationDeck({
  items,
  children,
  take,
}: {
  items: Cover[];
  children: ReactElement[];
  take: (index: number) => void;
}) {
  const [selected, select] = useState("");
  const index = Math.max(
    0,
    items.findIndex((item) => item.id === selected),
  );
  const origin = useRef<{ x: number; y: number; id: number } | null>(null);
  const [offset, move] = useState({ x: 0, y: 0 });
  const motion = motionAllowed();
  function choose(next: number) {
    feedback("tick", "control");
    select(items[(next + items.length) % items.length].id);
  }
  function reset() {
    origin.current = null;
    move({ x: 0, y: 0 });
  }
  function finish(event: PointerEvent<HTMLDivElement>) {
    const start = origin.current;
    if (!start || start.id !== event.pointerId) return;
    const x = event.clientX - start.x,
      y = event.clientY - start.y;
    reset();
    if (
      items.length > 1 &&
      Math.abs(x) > 38 &&
      Math.abs(x) > Math.abs(y) * 1.25
    )
      choose(index + (x < 0 ? 1 : -1));
    else if (y < -64 && -y > Math.abs(x) * 1.6) take(index);
  }
  if (!items.length) return null;
  return (
    <div
      className="inspiration-deck"
      data-motion={motion}
      onPointerDown={(event) => {
        if (!event.isPrimary) return reset();
        const target = event.target as Element;
        if (
          event.button ||
          target.closest("input,a,summary,dialog,[role=dialog],textarea")
        )
          return;
        if (
          target.closest(".deck-face button") ||
          !target.closest(".inspiration-gallery,.deck-face")
        )
          return;
        origin.current = {
          x: event.clientX,
          y: event.clientY,
          id: event.pointerId,
        };
      }}
      onPointerMove={(event) => {
        const start = origin.current;
        if (!start || event.pointerId !== start.id) return;
        const x = event.clientX - start.x,
          y = event.clientY - start.y;
        if (Math.max(Math.abs(x), Math.abs(y)) < 7) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        move(
          Math.abs(x) > Math.abs(y)
            ? { x: Math.tanh(x / 120) * 55, y: 0 }
            : { x: 0, y: Math.max(-60, Math.min(0, y * 0.6)) },
        );
      }}
      onPointerUp={finish}
      onPointerCancel={reset}
      onPointerLeave={(event) => {
        if (!event.currentTarget.hasPointerCapture(event.pointerId)) reset();
      }}
    >
      <div className="inspiration-gallery" aria-label="灵感画廊">
        {items.map(({ id, title, kindHint }, i) => {
          const next = (i - index + items.length) % items.length;
          const side = next > items.length / 2 ? next - items.length : next;
          const seed = Array.from(title).reduce(
            (total, c) => total + c.charCodeAt(0),
            0,
          );
          return (
            <button
              key={id}
              type="button"
              className="gallery-poster"
              aria-pressed={!side}
              aria-label={
                side === 1 ? "下一条灵感" : side === -1 ? "上一条灵感" : title
              }
              hidden={Math.abs(side) > 1}
              onClick={() => {
                if (side) choose(i);
              }}
              style={{
                transform: `translate(${side * 91 + (motion ? offset.x : 0)}%,${motion && !side ? offset.y : 0}px) scale(${side ? 0.84 : 1}) rotate(${side * 5}deg)`,
              }}
            >
              <svg viewBox="0 0 120 138" aria-hidden="true">
                <circle
                  cx={26 + (seed % 68)}
                  cy={74 + (seed % 12)}
                  r={13 + (seed % 7)}
                  fill="currentColor"
                  opacity=".72"
                />
                {[0, 1, 2, 3, 4, 5, 6].map((n) => (
                  <circle
                    key={n}
                    cx={(seed + 37 * n) % 116}
                    cy={57 + ((seed + n * n) % 24)}
                    r={(n % 2) + 0.45}
                    fill="currentColor"
                    opacity=".65"
                  />
                ))}
                {[0, 1, 2].map((layer) => (
                  <path
                    key={layer}
                    fill="currentColor"
                    opacity={0.14 + layer * 0.13}
                    d={
                      seed % 2
                        ? `M0 ${91 + layer * 13} Q${seed % 76} ${50 + layer * 36} 120 ${79 + ((seed + layer * 13) % 35)} V140 H0Z`
                        : `M0 ${107 + layer * 12} L${22 + (seed % 41)} ${76 + layer * 20} L74 ${100 + layer * 12} L102 ${82 + layer * 16} L120 ${90 + layer * 13} V140 H0Z`
                    }
                  />
                ))}
              </svg>
              <small>{proposalLabels[kindHint]}</small>
              <strong>{title}</strong>
            </button>
          );
        })}
      </div>
      <small className="gallery-hint" aria-live="polite">
        {index + 1} / {items.length} ·{" "}
        {offset.y < -38 ? "松手接下" : "上滑接下"}
      </small>
      {children.map((child, i) => (
        <div key={child.key} hidden={index !== i} className="deck-face">
          {child}
        </div>
      ))}
    </div>
  );
}
