import { cityName, rankPlaces, searchRadii } from "./placeSearch.js";
import { createCustomFootprintPlace, type FootprintPlace } from "./baiduMapSdk.js";

type NominatimAddress = {
  "ISO3166-2-lvl4"?: string;
  city?: string;
  city_district?: string;
  district?: string;
  town?: string;
  village?: string;
  municipality?: string;
  county?: string;
  state?: string;
  suburb?: string;
  neighbourhood?: string;
  road?: string;
  house_number?: string;
  amenity?: string;
  shop?: string;
  tourism?: string;
  leisure?: string;
};

type NominatimItem = {
  place_id?: number | string;
  osm_type?: string;
  osm_id?: number | string;
  lat?: string;
  lon?: string;
  name?: string;
  display_name?: string;
  category?: string;
  class?: string;
  type?: string;
  address?: NominatimAddress;
};

const osmCategoryLabels: Record<string, string> = {
  restaurant: "餐饮",
  cafe: "咖啡",
  fast_food: "餐饮",
  bar: "小酌",
  pub: "小酌",
  bakery: "甜品烘焙",
  hotel: "住宿",
  hostel: "住宿",
  guest_house: "住宿",
  park: "公园",
  garden: "公园",
  museum: "景点",
  attraction: "景点",
  viewpoint: "景点",
  cinema: "休闲",
  theatre: "休闲",
  mall: "购物",
  supermarket: "购物",
  shop: "购物",
  amenity: "生活服务",
  tourism: "景点",
  leisure: "休闲"
};

function resolveOsmCategory(item: NominatimItem): string | undefined {
  return osmCategoryLabels[item.type ?? ""] ?? osmCategoryLabels[item.category ?? item.class ?? ""];
}

const municipalities: Record<string, string> = {
  "CN-BJ":"北京市", "CN-TJ":"天津市", "CN-SH":"上海市", "CN-CQ":"重庆市"
};

function resolveOsmCity(address?: NominatimAddress): string {
  const municipality = municipalities[address?.["ISO3166-2-lvl4"] ?? ""];
  if (municipality) return municipality;
  if (address?.state && /^(北京|上海|重庆|天津)市?$/.test(address.state)) return address.state;
  return (address?.city ?? address?.municipality ?? address?.town ?? address?.county ?? address?.state ?? "").trim();
}

function resolveOsmAddress(item: NominatimItem): string {
  const addr = item.address;
  if (addr) {
    const resolvedCity = resolveOsmCity(addr);
    const districtCandidates = [addr.city_district, addr.district, addr.county, addr.city, addr.suburb]
      .map((part) => part?.trim())
      .filter((part): part is string => Boolean(part && part !== resolvedCity && !/^(?:北京|上海|天津|重庆)?城区$/.test(part)));
    const district = districtCandidates.find((part) => /(?:自治县|自治旗|新区|区|县|旗)$/.test(part))
      ?? districtCandidates[0];
    const parts = [
      resolvedCity,
      district,
      addr.suburb && addr.suburb.trim() !== district ? addr.suburb : addr.neighbourhood,
      [addr.road, addr.house_number].filter(Boolean).join(" ")
    ].filter((part): part is string => Boolean(part && part.trim()));
    if (parts.length) return [...new Set(parts)].join(" ");
  }
  return (item.display_name ?? "").split(",").slice(0, 3).map((part) => part.trim()).filter(Boolean).join(" ");
}

function toOsmPlace(item: NominatimItem): FootprintPlace | null {
  const lat = Number(item.lat);
  const lng = Number(item.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const addr = item.address;
  const firstDisplay = item.display_name?.split(",")[0]?.trim();
  const fallbackName = addr?.amenity ?? addr?.shop ?? addr?.tourism ?? addr?.leisure ?? addr?.road ?? addr?.neighbourhood;
  const name = (item.name?.trim() || firstDisplay || fallbackName || "").trim();
  if (!name) return null;
  const idPart = item.osm_type && item.osm_id ? `${item.osm_type}:${item.osm_id}` : item.place_id ?? `${lat.toFixed(6)}:${lng.toFixed(6)}`;
  const category = resolveOsmCategory(item);
  return {
    id: `osm:${idPart}`,
    name,
    address: resolveOsmAddress(item),
    city: resolveOsmCity(addr),
    ...(category ? { category } : {}),
    detailUrl: `https://www.openstreetmap.org/?mlat=${lat.toFixed(6)}&mlon=${lng.toFixed(6)}#map=17/${lat.toFixed(6)}/${lng.toFixed(6)}`,
    lat,
    lng,
    coordinateSystem: "wgs84"
  };
}

// 公共检索与逆地理编码共用请求间隔。用户修改关键词时取消尚未执行的检索。
let nextRequest = 0;
async function osmFetch(url: string | URL | Request, init?: RequestInit) {
  const start = Math.max(Date.now(), nextRequest);
  nextRequest = start + 1050;
  if (start > Date.now()) await new Promise(resolve => setTimeout(resolve, start - Date.now()));
  return fetch(url, init);
}

const categories: Record<string, string> = {
  餐厅:"restaurant", 饭店:"restaurant", 美食:"restaurant", 餐馆:"restaurant", 餐饮:"restaurant",
  咖啡:"cafe", 咖啡店:"cafe", 咖啡馆:"cafe", 公园:"park", 医院:"hospital", 书店:"books", 博物馆:"museum"
};

function matchesKeyword(item: NominatimItem, place: FootprintPlace, query: string) {
  const normalize = (text: string) => text.toLowerCase().replace(/[\s·()（）,，-]/g,"");
  const text = normalize([place.name,place.address,item.display_name,place.category].join(" "));
  const terms = query.split(/\s+/).filter(Boolean);
  return terms.every(term => text.includes(normalize(term)) || (item.type && categories[term] === item.type));
}

export async function searchOsmPlaces(
  query: string,
  scope?: { lat: number; lng: number; city?: string } | { city: string },
  fetchImpl: typeof fetch = osmFetch,
  signal?: AbortSignal
): Promise<FootprintPlace[]> {
  const keyword = query.trim();
  if (!keyword) return [];
  const near = scope && "lat" in scope ? scope : undefined;
  const city = cityName(scope?.city);
  const radii = searchRadii({near, city});
  for (const km of radii) {
    signal?.throwIfAborted();
    const term = categories[keyword] ? "[" + categories[keyword] + "]" : keyword;
    const params = new URLSearchParams({
      format: "jsonv2", addressdetails: "1", limit: "40", "accept-language": "zh-CN",
      q: city && !km && !term.startsWith(city) ? term + ", " + city : term
    });
    if (near && km) {
      const dy = km / 111;
      const dx = dy / Math.max(0.01, Math.cos(near.lat * Math.PI / 180));
      params.set("bounded","1");
      params.set("viewbox", [near.lng - dx, near.lat + dy, near.lng + dx, near.lat - dy].join(","));
    }
    const timeout = AbortSignal.timeout(8000);
    const response = await fetchImpl("https://nominatim.openstreetmap.org/search?" + params, {
      headers: { Accept: "application/json" }, signal: signal ? AbortSignal.any([signal, timeout]) : timeout
    });
    if (!response.ok) throw new Error("OpenStreetMap 地点搜索失败。");
    const payload: NominatimItem[] = await response.json();
    if (!Array.isArray(payload)) return [];
    const results = rankPlaces(payload.flatMap(item => {
      const place = toOsmPlace(item);
      return place && matchesKeyword(item, place, keyword) ? [place] : [];
    }), { near, city });
    if (results.length) return results;
  }
  return [];
}

export async function lookupOsmPlaceAtPoint(
  lat: number,
  lng: number,
  fetchImpl: typeof fetch = osmFetch
): Promise<FootprintPlace> {
  const params = new URLSearchParams({
    format: "jsonv2",
    addressdetails: "1",
    zoom: "18",
    "accept-language": "zh-CN",
    lat: String(lat),
    lon: String(lng)
  });
  try {
    const response = await fetchImpl(`https://nominatim.openstreetmap.org/reverse?${params.toString()}`, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(6000)
    });
    if (response.ok) {
      const payload = (await response.json()) as NominatimItem;
      const place = toOsmPlace({ ...payload, lat: payload.lat ?? String(lat), lon: payload.lon ?? String(lng) });
      if (place) return place;
    }
  } catch {
    // 逆地理编码超时或不可达时，直接降级为可命名的自定义坐标地点。
  }
  return createCustomFootprintPlace(lat, lng, "wgs84");
}
