import { Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { maxTenths, minTenths } from "../../shared/rating";
import { feedback } from "./feedback";
import { spotlightHandlers } from "./useSpotlight";
import { Wheel, WheelPicker } from "./Wheel";
import { moveScore } from "./wheelValues";
import "./glassPrimitives.css";

const STAR_PATH =
  "M12 2.45l2.74 5.55 6.13.89-4.43 4.32 1.05 6.1L12 16.43l-5.49 2.88 1.05-6.1-4.43-4.32 6.13-.89L12 2.45z";

export function StarGlyph({ size = 14, filled = true, className }: { size?: number; filled?: boolean; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={filled ? 1.2 : 1.7}
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d={STAR_PATH} />
    </svg>
  );
}

/**
 * 精确到 0.1 分的矢量微光五星组件，替代原生 Unicode ★。
 */
export function GlassStars({
  score,
  size = 14,
  popNonce = 0
}: {
  score: number;
  size?: number;
  popNonce?: number;
}) {
  const clamped = Math.max(0, Math.min(5, Number.isFinite(score) ? score : 0));
  const [popping, setPopping] = useState(false);

  useEffect(() => {
    if (!popNonce) return;
    setPopping(true);
    const timer = window.setTimeout(() => setPopping(false), 620);
    return () => window.clearTimeout(timer);
  }, [popNonce]);

  return (
    <span
      className="glass-stars"
      data-pop={popping ? "true" : undefined}
      style={{ ["--star-size" as string]: `${size}px` }}
      aria-hidden="true"
    >
      {[0, 1, 2, 3, 4].map((index) => {
        const fillRatio = Math.max(0, Math.min(1, clamped - index));
        return (
          <span
            key={index}
            className="glass-star-slot"
            style={{ ["--star-i" as string]: index }}
          >
            <span className="glass-star-base">
              <StarGlyph size={size} filled={false} />
            </span>
            {fillRatio > 0 && (
              <span className="glass-star-fill" style={{ width: `${(fillRatio * 100).toFixed(1)}%` }}>
                <StarGlyph size={size} filled />
              </span>
            )}
          </span>
        );
      })}
    </span>
  );
}

export function GlassScorePill({
  who,
  score,
  unit
}: {
  who?: string;
  score: number;
  unit?: string;
}) {
  return (
    <span className="glass-score-pill">
      {who ? <span className="glass-score-pill-who">{who}</span> : null}
      <StarGlyph size={11} filled className="glass-score-pill-star" />
      <span className="glass-score-pill-val">
        {Number.isInteger(score) ? score.toFixed(1) : score.toFixed(1)}
        {unit ? ` ${unit}` : ""}
      </span>
    </span>
  );
}

export type DualRatingParticipant = {
  label: string;
  score?: number;
  editable?: boolean;
  onRate?: (score: number | undefined) => Promise<void> | void;
};

/**
 * 一体化双人磨砂评分合卡：支持原地点击唤起悬浮评分滚轮、微弹跳反馈与高分共鸣星芒。
 */
export function GlassDualRatingCard({
  items,
  unit = "星",
  emptyText = "未评",
  disabled = false
}: {
  items: readonly DualRatingParticipant[];
  unit?: "分" | "星";
  emptyText?: string;
  disabled?: boolean;
}) {
  const [draft, setDraft] = useState<{ index: number; value: number; hasExisting: boolean } | null>(null);
  const [popCounts, setPopCounts] = useState<Record<number, number>>({});
  const previousScores = useRef<Array<number | undefined>>(items.map((item) => item.score));

  useEffect(() => {
    items.forEach((item, index) => {
      const prev = previousScores.current[index];
      if (item.score !== undefined && item.score !== prev && prev !== undefined) {
        setPopCounts((current) => ({ ...current, [index]: (current[index] ?? 0) + 1 }));
      }
    });
    previousScores.current = items.map((item) => item.score);
  }, [items]);

  const ratedScores = items.flatMap((item) => (item.score !== undefined ? [item.score] : []));
  const isResonant =
    items.length === 2 &&
    ratedScores.length === 2 &&
    ((ratedScores[0] >= 4.5 && ratedScores[1] >= 4.5) ||
      (ratedScores[0] >= 4 && ratedScores[1] >= 4 && Math.abs(ratedScores[0] - ratedScores[1]) <= 0.3));

  const editingItem = draft !== null ? items[draft.index] : undefined;

  async function commitRating(nextScore: number | undefined) {
    if (!editingItem?.onRate || draft === null) return;
    const targetIndex = draft.index;
    setDraft(null);
    await editingItem.onRate(nextScore);
    if (nextScore !== undefined) {
      feedback("confirm", "action");
      setPopCounts((current) => ({ ...current, [targetIndex]: (current[targetIndex] ?? 0) + 1 }));
    }
  }

  return (
    <>
      <div
        className={`glass-dual-rating glass-spotlight${items.length === 1 ? " is-single" : ""}`}
        data-resonant={isResonant ? "true" : undefined}
        {...spotlightHandlers()}
      >
        {items.map((item, index) => {
          const interactive = Boolean(item.editable && item.onRate && !disabled);
          const body = (
            <>
              <div className="glass-dual-rating-head">
                <span className="glass-dual-rating-label">{item.label}</span>
                {interactive && (
                  <span className="glass-dual-rating-action-hint">
                    {item.score !== undefined ? "改分" : "轻点评分"}
                  </span>
                )}
              </div>
              <div className="glass-dual-rating-body">
                <strong className={`glass-dual-rating-num${item.score === undefined ? " is-empty" : ""}`}>
                  {item.score !== undefined ? (
                    <>
                      {item.score.toFixed(1)}
                      <span className="glass-dual-rating-unit"> {unit}</span>
                    </>
                  ) : (
                    emptyText
                  )}
                </strong>
                <GlassStars score={item.score ?? 0} size={13} popNonce={popCounts[index] ?? 0} />
              </div>
            </>
          );

          if (interactive) {
            return (
              <button
                key={item.label}
                type="button"
                className="glass-dual-rating-cell"
                aria-haspopup="dialog"
                aria-label={item.score !== undefined ? `${item.label} ${item.score.toFixed(1)} ${unit}，点击修改` : `${item.label} 未评，点击评分`}
                onClick={() =>
                  setDraft({
                    index,
                    value: Math.round((item.score ?? 4) * 10),
                    hasExisting: item.score !== undefined
                  })
                }
              >
                {body}
              </button>
            );
          }

          return (
            <div key={item.label} className="glass-dual-rating-cell">
              {body}
            </div>
          );
        })}

        {isResonant && (
          <span className="glass-dual-rating-resonance" title="双人高分同频" aria-hidden="true">
            <Sparkles size={11} />
          </span>
        )}
      </div>

      {draft !== null && editingItem && (
        <WheelPicker
          label={editingItem.label}
          onClose={() => setDraft(null)}
          confirm={() => void commitRating(draft.value / 10)}
          clear={draft.hasExisting ? () => void commitRating(undefined) : undefined}
        >
          <Wheel
            label="整数"
            min={0}
            max={5}
            value={Math.floor(draft.value / 10)}
            onChange={(n) =>
              setDraft((current) =>
                current ? { ...current, value: moveScore(n * 10, current.value % 10) } : null
              )
            }
          />
          <b>.</b>
          <Wheel
            label="小数"
            fraction
            min={minTenths}
            max={maxTenths}
            value={draft.value}
            onChange={(next) => setDraft((current) => (current ? { ...current, value: next } : null))}
          />
        </WheelPicker>
      )}
    </>
  );
}
