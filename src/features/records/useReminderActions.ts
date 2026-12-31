import { useState, useEffect } from "react";
import { createReminderSchema } from "../../../shared/reminder";
import type { V2ExplicitReminder } from "../../services/partnerSpaceClient";
import type { useOutbox } from "../../services/useOutbox";
import { jobs } from "../../services/outboxDb";
import { feedback } from "../../ui/feedback";
import { prepareSand } from "../../ui/effects";
const blankReminder = { title: "", date: "", note: "", memoryId: "" };
type Draft = typeof blankReminder;
type Pending = { id: string; draft: Draft; error?: string; seq?: number };

export function useReminderActions(
  spaceId: string | undefined,
  ownerId: string | undefined,
  outbox: ReturnType<typeof useOutbox>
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
    if (op.remove) {
      failure = error;
      continue;
    }
    const r = op.value;
    pending.push({
      id: r.id,
      seq,
      error,
      draft: { title: r.title, note: r.note, memoryId: r.sourceMemoryId ?? "", date: r.remindAt.slice(0, 10) }
    });
  }
  async function create() {
    if (!spaceId || !ownerId) return "空间尚未加载完成。";
    const input = createReminderSchema.safeParse({
      title: draft.title,
      note: draft.note,
      remindAt: new Date(draft.date + "T12:00:00").toISOString(),
      sourceMemoryId: draft.memoryId || undefined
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
          status: "active"
        }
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
      ...(Object.values(draft).some(Boolean) ? [{ id: crypto.randomUUID(), draft, error: "未提交的草稿" }] : [])
    ]);
  }
  async function dismiss(reminder: V2ExplicitReminder, element: HTMLElement) {
    setError("");
    const cancel = prepareSand(element.closest("article"))();
    try {
      const failed = outbox.rows.find(
        (r) => r.error && r.op.type === "reminder" && r.op.remove && r.op.value.id === reminder.id
      );
      if (failed) await jobs.update(failed.seq!, { error: undefined });
      else await outbox.enqueue({ type: "reminder", remove: true, value: reminder });
    } catch (e) {
      cancel?.();
      setError(e instanceof Error ? e.message : "收起失败");
    }
  }
  return { pending, error: failure, draft, setDraft, create, restore, dismiss, visible: outbox.visible };
}
