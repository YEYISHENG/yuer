import { footprintLocationRequestOptions } from "./footprintLocation";

export { footprintLocationRequestOptions } from "./footprintLocation";

export type FootprintLocationMode = "realtime" | "permissionUnavailable";

export type FootprintGeolocation = Pick<Geolocation, "getCurrentPosition">;

export type FootprintMapCenterSource = "configured" | "foreground" | "manualCalibration" | "demo";

export type FootprintCoordinateSystem = "wgs84" | "bd09";

export type FootprintMapCenter = {
  lat: number;
  lng: number;
  zoom: number;
  source: FootprintMapCenterSource;
  coordinateSystem: FootprintCoordinateSystem;
  accuracyMeters?: number;
  locatedAt?: number;
};

export type FootprintMapParticipantId = "self" | "partner";

export type FootprintMapParticipantPosition = {
  id: FootprintMapParticipantId;
  lat: number;
  lng: number;
  coordinateSystem: FootprintCoordinateSystem;
};

export type FootprintForegroundLocationResult = {
  mode: FootprintLocationMode;
  errorCode?: number;
  center?: FootprintMapCenter;
};

export const demoFootprintMapCenter: FootprintMapCenter = {
  lat: 30.27,
  lng: 120.18,
  zoom: 13,
  source: "demo",
  coordinateSystem: "wgs84"
};

const minOpenStreetMapLatitude = -85.05112878;
const maxOpenStreetMapLatitude = 85.05112878;
const minOpenStreetMapZoom = 2;
const maxOpenStreetMapZoom = 19;
const webMercatorEarthCircumferenceMeters = 40075016.686;
const cssPixelMetersAt96Dpi = 0.0254 / 96;
export const footprintMapTargetFillRatio = 0.8;
export const footprintMapMaxScaleDenominator = 100;
export const footprintMapMaxComfortZoom = resolveFootprintMapMaxComfortZoom(demoFootprintMapCenter.lat);

function toFiniteNumber(value: string | number | undefined): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

export function resolveFootprintMapCenter(options: {
  lat?: string | number;
  lng?: string | number;
  zoom?: string | number;
  source?: FootprintMapCenterSource;
  coordinateSystem?: FootprintCoordinateSystem;
  accuracyMeters?: number;
  locatedAt?: number;
}): FootprintMapCenter {
  const lat = toFiniteNumber(options.lat);
  const lng = toFiniteNumber(options.lng);
  const zoom = toFiniteNumber(options.zoom);
  const accuracyMeters = toFiniteNumber(options.accuracyMeters);

  if (lat === null || lng === null || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return demoFootprintMapCenter;
  }

  return {
    lat: clamp(lat, minOpenStreetMapLatitude, maxOpenStreetMapLatitude),
    lng: clamp(lng, -180, 180),
    zoom: clamp(Math.round(zoom ?? demoFootprintMapCenter.zoom), minOpenStreetMapZoom, maxOpenStreetMapZoom),
    source: options.source ?? "configured",
    coordinateSystem: options.coordinateSystem ?? "wgs84",
    ...(options.locatedAt !== undefined ? { locatedAt: options.locatedAt } : {}),
    ...(accuracyMeters !== null && accuracyMeters >= 0 ? { accuracyMeters } : {})
  };
}

export function createFootprintMapCenterFromPosition(position: GeolocationPosition): FootprintMapCenter {
  return resolveFootprintMapCenter({
    locatedAt: position.timestamp,
    lat: position.coords.latitude,
    lng: position.coords.longitude,
    accuracyMeters: position.coords.accuracy,
    zoom: 15,
    source: "foreground",
    coordinateSystem: "wgs84"
  });
}

export function buildFootprintMapParticipants(
  center: FootprintMapCenter,
  partnerLocation?: { lat: number; lng: number; coordinateSystem: FootprintCoordinateSystem },
  options: { includeDemoPartner?: boolean } = {}
): FootprintMapParticipantPosition[] {
  const normalizedCenter = resolveFootprintMapCenter(center);
  const usesExactSelfPosition = normalizedCenter.source === "foreground" || normalizedCenter.source === "manualCalibration";
  const separation = usesExactSelfPosition ? 0.0018 : 0.0048;
  const selfPosition =
    usesExactSelfPosition
      ? { lat: normalizedCenter.lat, lng: normalizedCenter.lng }
      : { lat: normalizedCenter.lat - separation * 0.2, lng: normalizedCenter.lng - separation * 0.45 };

  const participants: FootprintMapParticipantPosition[] = [
    {
      id: "self",
      ...selfPosition,
      coordinateSystem: normalizedCenter.coordinateSystem
    }
  ];

  if (partnerLocation || options.includeDemoPartner !== false) {
    participants.push({
      id: "partner",
      lat: partnerLocation?.lat ?? normalizedCenter.lat + separation * 0.2,
      lng: partnerLocation?.lng ?? normalizedCenter.lng + separation * 0.45,
      coordinateSystem: partnerLocation?.coordinateSystem ?? normalizedCenter.coordinateSystem
    });
  }

  return participants;
}

export function buildFootprintMapFitPadding(size: { width: number; height: number }): { x: number; y: number } {
  const sidePaddingRatio = (1 - footprintMapTargetFillRatio) / 2;

  return {
    x: Math.max(16, Math.round(size.width * sidePaddingRatio)),
    y: Math.max(16, Math.round(size.height * sidePaddingRatio))
  };
}

export function resolveFootprintMapMaxComfortZoom(latitude: number): number {
  const clampedLatitude = clamp(latitude, minOpenStreetMapLatitude, maxOpenStreetMapLatitude);
  const latitudeRadians = (Math.abs(clampedLatitude) * Math.PI) / 180;
  const metersPerPixelAtZoomZero = (Math.cos(latitudeRadians) * webMercatorEarthCircumferenceMeters) / 256;
  const targetMetersPerPixel = footprintMapMaxScaleDenominator * cssPixelMetersAt96Dpi;
  const targetZoom = Math.floor(Math.log2(metersPerPixelAtZoomZero / targetMetersPerPixel));

  return clamp(targetZoom, minOpenStreetMapZoom, maxOpenStreetMapZoom);
}

export function requestForegroundFootprintPosition(
  geolocation: FootprintGeolocation | null | undefined
): Promise<FootprintForegroundLocationResult> {
  if (!geolocation) {
    return Promise.resolve({ mode: "permissionUnavailable" });
  }

  return new Promise((resolve) => {
    geolocation.getCurrentPosition(
      (position) => resolve({ mode: "realtime", center: createFootprintMapCenterFromPosition(position) }),
      error => resolve({ mode: "permissionUnavailable", errorCode: error?.code }),
      footprintLocationRequestOptions
    );
  });
}

export async function requestForegroundFootprintLocation(
  geolocation: FootprintGeolocation | null | undefined
): Promise<FootprintLocationMode> {
  const result = await requestForegroundFootprintPosition(geolocation);
  return result.mode;
}
