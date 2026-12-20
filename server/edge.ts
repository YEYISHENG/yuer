import { cloudHandler } from "./cloud.js";

declare const Deno: { serve(handler: (request: Request) => Promise<Response>): void };
const url = process.env.SUPABASE_URL!;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const headers = { apikey: key, Authorization: "Bearer " + key, "Content-Type": "application/json" };

async function rpc<T>(name: string, body: object): Promise<T> {
  const response = await fetch(url + "/rest/v1/rpc/" + name, {
    method: "POST", headers, body: JSON.stringify(body)
  });
  if (!response.ok) throw new Error("Database request failed");
  return response.json() as Promise<T>;
}

const bucket = url + "/storage/v1/object/yuer-media";
Deno.serve(cloudHandler({
  amapRepository: {
    load: actor => rpc("yuer_amap_read", { actor }),
    save: (actor, data) => rpc("yuer_amap_write", { actor, data })
  },
  aiRepository: {
    load: actor => rpc("yuer_ai_read", { actor }),
    save: (actor, data) => rpc("yuer_ai_write", { actor, data })
  },
  files: {
    async write(name, bytes, mime) {
      const response = await fetch(bucket + "/" + encodeURIComponent(name), {
        method: "POST", headers: { ...headers, "Content-Type": mime }, body: new Uint8Array(bytes)
      });
      if (!response.ok) throw new Error("Upload failed");
    },
    async read(name) {
      const response = await fetch(bucket + "/" + encodeURIComponent(name), { headers });
      if (!response.ok) throw new Error("Download failed");
      return Buffer.from(await response.arrayBuffer());
    },
    async remove(name) {
      const response = await fetch(bucket, { method: "DELETE", headers, body: JSON.stringify({ prefixes: [name] }) });
      if (!response.ok) throw new Error("Delete failed");
    }
  },
  async authenticate(token) {
    const result = await fetch(url + "/auth/v1/user", {
      headers: { apikey: key, Authorization: "Bearer " + token }
    });
    if (result.status === 401 || result.status === 403) return null;
    if (!result.ok) throw new Error("Auth unavailable");
    const user = await result.json() as { id: string; email_confirmed_at?: string };
    return user.email_confirmed_at ? user.id : null;
  },
  load: (actor, invite) => rpc("yuer_load", { actor, invite }),
  commit: (actor, expected, data) => rpc("yuer_commit", { actor, expected, data })
}));
