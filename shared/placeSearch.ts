import { distanceMetersBetween, type GeoPoint } from "./geo.js";
import type { V3FootprintCoordinateSystem } from "./partnerSpaceContracts.js";

export type FootprintPlace = {
  id: string;
  name: string;
  address: string;
  city: string;
  category?: string;
  detailUrl?: string;
  phoneNumber?: string;
  representativeImageUrl?: string;
  lat: number;
  lng: number;
  distanceMeters?: number;
  coordinateSystem: V3FootprintCoordinateSystem;
  custom?: boolean;
};

export type PlaceScope = { city?: string; near?: GeoPoint };
// 0 表示按指定城市检索；只有手动选择不限城市时才允许无范围请求。
export function searchRadii({ near, city }: PlaceScope): number[] {
  return near ? (city ? [5, 20, 0] : [5, 20]) : [0];
}

export const cityName = (value?: string) => value?.trim().replace(/市$/, "") ?? "";

export function rankPlaces<T extends FootprintPlace>(places: T[], { city, near }: PlaceScope) {
  const selected = cityName(city);
  const seen = new Set<string>();
  return places
    .flatMap((place) => {
      const distanceMeters = place.distanceMeters ?? (near ? distanceMetersBetween(near, place) : undefined);
      const actual = cityName(place.city);
      if (selected && actual && selected !== actual) return [];
      // 缺少行政区时只接受附近的候选，不能把异地结果当成本地地点。
      if ((!selected || !actual) && (near || selected) && (distanceMeters ?? Infinity) > 20_000) return [];
      if (seen.has(place.id)) return [];
      seen.add(place.id);
      return [distanceMeters === undefined ? place : { ...place, distanceMeters }];
    })
    .sort((a, b) => (a.distanceMeters ?? Infinity) - (b.distanceMeters ?? Infinity))
    .slice(0, 8);
}

export type AmapStatus = { configured: boolean; enabled: boolean };
export type AmapResult = { city: string; places: FootprintPlace[] };
export type AmapAction =
  | { action: "save"; key: string }
  | { action: "toggle"; enabled: boolean }
  | { action: "delete" }
  | { action: "search"; keyword: string; near?: GeoPoint; city?: string; all?: boolean }
  | { action: "reverse"; near: GeoPoint };
