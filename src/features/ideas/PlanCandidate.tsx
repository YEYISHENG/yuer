import { useState } from "react";
import type { V3TodayInspiration } from "../../../shared/partnerSpaceContracts";
import type { TakePlan } from "../../../shared/planner";
import { AppModal } from "../../components/AppModal";
import { DatePicker } from "../../components/DatePicker";
import { TimePicker } from "../../components/TimePicker";
import { proposalLabels } from "../shared/presentation";

export type AcceptPlan = (id: string, input: TakePlan) => Promise<void>;

export function PlanCandidate({
  item,
  onTake,
  onDismiss,
  busy
}: {
  item: V3TodayInspiration;
  onTake: AcceptPlan;
  onDismiss: (element:HTMLElement) => void;
  busy: boolean;
}) {
  const plan = item.plan!;
  const [open, setOpen] = useState(false);
  const [shared, setShared] = useState(!plan.private);
  const [date, setDate] = useState(plan.when?.slice(0, 10) ?? "");
  const [time, setTime] = useState(plan.when?.slice(11) ?? "");
  const [title, setTitle] = useState(item.title);
  const [project, setProject] = useState(plan.title.slice(0, 80));
  const [kind, setKind] = useState(item.kindHint);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  return (
    <article>
      <span className="proposal-kind-pill" data-kind={kind}>
        {plan.private ? "私密计划" : "计划推进"} · {plan.title}
      </span>
      <strong>{item.content}</strong>
      <p>
        {plan.when?.replace("T", " ") ?? "时间待定"} · 约 {plan.minutes} 分钟 · {plan.who}
      </p>
      <small>
        {item.source === "ai" ? "AI 建议" : "计划清单"} · {item.reason}
      </small>
      {plan.weather && (
        <small>
          {plan.weather} ·{" "}
          <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">
            Open-Meteo
          </a>
        </small>
      )}
      <div className="v2-suggestion-actions">
        <button className="inspiration-accept-btn" disabled={busy} onClick={() => setOpen(true)}>
          接下
        </button>
        <button
          className="inspiration-memory-btn"
          disabled={busy}
          onClick={() => {
            setTime("");
            setOpen(true);
          }}
        >
          换个时间
        </button>
        <button className="inspiration-dismiss-btn" disabled={busy} onClick={event=>onDismiss(event.currentTarget)}>
          划掉
        </button>
      </div>
      {open && (
        <AppModal
          title="安排计划任务"
          label="安排计划任务"
          eyebrow={`任务时区 · ${plan.zone}`}
          onClose={() => setOpen(false)}
          closePolicy={saving ? "block" : "allow"}
        >
          <form
            className="plan-editor"
            onSubmit={async (e) => {
              e.preventDefault();
              setSaving(true);
              try {
                await onTake(item.id, {
                  shared,
                  title,
                  when: date + "T" + time,
                  kind,
                  project: shared && !plan.proposalId ? project : undefined
                });
                setOpen(false);
              } catch (err) {
                setError((err as Error).message);
              } finally {
                setSaving(false);
              }
            }}
          >
            <label>
              任务
              <input
                aria-label="任务标题"
                value={title}
                readOnly={!!plan.stepId}
                maxLength={80}
                onChange={(e) => setTitle(e.target.value)}
              />
            </label>
            <div className="plan-time">
              <DatePicker value={date} ariaLabel="任务日期" onChange={setDate} />
              <TimePicker value={time} ariaLabel="任务时间" onChange={setTime} />
            </div>
            {!plan.proposalId && (
              <label>
                <input type="checkbox" checked={shared} onChange={(e) => setShared(e.target.checked)} />
                发布为双方可见的副本
              </label>
            )}
            {shared && !plan.proposalId && (
              <>
                <label>
                  副本
                  <input value={project} onChange={(e) => setProject(e.target.value)} maxLength={80} />
                </label>
                <div>
                  {(["main", "side", "dlc"] as const).map((k) => (
                    <button
                      type="button"
                      key={k}
                      className={kind === k ? "primary-button" : "secondary-button"}
                      aria-pressed={kind === k}
                      onClick={() => setKind(k)}
                    >
                      {proposalLabels[k]}
                    </button>
                  ))}
                </div>
                <p>确认后，副本标题和这一步对 TA 可见。原计划的备注和其余清单不会发布。</p>
              </>
            )}
            <small>{shared ? "进度双方共享，时间提醒只加入你的待办。" : "仅自己可见，不发布到共同空间。"}</small>
            {error && <p role="alert">{error}</p>}
            <button
              className="primary-button"
              disabled={saving || !date || !time || !title.trim() || (shared && !project.trim())}
            >
              {!shared
                ? "加入个人待办"
                : plan.stepId
                  ? "为已有步骤添加提醒"
                  : plan.proposalId
                    ? "加入已有副本"
                    : "确认共享并接下"}
            </button>
          </form>
        </AppModal>
      )}
    </article>
  );
}
