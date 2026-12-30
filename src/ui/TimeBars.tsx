import {feedback} from "./feedback";
import "./timeCharts.css";

export type TimeBar = {
  key: string;
  label: string;
  description: string;
  count?: number;
  current?: boolean;
  disclosure?: { expanded: boolean; controls: string; onToggle: () => void };
};

export function TimeBars({ bars, dense = false }: { bars: readonly TimeBar[]; dense?: boolean }) {
  const max = Math.max(1, ...bars.map(({ count }) => count ?? 0));

  return (
    <ol className={dense ? "time-bars dense" : "time-bars"} role="list">
      {bars.map(({ key, label, description, count, current, disclosure }) => {
        const mark = (
          <>
            <span aria-hidden="true">{count ?? "—"}</span>
            <span className="time-bar-track" aria-hidden="true">
              {!!count && <span style={{ height: `${count / max * 100}%` }} />}
            </span>
            <span className="time-bar-period" aria-hidden="true">{label}</span>
            <span className="time-bar-marker" aria-hidden="true">{current && <span />}</span>
          </>
        );
        return (
          <li key={key}>
            {disclosure ? (
              <button type="button" aria-label={description} aria-expanded={disclosure.expanded}
                aria-controls={disclosure.controls} onClick={()=>{feedback("tick","control");disclosure.onToggle()}}>{mark}</button>
            ) : <div><span className="sr-only">{description}</span>{mark}</div>}
          </li>
        );
      })}
    </ol>
  );
}
