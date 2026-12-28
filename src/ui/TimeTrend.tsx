import "./timeCharts.css";

type TrendPoint = { key: string; label: string; value?: number };

export function TimeTrend({ points, title, max, format }: {
  points: readonly TrendPoint[];
  title: string;
  max?: number;
  format: (value: number) => string;
}) {
  const samples = points.flatMap(({ value }) => value === undefined ? [] : [value]);
  if (samples.length < 2) return null;

  const ceiling = max ?? Math.max(1, ...samples);
  const positions = points.map(({ key, value }, index) => ({
    key,
    x: 8 + index * 284 / (points.length - 1),
    y: value === undefined ? undefined : 74 - value * 66 / ceiling
  }));
  const last = positions.reduce((latest, { y }, index) => y === undefined ? latest : index, 0);
  const path = positions.map(({ x, y }, index) => y === undefined ? "" :
    `${positions[index - 1]?.y === undefined ? "M" : "L"} ${x} ${y}`).join(" ");

  return (
    <section className="time-trend" aria-label={title}>
      <header><h3>{title}</h3><span>{points[last].label} · {format(samples[samples.length - 1])}</span></header>
      <svg viewBox="0 0 300 82" aria-hidden="true">
        {[8, 41, 74].map(y => <line key={y} x1="8" x2="292" y1={y} y2={y} />)}
        <path d={path} />
        {positions.map(({ key, x, y }, index) => y !== undefined &&
          <circle key={key} cx={x} cy={y} r={index === last ? 3 : 2} className={index === last ? "latest" : undefined} />)}
      </svg>
      <div className="time-trend-range" aria-hidden="true"><span>{points[0].label}</span><span>{points[points.length - 1].label}</span></div>
      <details>
        <summary>查看每月数据</summary>
        <dl>
          {points.map(({ key, label, value }) => (
            <div key={key}><dt>{label}</dt><dd>{value === undefined ? "暂无记录" : format(value)}</dd></div>
          ))}
        </dl>
      </details>
    </section>
  );
}
