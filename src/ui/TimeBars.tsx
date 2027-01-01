import { useRef, useState } from "react";
import { useHorizontalDrag } from "./useHorizontalDrag";
import { feedback } from "./feedback";
import "./timeCharts.css";

export type TimeBar = {
  key: string;
  label: string;
  description: string;
  count?: number;
  current?: boolean;
  onOpen?: () => void;
  disclosure?: { expanded: boolean; controls: string; onToggle: () => void };
};

export function TimeBars({
  bars,
  dense = false,
}: {
  bars: readonly TimeBar[];
  dense?: boolean;
}) {
  const [preview, setPreview] = useState<number>();
  const last = useRef<number | undefined>(undefined);
  const drag = useHorizontalDrag(
    ({ element, width, clientX }) => {
      const x = clientX - element.getBoundingClientRect().left;
      const index = Math.max(
        0,
        Math.min(bars.length - 1, Math.floor((x * bars.length) / width)),
      );
      if (index !== last.current) {
        last.current = index;
        feedback("tick", "control");
        setPreview(index);
      }
    },
    () => {
      last.current = undefined;
      setPreview(undefined);
    },
    "a,input",
  );
  const max = Math.max(1, ...bars.map(({ count }) => count ?? 0));

  return (
    <div className="chart-scrub">
      {preview !== undefined && <output>{bars[preview]?.description}</output>}
      <ol
        {...drag}
        className={dense ? "time-bars dense" : "time-bars"}
        role="list"
      >
        {bars.map(
          (
            { key, label, description, count, current, disclosure, onOpen },
            index,
          ) => {
            const mark = (
              <>
                <span aria-hidden="true">{count ?? "—"}</span>
                <span className="time-bar-track" aria-hidden="true">
                  {!!count && (
                    <span style={{ height: `${(count / max) * 100}%` }} />
                  )}
                </span>
                <span className="time-bar-period" aria-hidden="true">
                  {label}
                </span>
                <span className="time-bar-marker" aria-hidden="true">
                  {current && <span />}
                </span>
              </>
            );
            return (
              <li key={key} data-preview={preview === index}>
                {disclosure || onOpen ? (
                  <button
                    type="button"
                    aria-label={description}
                    aria-expanded={disclosure?.expanded}
                    aria-controls={disclosure?.controls}
                    onClick={() => {
                      feedback("tick", "control");
                      if (disclosure) disclosure.onToggle();
                      else onOpen?.();
                    }}
                  >
                    <span className="sr-only">{description}</span>
                    {mark}
                  </button>
                ) : (
                  <div>
                    <span className="sr-only">{description}</span>
                    {mark}
                  </div>
                )}
              </li>
            );
          },
        )}
      </ol>
    </div>
  );
}
