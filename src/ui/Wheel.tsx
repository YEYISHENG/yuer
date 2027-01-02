import { AppModal } from "../components/AppModal";
import { createContext, useContext, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { feedback } from "./feedback";
import { advanceWheel, rubberBandOffset, twoDigits } from "./wheelValues";
import "./interaction.css";

const CommitWheel = createContext<(held: boolean) => void>(() => {});

export function WheelPicker({
  label,
  className = "",
  confirm,
  clear,
  onClose,
  children
}: {
  label: string;
  className?: string;
  confirm: () => void;
  clear?: () => void;
  onClose: () => void;
  children: ReactNode;
}) {
  const submitted = useRef(false);
  return (
    <AppModal label={label} className={"wheel-picker " + className} onClose={onClose}>
      {(close) => {
        function commit(held: boolean) {
          if (submitted.current) return;
          if (held && !clear) return;
          submitted.current = true;
          (held ? clear! : confirm)();
          feedback("confirm", "action");
          close();
        }
        return (
          <CommitWheel.Provider value={commit}>
            <div
              className="wheel-bed"
              onContextMenu={(e) => e.preventDefault()}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === "Delete") {
                  e.preventDefault();
                  commit(e.key === "Delete");
                }
              }}
            >
              {children}
            </div>
          </CommitWheel.Provider>
        );
      }}
    </AppModal>
  );
}

type WheelProps = {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  loop?: boolean;
  digits?: boolean;
  unit?: string;
  format?: (value: number) => string;
  onChange: (next: number) => void;
  fraction?: boolean;
};
export function Wheel({
  label,
  value,
  min,
  max,
  step = 1,
  loop = false,
  digits = false,
  unit = "",
  format,
  onChange,
  fraction = false
}: WheelProps) {
  const [offset, setOffset] = useState(0);
  const frame = useRef(0);
  const commit = useContext(CommitWheel);
  const drag = useRef<
    | { y: number; time: number; speed: number; start: number; since: number; moved: boolean; id: number }
    | undefined
  >(undefined);
  const raw = useRef(0);
  const over = useRef(0);
  const crossedTick = useRef(false);
  const input = useRef({ time: 0, text: "" });
  const current = useRef(value);
  const column = useRef<HTMLDivElement>(null);
  const span = max - min + step;
  const wrap = (n: number) => min + ((((n - min) % span) + span) % span);
  const display = (n: number) => format?.(n) ?? (fraction ? n % 10 : digits ? twoDigits(n) : n);
  function move(delta: number) {
    const n = current.current + delta * step;
    const next = loop ? wrap(n) : Math.max(min, Math.min(max, n));
    if (next === current.current) return 0;
    const actualSteps = loop ? delta : (next - current.current) / step;
    current.current = next;
    onChange(next);
    feedback("wheelTick", "control");
    return actualSteps;
  }
  function shift(distance: number) {
    const next = advanceWheel(
      { value: current.current, raw: raw.current, over: over.current },
      distance,
      { min, max, step, loop }
    );
    raw.current = next.raw;
    over.current = next.over;
    if (next.moved) {
      current.current = next.value;
      crossedTick.current = true;
      onChange(next.value);
      feedback("wheelTick", "control");
    }
    setOffset(next.offset);
    return next.hitEdge;
  }
  function stop() {
    cancelAnimationFrame(frame.current);
    frame.current = 0;
  }
  function reset() {
    stop();
    raw.current = 0;
    over.current = 0;
    setOffset(0);
    drag.current = undefined;
  }
  useEffect(() => {
    document.addEventListener("visibilitychange", reset);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", reset);
    };
  }, []);
  useLayoutEffect(() => {
    if (current.current !== value) {
      reset();
      current.current = value;
    }
  }, [value]);
  useLayoutEffect(reset, [min, max, step]);
  useEffect(() => {
    const el = column.current!;
    function wheel(event: WheelEvent) {
      if (!event.deltaY || event.ctrlKey) return;
      event.preventDefault();
      reset();
      move(Math.sign(event.deltaY));
    }
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  });
  function settle(speed: number, snap = true) {
    stop();
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      raw.current = 0;
      over.current = 0;
      setOffset(0);
      return;
    }
    let last = performance.now(),
      t = 0,
      start = 0,
      fromEdge = over.current !== 0;
    if (fromEdge) speed = 0;
    const tick = (now: number) => {
      const dt = Math.max(1, Math.min(34, now - last));
      last = now;
      if (Math.abs(speed) > 0.003) {
        const hitEdge = shift(speed * dt);
        if (hitEdge) {
          fromEdge = true;
          speed = 0;
        } else {
          speed *= Math.exp(-dt / 125);
        }
      } else {
        if (t === 0) {
          start = over.current !== 0 ? rubberBandOffset(over.current) : raw.current;
          fromEdge = fromEdge || over.current !== 0;
          over.current = 0;
          if (Math.abs(start) < 0.001) {
            raw.current = 0;
            setOffset(0);
            frame.current = 0;
            if (snap && crossedTick.current) feedback("wheelLock", "control");
            return;
          }
        }
        t = Math.min(1, t + dt / 190);
        // 边界回弹采用单调无过冲缓出，避免触底反弹抖动；格间吸附保持轻阻尼收尾
        const nextOffset = fromEdge
          ? start * (1 - t) ** 3
          : start * (1 - t) ** 2 * (1 - 1.35 * t);
        raw.current = nextOffset;
        setOffset(nextOffset);
        if (t === 1) {
          raw.current = 0;
          over.current = 0;
          frame.current = 0;
          if (snap && crossedTick.current) feedback("wheelLock", "control");
          return;
        }
      }
      frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  }
  return (
    <div
      className="wheel-column"
      role="spinbutton"
      tabIndex={0}
      aria-label={label}
      aria-valuenow={fraction ? value % 10 : value}
      aria-valuemin={fraction ? 0 : min}
      aria-valuemax={fraction ? 9 : max}
      aria-valuetext={String(display(value)) + unit}
      onKeyDown={(e) => {
        let delta = 0;
        if (/^\d$/.test(e.key)) {
          const now = performance.now();
          const prev = input.current;
          const text = (now - prev.time > 1100 ? "" : prev.text) + e.key;
          input.current = { time: now, text: text.slice(-String(fraction ? 9 : max).length) };
          const target = Number(input.current.text);
          if (fraction) delta = target - (value % 10);
          else if (target >= min && target <= max && (target - min) % step === 0) delta = (target - value) / step;
        } else {
          input.current.text = "";
          switch (e.key) {
            case "ArrowDown":
              delta = 1;
              break;
            case "ArrowUp":
              delta = -1;
              break;
            case "Home":
              delta = (min - value) / step;
              break;
            case "End":
              delta = (max - value) / step;
              break;
            default:
              return;
          }
        }
        e.preventDefault();
        stop();
        raw.current = 0;
        over.current = 0;
        setOffset(0);
        move(delta);
      }}
      ref={column}
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0) return;
        input.current.text = "";
        stop();
        e.currentTarget.setPointerCapture(e.pointerId);
        crossedTick.current = false;
        drag.current = {
          id: e.pointerId,
          y: e.clientY,
          start: e.clientY,
          since: e.timeStamp,
          moved: false,
          time: e.timeStamp,
          speed: 0
        };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d || d.id !== e.pointerId) return;
        const distance = ((d.y - e.clientY) * 5) / e.currentTarget.clientHeight;
        if (Math.abs(e.clientY - d.start) >= 5) d.moved = true;
        d.speed = d.speed * 0.45 + (0.55 * distance) / Math.max(8, e.timeStamp - d.time);
        d.time = e.timeStamp;
        d.y = e.clientY;
        shift(distance);
      }}
      onPointerCancel={() => {
        drag.current = undefined;
        settle(0, false);
      }}
      onPointerUp={(e) => {
        const d = drag.current;
        if (!d || d.id !== e.pointerId) return;
        drag.current = undefined;
        if (!d.moved && Math.abs(d.start - e.clientY) < 5) {
          const box = e.currentTarget.getBoundingClientRect();
          const delta = Math.round(((e.clientY - box.top) * 5) / box.height - 2.5);
          if (delta === 0) {
            reset();
            commit(e.timeStamp - d.since >= 650);
            return;
          }
          const movedSteps = move(delta);
          if (movedSteps) {
            raw.current = movedSteps;
            over.current = 0;
            setOffset(movedSteps);
          }
          settle(0, false);
        } else settle(e.timeStamp - d.time > 80 ? 0 : Math.min(0.033, Math.max(-0.033, d.speed)));
      }}
    >
      {[-3, -2, -1, 0, 1, 2, 3].map((i) => {
        const n = value + i * step;
        if (!loop && (n < min || n > max)) return null;
        const y = i - offset,
          dist = Math.abs(y);
        return (
          <span
            key={i}
            aria-hidden="true"
            style={{
              opacity: Math.max(0, 1 - dist * 0.44 + dist * (dist - 1) * 0.065),
              transform: `translateY(${y * 100}%) rotateX(${-y * 23}deg) scale(${Math.max(0.5, 1 - dist * 0.155)})`
            }}
          >
            {display(loop ? wrap(n) : n)}
            {unit && <small>{unit}</small>}
          </span>
        );
      })}
    </div>
  );
}
