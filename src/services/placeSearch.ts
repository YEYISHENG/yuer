import gcoord from "gcoord";
import type { FootprintMapPoint } from "./baiduMapSdk";
export { cityName, rankPlaces, searchRadii, type PlaceScope } from "../../shared/placeSearch.js";

export function mapPoint(point: FootprintMapPoint, system: "bd09" | "wgs84") {
  const from = point.coordinateSystem === "bd09" ? gcoord.BD09 : gcoord.WGS84;
  const to = system === "bd09" ? gcoord.BD09 : gcoord.WGS84;
  const [lng, lat] = gcoord.transform([point.lng, point.lat], from, to);
  return { lat, lng, coordinateSystem: system };
}

export function distanceLabel(meters?: number) {
  if (meters === undefined) return "";
  return meters < 1000 ? `${Math.round(meters)} 米` : `${(meters / 1000).toFixed(1)} 公里`;
}
