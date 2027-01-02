import { useEffect, useMemo, useState } from "react";
import { lookupAmapPoint } from "./amapClient";
import {
  loadBaiduMapApi,
  resolveBaiduPointRegion,
  type FootprintMapPoint,
  type FootprintPlace
} from "./baiduMapSdk";
import { mergeRegionIntoPlace, parseVisitRegion } from "./footprintVisitReview";
import { lookupOsmPlaceAtPoint } from "./osmMapService";
import { mapPoint } from "./placeSearch";

export type ResolvedPointRegion = {
  city?: string;
  district?: string;
};

export type RegionLookupOptions = {
  provider: "baidu" | "openstreetmap";
  apiKey?: string;
  amapUser?: string;
  timeoutMs?: number;
};

type EnrichablePlace = {
  city?: string;
  address?: string;
  center?: FootprintMapPoint;
};

const REGION_CACHE_STORAGE_KEY = "yuer:footprint-region-cache:v1";
const MAX_CACHED_REGIONS = 500;
const MAX_BACKFILL_POINTS_PER_PASS = 12;

const memoryCache = new Map<string, ResolvedPointRegion>();
const inflightLookups = new Map<string, Promise<ResolvedPointRegion | undefined>>();
const attemptedKeys = new Set<string>();
let storageLoaded = false;

export function footprintRegionCacheKey(point: FootprintMapPoint): string {
  const system = point.coordinateSystem ?? "wgs84";
  return `${system}:${point.lat.toFixed(4)},${point.lng.toFixed(4)}`;
}

function hydrateMemoryCache(): void {
  if (storageLoaded || typeof localStorage === "undefined") return;
  storageLoaded = true;
  try {
    const raw = localStorage.getItem(REGION_CACHE_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, ResolvedPointRegion>;
    if (!parsed || typeof parsed !== "object") return;
    for (const [key, value] of Object.entries(parsed)) {
      if (value && typeof value === "object" && (typeof value.city === "string" || typeof value.district === "string")) {
        memoryCache.set(key, {
          city: typeof value.city === "string" ? value.city : undefined,
          district: typeof value.district === "string" ? value.district : undefined
        });
      }
    }
  } catch {
    // 忽略损坏或不可用的本地缓存。
  }
}

function persistMemoryCache(): void {
  if (typeof localStorage === "undefined") return;
  try {
    while (memoryCache.size > MAX_CACHED_REGIONS) {
      const oldestKey = memoryCache.keys().next().value;
      if (!oldestKey) break;
      memoryCache.delete(oldestKey);
    }
    localStorage.setItem(REGION_CACHE_STORAGE_KEY, JSON.stringify(Object.fromEntries(memoryCache)));
  } catch {
    // 浏览器禁用或配额满时保留内存缓存即可。
  }
}

export function readCachedFootprintRegion(point: FootprintMapPoint): ResolvedPointRegion | undefined {
  hydrateMemoryCache();
  return memoryCache.get(footprintRegionCacheKey(point));
}

export function writeCachedFootprintRegion(point: FootprintMapPoint, region: ResolvedPointRegion): void {
  if (!region.city && !region.district) return;
  hydrateMemoryCache();
  const key = footprintRegionCacheKey(point);
  memoryCache.delete(key);
  memoryCache.set(key, region);
  persistMemoryCache();
}

export function resetFootprintRegionCacheForTests(): void {
  memoryCache.clear();
  inflightLookups.clear();
  attemptedKeys.clear();
  storageLoaded = false;
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T | undefined> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value: T | undefined) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(value);
    };
    const timer = setTimeout(() => finish(undefined), timeoutMs);
    promise.then((value) => finish(value)).catch(() => finish(undefined));
  });
}

async function queryPointRegion(
  point: FootprintMapPoint,
  options: RegionLookupOptions
): Promise<ResolvedPointRegion | undefined> {
  const timeoutMs = options.timeoutMs ?? 4000;

  if (options.amapUser) {
    const places = await withTimeout(lookupAmapPoint(options.amapUser, point), timeoutMs);
    const first = places?.[0];
    if (first) {
      const parsed = parseVisitRegion(first);
      if (parsed.district || parsed.city) return parsed;
    }
  }

  if (options.provider === "baidu" && (typeof window !== "undefined" && (window.BMap || options.apiKey))) {
    const baiduApi = typeof window !== "undefined" && window.BMap
      ? window.BMap
      : options.apiKey
        ? await withTimeout(loadBaiduMapApi(options.apiKey), timeoutMs)
        : undefined;
    if (baiduApi) {
      const resolved = await withTimeout(resolveBaiduPointRegion(baiduApi, point), timeoutMs);
      if (resolved?.district || resolved?.city) return resolved;
    }
  }

  const wgs84 = mapPoint(point, "wgs84");
  const osmPlace = await withTimeout(lookupOsmPlaceAtPoint(wgs84.lat, wgs84.lng), timeoutMs);
  if (osmPlace && !osmPlace.custom) {
    const parsed = parseVisitRegion(osmPlace);
    if (parsed.district || parsed.city) return parsed;
  }

  return undefined;
}

function lookupSourceTag(options: RegionLookupOptions): string {
  if (options.amapUser) return "amap";
  if (options.provider === "baidu" && typeof window !== "undefined" && (window.BMap || options.apiKey)) {
    return "baidu";
  }
  return "osm";
}

export async function resolveFootprintPointRegion(
  point: FootprintMapPoint,
  options: RegionLookupOptions
): Promise<ResolvedPointRegion | undefined> {
  const cached = readCachedFootprintRegion(point);
  if (cached?.district) return cached;

  const key = footprintRegionCacheKey(point);
  const attemptKey = `${lookupSourceTag(options)}:${key}`;
  const existing = inflightLookups.get(attemptKey);
  if (existing) return existing;

  const lookup = queryPointRegion(point, options)
    .then((resolved) => {
      if (resolved?.district) {
        writeCachedFootprintRegion(point, resolved);
        return resolved;
      }
      if (resolved?.city && !cached?.city) {
        writeCachedFootprintRegion(point, resolved);
      }
      attemptedKeys.add(attemptKey);
      return resolved ?? cached;
    })
    .catch(() => {
      attemptedKeys.add(attemptKey);
      return cached;
    })
    .finally(() => {
      inflightLookups.delete(attemptKey);
    });

  inflightLookups.set(attemptKey, lookup);
  return lookup;
}

export async function enrichFootprintPlaceRegion<Place extends Pick<FootprintPlace, "city" | "address" | "lat" | "lng" | "coordinateSystem">>(
  place: Place,
  options: RegionLookupOptions
): Promise<Place> {
  if (parseVisitRegion(place).district) return place;
  if (!Number.isFinite(place.lat) || !Number.isFinite(place.lng)) return place;
  const resolved = await resolveFootprintPointRegion(
    { lat: place.lat, lng: place.lng, coordinateSystem: place.coordinateSystem },
    options
  );
  return mergeRegionIntoPlace(place, resolved);
}

export function useEnrichedFootprintPlaces<Place extends EnrichablePlace>(
  places: readonly Place[],
  enabled: boolean,
  options: RegionLookupOptions
): Place[] {
  const [resolvedMap, setResolvedMap] = useState<Record<string, ResolvedPointRegion>>({});

  const sourceTag = lookupSourceTag(options);

  const missingPoints = useMemo(() => {
    const unique = new Map<string, FootprintMapPoint>();
    for (const place of places) {
      if (!place.center || !Number.isFinite(place.center.lat) || !Number.isFinite(place.center.lng)) continue;
      if (parseVisitRegion(place).district) continue;
      const key = footprintRegionCacheKey(place.center);
      const attemptKey = `${sourceTag}:${key}`;
      const cached = resolvedMap[key] ?? readCachedFootprintRegion(place.center);
      if (cached?.district || attemptedKeys.has(attemptKey)) continue;
      if (!unique.has(key)) unique.set(key, place.center);
    }
    return [...unique.entries()].slice(0, MAX_BACKFILL_POINTS_PER_PASS);
  }, [places, resolvedMap, sourceTag]);

  useEffect(() => {
    if (!enabled || !missingPoints.length) return;
    let cancelled = false;

    void (async () => {
      for (const [key, point] of missingPoints) {
        if (cancelled) return;
        const resolved = await resolveFootprintPointRegion(point, { ...options, timeoutMs: options.timeoutMs ?? 3500 });
        if (cancelled) return;
        if (resolved?.district || resolved?.city) {
          setResolvedMap((current) => {
            const prev = current[key];
            if (prev?.city === resolved.city && prev?.district === resolved.district) return current;
            return { ...current, [key]: resolved };
          });
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [enabled, missingPoints, options.provider, options.apiKey, options.amapUser, options.timeoutMs]);

  return useMemo(() => {
    let changed = false;
    const next = places.map((place) => {
      if (!place.center || parseVisitRegion(place).district) return place;
      const key = footprintRegionCacheKey(place.center);
      const region = resolvedMap[key] ?? readCachedFootprintRegion(place.center);
      if (!region) return place;
      const merged = mergeRegionIntoPlace(place, region);
      if (merged !== place) changed = true;
      return merged;
    });
    return changed ? next : (places as Place[]);
  }, [places, resolvedMap]);
}
