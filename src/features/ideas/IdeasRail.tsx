import { Compass, Sword } from "lucide-react";
import { RollingCount } from "../../ui/RollingCount";
import {
  useState,
  useEffect,
  useLayoutEffect,
  useRef,
  type ReactNode,
} from "react";
import { feedback, motionAllowed } from "../../ui/feedback";
import "./rail.css";

export type IdeasTool = "tasks" | "inspiration" | null;

export function IdeasRail({
  tool,
  change,
  count,
  tasks,
  children,
}: {
  tool: IdeasTool;
  change: (next: IdeasTool) => void;
  count: number;
  tasks: number;
  children: ReactNode;
}) {
  const [date, setDate] = useState("");
  const rail = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const node = rail.current!;
    const header = node.previousElementSibling!;
    const feed = node.nextElementSibling as HTMLElement;
    const scroll = node.closest(".phone-content")!;
    const update = () => {
      const days = feed.querySelectorAll("h3 > time[datetime]");
      const edge = node.getBoundingClientRect().bottom;
      const covered = Math.max(0, edge - feed.getBoundingClientRect().top);
      feed.style.setProperty("--covered", covered + "px");
      let current = days[0];
      for (const day of days) {
        if (day.getBoundingClientRect().top > edge) break;
        current = day;
      }
      setDate(current?.textContent ?? "");
    };
    const observer = new ResizeObserver(() => {
      update();
      node.parentElement!.style.setProperty(
        "--heading-height",
        header.getBoundingClientRect().height + "px",
      );
    });
    observer.observe(header);
    observer.observe(feed);
    scroll.addEventListener("scroll", update);
    return () => {
      scroll.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, []);
  const touch = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => {
    if (!tool) return;
    function escape(event: KeyboardEvent) {
      if (
        event.key === "Escape" &&
        !document.querySelector(".app-modal-backdrop")
      )
        change(null);
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [tool, change]);

  function toggle(next: NonNullable<IdeasTool>) {
    const opening = next !== tool;
    feedback(opening && next === "tasks" ? "clash" : "selection", "control");
    change(opening ? next : null);
  }
  return (
    <div ref={rail} className="ideas-rail" data-motion={motionAllowed()}>
      {!tool && (
        <div className="rail-date">
          <time>{date || "今天"}</time>
          <small>共同记录</small>
        </div>
      )}
      {tool && (
        <button
          className="rail-backdrop"
          type="button"
          onClick={() => change(null)}
          aria-label="收起侧栏"
        />
      )}
      <div
        className="rail-tools glass-segment-track"
        role="group"
        aria-label="想法工具"
      >
        <button
          type="button"
          aria-expanded={tool === "tasks"}
          aria-label="主线 / 支线 / DLC"
          aria-description={`进行中 ${tasks} 项`}
          title="主线 / 支线 / DLC"
          onClick={() => toggle("tasks")}
        >
          <Sword />
          <Sword />
          {tasks > 0 && (
            <small>
              <RollingCount value={tasks} />
            </small>
          )}
        </button>
        <button
          type="button"
          aria-label="今日灵感"
          aria-expanded={tool === "inspiration"}
          title="今日灵感"
          onClick={() => toggle("inspiration")}
        >
          <Compass />
          {count > 0 && (
            <small>
              <RollingCount value={count} />
            </small>
          )}
        </button>
      </div>
      {tool && (
        <div
          key={tool}
          className="rail-sheet"
          onTouchStart={(event) => {
            const point = event.touches[0];
            touch.current = (event.target as Element).closest(
              ".inspiration-deck, .proposal-strip, input, .glass-pill-bar",
            )
              ? null
              : { x: point.clientX, y: point.clientY };
          }}
          onTouchEnd={(event) => {
            const point = event.changedTouches[0];
            if (
              touch.current &&
              touch.current.x - point.clientX >
                Math.max(55, Math.abs(touch.current.y - point.clientY) * 1.5)
            )
              change(null);
          }}
        >
          {children}
        </div>
      )}
    </div>
  );
}
