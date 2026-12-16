import type express from "express";
import { aiAction, type AiSettings, type Feature, type Profile } from "../shared/aiSettings.js";
import { ApiError, completeModel, listModels, normalizeEndpoint, type Connection } from "./modelClient.js";

export type AiState = Omit<AiSettings, "profiles"> & { profiles: (Profile & Connection)[] };
export type AiRepository = {
  load(actor: string): Promise<AiState | null>;
  save(actor: string, state: AiState): Promise<boolean>;
};

export function resolveModel(state: AiState | null, feature: Feature): Connection | undefined {
  const route = state?.routes[feature];
  const profile = state?.profiles.find(p => p.id === (route?.profileId ?? state.defaultId));
  if (!profile) return;
  return { ...profile, model: route?.model ?? profile.model };
}

export function registerAiSettings(app: express.Express, repository: AiRepository, identity: (req: express.Request) => string | undefined) {
  app.all("/api/ai-settings", async (req, res) => {
    res.set("Cache-Control", "no-store");
    const actor = identity(req);
    if (!actor) return res.status(401).json({ message: "请先登录。" });
    const conflict = () => res.status(409).json({ message: "配置已在其他设备更新，请刷新后再试。" });
    try {
      const state: AiState = await repository.load(actor) ?? { revision: 0, defaultId: null, profiles: [], routes: {} };
      const reply = () => res.json({ revision: state.revision, defaultId: state.defaultId, routes: state.routes,
        profiles: state.profiles.map(({ id, name, protocol, auth, model, baseUrl }) => ({ id, name, protocol, auth, model, baseUrl })) });
      if (req.method === "GET") return reply();
      const parsed = aiAction.safeParse(req.body);
      if (!parsed.success || req.method !== "POST") return res.status(400).json({ message: "请检查配置名称、地址、密钥和模型。" });
      const command = parsed.data;
      if ("revision" in command && state.revision !== command.revision) return conflict();
      const find = (id?: string) => state.profiles.find(p => p.id === id);
      if (command.action === "delete") {
        if (!find(command.id)) return conflict();
        state.profiles = state.profiles.filter(p => p.id !== command.id);
        if (state.defaultId === command.id) state.defaultId = state.profiles[0]?.id ?? null;
        state.routes = Object.fromEntries(Object.entries(state.routes).filter(([, r]) => r.profileId !== command.id));
      } else if (command.action === "route") {
        if (!find(command.defaultId) || Object.values(command.routes).some(r => !find(r.profileId))) return conflict();
        state.defaultId = command.defaultId;
        state.routes = command.routes;
      } else {
        const { protocol, id, auth, apiKey, model, name } = command.profile;
        const baseUrl = normalizeEndpoint(command.profile.baseUrl);
        const previous = find(id);
        const secret = apiKey || (previous?.baseUrl === baseUrl && previous.protocol === protocol ? previous.apiKey : undefined);
        if (!secret || /\s/.test(secret) || (id && !previous)) {
          return res.status(400).json({ message: "请填写密钥。更换地址或协议后需要重新输入。" });
        }
        const target: Connection = { protocol, auth, baseUrl, model: model ?? "", apiKey: secret };
        if (command.action === "models") return res.json({ models: await listModels(target) });
        if (command.action === "test") {
          await completeModel(target, { messages: [{ role: "user", content: "Reply with OK." }], maxTokens: 256, timeoutMs: 20000 });
          return res.json({ ok: true });
        }
        if (!previous && state.profiles.length >= 12) return res.status(400).json({ message: "最多保存 12 套配置。" });
        const saved = { ...target, id: id ?? crypto.randomUUID(), name: name! };
        if (previous && (previous.baseUrl !== baseUrl || previous.protocol !== protocol)) {
          for (const route of Object.values(state.routes)) if (route.profileId === previous.id) delete route.model;
        }
        if (previous) Object.assign(previous, saved);
        else state.profiles.push(saved);
        state.defaultId ??= saved.id;
      }
      state.revision++;
      if (!await repository.save(actor, state)) return conflict();
      return reply();
    } catch (err) {
      if (err instanceof ApiError) return res.status(err.status).json({ message: err.message });
      return res.status(503).json({ message: "暂时无法访问个人 AI 配置，请稍后重试。" });
    }
  });
}
