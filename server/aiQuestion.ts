import { z } from "zod";

const answerSuggestionSchema = z
  .object({
    title: z.string().trim().min(1).max(40),
    content: z.string().trim().min(1).max(180),
    tags: z.array(z.string().trim().min(1).max(10)).max(4).default([]),
    sheetId: z.enum(["preferences", "plans", "anniversaries", "insideJokes"]).optional()
  })
  .optional();

const answerSchema = z.object({
  answer: z.string().trim().min(1).max(800),
  suggestion: answerSuggestionSchema
});

export type AiQuestionPayload = z.infer<typeof answerSchema>;

export type AiQuestionContextItem = {
  type: "sharedRecord" | "privateMemory" | "sharedMemory";
  title?: string;
  content: string;
  tags?: string[];
};

export function buildQuestionMessages(options: {
  question: string;
  context: AiQuestionContextItem[];
  attempt: number;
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
    : "当前没有可引用的记录或记忆。";

  return [
    {
      role: "system",
      content:
        "你是一个克制的亲密关系记忆整理助手。你只能基于用户提供的记录和记忆回答查找、汇总、归类、回看、提取这类整理型问题。你不能判断谁对谁错，不能评价关系好坏，不能猜测对方真实意图，不能给操控性话术，不能替用户发送消息。遇到关系判断型问题时，要温和说明不能判断，并且只回看已有记录、约定和偏好；不要提出下一步关系策略，不要建议冷处理、测试对方、惩罚对方、调整沟通方式或改变相处策略；不要使用“不妨”“可以去”“建议你”“提醒对方”等行动建议措辞。如果没有足够的已保存材料可回看，就说明当前材料不足。输出必须是 JSON。"
    },
    {
      role: "user",
      content:
        `用户问题：${options.question}` +
        `\n\n可引用材料：\n${contextText}` +
        `\n\n请只基于上述材料回答。返回 JSON：` +
        `\n{"answer":"不超过 300 个中文字符的回答","suggestion":{"title":"可选，值得保存时才给","content":"可选","tags":["可选"],"sheetId":"plans"}}` +
        `\n如果没有值得沉淀的新记忆，就省略 suggestion。` +
        repairHint
    }
  ] as const;
}

export function parseAiQuestionAnswer(raw: string): AiQuestionPayload {
  const jsonText = extractJsonObject(raw);
  const parsed = JSON.parse(jsonText);
  const normalized = answerSchema.parse(parsed);

  return {
    answer: normalized.answer,
    suggestion: normalized.suggestion
      ? {
          ...normalized.suggestion,
          tags: Array.from(new Set(normalized.suggestion.tags)).slice(0, 4)
        }
      : undefined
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
