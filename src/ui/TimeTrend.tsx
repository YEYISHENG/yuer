import { useId, useLayoutEffect, useState } from "react";
import { niceAxisCeiling } from "./timeScale";
import "./timeCharts.css";

type TrendPoint = { key: string; label: string; tick: string; value?: number };
type PlotPoint = { x: number; y: number };

/** 与 TimeBars dense 的网格间距一致，保证趋势图和每月到访的月份列上下对齐 */
const COLUMN_GAP = 2;
const CHART_HEIGHT = 96;
const PLOT_TOP = 16;
const PLOT_BOTTOM = 84;
const FALLBACK_WIDTH = 320;

function columnLayout(count: number, width: number) {
  const column = (width - COLUMN_GAP * (count - 1)) / count;
  return { column, center: (index: number) => index * (column + COLUMN_GAP) + column / 2 };
}

/** 单调三次曲线：平滑连接相邻月份，且不会越过两端真实数值造成误读 */
function monotonePath(points: readonly PlotPoint[]): string {
  const [first] = points;
  if (points.length < 3) return points.map(({ x, y }, index) => `${index ? "L" : "M"} ${x} ${y}`).join(" ");
  const slopes = points.slice(1).map((point, index) => (point.y - points[index].y) / (point.x - points[index].x));
  const tangents = points.map((_, index) => {
    if (index === 0 || index === points.length - 1) return 0;
    const [before, after] = [slopes[index - 1], slopes[index]];
    if (before * after <= 0) return 0;
    return Math.sign(before) * Math.min(Math.abs(before), Math.abs(after), Math.abs(before + after) / 2);
  });
  tangents[0] = (3 * slopes[0] - tangents[1]) / 2;
  tangents[points.length - 1] = (3 * slopes[slopes.length - 1] - tangents[points.length - 2]) / 2;
  return points.slice(1).reduce((path, point, index) => {
    const start = points[index];
    const third = (point.x - start.x) / 3;
    return `${path} C ${start.x + third} ${start.y + tangents[index] * third} ${point.x - third} ${point.y - tangents[index + 1] * third} ${point.x} ${point.y}`;
  }, `M ${first.x} ${first.y}`);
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
  const [frame, setFrame] = useState<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(FALLBACK_WIDTH);
  const gradientId = `time-trend-fill-${useId().replace(/[^\w-]/g, "")}`;

  useLayoutEffect(() => {
    if (!frame) return;
    const measure = () => setWidth(Math.max(1, frame.clientWidth));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    return () => observer.disconnect();
  }, [frame]);

  const recordedPoints = points.filter((point): point is TrendPoint & { value: number } => point.value !== undefined);
  if (recordedPoints.length < 2) return null;

  const samples = recordedPoints.map(({ value }) => value);
  const ceiling = max ?? niceAxisCeiling(Math.max(min + 1, ...samples));
  const plotHeight = PLOT_BOTTOM - PLOT_TOP;
  const { column, center } = columnLayout(points.length, width);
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
  const focusedPoint = positions[focusedIndex];

  // 连续有记录的月份为一段：段内画平滑曲线和渐变面积，段与段之间用虚线提示中间暂无记录
  const segments: PlotPoint[][] = [];
  positions.forEach(({ x, y }, index) => {
    if (y === undefined) return;
    if (positions[index - 1]?.y === undefined) segments.push([]);
    segments[segments.length - 1].push({ x, y });
  });
  const bridges = segments.slice(1).map((segment, index) => {
    const from = segments[index][segments[index].length - 1];
    return `M ${from.x} ${from.y} L ${segment[0].x} ${segment[0].y}`;
  });

  const tickFormatter = formatTick ?? format;
  const ticks = [ceiling, (min + ceiling) / 2, min].map(value => ({
    label: tickFormatter(value),
    y: PLOT_BOTTOM - ((value - min) * plotHeight) / (ceiling - min)
  }));
  const reversedRecorded = [...recordedPoints].reverse();
  const emptyMonths = points.length - recordedPoints.length;
  const columnTemplate = { gridTemplateColumns: `repeat(${points.length}, minmax(0, 1fr))`, columnGap: COLUMN_GAP };

  return (
    <section className="time-trend" aria-label={title}>
      <header>
        <div className="time-trend-title">
          <h3>{title}</h3>
          {unit ? <span className="time-trend-unit">单位：{unit}</span> : null}
        </div>
        <span className="time-trend-readout">
          {focusedPoint.label} · {format(focusedPoint.value ?? samples[samples.length - 1])}
        </span>
      </header>
      <div className="time-trend-plot" ref={setFrame}>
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
          <line className="time-trend-guide" x1={focusedPoint.x} x2={focusedPoint.x} y1={PLOT_TOP} y2={PLOT_BOTTOM} />
          {segments.filter(segment => segment.length > 1).map(segment => {
            const first = segment[0];
            const last = segment[segment.length - 1];
            return (
              <path key={`area-${first.x}`} className="time-trend-area" fill={`url(#${gradientId})`}
                d={`${monotonePath(segment)} L ${last.x} ${PLOT_BOTTOM} L ${first.x} ${PLOT_BOTTOM} Z`} />
            );
          })}
          {bridges.map(path => <path key={path} className="time-trend-bridge" d={path} />)}
          {segments.filter(segment => segment.length > 1).map(segment => (
            <path key={`line-${segment[0].x}`} className="time-trend-line" d={monotonePath(segment)} />
          ))}
          {positions.map(({ key, label, value, x, y }, index) => y === undefined
            ? <circle key={key} className="time-trend-empty" cx={x} cy={PLOT_BOTTOM} r={1.75} />
            : (
              <g key={key} className="time-trend-point" onClick={() => setSelectedKey(key)}>
                <title>{`${label}：${format(value!)}`}</title>
                <rect className="time-trend-hit" x={x - column / 2} y={0} width={column} height={CHART_HEIGHT} />
                {index === focusedIndex ? <circle className="time-trend-halo" cx={x} cy={y} r={7.5} /> : null}
                <circle className={index === focusedIndex ? "time-trend-dot focused" : "time-trend-dot"}
                  cx={x} cy={y} r={index === focusedIndex ? 4 : 3} />
              </g>
            ))}
        </svg>
      </div>
      <div className="time-trend-months" style={columnTemplate}>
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
      <details>
        <summary>
          <span>查看每月数据</span>
          <small>{recordedPoints.length}/{points.length} 个月</small>
        </summary>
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
      </details>
    </section>
  );
}
