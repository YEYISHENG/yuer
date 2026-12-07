import { z } from "zod";

const candidateSchema = z.object({
  title: z.string().trim().min(1).max(40),
  content: z.string().trim().min(1).max(180),
  tags: z.array(z.string().trim().min(1).max(10)).max(4).default([]),
  sheetId: z.enum(["preferences", "plans", "anniversaries", "insideJokes"]).optional()
});

const candidatesSchema = z.object({
  candidates: z.array(candidateSchema).min(1).max(4)
});

const weeklyOrganizationSchema = z.object({
  suggestions: z.array(candidateSchema).min(1).max(5)
});

export type CandidatePayload = z.infer<typeof candidatesSchema>;
export type WeeklyOrganizationPayload = z.infer<typeof weeklyOrganizationSchema>;

export type WeeklyOrganizationContextItem = {
  type: "sharedRecord" | "sharedMemory" | "authorizedPrivateMemory";
  title?: string;
  content: string;
  tags?: string[];
};

export function buildMessages(content: string, attempt: number) {
  const repairHint =
    attempt === 1
      ? ""
      : "\n上一次输出没有通过 JSON 校验。这一次必须只返回一个合法 JSON 对象，不要代码块，不要解释。";

  return [
    {
      role: "system",
      content:
        "你是一个克制的亲密关系记忆整理助手。你的任务是从用户主动提交的草稿中提取值得保存的候选记忆。你不能评价关系好坏，不能判断谁对谁错，不能替用户回复，不能给操控性建议。输出必须是 JSON。"
    },
    {
      role: "user",
      content:
        `请把下面这段草稿整理成 1-4 条候选记忆。每条候选记忆都要满足：` +
        `\n- title：不超过 20 个中文字符，像用户自己会保存的小标题` +
        `\n- content：不超过 80 个中文字符，只描述可被记住的信息，不做评判` +
        `\n- tags：1-4 个短标签，例如“近况”“关心”“约会灵感”“支线”“主线”“压力”“偏好”` +
        `\n- sheetId：可选，只能是 preferences、plans、anniversaries、insideJokes 之一；不确定就省略` +
        `\n只返回这个 JSON 结构：{"candidates":[{"title":"...","content":"...","tags":["..."],"sheetId":"plans"}]}` +
        repairHint +
        `\n\n草稿：${content}`
    }
  ] as const;
}

export function parseCandidates(raw: string): CandidatePayload {
  const jsonText = extractJsonObject(raw);
  const parsed = JSON.parse(jsonText);
  const normalized = candidatesSchema.parse(parsed);

  return {
    candidates: normalized.candidates.map((candidate) => {
      const uniqueTags = Array.from(new Set(candidate.tags)).slice(0, 4);

      return {
        title: candidate.title,
        content: candidate.content,
        tags: uniqueTags.length ? uniqueTags : ["记忆"],
        sheetId: candidate.sheetId
      };
    })
  };
}

export function buildWeeklyOrganizationMessages(options: {
  context: WeeklyOrganizationContextItem[];
  attempt: number;
  suggestionLimit?: number;
}) {
  const repairHint =
    options.attempt === 1
      ? ""
      : "\n上一次输出没有通过 JSON 校验。这一次必须只返回一个合法 JSON 对象，不要代码块，不要解释。";
  const contextText = options.context.length
    ? options.context
        .map((item, index) => {
          const title = item.title ? `｜${item.title}` : "";
          const tags = item.tags?.length ? `｜标签：${item.tags.join("、")}` : "";
          return `${index + 1}. [${item.type}${title}${tags}] ${item.content}`;
        })
        .join("\n")
    : "当前没有可整理材料。";

  return [
    {
      role: "system",
      content:
        "你是一个克制的亲密关系记忆整理助手。你的任务是从用户明确允许整理的材料中提取少量值得回看的整理建议。你不能评价关系好坏，不能判断谁对谁错，不能催促用户行动，不能替用户回复，不能给操控性建议。输出必须是 JSON。"
    },
    {
      role: "user",
      content:
        `请从下面材料里整理 1-${options.suggestionLimit ?? 3} 条低打扰建议。每条建议都要满足：` +
        `\n- title：不超过 20 个中文字符` +
        `\n- content：不超过 80 个中文字符，只描述值得保存或归类的信息，不使用“你应该”“你们需要”这类压迫性表达` +
        `\n- tags：1-4 个短标签，例如“本周自动整理”“偏好”“计划”“纪念日”“我们的梗”` +
        `\n- sheetId：可选，只能是 preferences、plans、anniversaries、insideJokes 之一；不确定就省略` +
        `\n只返回这个 JSON 结构：{"suggestions":[{"title":"...","content":"...","tags":["..."],"sheetId":"plans"}]}` +
        repairHint +
        `\n\n可整理材料：\n${contextText}`
    }
  ] as const;
}

export function parseWeeklyOrganizationSuggestions(raw: string): WeeklyOrganizationPayload {
  const jsonText = extractJsonObject(raw);
  const parsed = JSON.parse(jsonText);
  const normalized = weeklyOrganizationSchema.parse(parsed);

  return {
    suggestions: normalized.suggestions.map((suggestion) => {
      const uniqueTags = Array.from(new Set(["本周自动整理", ...suggestion.tags])).slice(0, 4);

      return {
        title: suggestion.title,
        content: suggestion.content,
        tags: uniqueTags.length ? uniqueTags : ["本周自动整理"],
        sheetId: suggestion.sheetId
      };
    })
  };
}

function extractJsonObject(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fenced?.[1]) return fenced[1].trim();

  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start >= 0 && end > start) {
    return trimmed.slice(start, end + 1);
  }

  return trimmed;
}
