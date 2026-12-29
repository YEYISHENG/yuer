import { Star, StarHalf } from "lucide-react";
import { useId, useRef, useState, type PointerEvent } from "react";
import "./starRating.css";

function snapHalfStar(ratio: number): number {
  const clamped = Math.min(1, Math.max(0.05, ratio));
  return Math.max(0.5, Math.min(5, Math.ceil(clamped * 10) / 2));
}

export function StarRating({
  label = "评分",
  value,
  onChange,
  disabled = false,
  unit = "星",
  hint = "选填，轻点或滑动即可打半星",
  clearLabel = "清除评分"
}: {
  label?: string;
  value?: number;
  onChange: (value: number | undefined) => void;
  disabled?: boolean;
  unit?: "星" | "分";
  hint?: string;
  clearLabel?: string;
}) {
  const groupName = useId();
  const trackRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const [preview, setPreview] = useState<number | undefined>(undefined);
  const [pulseStar, setPulseStar] = useState<number | null>(null);
  const displayScore = preview ?? value ?? 0;

  function selectValue(next: number) {
    onChange(next);
    setPulseStar(Math.ceil(next));
  }

  function scoreFromClientX(clientX: number): number | undefined {
    const track = trackRef.current;
    if (!track) return undefined;
    const rect = track.getBoundingClientRect();
    if (rect.width <= 0) return undefined;
    return snapHalfStar((clientX - rect.left) / rect.width);
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (disabled || event.button !== 0) return;
    draggingRef.current = true;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // 忽略合成事件不支持 pointer capture 的情况
    }
    const next = scoreFromClientX(event.clientX);
    if (next !== undefined) setPreview(next);
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!draggingRef.current || disabled) return;
    const next = scoreFromClientX(event.clientX);
    if (next !== undefined) setPreview(next);
  }

  function handlePointerEnd(event: PointerEvent<HTMLDivElement>) {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    } catch {
      // 忽略释放异常
    }
    const next = preview ?? scoreFromClientX(event.clientX);
    setPreview(undefined);
    if (event.type === "pointerup" && next !== undefined) {
      selectValue(next);
    }
  }

  const outputText =
    preview !== undefined
      ? unit === "分"
        ? `${preview} 分 / 5 分`
        : `${preview} 星`
      : value === undefined
        ? hint
        : unit === "分"
          ? `${value} 分 / 5 分`
          : `${value} 星 / 5 星`;

  return (
    <fieldset className="star-rating" disabled={disabled}>
      <div className="star-rating-head">
        <legend>{label}</legend>
        <div className="star-rating-status">
          <output className={value !== undefined || preview !== undefined ? "has-value" : undefined}>
            {outputText}
          </output>
          {value !== undefined ? (
            <button type="button" className="star-rating-clear" onClick={() => onChange(undefined)}>
              {clearLabel}
            </button>
          ) : null}
        </div>
      </div>

      <div
        ref={trackRef}
        className="star-rating-track"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
      >
        {[1, 2, 3, 4, 5].map((star) => {
          const isFull = displayScore >= star;
          const isHalf = displayScore === star - 0.5;
          const isActive = isFull || isHalf;
          const isPulsing = pulseStar === star;
          return (
            <div
              key={star}
              className={[
                "star-rating-cell",
                isActive ? "selected" : "",
                isPulsing ? "pulsing" : ""
              ]
                .filter(Boolean)
                .join(" ")}
              onAnimationEnd={() => {
                if (isPulsing) setPulseStar(null);
              }}
            >
              <span className="star-rating-glyph" aria-hidden="true">
                <Star size={25} fill={isFull ? "currentColor" : "none"} strokeWidth={1.85} />
                {isHalf ? <StarHalf size={25} fill="currentColor" strokeWidth={1.85} /> : null}
              </span>
              {[star - 0.5, star].map((option) => (
                <label className="star-rating-hit" key={option}>
                  <input
                    type="radio"
                    name={groupName}
                    value={option}
                    aria-label={`${option} 星`}
                    checked={value === option}
                    onChange={() => selectValue(option)}
                  />
                </label>
              ))}
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}
