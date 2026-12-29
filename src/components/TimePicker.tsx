import { Clock } from "lucide-react";
import { useId, useState } from "react";
import { AppModal } from "./AppModal";
import "./timePicker.css";

const QUICK_TIMES = [
  { label: "早餐 09:00", value: "09:00" },
  { label: "午餐 12:00", value: "12:00" },
  { label: "下午茶 15:00", value: "15:00" },
  { label: "晚餐 18:30", value: "18:30" },
  { label: "夜晚 20:30", value: "20:30" }
] as const;

const HOURS = Array.from({ length: 24 }, (_, index) => String(index).padStart(2, "0"));
const MINUTES = ["00", "05", "10", "15", "20", "25", "30", "35", "40", "45", "50", "55"] as const;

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
  eyebrow,
  ariaLabel,
  placeholder = "选填时间",
  disabled = false,
  allowClear = true
}: {
  value: string;
  onChange: (value: string) => void;
  title?: string;
  eyebrow?: string;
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
        <AppModal
          label={title}
          title={title}
          eyebrow={eyebrow}
          className="time-picker-modal"
          onClose={() => setOpen(false)}
        >
          {(close) => (
            <div className="time-picker-dialog-body">
              <div className="time-picker-readout" aria-live="polite">
                <strong>{hour}:{minute}</strong>
              </div>

              <div className="time-picker-presets" role="group" aria-label="常用时段">
                {QUICK_TIMES.map((preset) => {
                  const active = `${hour}:${minute}` === preset.value;
                  return (
                    <button
                      type="button"
                      key={preset.value}
                      className={active ? "time-picker-preset active" : "time-picker-preset"}
                      aria-pressed={active}
                      onClick={() => {
                        onChange(preset.value);
                        close();
                      }}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              <div className="time-picker-columns">
                <div className="time-picker-column" role="group" aria-label="小时">
                  <span className="time-picker-col-label">时</span>
                  <div className="time-picker-grid">
                    {HOURS.map((item) => (
                      <button
                        type="button"
                        key={item}
                        className={hour === item ? "time-picker-cell selected" : "time-picker-cell"}
                        aria-pressed={hour === item}
                        onClick={() => setHour(item)}
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="time-picker-column" role="group" aria-label="分钟">
                  <span className="time-picker-col-label">分</span>
                  <div className="time-picker-grid minutes">
                    {MINUTES.map((item) => (
                      <button
                        type="button"
                        key={item}
                        className={minute === item ? "time-picker-cell selected" : "time-picker-cell"}
                        aria-pressed={minute === item}
                        onClick={() => setMinute(item)}
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <footer className="modal-footer time-picker-footer">
                {allowClear && value ? (
                  <button
                    type="button"
                    className="ghost-button"
                    onClick={() => {
                      onChange("");
                      close();
                    }}
                  >
                    清除
                  </button>
                ) : null}
                <button type="button" className="ghost-button" onClick={close}>
                  取消
                </button>
                <button
                  type="button"
                  className="primary-button"
                  onClick={() => {
                    onChange(`${hour}:${minute}`);
                    close();
                  }}
                >
                  确定
                </button>
              </footer>
            </div>
          )}
        </AppModal>
      ) : null}
    </>
  );
}
