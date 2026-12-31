import { GlassActivePill, useGlidingPill } from "./GlassPillBar";
import { useState, type ReactNode } from "react";

export function useBatch(total: number, scope = "", initial = 12, step = initial) {
  const [page, setPage] = useState({ scope, limit: initial });
  if (page.scope !== scope) setPage({ scope, limit: initial });
  const limit = page.scope === scope ? page.limit : initial;
  const more = total > limit ? (
    <button type="button" className="ghost-button collection-more" onClick={() => setPage({ scope, limit: limit + step })}>
      加载更多 · 剩余 {total - limit} 条
    </button>
  ) : null;
  return { limit, more };
}

export function Collection<T>({ items, scope, initial, step, children }: {
  items: readonly T[]; scope?: string; initial?: number; step?: number;
  children: (item: T, index: number) => ReactNode;
}) {
  const { limit, more } = useBatch(items.length, scope, initial, step);
  return <>{items.slice(0, limit).map(children)}{more}</>;
}

export function FilterRow<T extends string>({ label, options, value, change, disabled }: {
  disabled?: boolean; label: string; options: Record<T, string>; value: T; change: (value: T) => void;
}) {
  const keys = Object.keys(options) as T[];
  const pill = useGlidingPill<HTMLDivElement>({
    activeIndex: keys.indexOf(value), itemCount: keys.length,
    onSelectIndex: disabled ? undefined : index => change(keys[index])
  });
  return <div role="group" aria-label={label} className="collection-filter glass-segment-track glass-pill-bar"
    ref={pill.containerRef} {...pill.pointerHandlers}>
    <GlassActivePill pillRef={pill.pillRef} style={pill.pillStyle} ready={pill.isReady}
      gliding={pill.isGliding} dragging={pill.isDragging} variant="segment" />
    {keys.map(key => <button type="button" disabled={disabled} key={key} aria-pressed={value === key}
      onClick={() => change(key)}>{options[key]}</button>)}
  </div>;
}
