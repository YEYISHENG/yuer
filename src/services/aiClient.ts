import { apiFetch } from "./emailAuth";
import type { CandidateMemory, ProposalKind, SheetId } from "../domain";

export type ProposalBreakdownPreviewStage = {
  title: string;
  steps: string[];
};

export type AiQuestionContextItem = {
  type: "sharedRecord" | "privateMemory" | "sharedMemory";
  title?: string;
  content: string;
  tags?: string[];
};

export type AiAnswerSuggestion = {
  id: string;
  title: string;
  content: string;
  tags: string[];
  sheetId?: SheetId;
};

export type AiAnswer = {
  answer: string;
  suggestion?: AiAnswerSuggestion;
};

export class AiClientError extends Error {
  constructor(
    message: string,
    readonly code: string = "UNKNOWN"
  ) {
    super(message);
  }
}

export async function organizeMemory(content: string, user?: string): Promise<CandidateMemory[]> {
  const response = await apiFetch("/api/organize-memory", {
    method: "POST",
    headers: {
      ...(user ? { Authorization: "Bearer " + user } : {}),
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ content })
  });

  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new AiClientError(error?.message ?? "整理失败，请稍后重试或检查模型配置。", error?.code);
  }

  const payload = (await response.json()) as { candidates: CandidateMemory[] };
  if (!payload.candidates?.length) {
    throw new AiClientError("这段内容暂时没有整理出候选记忆，可以换个说法再试一次。", "EMPTY_CANDIDATES");
  }

  return payload.candidates;
}

export async function askAi(question: string, context: AiQuestionContextItem[], user?: string): Promise<AiAnswer> {
  const response = await apiFetch("/api/ask-ai", {
    method: "POST",
    headers: {
      ...(user ? { Authorization: "Bearer " + user } : {}),
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ question, context })
  });

  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new AiClientError(error?.message ?? "AI 暂时没有回答，请稍后重试或检查模型配置。", error?.code);
  }

  const payload = (await response.json()) as AiAnswer;
  if (!payload.answer?.trim()) {
    throw new AiClientError("AI 没有返回可展示的整理回答，可以换个问法再试一次。", "EMPTY_ANSWER");
  }

  return payload;
}

export async function breakdownProposalWithAi(
  options: { kind: ProposalKind; title: string; note?: string },
  user?: string
): Promise<ProposalBreakdownPreviewStage[]> {
  const response = await apiFetch("/api/breakdown-proposal", {
    method: "POST",
    headers: {
      ...(user ? { Authorization: "Bearer " + user } : {}),
      "Content-Type": "application/json"
    },
    body: JSON.stringify(options)
  });

  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new AiClientError(
      error?.message ?? "尚未配置 AI 服务，请先前往「设置 → AI 服务」填写，或直接手动添加阶段。",
      error?.code
    );
  }

  const payload = (await response.json()) as { stages?: ProposalBreakdownPreviewStage[] };
  if (!payload.stages?.length) {
    throw new AiClientError("AI 暂时没有拆出阶段步骤，可以补充一点细节后再试，或直接手动添加。", "EMPTY_STAGES");
  }
  return payload.stages;
}
