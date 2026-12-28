import { useState } from "react";
import { niceAxisCeiling } from "./timeScale";
import "./timeCharts.css";

type TrendPoint = { key: string; label: string; value?: number };

export function TimeTrend({ points, title, max, unit, format, formatTick }: {
  points: readonly TrendPoint[];
  title: string;
  max?: number;
  unit?: string;
  format: (value: number) => string;
  formatTick?: (value: number) => string;
}) {
  const [selectedKey, setSelectedKey] = useState<string | undefined>(undefined);
  const recordedPoints = points.filter((point): point is TrendPoint & { value: number } => point.value !== undefined);
  if (recordedPoints.length < 2) return null;

  const samples = recordedPoints.map(({ value }) => value);
  const ceiling = max ?? niceAxisCeiling(Math.max(1, ...samples));
  const plotLeft = 48;
  const plotRight = 310;
  const plotWidth = plotRight - plotLeft;
  const plotTop = 10;
  const plotBottom = 78;
  const plotHeight = plotBottom - plotTop;
  const plotMid = plotTop + plotHeight / 2;

  const positions = points.map(({ key, label, value }, index) => ({
    key,
    label,
    value,
    x: points.length > 1 ? plotLeft + (index * plotWidth) / (points.length - 1) : plotLeft + plotWidth / 2,
    y: value === undefined ? undefined : plotBottom - (Math.min(value, ceiling) * plotHeight) / ceiling
  }));
  const latestIndex = positions.reduce((latest, { y }, index) => y === undefined ? latest : index, 0);
  const activeIndex = selectedKey
    ? positions.findIndex((point) => point.key === selectedKey && point.value !== undefined)
    : -1;
  const focusedIndex = activeIndex >= 0 ? activeIndex : latestIndex;
  const focusedPoint = positions[focusedIndex];
  const path = positions.map(({ x, y }, index) => y === undefined ? "" :
    `${positions[index - 1]?.y === undefined ? "M" : "L"} ${x} ${y}`).join(" ");
  const areaSegments: string[] = [];
  let currentSegment: Array<{ x: number; y: number }> = [];
  for (const pos of positions) {
    if (pos.y !== undefined) {
      currentSegment.push({ x: pos.x, y: pos.y });
    } else if (currentSegment.length >= 2) {
      const first = currentSegment[0];
      const last = currentSegment[currentSegment.length - 1];
      areaSegments.push(
        `M ${first.x} ${plotBottom} ` +
        currentSegment.map(({ x, y }) => `L ${x} ${y}`).join(" ") +
        ` L ${last.x} ${plotBottom} Z`
      );
      currentSegment = [];
    } else {
      currentSegment = [];
    }
  }
  if (currentSegment.length >= 2) {
    const first = currentSegment[0];
    const last = currentSegment[currentSegment.length - 1];
    areaSegments.push(
      `M ${first.x} ${plotBottom} ` +
      currentSegment.map(({ x, y }) => `L ${x} ${y}`).join(" ") +
      ` L ${last.x} ${plotBottom} Z`
    );
  }

  const tickFormatter = formatTick ?? format;
  const ticks = [
    { y: plotTop, label: tickFormatter(ceiling) },
    { y: plotMid, label: tickFormatter(ceiling / 2) },
    { y: plotBottom, label: tickFormatter(0) }
  ];
  const reversedRecorded = [...recordedPoints].reverse();
  const emptyMonths = points.length - recordedPoints.length;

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
      <svg viewBox="0 0 320 88" role="img" aria-label={`${title}折线图，纵轴范围 ${ticks[2].label} 至 ${ticks[0].label}${unit ? `（单位：${unit}）` : ""}`}>
        {ticks.map(({ y, label }) => (
          <g key={y}>
            <text className="time-trend-axis-label" x={plotLeft - 6} y={y} textAnchor="end" dominantBaseline="middle">
              {label}
            </text>
            <line x1={plotLeft} x2={plotRight} y1={y} y2={y} />
          </g>
        ))}
        {areaSegments.map((segment, index) => (
          <path key={index} className="time-trend-area" d={segment} />
        ))}
        <path d={path} />
        {positions.map(({ key, label, value, x, y }, index) => y !== undefined && (
          <g
            key={key}
            className="time-trend-point"
            onClick={() => setSelectedKey(key)}
          >
            <title>{`${label}：${format(value!)}`}</title>
            <circle className="time-trend-hit" cx={x} cy={y} r={10} />
            {index === focusedIndex ? <circle className="latest-halo" cx={x} cy={y} r={5.5} /> : null}
            <circle cx={x} cy={y} r={index === focusedIndex ? 3 : 2.2} className={index === focusedIndex ? "latest" : undefined} />
          </g>
        ))}
      </svg>
      <div className="time-trend-range" aria-hidden="true">
        <span>{points[0].label}</span>
        <span>{points[points.length - 1].label}</span>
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
