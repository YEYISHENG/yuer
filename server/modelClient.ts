import { lookup } from "node:dns/promises";
import ipaddr from "ipaddr.js";
import { z } from "zod";
import { presets, type Profile } from "../shared/aiSettings.js";
import { buildMessages } from "./aiMemory.js";

export class ApiError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) { super(message); }
}
export type Connection = Pick<Profile, "protocol" | "baseUrl" | "auth" | "model"> & { apiKey: string };
const official = new Set(presets.flatMap(([, , url]) => url ? [new URL(url).hostname] : []));

export function normalizeEndpoint(input: string) {
  const parsed = z.url({ protocol: /^https$/ }).safeParse(input);
  const invalid = new ApiError(400, "INVALID_ENDPOINT", "请使用公网 HTTPS 接口地址，不含密钥、参数或片段。");
  if (!parsed.success) throw invalid;
  const url = new URL(input);
  if (url.username || url.password || url.search || url.hash || !url.hostname.includes(".") ||
      ipaddr.isValid(url.hostname) || url.hostname.includes(":") || /\.(local|internal|localhost|lan)\.?$/i.test(url.hostname)) throw invalid;
  const path = url.pathname.replace(/\/+$/, "").replace(/\/(chat\/completions|messages|responses|models)$/, "");
  return url.origin + (path || (official.has(url.hostname) ? "/v1" : ""));
}

async function requestModel(target: Connection, path: string, body?: object, timeout = 30000) {
  const base = target.baseUrl.replace(/\/+$/, "");
  const host = new URL(base).hostname;
  try {
    if (!official.has(host)) {
      const addresses = await lookup(host, { all: true });
      if (!addresses.length || addresses.some(a => ipaddr.process(a.address).range() !== "unicast")) {
        throw new ApiError(400, "INVALID_ENDPOINT", "中转站需使用公网域名。");
      }
    }
    const headers = new Headers({ "Content-Type": "application/json" });
    if (target.protocol === "messages") headers.set("anthropic-version", "2023-06-01");
    if (target.protocol === "messages" && target.auth !== "bearer") headers.set("x-api-key", target.apiKey);
    else headers.set("Authorization", "Bearer " + target.apiKey);
    const res = await fetch(base + path, { method: body ? "POST" : "GET", headers, redirect: "error",
      body: body && JSON.stringify(body), signal: AbortSignal.timeout(timeout) });
    if (!res.ok) throw new ApiError(502, "MODEL_REQUEST_FAILED",
      `服务商返回 HTTP ${res.status}，请检查接口地址、协议、密钥、模型和额度。`);
    return await res.json() as unknown;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err instanceof Error && /Timeout|Abort/.test(err.name)) throw new ApiError(504, "MODEL_TIMEOUT", "模型响应超时，请稍后重试。");
    throw new ApiError(502, "MODEL_UNAVAILABLE", "无法连接服务商或响应格式不正确，请检查地址和协议。");
  }
}

export async function listModels(target: Connection) {
  const data = z.object({ data: z.array(z.object({ id: z.string() })) }).safeParse(await requestModel(target, "/models", undefined, 15000));
  if (!data.success || !data.data.data.length) throw new ApiError(502, "NO_MODELS", "没有读取到模型，请手动填写模型名称。");
  return [...new Set(data.data.data.map(m => m.id).filter(id => id.length <= 200 && !id.includes(target.apiKey)))].sort();
}

const textPart = z.object({ type: z.string(), text: z.string().optional() });
const responseSchema = z.object({ output: z.array(z.object({ content: z.array(textPart).optional() })) });
const anthropicSchema = z.object({ content: z.array(textPart) });
const chatSchema = z.object({ choices: z.array(z.object({ message: z.object({ content: z.string() }) })) });

export async function completeModel(target: Connection, options: {
  messages?: ReadonlyArray<{ role: string; content: string }>;
  content?: string; attempt?: number; temperature?: number; maxTokens?: number; timeoutMs?: number;
}) {
  const messages = options.messages ?? buildMessages(options.content ?? "", options.attempt ?? 1);
  const system = messages.filter(m => m.role === "system").map(m => m.content).join("\n");
  const input = messages.filter(m => m.role !== "system");
  const model = target.model;
  const limit = options.maxTokens ?? 1200;
  const send = (path: string, body: object) => requestModel(target, path, body, options.timeoutMs);
  let output: string | undefined;
  if (target.protocol === "messages") {
    const result = anthropicSchema.safeParse(await send("/messages", { model, system: system || undefined, messages: input, max_tokens: limit }));
    output = result.data?.content.filter(p => p.type === "text").map(p => p.text).join("");
  } else if (target.protocol === "responses") {
    const result = responseSchema.safeParse(await send("/responses", {
      model, instructions: system || undefined, input, max_output_tokens: limit, store: false
    }));
    output = result.data?.output.flatMap(item => item.content ?? []).filter(p => p.type === "output_text").map(p => p.text).join("");
  } else {
    const deepseek = new URL(target.baseUrl).hostname === "api.deepseek.com";
    const result = chatSchema.safeParse(await send("/chat/completions", {
      model, messages, ...(new URL(target.baseUrl).hostname === "api.openai.com"
        ? { max_completion_tokens: limit } : { max_tokens: limit, temperature: options.temperature ?? (options.attempt === 1 ? 0.35 : 0.1) }),
      ...(deepseek && { thinking: { type: "disabled" } })
    }));
    output = result.data?.choices[0]?.message.content;
  }
  if (!output?.trim() || output.includes(target.apiKey)) throw new ApiError(502, "EMPTY_MODEL_OUTPUT", "模型未返回有效文本，请检查所选协议和模型。");
  return output;
}
