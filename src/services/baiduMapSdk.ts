import type { FootprintPlace } from "../../shared/placeSearch.js";
export type { FootprintPlace } from "../../shared/placeSearch.js";
import { rankPlaces, searchRadii } from "./placeSearch.js";
import type { FootprintCoordinateSystem } from "./footprintMapProvider";

export type FootprintMapPoint = {
  lat: number;
  lng: number;
  coordinateSystem?: FootprintCoordinateSystem;
};

export type BaiduMapPoint = {
  lat: number;
  lng: number;
  coordinateSystem: "bd09";
};

export type BaiduFootprintPlace = FootprintPlace & {
  coordinateSystem: "bd09";
};

export function createCustomFootprintPlace(
  lat: number,
  lng: number,
  coordinateSystem: FootprintCoordinateSystem,
  options?: { name?: string; address?: string; city?: string }
): FootprintPlace {
  const fixedLat = Number(lat.toFixed(6));
  const fixedLng = Number(lng.toFixed(6));
  return {
    id: `pin:${coordinateSystem}:${fixedLat}:${fixedLng}`,
    name: options?.name?.trim() || "地图标记点",
    address: options?.address?.trim() || `${fixedLat.toFixed(4)}, ${fixedLng.toFixed(4)}`,
    city: options?.city?.trim() || "",
    lat: fixedLat,
    lng: fixedLng,
    coordinateSystem,
    custom: true
  };
}

export type BaiduPoint = {
  lat: number;
  lng: number;
};

export type BaiduPixel = {
  x: number;
  y: number;
};

export type BaiduSize = {
  width: number;
  height: number;
};

export type BaiduBounds = {
  extend(point: BaiduPoint): void;
};

export type BaiduMap = {
  checkResize?(): void;
  getCenter?(): BaiduPoint;
  centerAndZoom(point: BaiduPoint, zoom: number): void;
  panTo(point: BaiduPoint): void;
  enableScrollWheelZoom(enabled?: boolean): void;
  addControl(control: unknown): void;
  addOverlay(overlay: unknown): void;
  removeOverlay(overlay: unknown): void;
  reset(): void;
  clearOverlays(): void;
  setZoom(zoom: number): void;
  getZoom(): number;
  getMapType?(): { getMaxZoom(): number };
  getBounds(): { getSouthWest(): BaiduPoint; getNorthEast(): BaiduPoint };
  getDistance(start: BaiduPoint, end: BaiduPoint): number;
  pointToPixel(point: BaiduPoint): BaiduPixel;
  pixelToPoint(pixel: BaiduPixel): BaiduPoint;
  setViewport(points: BaiduPoint[], options?: { margins?: number[]; zoomFactor?: number; enableAnimation?: boolean }): void;
  setMapStyle?(style: { style: string }): void;
  addEventListener(eventName: string, handler: (event: BaiduMapEvent) => void): void;
  removeEventListener(eventName: string, handler: (event: BaiduMapEvent) => void): void;
};

export type BaiduMapEvent = {
  point: BaiduPoint;
  overlay?: Pick<BaiduLabel, "__activateFootprint">;
};

export type BaiduGeolocationEvent = {
  point: BaiduPoint;
  address?: string;
};

export type BaiduGeolocationControl = {
  location(): void;
  addEventListener(eventName: string, handler: (event: BaiduGeolocationEvent) => void): void;
  removeEventListener(eventName: string, handler: (event: BaiduGeolocationEvent) => void): void;
  getContainer?(): HTMLElement | null;
};

type BaiduPlacePoi = {
  uid?: string;
  title?: string;
  address?: string;
  city?: string;
  province?: string;
  phoneNumber?: string;
  src_type?: string;
  url?: string;
  detailUrl?: string;
  image_url?: string;
  imageUrl?: string;
  photo_url?: string;
  detail_info?: { image_url?: string; imageUrl?: string };
  point?: BaiduPoint;
};

type BaiduLocalSearchResult = {
  getCurrentNumPois(): number;
  getPoi(index: number): BaiduPlacePoi | null;
};

type BaiduLocalSearch = {
  getStatus(): number;
  search(keyword: string): void;
  searchNearby?(keyword: string, center: BaiduPoint, radius: number): void;
};

type BaiduGeocoderResult = {
  addressComponents?: { province?: string; city?: string; district?: string };
  surroundingPois?: BaiduPlacePoi[];
};

type BaiduGeocoder = {
  getLocation(
    point: BaiduPoint,
    callback: (result: BaiduGeocoderResult | null) => void,
    options?: { poiRadius?: number; numPois?: number }
  ): void;
};

type BaiduLabel = {
  __activateFootprint?: () => void;
  setStyle(style: Record<string, string>): void;
  addEventListener(eventName: string, handler: (event: BaiduMapEvent) => void): void;
};

export type BaiduMapApi = {
  Map: new (element: HTMLElement, options?: { enableMapClick?: boolean }) => BaiduMap;
  Point: new (lng: number, lat: number) => BaiduPoint;
  Bounds: new () => BaiduBounds;
  NavigationControl: new (options?: unknown) => unknown;
  GeolocationControl: new (options?: { anchor?: number; offset?: BaiduSize; showAddressBar?: boolean; enableAutoLocation?: boolean }) => BaiduGeolocationControl;
  ScaleControl: new (options?: unknown) => unknown;
  Circle: new (center: BaiduPoint, radius: number, options?: unknown) => unknown;
  Marker: new (point: BaiduPoint, options?: unknown) => unknown;
  Size: new (width: number, height: number) => BaiduSize;
  Convertor: new () => {
    translate(points: BaiduPoint[], from: number, to: number, callback: (result: { status: number; points?: BaiduPoint[] }) => void): void;
  };
  LocalSearch: new (
    map: BaiduMap | string,
    options: { pageCapacity: number; onSearchComplete: (result: BaiduLocalSearchResult) => void }
  ) => BaiduLocalSearch;
  Geocoder: new () => BaiduGeocoder;
  Label: new (content: string, point: BaiduPoint, options?: { offset?: BaiduSize }) => BaiduLabel;
  BMAP_STATUS_SUCCESS?: number;
  ANCHOR_TOP_LEFT: number;
  ANCHOR_BOTTOM_LEFT: number;
  ANCHOR_BOTTOM_RIGHT?: number;
};

declare global {
  interface Window {
    BMap?: BaiduMapApi;
    BMAP_STATUS_SUCCESS?: number;
    BMAP_ANCHOR_BOTTOM_RIGHT?: number;
    __weixinExtBaiduMapInit?: () => void;
  }
}

function categoryLabel(source?: string): string | undefined {
  if (!source) return undefined;
  const categoryLabels: Record<string, string> = {
    cater: "餐饮",
    life: "生活服务",
    hotel: "住宿",
    scenic: "景点",
    shopping: "购物",
    education: "教育",
    medical: "医疗",
    traffic: "交通"
  };
  return categoryLabels[source] ?? source;
}

type BaiduAddressComponents = {
  province?: string;
  city?: string;
  district?: string;
};

function normalizeAdminToken(value: string | undefined): string {
  return (value ?? "").trim().replace(/市$/, "");
}

function composeBaiduAddress(parts: {
  province?: string;
  city?: string;
  district?: string;
  address?: string;
}): string {
  const province = parts.province?.trim() || "";
  const city = parts.city?.trim() || "";
  const district = parts.district?.trim() || "";
  const detail = parts.address?.trim() || "";

  const segments: string[] = [];
  const sameProvinceAndCity = Boolean(
    province && city && normalizeAdminToken(province) === normalizeAdminToken(city)
  );
  if (province && !sameProvinceAndCity) segments.push(province);
  if (city) segments.push(city);
  if (district && !detail.includes(district)) segments.push(district);
  if (detail) {
    // 若 detail 已自带城市或省市前缀，去掉重复前缀，避免拼接出「北京市 北京市 ...」
    let cleaned = detail;
    if (province && cleaned.startsWith(province)) {
      cleaned = cleaned.slice(province.length).replace(/^[\s，,·]+/, "");
    }
    if (city && cleaned.startsWith(city)) {
      cleaned = cleaned.slice(city.length).replace(/^[\s，,·]+/, "");
    }
    if (district && segments.includes(district) && cleaned.startsWith(district)) {
      cleaned = cleaned.slice(district.length).replace(/^[\s，,·]+/, "");
    }
    if (cleaned) segments.push(cleaned);
  }
  return segments.join(" ");
}

function toBaiduFootprintPlace(
  poi: BaiduPlacePoi,
  fallbackRegion?: BaiduAddressComponents
): BaiduFootprintPlace | null {
  if (!poi.title || !poi.point) return null;
  const category = categoryLabel(poi.src_type);
  const detailUrl = [poi.url, poi.detailUrl].find(isHttpUrl);
  const representativeImageUrl = [poi.image_url, poi.imageUrl, poi.photo_url, poi.detail_info?.image_url, poi.detail_info?.imageUrl].find(isHttpUrl);
  const province = poi.province?.trim() || fallbackRegion?.province?.trim() || "";
  const city = poi.city?.trim() || fallbackRegion?.city?.trim() || "";
  const sameCityAsFallback = !city || !fallbackRegion?.city
    || normalizeAdminToken(city) === normalizeAdminToken(fallbackRegion.city);
  const district = sameCityAsFallback ? fallbackRegion?.district?.trim() || "" : "";
  return {
    id: poi.uid || `${poi.point.lat}:${poi.point.lng}:${poi.title}`,
    name: poi.title,
    address: composeBaiduAddress({ province, city, district, address: poi.address }),
    city,
    ...(category ? { category } : {}),
    ...(detailUrl ? { detailUrl } : {}),
    ...(representativeImageUrl ? { representativeImageUrl } : {}),
    ...(poi.phoneNumber ? { phoneNumber: poi.phoneNumber } : {}),
    lat: poi.point.lat,
    lng: poi.point.lng,
    coordinateSystem: "bd09"
  };
}

function isHttpUrl(value: string | undefined): value is string {
  if (!value) return false;
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

export function searchBaiduPlacesAtPoint(
  api: BaiduMapApi,
  map: BaiduMap,
  point: BaiduPoint
): Promise<BaiduFootprintPlace[]> {
  return new Promise((resolve) => {
    const geocoder = new api.Geocoder();
    geocoder.getLocation(point, (result) => {
      const fallbackRegion = result?.addressComponents;
      resolve(
        (result?.surroundingPois ?? [])
          .map((poi) => toBaiduFootprintPlace(poi, fallbackRegion))
          .filter((place): place is BaiduFootprintPlace => place !== null)
          .map((place) => ({ ...place, distanceMeters: map.getDistance(point, new api.Point(place.lng, place.lat)) }))
          .sort((left, right) => (left.distanceMeters ?? Infinity) - (right.distanceMeters ?? Infinity))
          .slice(0, 8)
      );
    }, { poiRadius: 500, numPois: 8 });
  });
}

export async function resolveBaiduPointRegion(
  api: BaiduMapApi,
  point: FootprintMapPoint
): Promise<{ city?: string; district?: string } | undefined> {
  const [baiduPoint] = await convertPointsToBaidu(api, [point]);
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value: { city?: string; district?: string } | undefined) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(value);
    };
    const timer = setTimeout(() => finish(undefined), 4500);
    try {
      new api.Geocoder().getLocation(toBaiduPoint(api, baiduPoint), (result) => {
        const city = result?.addressComponents?.city?.trim() || undefined;
        const district = result?.addressComponents?.district?.trim() || undefined;
        finish(city || district ? { city, district } : undefined);
      }, { numPois: 0 });
    } catch {
      finish(undefined);
    }
  });
}

let baiduMapLoadPromise: Promise<BaiduMapApi> | null = null;
const baiduConversionCache = new Map<string, Promise<BaiduMapPoint>>();
let baiduConversionQueue: Promise<void> = Promise.resolve();
const maxBaiduConversionCacheEntries = 256;

export function resolveFootprintMapProvider(options: {
  provider?: string;
  apiKey?: string;
}): "baidu" | "openstreetmap" {
  return options.provider?.trim().toLowerCase() === "baidu" && Boolean(options.apiKey?.trim()) ? "baidu" : "openstreetmap";
}

export function loadBaiduMapApi(apiKey: string): Promise<BaiduMapApi> {
  if (typeof window === "undefined") return Promise.reject(new Error("Baidu Map API requires a browser window."));
  if (window.BMap) return Promise.resolve(window.BMap);
  if (baiduMapLoadPromise) return baiduMapLoadPromise;

  baiduMapLoadPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    const callbackName = "__weixinExtBaiduMapInit";

    window[callbackName] = () => {
      if (window.BMap) {
        resolve(window.BMap);
      } else {
        reject(new Error("Baidu Map API loaded without BMap."));
      }
    };

    script.src = `https://api.map.baidu.com/api?v=3.0&ak=${encodeURIComponent(apiKey)}&callback=${callbackName}`;
    script.async = true;
    script.onerror = () => reject(new Error("Failed to load Baidu Map API."));
    document.head.appendChild(script);
  });

  return baiduMapLoadPromise;
}

export async function resolveBaiduInspirationLocation(api: BaiduMapApi, point: FootprintMapPoint) {
  // 推荐只需要城区精度，经纬度先取整，再查询行政区。
  const coarse = { ...point, lat: Math.round(point.lat * 100) / 100, lng: Math.round(point.lng * 100) / 100 };
  const [center] = await convertPointsToBaidu(api, [coarse]);
  return new Promise<import("../../shared/partnerSpaceContracts").InspirationLocation | undefined>((resolve) => {
    new api.Geocoder().getLocation(toBaiduPoint(api, center), (result) => {
      const city = result?.addressComponents?.city?.trim();
      resolve(city ? {
        city,
        district: result?.addressComponents?.district?.trim() || undefined,
        lat: Math.round(center.lat * 100) / 100,
        lng: Math.round(center.lng * 100) / 100
      } : undefined);
    }, { numPois: 0 });
  });
}

export function toBaiduPoint(api: BaiduMapApi, point: FootprintMapPoint): BaiduPoint {
  return new api.Point(point.lng, point.lat);
}

export async function searchBaiduPlaces(
  api: BaiduMapApi,
  map: BaiduMap,
  query: string,
  near?: BaiduPoint,
  city?: string,
  signal?: AbortSignal
): Promise<BaiduFootprintPlace[]> {
  const keyword = query.trim();
  if (!keyword) return Promise.resolve([]);
  const successStatus = api.BMAP_STATUS_SUCCESS ?? (typeof window === "undefined" ? 0 : window.BMAP_STATUS_SUCCESS ?? 0);

  for (const radius of searchRadii({ near, city })) {
    signal?.throwIfAborted();
    const results = await new Promise<BaiduFootprintPlace[]>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error("地点检索超时")), 9000);
      const search = new api.LocalSearch(city || map, {
        pageCapacity: 30,
        onSearchComplete(result) {
          clearTimeout(timeout);
          const status = search.getStatus();
          if (status !== successStatus) {
            if (status === 2) resolve([]);
            else reject(new Error("百度地图地点检索失败。"));
            return;
          }
          const places: BaiduFootprintPlace[] = [];
          for (let index = 0; index < Math.min(result.getCurrentNumPois(), 30); index++) {
            const poi = result.getPoi(index);
            const place = poi && toBaiduFootprintPlace(poi);
            if (!place) continue;
            if (near) place.distanceMeters = map.getDistance(toBaiduPoint(api, near), toBaiduPoint(api, place));
            places.push(place);
          }
          resolve(rankPlaces(places, { near, city }));
        }
      });
      if (near && radius && search.searchNearby) search.searchNearby(keyword, toBaiduPoint(api, near), radius * 1000);
      else search.search(keyword);
    });
    if (results.length) return results;
  }
  return [];
}

function baiduConversionKey(point: FootprintMapPoint): string {
  const coordinateSystem = point.coordinateSystem ?? "wgs84";
  return `${coordinateSystem}:${point.lat.toFixed(5)}:${point.lng.toFixed(5)}`;
}

function cacheBaiduConversion(key: string, promise: Promise<BaiduMapPoint>) {
  baiduConversionCache.set(key, promise);
  while (baiduConversionCache.size > maxBaiduConversionCacheEntries) {
    const oldestKey = baiduConversionCache.keys().next().value;
    if (!oldestKey) break;
    baiduConversionCache.delete(oldestKey);
  }
}

function enqueueBaiduConversion<T>(task: () => Promise<T>): Promise<T> {
  const result = baiduConversionQueue.then(task, task);
  baiduConversionQueue = result.then(
    () => undefined,
    () => undefined
  );
  return result;
}

export function convertPointsToBaidu(api: BaiduMapApi, points: FootprintMapPoint[]): Promise<BaiduMapPoint[]> {
  if (points.length === 0) return Promise.resolve([]);

  const converted: Array<Promise<BaiduMapPoint>> = [];
  const pending = new Map<string, {
    point: FootprintMapPoint;
    promise: Promise<BaiduMapPoint>;
    resolve: (value: BaiduMapPoint) => void;
    reject: (error: Error) => void;
  }>();

  points.forEach((point) => {
    if (point.coordinateSystem === "bd09") {
      converted.push(Promise.resolve({ lat: point.lat, lng: point.lng, coordinateSystem: "bd09" }));
      return;
    }

    const key = baiduConversionKey(point);
    const cached = baiduConversionCache.get(key);
    if (cached) {
      converted.push(cached);
      return;
    }

    const pendingEntry = pending.get(key);
    if (pendingEntry) {
      converted.push(pendingEntry.promise);
      return;
    }

    let resolvePending!: (value: BaiduMapPoint) => void;
    let rejectPending!: (error: Error) => void;
    const promise = new Promise<BaiduMapPoint>((resolve, reject) => {
      resolvePending = resolve;
      rejectPending = reject;
    });
    cacheBaiduConversion(key, promise);
    pending.set(key, { point, promise, resolve: resolvePending, reject: rejectPending });
    converted.push(promise);
  });

  if (pending.size > 0) {
    const entries = [...pending.entries()];
    const request = enqueueBaiduConversion(
      () =>
        new Promise<BaiduMapPoint[]>((resolve, reject) => {
          const convertor = new api.Convertor();
          const sourcePoints = entries.map(([, entry]) => toBaiduPoint(api, entry.point));
          convertor.translate(sourcePoints, 1, 5, (result) => {
            if (result.status !== 0 || !result.points || result.points.length !== entries.length) {
              reject(new Error("百度地图坐标转换失败。"));
              return;
            }
            resolve(
              result.points.map((point) => ({
                lat: point.lat,
                lng: point.lng,
                coordinateSystem: "bd09" as const
              }))
            );
          });
        })
    );
    void request.then(
      (results) => {
        entries.forEach(([key, entry], index) => {
          entry.resolve(results[index]);
          pending.delete(key);
        });
      },
      (error: Error) => {
        entries.forEach(([key, entry]) => {
          baiduConversionCache.delete(key);
          entry.reject(error);
          pending.delete(key);
        });
      }
    );
  }

  return Promise.all(converted as Array<Promise<BaiduMapPoint>>);
}
