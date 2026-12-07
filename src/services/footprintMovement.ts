import { distanceMetersBetween, type GeoPoint } from "../../shared/geo";

export type FootprintCoordinate = GeoPoint;
export { distanceMetersBetween as calculateFootprintDistanceMeters };

export type FootprintCatMotion = "moving" | "sleeping";

export const footprintStationaryThresholdMeters = 100;

export function resolveFootprintCatMotion(options: {
  previous: FootprintCoordinate;
  current: FootprintCoordinate;
  thresholdMeters?: number;
}): { motion: FootprintCatMotion; distanceMeters: number } {
  const thresholdMeters = options.thresholdMeters ?? footprintStationaryThresholdMeters;
  const distanceMeters = distanceMetersBetween(options.previous, options.current);

  return {
    motion: distanceMeters > thresholdMeters ? "moving" : "sleeping",
    distanceMeters
  };
}

export function buildDemoFootprintCatMotion(mode: string): { self: FootprintCatMotion; partner: FootprintCatMotion } {
  const base = { lat: 30.25, lng: 120.16 };
  const smallJitter = { lat: 30.2503, lng: 120.1603 };
  const visibleMove = { lat: 30.252, lng: 120.162 };
  const shouldMove = mode === "simulated" || mode === "realtime";

  return {
    self: resolveFootprintCatMotion({ previous: base, current: shouldMove ? visibleMove : smallJitter }).motion,
    partner: resolveFootprintCatMotion({
      previous: { lat: 30.2508, lng: 120.161 },
      current: shouldMove ? { lat: 30.2524, lng: 120.1624 } : smallJitter
    }).motion
  };
}
