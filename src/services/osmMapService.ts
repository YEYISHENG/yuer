import { createCustomFootprintPlace, type FootprintPlace } from "./baiduMapSdk.js";

type NominatimAddress = {
  city?: string;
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

function resolveOsmCity(address?: NominatimAddress): string {
  return (address?.city ?? address?.municipality ?? address?.town ?? address?.county ?? address?.state ?? "").trim();
}

function resolveOsmAddress(item: NominatimItem): string {
  const addr = item.address;
  if (addr) {
    const parts = [
      resolveOsmCity(addr),
      addr.suburb ?? addr.neighbourhood,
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

export async function searchOsmPlaces(
  query: string,
  near?: { lat: number; lng: number },
  fetchImpl: typeof fetch = fetch
): Promise<FootprintPlace[]> {
  const keyword = query.trim();
  if (!keyword) return [];
  const params = new URLSearchParams({
    format: "jsonv2",
    addressdetails: "1",
    limit: "8",
    "accept-language": "zh-CN",
    q: keyword
  });
  if (near) {
    const delta = 0.25;
    params.set("viewbox", `${near.lng - delta},${near.lat + delta},${near.lng + delta},${near.lat - delta}`);
  }
  const response = await fetchImpl(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(8000)
  });
  if (!response.ok) throw new Error("OpenStreetMap 地点搜索失败。");
  const payload = await response.json();
  if (!Array.isArray(payload)) return [];
  return (payload as NominatimItem[])
    .map(toOsmPlace)
    .filter((place): place is FootprintPlace => place !== null)
    .slice(0, 8);
}

export async function lookupOsmPlaceAtPoint(
  lat: number,
  lng: number,
  fetchImpl: typeof fetch = fetch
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
