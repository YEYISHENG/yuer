import type {
  V2SpaceContent,
  V2ExplicitReminder,
  V2MediaAsset,
  ProposalStageDraft
} from "../../shared/partnerSpaceContracts";
import { favoriteKey, type Operation } from "./outboxDb";

// 收起副本提醒与完成对应步骤是同一次写入，界面同步投影这两处变化。
function withoutReminder(content: V2SpaceContent, reminder: V2ExplicitReminder, onlyReminder=false) {
  const { sourceProposalId, sourceStepId } = reminder;
  const linked = !onlyReminder && !!sourceProposalId && !!sourceStepId;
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

export function localStages(stages: ProposalStageDraft[]) {
  return stages.map((s) => ({
    ...s,
    id: s.id || crypto.randomUUID(),
    steps: s.steps.map((step) => ({ ...step, id: step.id || crypto.randomUUID(), done: !!step.done }))
  }));
}
function replace<T extends { id: string }>(list: T[], item: T, remove = false) {
  if (remove) return list.filter((v) => v.id !== item.id);
  return list.some((v) => v.id === item.id) ? list.map((v) => (v.id === item.id ? item : v)) : [item, ...list];
}
export function project(content: V2SpaceContent, op: Operation, assets: V2MediaAsset[] = []): V2SpaceContent {
  const c = assets.length
    ? { ...content, mediaAssets: assets.reduce((list, asset) => replace(list, asset), content.mediaAssets) }
    : content;
  switch (op.type) {
    case "memory":
      return { ...c, memories: replace(c.memories, op.value) };
    case "area":
      return { ...c, footprintAreas: replace(c.footprintAreas, op.value, op.action === "remove") };
    case "favorite":
      return {
        ...c,
        footprintFavorites: [
          ...(op.remove ? [] : [op.value]),
          ...c.footprintFavorites.filter((v) => favoriteKey(v) !== favoriteKey(op.value))
        ]
      };
    case "record":
      return {
        ...c,
        records: replace(c.records, op.value),
        drafts: c.drafts.filter((d) => d.id !== op.value.sourceDraftId)
      };
    case "visit":
      return {
        ...c,
        records: replace(c.records, op.value),
        footprintAreas: op.area ? replace(c.footprintAreas, op.area) : c.footprintAreas
      };
    case "proposal": {
      const steps = new Set(
        op.value.stages?.flatMap((s) => s.steps.filter((step) => !step.done).map((step) => step.id))
      );
      return {
        ...c,
        proposals: replace(c.proposals, op.value),
        reminders: c.reminders.filter(
          (r) => r.sourceProposalId !== op.value.id || !r.sourceStepId || steps.has(r.sourceStepId)
        )
      };
    }
    case "reminder":
      return op.remove ? withoutReminder(c, op.value, op.onlyReminder) : { ...c, reminders: replace(c.reminders, op.value) };
  }
}
