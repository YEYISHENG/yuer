import { previewFilename } from "../shared/mediaPreview.js";
import type { AmapRepository } from "./amap.js";
import type { AiRepository } from "./aiSettings.js";
import inject from "light-my-request";
import { createApp, type MediaFiles, type GenerationWork } from "./index.js";
import { InMemoryPartnerSpaceStore, type V2StoreSnapshot } from "./partnerSpace.js";

export type CloudState = { revision: number; snapshot: V2StoreSnapshot | Pick<V2StoreSnapshot, "accounts"> | null };
type Cloud = {
  amapRepository?: AmapRepository;
  aiRepository?: AiRepository;
  files: MediaFiles;
  authenticate(token: string): Promise<string | null>;
  load(user: string, invite: string | null): Promise<CloudState>;
  commit(user: string, revision: number, snapshot: V2StoreSnapshot): Promise<boolean>;
};

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type, apikey",
  "Access-Control-Allow-Methods": "GET,POST,PATCH,DELETE,PUT,OPTIONS",
  "Cache-Control": "private, no-store"
};

class RequestStore extends InMemoryPartnerSpaceStore {
  changed = false;
  protected override afterMutation() { this.changed = true; }
}

export function cloudHandler(cloud: Cloud) {
  return async (request: Request): Promise<Response> => {
    const error = (status: number, message: string) => Response.json({ message }, { status, headers: cors });
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    const method = request.method;
    if (method !== "GET" && method !== "POST" && method !== "DELETE" && method !== "PATCH" && method !== "PUT") return error(405, "不支持该方法");
    const url = new URL(request.url);
    const path = url.pathname.replace(/^\/yuer\//, "/");
    if (!path.startsWith("/api/")) return error(404, "接口不存在");
    try {
      const token = request.headers.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
      const user = token && await cloud.authenticate(token);
      if (!user) return error(401, "请重新登录。");
      const payload = await request.text();
      if (Buffer.byteLength(payload) > 5 * 1024 * 1024) return error(413, "文件过大");
      let invite = null;
      if (path === "/api/v2/invitations/accept" && request.method === "POST") {
        try { invite = JSON.parse(payload).code.trim(); } catch { return error(400, "请输入邀请码。"); }
      }
      const work: GenerationWork = {};
      for (let attempt = 0; attempt < 3; attempt++) {
        const store = new RequestStore();
        const { revision, snapshot } = !path.startsWith("/api/v2/")
          ? { revision: 0, snapshot: null } : await cloud.load(user, invite);
        if (snapshot) store.importSnapshot({ ...store.exportSnapshot(), ...snapshot });
        store.changed = false;
        // 新文件先上传，旧文件在数据库确认不再引用后才移除。
        const uploaded: string[] = [];
        const removed: string[] = [];
        const app = createApp({
          work, partnerSpaceStore: store, verifyUser: async () => user, aiRepository: cloud.aiRepository,
          amapRepository: cloud.amapRepository,
          files: {
            read: name => cloud.files.read(name),
            async write(name, data, mime) {
              await cloud.files.write(name, data, mime);
              uploaded.push(name);
            },
            async remove(name) { removed.push(name); }
          }
        });
        const result = await inject(app, {
          method, url: path + url.search,
          headers: { authorization: "Bearer " + user, "content-type": "application/json" },
          payload: payload || undefined
        });
        const changed = result.statusCode < 300 && store.changed;
        let committed = false;
        try {
          committed = changed && await cloud.commit(user, revision, store.exportSnapshot());
        } catch (error) {
          // 写入响应丢失时只清理已确认解除引用的文件，不重复提交业务操作。
          if (!uploaded.length && !removed.length) throw error;
          const current = (await cloud.load(user, null)).snapshot;
          if (!current || !("mediaAssets" in current)) throw error;
          const names = new Set(current.mediaAssets.flatMap(asset =>
            asset.filename && asset.hasPreview ? [asset.filename, previewFilename(asset.filename)] : [asset.filename]
          ));
          if (uploaded.some(name => !names.has(name)) || removed.some(name => names.has(name))) throw error;
          committed = true;
        }
        const cleanup = await Promise.allSettled((committed ? removed : uploaded).map(async name => {
          try {
            await cloud.files.remove(name);
          } catch {
            await cloud.files.remove(name);
          }
        }));
        if (cleanup.some(item => item.status === "rejected")) console.error("Media cleanup failed");
        if (changed && !committed) continue;
        if (result.statusCode >= 500 && !String(result.headers["content-type"]).startsWith("application/json")) return error(503, "云端服务暂不可用。");
        const headers = new Headers(cors);
        headers.set("Content-Type", String(result.headers["content-type"] ?? "application/json"));
        return new Response(result.statusCode === 204 ? null : new Uint8Array(result.rawPayload), { status: result.statusCode, headers });
      }
      return error(409, "对方也在更新，请刷新重试。");
    } catch (e) {
      console.error("Cloud request failed", e instanceof Error ? e.name : "unknown");
      return error(503, "云端服务暂不可用。");
    }
  };
}
