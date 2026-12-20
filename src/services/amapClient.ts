import type { AmapAction, AmapResult, AmapStatus } from "../../shared/placeSearch";
import { apiFetch } from "./emailAuth";
import { mapPoint } from "./placeSearch";
import type { FootprintMapPoint } from "./baiduMapSdk";

type Lookup = Extract<AmapAction, { action: "search" | "reverse" }>;
export class AmapError extends Error {}

export function requestAmap(user: string, data?: Exclude<AmapAction, Lookup>): Promise<AmapStatus>;
export function requestAmap(user: string, data: Lookup, signal?: AbortSignal): Promise<AmapResult>;
export async function requestAmap(user: string, data?: AmapAction, signal?: AbortSignal) {
  const response = await apiFetch("/api/amap", {
    method: data ? "POST" : "GET",
    headers: { Authorization: "Bearer " + user, "Content-Type": "application/json" },
    signal,
    body: data && JSON.stringify(data)
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) throw new AmapError(result?.message ?? "无法连接高德服务。");
  return result;
}

export async function lookupAmapPoint(user: string, point: FootprintMapPoint) {
  const result = await requestAmap(user, { action: "reverse", near: mapPoint(point, "wgs84") });
  return result.places.map((place) => ({ ...place, ...mapPoint(place, point.coordinateSystem ?? "wgs84") }));
}
