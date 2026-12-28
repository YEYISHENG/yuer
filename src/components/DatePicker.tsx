import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import { useId, useState } from "react";
import { localDateKey } from "../services/calendar";
import { AppModal } from "./AppModal";

const WEEKDAY_LABELS = ["一", "二", "三", "四", "五", "六", "日"] as const;

function parseDateKey(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const date = new Date(year, month, day, 12, 0, 0, 0);
  return Number.isNaN(date.getTime()) ? null : date;
}

function addDays(base: Date, days: number): Date {
  return new Date(base.getFullYear(), base.getMonth(), base.getDate() + days, 12);
}

function formatTriggerDate(value: string): string {
  const parsed = parseDateKey(value);
  if (!parsed) return "";
  return parsed.toLocaleDateString("zh-CN", {
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "short",
  });
}

function buildQuickPresets(today: Date): Array<{ label: string; key: string }> {
  const tomorrow = addDays(today, 1);
  const dow = today.getDay();
  const daysToWeekend = dow === 6 ? 1 : 6 - dow;
  const weekend = addDays(today, daysToWeekend);
  const daysToNextMonday = ((8 - dow) % 7) || 7;
  const nextMonday = addDays(today, daysToNextMonday);
  return [
    { label: "明天", key: localDateKey(tomorrow) },
    { label: dow === 6 ? "周日" : dow === 0 ? "下周末" : "本周末", key: localDateKey(weekend) },
    { label: "下周一", key: localDateKey(nextMonday) },
  ];
}

function buildMonthGrid(year: number, month: number) {
  const firstDay = new Date(year, month, 1, 12, 0, 0, 0);
  const mondayOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const totalCells = Math.ceil((mondayOffset + daysInMonth) / 7) * 7;
  const cells: Array<{ key: string; day: number; inMonth: boolean }> = [];
  for (let i = 0; i < totalCells; i++) {
    const date = new Date(year, month, 1 - mondayOffset + i, 12, 0, 0, 0);
    cells.push({
      key: localDateKey(date),
      day: date.getDate(),
      inMonth: date.getMonth() === month,
    });
  }
  return cells;
}

export function DatePicker({
  value,
  onChange,
  title = "选择日期",
  eyebrow,
  ariaLabel,
  placeholder = "选择日期",
  disabled = false,
  allowClear = true,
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
  const today = new Date();
  const todayKey = localDateKey(today);
  const initialDate = parseDateKey(value) ?? today;
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());

  const shortcuts = buildQuickPresets(today);
  const monthCells = open ? buildMonthGrid(viewYear, viewMonth) : [];
  const formattedValue = formatTriggerDate(value);

  function openDialog() {
    if (disabled) return;
    const anchor = parseDateKey(value) ?? today;
    setViewYear(anchor.getFullYear());
    setViewMonth(anchor.getMonth());
    setOpen(true);
  }

  function shiftMonth(delta: number) {
    const shifted = new Date(viewYear, viewMonth + delta, 1, 12, 0, 0, 0);
    setViewYear(shifted.getFullYear());
    setViewMonth(shifted.getMonth());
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
        <AppModal
          label={title}
          title={title}
          eyebrow={eyebrow}
          className="date-picker-modal"
          onClose={() => setOpen(false)}
        >
          {(close) => (
            <div className="date-picker-dialog-body">
              <div className="date-picker-shortcuts" role="group" aria-label="快捷日期">
                {shortcuts.map((preset) => {
                  const active = value === preset.key;
                  return (
                    <button
                      type="button"
                      key={preset.label}
                      className={active ? "date-picker-shortcut active" : "date-picker-shortcut"}
                      aria-pressed={active}
                      onClick={() => {
                        onChange(preset.key);
                        close();
                      }}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              <div className="date-picker-month-bar">
                <button
                  type="button"
                  className="date-picker-nav-btn"
                  aria-label="上个月"
                  onClick={() => shiftMonth(-1)}
                >
                  <ChevronLeft size={17} />
                </button>
                <strong className="date-picker-month-title" aria-live="polite">
                  {viewYear}年{viewMonth + 1}月
                </strong>
                <button
                  type="button"
                  className="date-picker-nav-btn"
                  aria-label="下个月"
                  onClick={() => shiftMonth(1)}
                >
                  <ChevronRight size={17} />
                </button>
              </div>

              <div className="date-picker-weekdays" aria-hidden="true">
                {WEEKDAY_LABELS.map((label) => (
                  <span key={label}>{label}</span>
                ))}
              </div>

              <div className="date-picker-grid" role="group" aria-label={`${viewYear}年${viewMonth + 1}月日历`}>
                {monthCells.map((cell) => {
                  const selected = value === cell.key;
                  const isToday = cell.key === todayKey;
                  return (
                    <button
                      type="button"
                      key={cell.key}
                      className={[
                        "date-picker-day",
                        cell.inMonth ? "" : "outside",
                        isToday ? "today" : "",
                        selected ? "selected" : "",
                      ]
                        .filter(Boolean)
                        .join(" ")}
                      aria-label={cell.key}
                      aria-pressed={selected}
                      aria-current={isToday ? "date" : undefined}
                      onClick={() => {
                        onChange(cell.key);
                        close();
                      }}
                    >
                      <span>{cell.day}</span>
                    </button>
                  );
                })}
              </div>

              <footer className="modal-footer date-picker-footer">
                {allowClear && value ? (
                  <button
                    className="ghost-button"
                    type="button"
                    onClick={() => {
                      onChange("");
                      close();
                    }}
                  >
                    清除
                  </button>
                ) : null}
                <button
                  className="ghost-button"
                  type="button"
                  onClick={() => {
                    onChange(todayKey);
                    close();
                  }}
                >
                  今天
                </button>
                <button className="ghost-button" type="button" onClick={close}>
                  返回
                </button>
              </footer>
            </div>
          )}
        </AppModal>
      ) : null}
    </>
  );
}
