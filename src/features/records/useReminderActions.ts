import { useState, useEffect } from "react";
import { createReminderSchema } from "../../../shared/reminder";
import type { V2ExplicitReminder } from "../../services/partnerSpaceClient";
import type { useOutbox } from "../../services/useOutbox";
import { localDateKey } from "../../services/calendar";
import { jobs } from "../../services/outboxDb";
import { feedback } from "../../ui/feedback";
import { prepareSand } from "../../ui/effects";
const blankReminder = { title: "", date: "", note: "", memoryId: "" };
type Draft = typeof blankReminder;
type Pending = { id: string; draft: Draft; error?: string; seq?: number };

export function useReminderActions(
  spaceId: string | undefined,
  ownerId: string | undefined,
  outbox: ReturnType<typeof useOutbox>,
) {
  const [draft, setDraft] = useState(blankReminder);
  const [unsaved, setUnsaved] = useState<Pending[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    setDraft(blankReminder);
    setUnsaved([]);
    setError("");
  }, [spaceId, ownerId]);
  const pending = [...unsaved];
  let failure = error;
  for (const { op, error, seq } of outbox.rows) {
    if (!error || op.type !== "reminder") continue;
    if (op.edit || op.onlyReminder) continue;
    if (op.remove) {
      failure = error;
      continue;
    }
    const r = op.value;
    pending.push({
      id: r.id,
      seq,
      error,
      draft: {
        title: r.title,
        note: r.note,
        memoryId: r.sourceMemoryId ?? "",
        date: r.remindAt.slice(0, 10),
      },
    });
  }
  async function create() {
    if (!spaceId || !ownerId) return "空间尚未加载完成。";
    const input = createReminderSchema.safeParse({
      title: draft.title,
      note: draft.note,
      remindAt: new Date(draft.date + "T12:00:00").toISOString(),
      sourceMemoryId: draft.memoryId || undefined,
    });
    if (!input.success) return input.error.issues[0].message;
    const now = new Date().toISOString();
    try {
      await outbox.enqueue({
        type: "reminder",
        remove: false,
        value: {
          ...input.data,
          note: input.data.note ?? "",
          id: crypto.randomUUID(),
          spaceId,
          ownerId,
          createdAt: now,
          updatedAt: now,
          status: "active",
        },
      });
      setDraft(blankReminder);
      feedback("confirm", "action");
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : "保存失败";
    }
  }
  function restore(row: Pending) {
    if (row.seq) void jobs.delete(row.seq);
    setDraft(row.draft);
    setUnsaved([
      ...unsaved.filter((r) => r.id !== row.id),
      ...(Object.values(draft).some(Boolean)
        ? [{ id: crypto.randomUUID(), draft, error: "未提交的草稿" }]
        : []),
    ]);
  }
  const undoable = outbox.rows.filter(
    (row) => row.op.type === "reminder" && (row.undoUntil ?? 0) > Date.now(),
  );
  async function undo(seq: number) {
    await jobs
      .where(":id")
      .equals(seq)
      .and((job) => (job.undoUntil ?? 0) > Date.now())
      .delete();
  }
  async function update(reminder: V2ExplicitReminder, input?: Draft) {
    const date = new Date(reminder.remindAt.length===10?reminder.remindAt+"T12:00:00":reminder.remindAt);
    if(!Number.isFinite(date.getTime())) return "请选择有效的提醒日期。";
    if (input) {
      const [year, month, day] = input.date.split("-").map(Number);
      date.setFullYear(year, month - 1, day);
    } else {
      if (localDateKey(date) < localDateKey(new Date()))
        date.setTime(Date.now());
      date.setDate(date.getDate() + 1);
    }
    const result = createReminderSchema.safeParse({
      ...reminder,
      title: input?.title ?? reminder.title,
      note: input?.note ?? reminder.note,
      remindAt: date.toISOString(),
    });
    if (!result.success) return result.error.issues[0].message;
    try {
      await outbox.enqueue(
        {
          type: "reminder",
          edit: true,
          remove: false,
          value: { ...reminder, ...result.data, note: result.data.note ?? "" },
        },
        undefined,
        input ? undefined : Date.now() + 4000,
      );
      feedback("confirm", "action");
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : "提醒更新失败";
    }
  }
  async function defer(reminder: V2ExplicitReminder) {
    setError((await update(reminder)) ?? "");
  }
  async function dismiss(
    reminder: V2ExplicitReminder,
    element: HTMLElement,
    mode: "button" | "swipe" | "delete" = "button",
  ) {
    setError("");
    const cancel = prepareSand(element.closest("article"))();
    try {
      const failed = outbox.rows.find(
        (r) =>
          r.error &&
          r.op.type === "reminder" &&
          r.op.remove &&
          !r.op.onlyReminder &&
          r.op.value.id === reminder.id,
      );
      if (failed)
        await jobs.update(failed.seq!, {
          error: undefined,
          op: {
            type: "reminder",
            remove: true,
            onlyReminder: mode === "delete",
            value: reminder,
          },
        });
      else
        await outbox.enqueue(
          {
            type: "reminder",
            remove: true,
            onlyReminder: mode === "delete",
            value: reminder,
          },
          undefined,
          mode === "button" ? undefined : Date.now() + 4000,
        );
    } catch (e) {
      cancel?.();
      setError(e instanceof Error ? e.message : "收起失败");
    }
  }
  return {
    undoable,
    undo,
    defer,
    update,
    pending,
    error: failure,
    draft,
    setDraft,
    create,
    restore,
    dismiss,
    visible: outbox.visible,
  };
}
