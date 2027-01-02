import { useRef, useState, type CSSProperties, type ReactElement, type PointerEvent } from "react";
import { feedback, motionAllowed } from "../../ui/feedback";
import { filterVisibleTags, proposalLabels } from "../shared/presentation";
import type { TodayInspiration } from "../../domain";

type Cover = Pick<TodayInspiration, "id" | "title" | "kindHint"> & {
  plan?: { private?: boolean; minutes?: number };
  place?: { name: string };
  travelMinutes?: number;
  tags?: string[];
  source?: "localRule" | "ai" | "aiFallback";
};

function posterMeta(item: Cover): { left: string; right?: string } {
  if (item.plan) {
    return {
      left: item.plan.private ? "私密计划" : "计划推进",
      right: item.plan.minutes ? `约 ${item.plan.minutes} 分钟` : undefined
    };
  }
  const tag = item.tags ? filterVisibleTags(item.tags)[0] : undefined;
  const left = item.place?.name || tag || (item.source === "ai" ? "AI 建议" : "周末灵感");
  const right = item.travelMinutes
    ? `约 ${item.travelMinutes} 分钟`
    : item.source === "ai" && left !== "AI 建议"
      ? "AI 建议"
      : "候选";
  return { left, right };
}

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
  const readyToTake = offset.y < -38;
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
            ? { x: Math.tanh(x / 120) * 52, y: 0 }
            : { x: 0, y: Math.max(-64, Math.min(0, y * 0.62)) },
        );
      }}
      onPointerUp={finish}
      onPointerCancel={reset}
      onPointerLeave={(event) => {
        if (!event.currentTarget.hasPointerCapture(event.pointerId)) reset();
      }}
    >
      <div className="inspiration-gallery" aria-label="灵感画廊">
        {items.map((item, i) => {
          const { id, title, kindHint } = item;
          const next = (i - index + items.length) % items.length;
          const side = next > items.length / 2 ? next - items.length : next;
          const meta = posterMeta(item);
          const dragX = motion ? offset.x : 0;
          const dragY = motion && !side ? offset.y : 0;
          const cardStyle = {
            "--deck-side": side,
            "--deck-abs": Math.abs(side),
            "--deck-drag-x": `${dragX.toFixed(1)}px`,
            "--deck-drag-y": `${dragY.toFixed(1)}px`,
          } as CSSProperties;
          return (
            <button
              key={id}
              type="button"
              className="gallery-poster"
              data-kind={kindHint}
              data-side={side}
              data-lifting={readyToTake && !side ? "true" : undefined}
              aria-pressed={!side}
              aria-label={
                side === 1 ? "下一条灵感" : side === -1 ? "上一条灵感" : title
              }
              hidden={Math.abs(side) > 1}
              onClick={() => {
                if (side) choose(i);
              }}
              style={cardStyle}
            >
              <span className="gallery-poster-top">
                <span className="gallery-poster-kind">{proposalLabels[kindHint]}</span>
                <span className="gallery-poster-index">{String(i + 1).padStart(2, "0")}</span>
              </span>
              <strong className="gallery-poster-title">{title}</strong>
              <span className="gallery-poster-foot">
                <span>{meta.left}</span>
                {meta.right ? <span>{meta.right}</span> : null}
              </span>
            </button>
          );
        })}
      </div>
      <div className="gallery-hint" aria-live="polite">
        {items.length > 1 && (
          <span className="gallery-dots" aria-hidden="true">
            {items.map((item, i) => (
              <span key={item.id} className={i === index ? "is-active" : undefined} />
            ))}
          </span>
        )}
        <small>{readyToTake ? "松手接下" : "上滑卡片接下"}</small>
      </div>
      {children.map((child, i) => (
        <div key={child.key} hidden={index !== i} className="deck-face">
          {child}
        </div>
      ))}
    </div>
  );
}
