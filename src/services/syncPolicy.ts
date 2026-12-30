import { distanceMetersBetween, type GeoPoint } from "../../shared/geo";

export function pollDelay(kind: "records" | "presence" | "active", subscribed: boolean, idle: number) {
  if (kind === "active") return subscribed ? 30_000 : 5_000;
  if (subscribed) return 300_000;
  const interval = kind === "records" ? 15_000 : 5_000;
  return Math.min(kind === "records" ? 60_000 : 30_000, interval * 2 ** Math.min(idle, 3));
}

export function shouldPublish(previous: GeoPoint | undefined, next: GeoPoint, elapsed: number) {
  // 静止时每 30 秒续期，给服务端 60 秒的失效窗口保留重试余量。
  return !previous || elapsed >= 30_000 || (elapsed >= 3000 && distanceMetersBetween(previous, next) >= 10);
}

export const inspirationCheckInterval = 5 * 60_000;
export function shouldCheckInspirations(previous: number, now: number) {
  return (
    previous === 0 ||
    now < previous ||
    now - previous >= inspirationCheckInterval ||
    new Date(previous).toDateString() !== new Date(now).toDateString()
  );
}
