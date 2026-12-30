import { Wheel, WheelPicker } from "../ui/Wheel";
import { twoDigits } from "../ui/wheelValues";
import { Clock } from "lucide-react";
import { useId, useState } from "react";
import "./timePicker.css";

function parseTime(value: string): { hour: string; minute: string } {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value.trim());
  if (match) return { hour: match[1], minute: match[2] };
  const now = new Date();
  const roundedMinute = Math.floor(now.getMinutes() / 5) * 5;
  return {
    hour: String(now.getHours()).padStart(2, "0"),
    minute: String(roundedMinute).padStart(2, "0")
  };
}

export function TimePicker({
  value,
  onChange,
  title = "选择时间",
  ariaLabel,
  placeholder = "选填时间",
  disabled = false,
  allowClear = true
}: {
  value: string;
  onChange: (value: string) => void;
  title?: string;
  ariaLabel?: string;
  placeholder?: string;
  disabled?: boolean;
  allowClear?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const valueId = useId();
  const initial = parseTime(value);
  const [hour, setHour] = useState(initial.hour);
  const [minute, setMinute] = useState(initial.minute);

  function openDialog() {
    if (disabled) return;
    const next = parseTime(value);
    setHour(next.hour);
    setMinute(next.minute);
    setOpen(true);
  }

  return (
    <>
      <button
        type="button"
        className="time-picker-trigger"
        aria-label={ariaLabel ?? title}
        aria-describedby={value ? valueId : undefined}
        aria-haspopup="dialog"
        aria-expanded={open}
        disabled={disabled}
        onClick={openDialog}
      >
        <span id={valueId} className={value ? "time-picker-value" : "time-picker-value placeholder"}>
          {value || placeholder}
        </span>
        <Clock size={16} className="time-picker-icon" aria-hidden="true" />
      </button>

      {open ? (
        <WheelPicker
          className="time-picker-modal"
          label={title}
          onClose={() => setOpen(false)}
          confirm={() => onChange(hour + ":" + minute)}
          clear={allowClear && value ? () => onChange("") : undefined}
        >
          <Wheel
            label="小时"
            digits
            loop
            min={0}
            max={23}
            value={Number(hour)}
            onChange={(n) => setHour(twoDigits(n))}
          />
          <b>:</b>
          <Wheel
            label="分钟"
            digits
            loop
            min={0}
            max={55}
            step={5}
            value={Number(minute)}
            onChange={(n) => setMinute(twoDigits(n))}
          />
        </WheelPicker>
      ) : null}
    </>
  );
}
