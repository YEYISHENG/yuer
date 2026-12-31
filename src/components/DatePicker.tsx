import { Wheel, WheelPicker } from "../ui/Wheel";
import { monthDays, wheelDate } from "../ui/wheelValues";
import { Calendar } from "lucide-react";
import { useId, useState } from "react";

function parseDateKey(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const date = new Date(year, month, day, 12, 0, 0, 0);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatTriggerDate(value: string, compact: boolean): string {
  const parsed = parseDateKey(value);
  if (!parsed) return "";
  if (compact) return parsed.toDateString() === new Date().toDateString() ? "今天" : value;
  return parsed.toLocaleDateString("zh-CN", {
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "short"
  });
}

export function DatePicker({
  value,
  onChange,
  title = "选择日期",
  ariaLabel,
  placeholder = "选择日期",
  disabled = false,
  compact = false,
  allowClear = true
}: {
  value: string;
  onChange: (value: string) => void;
  title?: string;
  ariaLabel?: string;
  placeholder?: string;
  disabled?: boolean;
  compact?: boolean;
  allowClear?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const valueId = useId();
  const [draft, setDraft] = useState({ year: 2000, month: 1, day: 1 });
  function choose(date: Date) {
    setDraft({ year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate() });
  }
  const formattedValue = formatTriggerDate(value, compact);
  const { year, month, day } = draft;
  const maxDay = monthDays(year, month);
  const picked = wheelDate(year, month, day);
  function openDialog() {
    choose(parseDateKey(value) ?? new Date());
    setOpen(true);
  }
  return (
    <>
      <button
        type="button"
        className="date-picker-trigger"
        aria-label={ariaLabel ?? title}
        aria-describedby={formattedValue ? valueId : undefined}
        aria-haspopup="dialog"
        aria-expanded={open}
        disabled={disabled}
        onClick={openDialog}
      >
        <span id={valueId} className={formattedValue ? "date-picker-value" : "date-picker-value placeholder"}>
          {formattedValue || placeholder}
        </span>
        <Calendar size={16} className="date-picker-icon" aria-hidden="true" />
      </button>

      {open ? (
        <WheelPicker
          className="date-picker-modal"
          label={title}
          onClose={() => setOpen(false)}
          confirm={() => onChange(picked)}
          clear={allowClear && value ? () => onChange("") : undefined}
        >
          <Wheel
            label="年"
            unit="年"
            min={1000}
            max={9999}
            value={year}
            onChange={(year) => setDraft((d) => ({ ...d, year }))}
          />
          <Wheel
            label="月"
            unit="月"
            digits
            loop
            min={1}
            max={12}
            value={month}
            onChange={(month) => setDraft((d) => ({ ...d, month }))}
          />
          <Wheel
            label="日"
            unit="日"
            digits
            loop
            min={1}
            max={maxDay}
            value={Math.min(day, maxDay)}
            onChange={(day) => setDraft((d) => ({ ...d, day }))}
          />
        </WheelPicker>
      ) : null}
    </>
  );
}
