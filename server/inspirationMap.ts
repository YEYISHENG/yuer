import { z } from "zod";
import type { InspirationEvidence, InspirationLocation } from "../shared/partnerSpaceContracts.js";

const pointSchema = z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) });
const destinationSchema = z.object({
  status: z.literal(0),
  result: z.object({ location: pointSchema, precise: z.literal(1) })
});
const routesSchema = z.object({
  status: z.literal(0),
  result: z.object({ routes: z.array(z.object({ duration: z.number().positive() })) })
});

export async function estimateInspirationTravel(
  venue: string,
  city: string,
  locations: readonly InspirationLocation[]
): Promise<Pick<InspirationEvidence, "place" | "travelMinutes">> {
  const key = process.env.BAIDU_MAP_SERVER_KEY?.trim();
  if (!key) return {};

  try {
    const destination = await fetchBaiduMap("/geocoding/v3/", { address: venue, city, ak: key });
    const parsed = destinationSchema.safeParse(destination);
    if (!parsed.success) return {};
    const point = parsed.data.result.location;
    const place = { ...point, name: venue, coordinateSystem: "bd09" as const };

    if (locations.length !== 2 || locations.some((location) => location.city.replace(/市$/, "") !== city.replace(/市$/, ""))) return { place };

    const minutes = await Promise.all(locations.map(async (location) => {
      const raw = await fetchBaiduMap("/direction/v2/transit", {
        origin: `${location.lat},${location.lng}`,
        destination: `${point.lat},${point.lng}`,
        tactics_incity: "5",
        page_size: "1",
        ak: key
      });
      const route = routesSchema.safeParse(raw);
      const duration = route.success ? route.data.result.routes[0]?.duration : undefined;
      return duration ? Math.ceil(duration / 60) : undefined;
    }));
    const [mine, theirs] = minutes;
    return { place, travelMinutes: mine && theirs ? Math.max(mine, theirs) : undefined };
  } catch {
    return {};
  }
}

async function fetchBaiduMap(path: string, parameters: Record<string, string>): Promise<unknown> {
  const url = new URL(path, "https://api.map.baidu.com");
  url.search = new URLSearchParams({ output: "json", ...parameters }).toString();
  const result = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(4_000) });
  return result.ok ? result.json() : null;
}
