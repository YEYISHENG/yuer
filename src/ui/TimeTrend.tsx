import { ChevronRight } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { niceAxisCeiling } from "./timeScale";
import "./timeCharts.css";

type TrendPoint = { key: string; label: string; tick: string; value?: number };
type PlotPoint = { x: number; y: number };
type CubicSegment = { start: PlotPoint; end: PlotPoint; t0: number; t1: number };

/** 与 TimeBars dense 的网格间距一致，保证趋势图和每月到访的月份列上下对齐 */
const COLUMN_GAP = 2;
const CHART_HEIGHT = 96;
const PLOT_TOP = 16;
const PLOT_BOTTOM = 84;
const FALLBACK_WIDTH = 320;
const GLIDE_DURATION_MS = 320;

function columnLayout(count: number, width: number) {
  const column = (width - COLUMN_GAP * (count - 1)) / count;
  return {
    column,
    left: (index: number) => index * (column + COLUMN_GAP),
    center: (index: number) => index * (column + COLUMN_GAP) + column / 2
  };
}

/** 单调三次曲线：平滑连接相邻月份，且同时提供精确采样函数，供焦点游标沿曲线滑行 */
function buildMonotoneCurve(points: readonly PlotPoint[]): { d: string; spans: CubicSegment[] } {
  const [first] = points;
  if (points.length < 3) {
    const d = points.map(({ x, y }, index) => `${index ? "L" : "M"} ${x} ${y}`).join(" ");
    const spans: CubicSegment[] = points.length === 2
      ? [{ start: points[0], end: points[1], t0: (points[1].y - points[0].y) / Math.max(1e-6, points[1].x - points[0].x), t1: (points[1].y - points[0].y) / Math.max(1e-6, points[1].x - points[0].x) }]
      : [];
    return { d, spans };
  }
  const slopes = points.slice(1).map((point, index) => (point.y - points[index].y) / (point.x - points[index].x));
  const tangents = points.map((_, index) => {
    if (index === 0 || index === points.length - 1) return 0;
    const [before, after] = [slopes[index - 1], slopes[index]];
    if (before * after <= 0) return 0;
    return Math.sign(before) * Math.min(Math.abs(before), Math.abs(after), Math.abs(before + after) / 2);
  });
  tangents[0] = (3 * slopes[0] - tangents[1]) / 2;
  tangents[points.length - 1] = (3 * slopes[slopes.length - 1] - tangents[points.length - 2]) / 2;
  const spans: CubicSegment[] = [];
  const d = points.slice(1).reduce((path, point, index) => {
    const start = points[index];
    const third = (point.x - start.x) / 3;
    spans.push({ start, end: point, t0: tangents[index], t1: tangents[index + 1] });
    return `${path} C ${start.x + third} ${start.y + tangents[index] * third} ${point.x - third} ${point.y - tangents[index + 1] * third} ${point.x} ${point.y}`;
  }, `M ${first.x} ${first.y}`);
  return { d, spans };
}

function sampleCurveY(x: number, spans: readonly CubicSegment[], recorded: readonly PlotPoint[]): number {
  if (!recorded.length) return PLOT_BOTTOM;
  if (x <= recorded[0].x) return recorded[0].y;
  if (x >= recorded[recorded.length - 1].x) return recorded[recorded.length - 1].y;
  for (const span of spans) {
    if (x >= span.start.x && x <= span.end.x) {
      const dx = Math.max(1e-6, span.end.x - span.start.x);
      const u = (x - span.start.x) / dx;
      const u2 = u * u;
      const u3 = u2 * u;
      const h00 = 2 * u3 - 3 * u2 + 1;
      const h10 = u3 - 2 * u2 + u;
      const h01 = -2 * u3 + 3 * u2;
      const h11 = u3 - u2;
      return h00 * span.start.y + h10 * dx * span.t0 + h01 * span.end.y + h11 * dx * span.t1;
    }
  }
  for (let index = 0; index < recorded.length - 1; index++) {
    const from = recorded[index];
    const to = recorded[index + 1];
    if (x >= from.x && x <= to.x) {
      const t = (x - from.x) / Math.max(1e-6, to.x - from.x);
      return from.y + (to.y - from.y) * t;
    }
  }
  return recorded[recorded.length - 1].y;
}

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

export function TimeTrend({ points, title, min = 0, max, unit, format, formatTick }: {
  points: readonly TrendPoint[];
  title: string;
  min?: number;
  max?: number;
  unit?: string;
  format: (value: number) => string;
  formatTick?: (value: number) => string;
}) {
  const [selectedKey, setSelectedKey] = useState<string | undefined>(undefined);
  const [tableOpen, setTableOpen] = useState(false);
  const [frame, setFrame] = useState<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(FALLBACK_WIDTH);
  const [readoutDir, setReadoutDir] = useState<"forward" | "backward" | "none">("none");
  const [bloomTick, setBloomTick] = useState(0);
  const gradientId = `time-trend-fill-${useId().replace(/[^\w-]/g, "")}`;
  const tableId = useId();

  const guideRef = useRef<SVGLineElement | null>(null);
  const haloRef = useRef<SVGCircleElement | null>(null);
  const rippleRef = useRef<SVGCircleElement | null>(null);
  const focusDotRef = useRef<SVGCircleElement | null>(null);
  const cursorRef = useRef<{ x: number; y: number; initialized: boolean; signature: string }>({
    x: 0,
    y: PLOT_BOTTOM,
    initialized: false,
    signature: ""
  });
  const rafRef = useRef<number | null>(null);
  const prevFocusedIndexRef = useRef<number | null>(null);
  const scrubRef = useRef<{ pointerId: number; startX: number; active: boolean } | null>(null);
  const spansRef = useRef<CubicSegment[]>([]);
  const recordedPlotRef = useRef<PlotPoint[]>([]);

  useLayoutEffect(() => {
    if (!frame) return;
    const measure = () => setWidth(Math.max(1, frame.clientWidth));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [frame]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const recordedPoints = points.filter((point): point is TrendPoint & { value: number } => point.value !== undefined);
  const samples = recordedPoints.map(({ value }) => value);
  const ceiling = max ?? niceAxisCeiling(Math.max(min + 1, ...(samples.length ? samples : [min + 1])));
  const plotHeight = PLOT_BOTTOM - PLOT_TOP;
  const { column, left, center } = columnLayout(Math.max(1, points.length), width);
  const positions = points.map((point, index) => ({
    ...point,
    x: center(index),
    y: point.value === undefined
      ? undefined
      : PLOT_BOTTOM - ((Math.min(Math.max(point.value, min), ceiling) - min) * plotHeight) / (ceiling - min)
  }));
  const latestIndex = positions.reduce((latest, { y }, index) => y === undefined ? latest : index, 0);
  const activeIndex = positions.findIndex(point => point.key === selectedKey && point.value !== undefined);
  const focusedIndex = activeIndex >= 0 ? activeIndex : latestIndex;
  const focusedPoint = positions[focusedIndex] ?? { key: "", label: "", tick: "", x: 0, y: PLOT_BOTTOM, value: undefined };

  // 连续有记录的月份为一段：段内画平滑曲线和渐变面积，段与段之间用虚线提示中间暂无记录
  const segments: PlotPoint[][] = [];
  const recordedPlotPoints: PlotPoint[] = [];
  positions.forEach(({ x, y }, index) => {
    if (y === undefined) return;
    recordedPlotPoints.push({ x, y });
    if (positions[index - 1]?.y === undefined) segments.push([]);
    segments[segments.length - 1].push({ x, y });
  });
  const builtSegments = segments.map((segment) => ({
    segment,
    curve: segment.length > 1 ? buildMonotoneCurve(segment) : null
  }));
  const allSpans = builtSegments.flatMap((entry) => entry.curve?.spans ?? []);
  spansRef.current = allSpans;
  recordedPlotRef.current = recordedPlotPoints;

  const bridges = segments.slice(1).map((segment, index) => {
    const from = segments[index][segments[index].length - 1];
    return `M ${from.x} ${from.y} L ${segment[0].x} ${segment[0].y}`;
  });

  const dataSignature = `${points[0]?.key ?? ""}:${points[points.length - 1]?.key ?? ""}:${points.length}`;
  const targetX = focusedPoint.x;
  const targetY = focusedPoint.y ?? PLOT_BOTTOM;

  function applyCursorPosition(x: number, y: number, haloRadius = 8.5) {
    cursorRef.current.x = x;
    cursorRef.current.y = y;
    const xText = x.toFixed(2);
    const yText = y.toFixed(2);
    if (guideRef.current) {
      guideRef.current.setAttribute("x1", xText);
      guideRef.current.setAttribute("x2", xText);
      guideRef.current.setAttribute("y1", yText);
    }
    if (haloRef.current) {
      haloRef.current.setAttribute("cx", xText);
      haloRef.current.setAttribute("cy", yText);
      haloRef.current.setAttribute("r", haloRadius.toFixed(2));
    }
    if (rippleRef.current) {
      rippleRef.current.setAttribute("cx", xText);
      rippleRef.current.setAttribute("cy", yText);
    }
    if (focusDotRef.current) {
      focusDotRef.current.setAttribute("cx", xText);
      focusDotRef.current.setAttribute("cy", yText);
    }
  }

  useLayoutEffect(() => {
    if (recordedPoints.length < 2) return;
    const prevIndex = prevFocusedIndexRef.current;
    const datasetChanged = cursorRef.current.signature !== dataSignature;
    const indexChanged = prevIndex !== null && prevIndex !== focusedIndex && !datasetChanged;

    if (indexChanged) {
      setReadoutDir(focusedIndex > prevIndex ? "forward" : "backward");
    } else if (datasetChanged) {
      setReadoutDir("none");
    }
    prevFocusedIndexRef.current = focusedIndex;

    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    if (!cursorRef.current.initialized || datasetChanged || !indexChanged || prefersReducedMotion()) {
      cursorRef.current.initialized = true;
      cursorRef.current.signature = dataSignature;
      applyCursorPosition(targetX, targetY);
      return;
    }

    const fromX = cursorRef.current.x;
    const startTime = performance.now();
    const step = (now: number) => {
      const progress = Math.min(1, (now - startTime) / GLIDE_DURATION_MS);
      // 柔和缓出曲线，保证 60/120Hz 沿曲线丝滑贴合
      const eased = 1 - Math.pow(1 - progress, 3.6);
      const currentX = fromX + (targetX - fromX) * eased;
      const currentY = progress >= 1 ? targetY : sampleCurveY(currentX, spansRef.current, recordedPlotRef.current);
      // 滑行中光晕轻度收束，落点时舒展复原
      const transit = Math.sin(progress * Math.PI);
      const haloRadius = 8.5 - 2.2 * transit;
      applyCursorPosition(currentX, currentY, haloRadius);

      if (progress < 1) {
        rafRef.current = window.requestAnimationFrame(step);
      } else {
        rafRef.current = null;
        setBloomTick((tick) => tick + 1);
      }
    };
    rafRef.current = window.requestAnimationFrame(step);
  }, [dataSignature, focusedIndex, recordedPoints.length, targetX, targetY]);

  if (recordedPoints.length < 2) return null;

  function findNearestRecorded(localX: number) {
    let best = positions[focusedIndex];
    let bestDist = Number.POSITIVE_INFINITY;
    for (const point of positions) {
      if (point.value === undefined) continue;
      const dist = Math.abs(point.x - localX);
      if (dist < bestDist) {
        bestDist = dist;
        best = point;
      }
    }
    return best;
  }

  function handlePlotPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || !frame) return;
    scrubRef.current = { pointerId: event.pointerId, startX: event.clientX, active: false };
  }

  function handlePlotPointerMove(event: PointerEvent<HTMLDivElement>) {
    const scrub = scrubRef.current;
    if (!scrub || scrub.pointerId !== event.pointerId || !frame) return;
    if (!scrub.active) {
      if (Math.abs(event.clientX - scrub.startX) <= 6) return;
      scrub.active = true;
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // 忽略合成事件不支持 pointer capture
      }
    }
    const rect = frame.getBoundingClientRect();
    const minX = recordedPlotPoints[0].x;
    const maxX = recordedPlotPoints[recordedPlotPoints.length - 1].x;
    const clampedX = Math.min(maxX, Math.max(minX, event.clientX - rect.left));
    const sampledY = sampleCurveY(clampedX, allSpans, recordedPlotPoints);
    applyCursorPosition(clampedX, sampledY, 7.2);
    const nearest = findNearestRecorded(clampedX);
    if (nearest && nearest.key !== focusedPoint.key) {
      setSelectedKey(nearest.key);
    }
  }

  function handlePlotPointerEnd(event: PointerEvent<HTMLDivElement>) {
    const scrub = scrubRef.current;
    if (!scrub || scrub.pointerId !== event.pointerId) return;
    scrubRef.current = null;
    if (scrub.active) {
      try {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          event.currentTarget.releasePointerCapture(event.pointerId);
        }
      } catch {
        // 忽略释放异常
      }
      // 松手后弹性吸附到目标点精确坐标
      if (!prefersReducedMotion()) {
        const fromX = cursorRef.current.x;
        const startTime = performance.now();
        const snap = (now: number) => {
          const progress = Math.min(1, (now - startTime) / 180);
          const eased = 1 - Math.pow(1 - progress, 3);
          const currentX = fromX + (targetX - fromX) * eased;
          const currentY = progress >= 1 ? targetY : sampleCurveY(currentX, spansRef.current, recordedPlotRef.current);
          applyCursorPosition(currentX, currentY, 8.5);
          if (progress < 1) rafRef.current = window.requestAnimationFrame(snap);
          else {
            rafRef.current = null;
            setBloomTick((tick) => tick + 1);
          }
        };
        rafRef.current = window.requestAnimationFrame(snap);
      } else {
        applyCursorPosition(targetX, targetY);
      }
    }
  }

  const tickFormatter = formatTick ?? format;
  const ticks = [ceiling, (min + ceiling) / 2, min].map(value => ({
    label: tickFormatter(value),
    y: PLOT_BOTTOM - ((value - min) * plotHeight) / (ceiling - min)
  }));
  const reversedRecorded = [...recordedPoints].reverse();
  const emptyMonths = points.length - recordedPoints.length;
  const columnTemplate = { gridTemplateColumns: `repeat(${points.length}, minmax(0, 1fr))`, columnGap: COLUMN_GAP };
  const pillStyle = {
    "--trend-pill-x": `${left(focusedIndex).toFixed(2)}px`,
    "--trend-pill-w": `${column.toFixed(2)}px`
  } as CSSProperties;

  return (
    <section className="time-trend" aria-label={title}>
      <header>
        <div className="time-trend-title">
          <h3>{title}</h3>
          {unit ? <span className="time-trend-unit">单位：{unit}</span> : null}
        </div>
        <span key={focusedPoint.key} className="time-trend-readout" data-dir={readoutDir}>
          {focusedPoint.label} · {format(focusedPoint.value ?? samples[samples.length - 1])}
        </span>
      </header>
      <div
        className="time-trend-plot"
        ref={setFrame}
        onPointerDown={handlePlotPointerDown}
        onPointerMove={handlePlotPointerMove}
        onPointerUp={handlePlotPointerEnd}
        onPointerCancel={handlePlotPointerEnd}
      >
        <svg width={width} height={CHART_HEIGHT} viewBox={`0 0 ${width} ${CHART_HEIGHT}`} role="img"
          aria-label={`${title}折线图，纵轴范围 ${ticks[2].label} 至 ${ticks[0].label}${unit ? `（单位：${unit}）` : ""}`}>
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop className="time-trend-fill-top" offset="0" />
              <stop className="time-trend-fill-bottom" offset="1" />
            </linearGradient>
          </defs>
          {ticks.map(({ y, label }) => (
            <g key={label}>
              <line className="time-trend-grid" x1={0} x2={width} y1={y} y2={y} />
              <text className="time-trend-axis-label" x={0} y={y - 4}>{label}</text>
            </g>
          ))}
          <line
            ref={guideRef}
            className="time-trend-guide"
            x1={targetX}
            x2={targetX}
            y1={targetY}
            y2={PLOT_BOTTOM}
          />
          {builtSegments.filter(entry => entry.curve).map(({ segment, curve }) => {
            const first = segment[0];
            const last = segment[segment.length - 1];
            return (
              <path key={`area-${first.x}`} className="time-trend-area" fill={`url(#${gradientId})`}
                d={`${curve!.d} L ${last.x} ${PLOT_BOTTOM} L ${first.x} ${PLOT_BOTTOM} Z`} />
            );
          })}
          {bridges.map(path => <path key={path} className="time-trend-bridge" d={path} />)}
          {builtSegments.filter(entry => entry.curve).map(({ segment, curve }) => (
            <path key={`line-${segment[0].x}`} className="time-trend-line" d={curve!.d} />
          ))}
          {positions.map(({ key, label, value, x, y }, index) => y === undefined
            ? <circle key={key} className="time-trend-empty" cx={x} cy={PLOT_BOTTOM} r={1.75} />
            : (
              <g key={key} className="time-trend-point" onClick={() => setSelectedKey(key)}>
                <title>{`${label}：${format(value!)}`}</title>
                <rect className="time-trend-hit" x={x - column / 2} y={0} width={column} height={CHART_HEIGHT} />
                <circle
                  className={index === focusedIndex ? "time-trend-dot focused" : "time-trend-dot"}
                  cx={x}
                  cy={y}
                  r={3}
                />
              </g>
            ))}
          <g className="time-trend-cursor" aria-hidden="true">
            <circle
              key={`ripple-${bloomTick}`}
              ref={rippleRef}
              className={bloomTick > 0 ? "time-trend-ripple active" : "time-trend-ripple"}
              cx={targetX}
              cy={targetY}
              r={8.5}
            />
            <circle ref={haloRef} className="time-trend-halo" cx={targetX} cy={targetY} r={8.5} />
            <circle ref={focusDotRef} className="time-trend-focus-dot" cx={targetX} cy={targetY} r={4.5} />
          </g>
        </svg>
      </div>
      <div className="time-trend-months" style={columnTemplate}>
        <span className="time-trend-month-pill" style={pillStyle} aria-hidden="true" />
        {positions.map(({ key, label, tick, value }, index) => value === undefined
          ? <span key={key} className="time-trend-month" aria-hidden="true">{tick}</span>
          : (
            <button key={key} type="button" className="time-trend-month" data-recorded=""
              data-focused={index === focusedIndex ? "" : undefined} aria-pressed={index === focusedIndex}
              aria-label={`${label}，${format(value)}`} onClick={() => setSelectedKey(key)}>
              {tick}
            </button>
          ))}
      </div>
      <div className="time-trend-disclosure">
        <button
          type="button"
          className="time-trend-disclosure-btn"
          aria-expanded={tableOpen}
          aria-controls={tableId}
          onClick={() => setTableOpen((open) => !open)}
        >
          <span className="time-trend-disclosure-label">
            <ChevronRight size={15} className={tableOpen ? "rotated" : undefined} aria-hidden="true" />
            <span>查看每月数据</span>
          </span>
          <small>{recordedPoints.length}/{points.length} 个月</small>
        </button>
        {tableOpen ? (
          <div id={tableId} className="time-trend-disclosure-panel">
            <div className="time-trend-table">
              <dl>
                {reversedRecorded.map(({ key, label, value }) => (
                  <div key={key} className={key === focusedPoint.key ? "active" : undefined}>
                    <dt>{label}</dt>
                    <dd>{format(value)}</dd>
                  </div>
                ))}
              </dl>
            </div>
            {emptyMonths > 0 ? <p className="time-trend-empty-note">其余 {emptyMonths} 个月暂无记录</p> : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}
