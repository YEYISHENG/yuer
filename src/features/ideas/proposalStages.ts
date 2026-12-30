import type { ProposalKind, ProposalStage, ProposalStep } from "../../domain";
import type { ProposalStageDraft } from "../../services/partnerSpaceClient";

export type ProposalLike = {
  id: string;
  kind: ProposalKind;
  status: string;
  title: string;
  note: string;
  sourceMemoryId?: string;
  stages?: ProposalStage[];
};

export type ProposalProgress = {
  done: number;
  total: number;
  stageCount: number;
};

export type NextQuestGuide<T extends ProposalLike> = {
  proposal: T;
  stage: ProposalStage;
  step: ProposalStep;
  done: number;
  total: number;
};

const kindRank: Record<ProposalKind, number> = {
  main: 0,
  side: 1,
  dlc: 2
};

export function proposalProgress(proposal: Pick<ProposalLike, "stages">): ProposalProgress {
  const stages = proposal.stages ?? [];
  let done = 0;
  let total = 0;
  for (const stage of stages) {
    for (const step of stage.steps) {
      total += 1;
      if (step.done) done += 1;
    }
  }
  return { done, total, stageCount: stages.length };
}

export function pickNextQuestGuide<T extends ProposalLike>(proposals: T[]): NextQuestGuide<T> | null {
  const active = proposals
    .filter((proposal) => proposal.status === "active" && proposal.stages?.length)
    .slice()
    .sort((left, right) => kindRank[left.kind] - kindRank[right.kind]);

  for (const proposal of active) {
    const progress = proposalProgress(proposal);
    for (const stage of proposal.stages ?? []) {
      const nextStep = stage.steps.find((step) => !step.done);
      if (nextStep) {
        return {
          proposal,
          stage,
          step: nextStep,
          done: progress.done,
          total: progress.total
        };
      }
    }
  }
  return null;
}

export function toStageDrafts(stages: ProposalStage[]): ProposalStageDraft[] {
  return stages.map((stage) => ({
    id: stage.id,
    title: stage.title,
    steps: stage.steps.map((step) => ({
      id: step.id,
      title: step.title,
      done: step.done
    }))
  }));
}

export function toggleProposalStep(
  stages: ProposalStage[],
  stageId: string,
  stepId: string,
  actorId: string
): ProposalStage[] {
  const now = new Date().toISOString();
  return stages.map((stage) => {
    if (stage.id !== stageId) return stage;
    return {
      ...stage,
      steps: stage.steps.map((step) => {
        if (step.id !== stepId) return step;
        const done = !step.done;
        return done
          ? { ...step, done: true, doneBy: actorId, doneAt: now }
          : { id: step.id, title: step.title, done: false };
      })
    };
  });
}

export function buildStagesFromPlanChecklist(stepsText?: string): ProposalStageDraft[] | undefined {
  const lines = (stepsText ?? "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  if (!lines.length) return undefined;
  return [
    {
      title: "准备清单",
      steps: lines.map((title) => ({ title, done: false }))
    }
  ];
}
