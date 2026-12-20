import gcoord from "gcoord";
import { distanceMetersBetween, type GeoPoint } from "../../shared/geo.js";
import type { FootprintMapPoint, FootprintPlace } from "./baiduMapSdk";

export type PlaceScope = { city?: string; near?: GeoPoint };
// 0 表示按指定城市检索；只有手动选择不限城市时才允许无范围请求。
export function searchRadii({ near, city }: PlaceScope): number[] {
  return near ? (city ? [5, 20, 0] : [5, 20]) : [0];
}

export const cityName = (value?: string) => value?.trim().replace(/市$/, "") ?? "";

export function mapPoint(point: FootprintMapPoint, system: "bd09" | "wgs84") {
  const from = point.coordinateSystem === "bd09" ? gcoord.BD09 : gcoord.WGS84;
  const to = system === "bd09" ? gcoord.BD09 : gcoord.WGS84;
  const [lng, lat] = gcoord.transform([point.lng, point.lat], from, to);
  return { lat, lng, coordinateSystem: system };
}

export function rankPlaces<T extends FootprintPlace>(places: T[], { city, near }: PlaceScope) {
  const selected = cityName(city);
  const seen = new Set<string>();
  return places.flatMap(place => {
    const distanceMeters = place.distanceMeters ?? (near ? distanceMetersBetween(near, place) : undefined);
    const actual = cityName(place.city);
    if (selected && actual && selected !== actual) return [];
    // 缺少行政区时只接受附近的候选，不能把异地结果当成本地地点。
    if ((!selected || !actual) && (near || selected) && (distanceMeters ?? Infinity) > 20_000) return [];
    if (seen.has(place.id)) return [];
    seen.add(place.id);
    return [distanceMeters === undefined ? place : { ...place, distanceMeters }];
  }).sort((a,b) => (a.distanceMeters ?? Infinity) - (b.distanceMeters ?? Infinity)).slice(0, 8);
}

export function distanceLabel(meters?: number) {
  if (meters === undefined) return "";
  return meters < 1000 ? `${Math.round(meters)} 米` : `${(meters / 1000).toFixed(1)} 公里`;
}
