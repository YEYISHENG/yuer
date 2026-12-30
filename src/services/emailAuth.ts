import { createClient } from "@supabase/supabase-js";

const url = import.meta.env?.VITE_SUPABASE_URL;
const key = import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY;
const edge = import.meta.env?.VITE_SUPABASE_EDGE === "true";
if ((edge || url || key) && (!url || !key?.startsWith("sb_publishable_"))) {
  throw new Error("请检查 Supabase 认证配置。");
}

export const supabase = url && key ? createClient(url, key) : null;
export const emailAuth = supabase?.auth ?? null;

export async function apiFetch(path: string, init: RequestInit = {}) {
  if (!emailAuth) return fetch(path, init);
  const { data: { session } } = await emailAuth.getSession();
  if (!session) throw new Error("请重新登录。");
  const headers = new Headers(init.headers);
  const expected = headers.get("Authorization");
  if (expected && expected !== "Bearer " + session.user.id) throw new Error("账号已切换，请刷新后重试。");
  headers.set("Authorization", "Bearer " + session.access_token);
  const endpoint = edge ? new URL("/functions/v1/yuer" + path, url) : path;
  return fetch(endpoint, { ...init, headers });
}
