import { useState } from "react";
import { minTenths, maxTenths } from "../../shared/rating";
import { Wheel, WheelPicker } from "../ui/Wheel";
import { moveScore } from "../ui/wheelValues";
import "./starRating.css";

export function ScoreStars({ score }: { score: number }) {
  return (
    <span className="score-stars" aria-hidden="true">
      <span style={{ width: score * 20 + "%" }}>★★★★★</span>★★★★★
    </span>
  );
}
export function StarRating({
  label = "评分",
  value,
  onChange,
  unit = "星",
  disabled = false
}: {
  label?: string;
  value?: number;
  onChange: (v: number | undefined) => void;
  unit?: "分" | "星";
  disabled?: boolean;
}) {
  const [draft, set] = useState<number | null>(null);
  return (
    <>
      <button
        type="button"
        className="date-picker-trigger"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-label={label}
        onClick={() => set(Math.round((value ?? 4) * 10))}
      >
        {label}
        <ScoreStars score={value ?? 0} />
        <span>{value ? value.toFixed(1) + " " + unit : "未评"}</span>
      </button>
      {draft !== null && (
        <WheelPicker
          label={label}
          onClose={() => set(null)}
          confirm={() => onChange(draft / 10)}
          clear={value ? () => onChange(undefined) : undefined}
        >
          <Wheel
            label="整数"
            min={0}
            max={5}
            value={Math.floor(draft / 10)}
            onChange={(n) => set((v) => moveScore(n * 10, (v ?? 0) % 10))}
          />
          <b>.</b>
          <Wheel label="小数" fraction min={minTenths} max={maxTenths} value={draft} onChange={set} />
        </WheelPicker>
      )}
    </>
  );
}
