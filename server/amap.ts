import type express from "express";
import gcoord from "gcoord";
import { z } from "zod";
import {
  cityName,
  rankPlaces,
  searchRadii,
  type AmapResult,
  type FootprintPlace,
  type AmapAction
} from "../shared/placeSearch.js";

export type AmapAccount = { key: string; enabled: boolean };
export type AmapRepository = {
  load(actor: string): Promise<AmapAccount | null>;
  save(actor: string, change: Exclude<AmapAction, { action: "search" | "reverse" }>): Promise<boolean>;
};
const point = z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) });
const actionSchema: z.ZodType<AmapAction> = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("save"),
    key: z
      .string()
      .trim()
      .regex(/^[a-zA-Z0-9_-]{16,128}$/)
  }),
  z.object({ action: z.literal("delete") }),
  z.object({ action: z.literal("toggle"), enabled: z.boolean() }),
  z.object({ action: z.literal("reverse"), near: point }),
  z.object({
    action: z.literal("search"),
    keyword: z.string().trim().min(1).max(80),
    near: point.optional(),
    city: z.string().trim().min(1).max(32).optional(),
    all: z.boolean().optional()
  })
]);

// 高德空字段可能为 []。只提取前端允许展示的字段。
const text = z.string().trim().catch("");
const poi = z.object({
  id: text,
  name: text,
  location: text,
  cityname: text,
  adname: text,
  address: text,
  type: text,
  tel: text
});
const resultSchema = z.object({
  status: z.string(),
  infocode: text,
  pois: z.array(poi).optional(),
  regeocode: z
    .object({
      formatted_address: text,
      addressComponent: z.object({ city: text, province: text, district: text }),
      pois: z.array(poi).optional()
    })
    .optional()
});
class MapError extends Error {}

async function query(
  key: string,
  path: "geocode/regeo" | "place/around" | "place/text",
  parameters: Record<string, string>
) {
  const params = new URLSearchParams({ key, output: "json", ...parameters });
  const response = await fetch("https://restapi.amap.com/v3/" + path + "?" + params, {
    redirect: "error",
    signal: AbortSignal.timeout(9000)
  });
  if (!response.ok) throw new MapError("高德服务暂时不可用，请稍后再试。");
  const result = resultSchema.parse(await response.json());
  if (result.status !== "1") {
    const code = /^\d{5}$/.test(result.infocode) ? "（" + result.infocode + "）" : "";
    throw new MapError("高德请求失败" + code + "，请检查 Web 服务 Key、权限和配额。");
  }
  return result;
}

function joinAmapAddress(city: string, district: string, detail: string): string {
  const parts: string[] = [];
  const pushUnique = (segment: string) => {
    const trimmed = segment.trim();
    if (!trimmed) return;
    if (parts.some((existing) => existing === trimmed || existing.includes(trimmed))) return;
    parts.push(trimmed);
  };
  pushUnique(city);
  pushUnique(district);
  if (detail.trim()) {
    const trimmedDetail = detail.trim();
    if (parts.length && parts.every((prefix) => trimmedDetail.startsWith(prefix))) {
      return trimmedDetail.slice(0, 500);
    }
    pushUnique(trimmedDetail);
  }
  return parts.join(" ").slice(0, 500);
}

function toPlace(item: z.infer<typeof poi>, city = "", district = ""): FootprintPlace[] {
  if (!item.name || !item.id || !item.location.includes(",")) return [];
  const [x, y] = item.location.split(",").map(Number);
  if (!Number.isFinite(x) || !Number.isFinite(y) || Math.abs(x) > 180 || Math.abs(y) > 90) return [];
  const [lng, lat] = gcoord.transform([x, y], gcoord.GCJ02, gcoord.WGS84);
  const resolvedCity = item.cityname || city;
  const resolvedDistrict = item.adname || district;
  return [
    {
      id: "amap:" + item.id,
      name: item.name,
      city: resolvedCity,
      lng,
      lat,
      coordinateSystem: "wgs84",
      address: joinAmapAddress(resolvedCity, resolvedDistrict, item.address),
      category: item.type.split(";").filter(Boolean).at(-1)?.slice(0, 80),
      phoneNumber: item.tel.split(";")[0]?.slice(0, 80) || undefined
    }
  ];
}

const categoryTerms: Record<string, RegExp> = {
  餐厅: /餐饮|饭店|餐馆|餐厅|美食/,
  饭店: /餐饮|饭店|餐馆|餐厅/,
  美食: /餐饮|美食/,
  咖啡店: /咖啡/,
  咖啡馆: /咖啡/,
  书店: /书店|书城/,
  超市: /超市|超级市场/
};

export async function findAmapPlaces(
  key: string,
  data: Extract<AmapAction, { action: "search" | "reverse" }>
): Promise<AmapResult> {
  const { near } = data;
  const location = near
    ? gcoord
        .transform([near.lng, near.lat], gcoord.WGS84, gcoord.GCJ02)
        .map((n) => n.toFixed(6))
        .join(",")
    : "";
  let city = data.action === "search" ? (data.city ?? "") : "";
  if (near && !city) {
    const { regeocode: address } = await query(key, "geocode/regeo", {
      location,
      extensions: data.action === "reverse" ? "all" : "base",
      radius: "100"
    });
    const area = address?.addressComponent;
    city = area?.city || (/^(北京|上海|天津|重庆)市?$/.test(area?.province ?? "") ? area!.province : "");
    const district = area?.district || "";
    if (data.action === "reverse") {
      const places = rankPlaces(
        (address?.pois ?? []).flatMap((p) => toPlace(p, city, district)),
        { near, city }
      );
      const closest = places.find((p) => (p.distanceMeters ?? Infinity) <= 65);
      return {
        city,
        places: closest
          ? [closest]
          : [
              {
                ...near,
                coordinateSystem: "wgs84",
                id: "amap:pin:" + location,
                custom: true,
                city,
                name: "地图标记点",
                address: address?.formatted_address || joinAmapAddress(city, district, "")
              }
            ]
      };
    }
  }
  if (data.action !== "search") throw new MapError("请选择地图位置。");
  const normalize = (s: string) => s.toLowerCase().replace(/[\s·（）()]/g, "");
  const terms = data.keyword.split(/\s+/).map(normalize);
  const region = cityName(city);
  let last = near && !data.city ? Date.now() : 0;
  for (const km of searchRadii({ near, city })) {
    // 周边逐级扩大，避免连续空结果瞬间耗尽每秒调用额度。
    const delay = 360 - (Date.now() - last);
    if (delay > 0) await new Promise((resolve) => setTimeout(resolve, delay));
    last = Date.now();
    const params: Record<string, string> = {
      keywords: data.keyword,
      offset: "20",
      page: "1",
      extensions: "base"
    };
    if (region) Object.assign(params, { city, citylimit: "true" });
    if (km) Object.assign(params, { location, radius: String(km * 1000), sortrule: "distance" });
    const { pois } = await query(key, km ? "place/around" : "place/text", params);
    const candidates = (pois ?? []).filter((p) => !region || cityName(p.cityname) === region);
    const exact = candidates.filter((p) => {
      const haystack = normalize([p.name, p.address, p.cityname, p.adname, p.type].join(" "));
      return terms.every((term) => haystack.includes(term) || categoryTerms[term]?.test(p.type + p.name));
    });
    const places = rankPlaces(
      exact.flatMap((p) => toPlace(p)),
      { city, near }
    );
    if (places.length) return { city, places };
  }
  return { city, places: [] };
}

export function registerAmap(
  app: express.Express,
  repo: AmapRepository,
  identity: (req: express.Request) => string | undefined
) {
  app.all("/api/amap", async (req, res) => {
    res.set("Cache-Control", "no-store");
    const actor = identity(req);
    if (!actor) return res.status(401).json({ message: "请先登录。" });
    try {
      const status = (value: AmapAccount | null) =>
        res.json({ configured: Boolean(value), enabled: Boolean(value?.enabled) });
      if (req.method === "GET") return status(await repo.load(actor));
      const parsed = actionSchema.safeParse(req.body);
      if (req.method !== "POST" || !parsed.success)
        return res.status(400).json({ message: "请检查高德配置或搜索范围。" });
      const data = parsed.data;
      if (data.action === "search" || data.action === "reverse") {
        const account = await repo.load(actor);
        if (!account?.enabled) return res.status(409).json({ message: "请先在地图服务中启用高德。" });
        if (data.action === "search" && !data.near && !data.city && !data.all)
          return res.status(400).json({ message: "请选择城市。" });
        return res.json(await findAmapPlaces(account.key, data));
      }
      if (data.action === "save") {
        await query(data.key, "place/text", {
          keywords: "北京大学",
          city: "110000",
          citylimit: "true",
          offset: "1"
        });
      }
      if (!(await repo.save(actor, data)))
        return res.status(409).json({ message: "配置已变更，请刷新后重试。" });
      return res.json({
        configured: data.action !== "delete",
        enabled: data.action === "save" || (data.action === "toggle" && data.enabled)
      });
    } catch (error) {
      return error instanceof MapError
        ? res.status(400).json({ message: error.message })
        : res.status(503).json({ message: "高德服务暂时不可用，请稍后重试或切换搜索服务。" });
    }
  });
}
