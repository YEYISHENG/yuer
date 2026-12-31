import { useState, useEffect, type Dispatch, type SetStateAction, type RefObject } from "react";
import { createReminderSchema } from "../../../shared/reminder";
import {
  createV2Reminder,
  dismissV2Reminder,
  type V2SpaceContent,
  type V2ExplicitReminder
} from "../../services/partnerSpaceClient";
import { feedback } from "../../ui/feedback";
import { prepareSand } from "../../ui/effects";

const blankReminder = { title: "", date: "", note: "", memoryId: "" };
type Draft = typeof blankReminder;
type Pending = { id: string; draft: Draft; error?: string };

// 收起副本提醒与完成对应步骤是同一次写入，界面同步投影这两处变化。
function withoutReminder(content: V2SpaceContent, reminder: V2ExplicitReminder) {
  const { sourceProposalId, sourceStepId } = reminder;
  const linked = !!sourceProposalId && !!sourceStepId;
  return {
    ...content,
    reminders: content.reminders.filter(
      (r) =>
        r.id !== reminder.id &&
        !(linked && r.sourceProposalId === sourceProposalId && r.sourceStepId === sourceStepId)
    ),
    proposals: linked
      ? content.proposals.map((p) =>
          p.id !== sourceProposalId || p.status !== "active"
            ? p
            : {
                ...p,
                stages: p.stages?.map((stage) => ({
                  ...stage,
                  steps: stage.steps.map((step) =>
                    step.id === sourceStepId && !step.done
                      ? { ...step, done: true, doneBy: reminder.ownerId }
                      : step
                  )
                }))
              }
        )
      : content.proposals
  };
}

export function useReminderActions(
  spaceId: string | undefined,
  token: string | undefined,
  session: RefObject<string | undefined>,
  content: V2SpaceContent | null,
  setContent: Dispatch<SetStateAction<V2SpaceContent | null>>
) {
  const [pending, setPending] = useState<Pending[]>([]);
  const [hiding, setHiding] = useState<V2ExplicitReminder[]>([]);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState(blankReminder);
  useEffect(() => {
    setPending([]);
    setHiding([]);
    setError("");
    setDraft(blankReminder);
  }, [token, spaceId]);
  function create() {
    if (!spaceId || !token || !content) return "空间尚未加载完成。";
    const input = createReminderSchema.safeParse({
      title: draft.title,
      note: draft.note,
      remindAt: new Date(draft.date + "T12:00:00").toISOString(),
      sourceMemoryId: draft.memoryId || undefined
    });
    if (!input.success) return input.error.issues[0].message;
    const id = crypto.randomUUID();
    setPending((rows) => [{ id, draft }, ...rows]);
    setDraft(blankReminder);
    feedback("confirm", "action");
    void createV2Reminder(spaceId, input.data, token)
      .then((saved) => {
        if (session.current !== token) return;
        setContent((c) =>
          c && !c.reminders.some((r) => r.id === saved.id) ? { ...c, reminders: [saved, ...c.reminders] } : c
        );
        setPending((rows) => rows.filter((r) => r.id !== id));
      })
      .catch((e) => {
        if (session.current !== token) return;
        setPending((rows) =>
          rows.map((r) => (r.id === id ? { ...r, error: e instanceof Error ? e.message : "保存失败" } : r))
        );
      });
    return null;
  }
  function restore(row: Pending) {
    setDraft(row.draft);
    // 恢复失败项时，暂存用户尚未提交的下一条输入。
    const unsaved = Object.values(draft).some(Boolean);
    setPending((rows) =>
      unsaved
        ? rows.map((r) => (r.id === row.id ? { id: r.id, draft, error: "未提交的草稿" } : r))
        : rows.filter((r) => r.id !== row.id)
    );
  }
  async function dismiss(reminder: V2ExplicitReminder, element: HTMLElement) {
    if (!spaceId || !token) return;
    setError("");
    const cancel = prepareSand(element.closest("article"))();
    setHiding((rows) => [...rows, reminder]);
    try {
      await dismissV2Reminder(spaceId, reminder.id, token);
      if (session.current === token) setContent((c) => (c ? withoutReminder(c, reminder) : c));
    } catch (e) {
      cancel?.();
      if (session.current === token) setError(e instanceof Error ? e.message : "收起失败，请重试。");
    } finally {
      if (session.current === token) setHiding((rows) => rows.filter((r) => r.id !== reminder.id));
    }
  }
  return {
    pending,
    error,
    draft,
    setDraft,
    create,
    restore,
    dismiss,
    syncing: pending.some((r) => !r.error) || !!hiding.length,
    visible: content ? hiding.reduce(withoutReminder, content) : null
  };
}
