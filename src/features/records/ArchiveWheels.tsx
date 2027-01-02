import { useEffect, useEffectEvent, useMemo, useState } from "react";
import { localDateKey } from "../../services/calendar";
import { Wheel } from "../../ui/Wheel";

export function ArchiveWheels({ records, value, onChange }: {
  records: readonly { createdAt: string }[];
  value: string;
  onChange: (dateFilter: string) => void;
}) {
  const days = useMemo(() => {
    const keys = new Set<string>();
    for (const record of records) {
      const date = new Date(record.createdAt);
      if (Number.isFinite(date.getTime())) keys.add(localDateKey(date));
    }
    return [...keys].sort().reverse();
  }, [records]);
  const months = useMemo(() => [...new Set(days.map(key => key.slice(0, 7)))], [days]);
  const years = useMemo(() => [...new Set(months.map(key => key.slice(0, 4)))], [months]);

  const [draft, setDraft] = useState(value);
  const [dragging, setDragging] = useState(false);
  useEffect(() => setDraft(value), [value]);

  const selected =
    draft.length === 10 && days.includes(draft)
      ? draft
      : draft.length >= 7 && months.includes(draft.slice(0, 7))
        ? draft.slice(0, 7)
        : "";
  const year = selected.slice(0, 4) || years[0] || "";
  const monthOptions = year ? months.filter(key => key.startsWith(year)) : [];
  const month = selected.slice(0, 7) || monthOptions[0] || "";
  const dayOptions = month ? days.filter(key => key.startsWith(month)) : [];

  // 拖动中只更新转筒，松手后等连续刻度停止再刷新列表。
  const apply = useEffectEvent(onChange);
  useEffect(() => {
    if (dragging || selected === value) return;
    const timer = window.setTimeout(() => apply(selected), 180);
    return () => window.clearTimeout(timer);
  }, [dragging, selected, value]);

  return (
    <div className="archive-wheels wheel-bed" role="group" aria-label="按日期筛选"
      onPointerDown={event => { if (event.isPrimary && event.button === 0) setDragging(true); }}
      onPointerUp={() => setDragging(false)}
      onPointerCancel={() => setDragging(false)}>
      <Wheel label="年份" min={0} max={years.length} value={selected ? years.indexOf(year) + 1 : 0}
        format={index => index ? years[index - 1] + "年" : "所有"}
        onChange={index => {
          const next = years[index - 1];
          if (!next) return setDraft("");
          const sameMonth = next + selected.slice(4, 7);
          setDraft(months.includes(sameMonth) ? sameMonth : months.find(key => key.startsWith(next)) ?? "");
        }} />
      <Wheel label="月份" min={0} max={monthOptions.length} value={selected ? monthOptions.indexOf(selected.slice(0, 7)) + 1 : 0}
        format={index => index ? monthOptions[index - 1].slice(5) + "月" : "月份"}
        onChange={index => setDraft(monthOptions[index - 1] ?? "")} />
      <Wheel label="日期" min={0} max={dayOptions.length} value={selected.length === 10 ? dayOptions.indexOf(selected) + 1 : 0}
        format={index => index ? dayOptions[index - 1].slice(8) + "日" : selected ? "全月" : "日期"}
        onChange={index => {
          if (!index) return setDraft(selected ? selected.slice(0, 7) : "");
          setDraft(dayOptions[index - 1] ?? "");
        }} />
    </div>
  );
}
