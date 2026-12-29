import { Calendar, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { useId, useState } from "react";
import { localDateKey } from "../services/calendar";
import { AppModal } from "./AppModal";

const WEEKDAY_LABELS = ["一", "二", "三", "四", "五", "六", "日"] as const;
const MONTH_LABELS = ["1月", "2月", "3月", "4月", "5月", "6月", "7月", "8月", "9月", "10月", "11月", "12月"] as const;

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

function buildQuickPresets(today: Date, mode: "future" | "past"): Array<{ label: string; key: string }> {
  if (mode === "past") {
    return [
      { label: "今天", key: localDateKey(today) },
      { label: "昨天", key: localDateKey(addDays(today, -1)) },
      { label: "前天", key: localDateKey(addDays(today, -2)) },
    ];
  }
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
  presets = "future",
  disabled = false,
  allowClear = true,
}: {
  value: string;
  onChange: (value: string) => void;
  title?: string;
  eyebrow?: string;
  ariaLabel?: string;
  placeholder?: string;
  presets?: "future" | "past";
  disabled?: boolean;
  allowClear?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [pickingMonthYear, setPickingMonthYear] = useState(false);
  const [slideDir, setSlideDir] = useState<"forward" | "backward" | "none">("none");
  const valueId = useId();
  const today = new Date();
  const todayKey = localDateKey(today);
  const initialDate = parseDateKey(value) ?? today;
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());
  const [yearPageStart, setYearPageStart] = useState(() => initialDate.getFullYear() - 5);

  const shortcuts = buildQuickPresets(today, presets);
  const monthCells = open && !pickingMonthYear ? buildMonthGrid(viewYear, viewMonth) : [];
  const formattedValue = formatTriggerDate(value);

  function openDialog() {
    if (disabled) return;
    const anchor = parseDateKey(value) ?? today;
    setViewYear(anchor.getFullYear());
    setViewMonth(anchor.getMonth());
    setYearPageStart(anchor.getFullYear() - 5);
    setPickingMonthYear(false);
    setSlideDir("none");
    setOpen(true);
  }

  function shiftMonth(delta: number) {
    const shifted = new Date(viewYear, viewMonth + delta, 1, 12, 0, 0, 0);
    setSlideDir(delta > 0 ? "forward" : "backward");
    setViewYear(shifted.getFullYear());
    setViewMonth(shifted.getMonth());
    setYearPageStart(shifted.getFullYear() - 5);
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
                  aria-label={pickingMonthYear ? "更早年份" : "上个月"}
                  onClick={() =>
                    pickingMonthYear ? setYearPageStart((start) => start - 12) : shiftMonth(-1)
                  }
                >
                  <ChevronLeft size={17} />
                </button>
                <button
                  type="button"
                  className="date-picker-month-toggle"
                  aria-expanded={pickingMonthYear}
                  aria-label="切换年份与月份"
                  onClick={() => {
                    setYearPageStart(viewYear - 5);
                    setPickingMonthYear((current) => !current);
                  }}
                >
                  <strong className="date-picker-month-title" aria-live="polite">
                    {viewYear}年{viewMonth + 1}月
                  </strong>
                  <ChevronDown size={15} className={pickingMonthYear ? "rotated" : undefined} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="date-picker-nav-btn"
                  aria-label={pickingMonthYear ? "更晚年份" : "下个月"}
                  onClick={() =>
                    pickingMonthYear ? setYearPageStart((start) => start + 12) : shiftMonth(1)
                  }
                >
                  <ChevronRight size={17} />
                </button>
              </div>

              {pickingMonthYear ? (
                <div className="date-picker-ym-panel" role="group" aria-label="快捷选择年月">
                  <div className="date-picker-years">
                    {Array.from({ length: 12 }, (_, index) => yearPageStart + index).map((year) => (
                      <button
                        type="button"
                        key={year}
                        className={year === viewYear ? "date-picker-ym-chip selected" : "date-picker-ym-chip"}
                        aria-pressed={year === viewYear}
                        onClick={() => setViewYear(year)}
                      >
                        {year}
                      </button>
                    ))}
                  </div>
                  <div className="date-picker-months-grid">
                    {MONTH_LABELS.map((monthLabel, index) => (
                      <button
                        type="button"
                        key={monthLabel}
                        className={index === viewMonth ? "date-picker-ym-chip selected" : "date-picker-ym-chip"}
                        aria-pressed={index === viewMonth}
                        onClick={() => {
                          setViewMonth(index);
                          setSlideDir("none");
                          setPickingMonthYear(false);
                        }}
                      >
                        {monthLabel}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <>
                  <div className="date-picker-weekdays" aria-hidden="true">
                    {WEEKDAY_LABELS.map((label) => (
                      <span key={label}>{label}</span>
                    ))}
                  </div>

                  <div
                    key={`${viewYear}-${viewMonth}`}
                    className="date-picker-grid"
                    data-slide={slideDir}
                    role="group"
                    aria-label={`${viewYear}年${viewMonth + 1}月日历`}
                  >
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
                </>
              )}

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
