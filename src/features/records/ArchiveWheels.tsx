import { useEffect, useEffectEvent, useMemo, useState } from "react";
import { localDateKey } from "../../services/calendar";
import { Wheel } from "../../ui/Wheel";

export function ArchiveWheels({ records, value, onChange }: {
  records: readonly { createdAt: string }[];
  value: string;
  onChange: (month: string) => void;
}) {
  const months = useMemo(() => {
    const keys = new Set<string>();
    for (const record of records) {
      const date = new Date(record.createdAt);
      if (Number.isFinite(date.getTime())) keys.add(localDateKey(date).slice(0, 7));
    }
    return [...keys].sort().reverse();
  }, [records]);
  const [draft, setDraft] = useState(value);
  const [dragging, setDragging] = useState(false);
  const selected = months.includes(draft) ? draft : "";
  const years = [...new Set(months.map(key => key.slice(0, 4)))];
  const year = selected.slice(0, 4) || years[0];
  const options = months.filter(key => key.startsWith(year));

  // 拖动中只更新转筒，松手后等连续刻度停止再刷新列表。
  const apply = useEffectEvent(onChange);
  useEffect(() => {
    if (dragging || selected === value) return;
    const timer = window.setTimeout(() => apply(selected), 180);
    return () => window.clearTimeout(timer);
  }, [dragging, selected, value]);

  return (
    <div className="archive-wheels wheel-bed" role="group" aria-label="按年月筛选"
      onPointerDown={event => { if (event.isPrimary && event.button === 0) setDragging(true); }}
      onPointerUp={() => setDragging(false)}
      onPointerCancel={() => setDragging(false)}>
      <Wheel label="年份" min={0} max={years.length} value={selected ? years.indexOf(year) + 1 : 0}
        format={index => index ? years[index - 1] + "年" : "所有"}
        onChange={index => {
          const next = years[index - 1];
          if (!next) return setDraft("");
          const same = next + selected.slice(4);
          setDraft(months.includes(same) ? same : months.find(key => key.startsWith(next))!);
        }} />
      <Wheel label="月份" min={0} max={options.length} value={options.indexOf(selected) + 1}
        format={index => index ? options[index - 1].slice(5) + "月" : "月份"}
        onChange={index => setDraft(options[index - 1] ?? "")} />
    </div>
  );
}
