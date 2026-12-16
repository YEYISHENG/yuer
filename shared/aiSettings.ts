import { z } from "zod";

export const protocols = ["responses", "chat", "messages"] as const;
export const protocolNames = { responses: "OpenAI Responses", chat: "OpenAI Chat Completions", messages: "Anthropic Messages" };
export const features = ["organize", "question", "weekly", "inspiration"] as const;
export type Feature = typeof features[number];
export const featureNames = { organize: "草稿整理", question: "记忆问答", weekly: "每周回顾", inspiration: "今日灵感" };
export const presets = [
  ["OpenAI", "responses", "https://api.openai.com/v1"],
  ["Claude", "messages", "https://api.anthropic.com/v1"],
  ["DeepSeek", "chat", "https://api.deepseek.com/v1"],
  ["阿里云百炼", "chat", "https://dashscope.aliyuncs.com/compatible-mode/v1"],
  ["智谱", "chat", "https://open.bigmodel.cn/api/paas/v4"],
  ["Kimi", "chat", "https://api.moonshot.cn/v1"],
  ["硅基流动", "chat", "https://api.siliconflow.cn/v1"],
  ["自定义中转站", "chat", ""]
] as const;
const model = z.string().trim().min(1).max(200);
const connection = z.object({
  id: z.uuid().optional(), protocol: z.enum(protocols), baseUrl: z.string().trim().max(500),
  auth: z.enum(["bearer", "apiKey"]).optional(), apiKey: z.string().trim().max(4096).optional(),
  name: z.string().trim().max(60).optional(), model: model.optional().or(z.literal(""))
});
const revision = z.number().int().nonnegative();
export const routesSchema = z.partialRecord(z.enum(features), z.object({ profileId: z.uuid(), model: model.optional() }));
export const aiAction = z.discriminatedUnion("action", [
  z.object({ action: z.literal("save"), revision, profile: connection.extend({ name: z.string().trim().min(1).max(60), model }) }),
  z.object({ action: z.literal("delete"), revision, id: z.uuid() }),
  z.object({ action: z.literal("route"), revision, defaultId: z.uuid(), routes: routesSchema }),
  z.object({ action: z.literal("models"), profile: connection }),
  z.object({ action: z.literal("test"), profile: connection.extend({ model }) })
]);
export type AiAction = z.infer<typeof aiAction>;
export type Profile = Omit<Extract<AiAction, { action: "save" }>["profile"], "apiKey" | "id"> & { id: string };
export type AiSettings = {
  revision: number; profiles: Profile[]; defaultId: string | null; routes: z.infer<typeof routesSchema>;
};
