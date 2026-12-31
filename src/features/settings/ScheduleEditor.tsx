import {feedback} from "../../ui/feedback";
import { useState } from "react";
import { AppModal } from "../../components/AppModal";
import { DatePicker } from "../../components/DatePicker";
import { TimePicker } from "../../components/TimePicker";
import { localDateKey } from "../../services/calendar";
import { scheduleSchema, type Schedule } from "../../../shared/planner";
import "./schedule.css";

export function ScheduleEditor({
  initial,
  save,
  close
}: {
  initial?: Schedule;
  save: (s: Schedule) => Promise<void>;
  close: () => void;
}) {
  const [value, set] = useState<Schedule>(
    () => initial ?? scheduleSchema.parse({ zone: Intl.DateTimeFormat().resolvedOptions().timeZone, rules: [] })
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const update = (i: number, change: Partial<Schedule["rules"][number]>) =>
    set({ ...value, rules: value.rules.map((r, n) => (n === i ? { ...r, ...change } : r)) });
  const add = (weekly: boolean) =>
    set({
      ...value,
      rules: [
        ...value.rules,
        {
          ...(weekly ? { day: 6 } : { date: localDateKey(new Date()) }),
          busy: !weekly,
          start: "14:00",
          end: "17:00"
        }
      ]
    });
  return (
    <AppModal
      title="我的时间安排"
      label="我的时间安排"
      eyebrow={`日程时区 · ${value.zone}`}
      onClose={close}
      closePolicy={busy ? "block" : "allow"}
    >
      <form
        className="plan-editor"
        onSubmit={async (e) => {
          e.preventDefault();
          const parsed = scheduleSchema.safeParse(value);
          if (!parsed.success) return setError(parsed.error.issues[0].message);
          setBusy(true);
          try {
            await save(parsed.data);
            close();
          } catch (err) {
            setError((err as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <p>添加你通常有空的时段。工作、临时出差等忙碌安排会从空闲时间扣除。备注仅自己可见。</p>
        <label>
          常用城市
          <input
            placeholder="选填，用于天气预报"
            value={value.city}
            maxLength={40}
            onChange={(e) => set({ ...value, city: e.target.value })}
          />
        </label>
        {value.rules.map((r, i) => (
          <fieldset key={i}>
            <legend>
              {r.day ? "每周" : "临时安排"} · {i + 1}
            </legend>
            <div className={r.date ? "plan-time" : undefined}>
              {r.day ? (
                <select
                  aria-label="星期"
                  value={r.day}
                  onChange={(e) => update(i, { day: Number(e.target.value) })}
                >
                  {[..."一二三四五六日"].map((v, k) => (
                    <option key={v} value={k + 1}>
                      周{v}
                    </option>
                  ))}
                </select>
              ) : (
                <DatePicker value={r.date ?? ""} onChange={(date) => update(i, { date })} allowClear={false} />
              )}
              <select
                aria-label="忙闲"
                value={Number(r.busy)}
                onChange={(e) => update(i, { busy: e.target.value === "1" })}
              >
                <option value="0">空闲</option>
                <option value="1">忙碌</option>
              </select>
            </div>
            <div>
              <TimePicker
                ariaLabel="开始时间"
                value={r.start}
                onChange={(start) => update(i, { start })}
                allowClear={false}
              />
              <TimePicker
                ariaLabel="结束时间"
                value={r.end}
                onChange={(end) => update(i, { end })}
                allowClear={false}
              />
            </div>
            {r.date && (
              <input
                aria-label="行程城市"
                placeholder="当天所在城市（选填，查询当地天气）"
                maxLength={40}
                value={r.city ?? ""}
                onChange={(e) => update(i, { city: e.target.value })}
              />
            )}
            <div>
              <input
                aria-label="备注"
                placeholder="个人备注（选填）"
                value={r.title ?? ""}
                maxLength={60}
                onChange={(e) => update(i, { title: e.target.value })}
              />
              <button
                type="button"
                className="ghost-button"
                onClick={e => {
                  prepareSand(e.currentTarget.closest("fieldset"), "sand", "danger")();
                  set({ ...value, rules: value.rules.filter((_, n) => i !== n) });
                }}
              >
                移除
              </button>
            </div>
          </fieldset>
        ))}
        <div>
          <button type="button" className="secondary-button" onClick={() => add(true)}>
            添加每周时段
          </button>
          <button type="button" className="secondary-button" onClick={() => add(false)}>
            添加临时安排
          </button>
        </div>
        <label>
          <input
            type="checkbox"
            checked={value.share}
            onChange={(e) => {feedback("selection","control");set({ ...value, share: e.target.checked })}}
          />
          允许 TA 的灵感参考我的忙闲
        </label>
        <label>
          <input
            type="checkbox"
            checked={value.automatic}
            onChange={(e) => {feedback("selection","control");set({ ...value, automatic: e.target.checked })}}
          />
          每日打开应用自动准备灵感
        </label>
        <small>生成时会参考自己的私密计划和共享计划。已配置灵感模型时会发送计划摘要，候选仅自己可见。</small>
        {error && <p role="alert">{error}</p>}
        <button disabled={busy} className="primary-button">
          保存安排
        </button>
      </form>
    </AppModal>
  );
}
import { prepareSand } from "../../ui/effects";
