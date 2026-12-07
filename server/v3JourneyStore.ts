import type { TodayInspirationSeed } from "./todayInspirationProvider.js";

export type V3FootprintMode = "realtimeOff" | "simulated" | "manual" | "realtime" | "paused" | "permissionUnavailable";

type SharedFootprintAreaInput = {
  name: string;
};

export function buildFootprintAreaInspirationSeed(area: SharedFootprintAreaInput): Omit<TodayInspirationSeed, "source"> {
  const areaName = trimText(area.name, 18);
  const nearbyName = /(附近|旁边|周边)$/.test(areaName) ? areaName : `${areaName}附近`;
  return {
    title: `${nearbyName}支线`,
    content: `从已点亮的共同区域「${areaName}」出发，找一个还没一起去过的附近小区域，先当成今日灵感候选；接下前可以再改标题和说明。`,
    reason: "来自已点亮共享足迹；它只会进入候选列表，不会自动变成正式提案。",
    kindHint: "side",
    tags: ["足迹", "附近支线", "候选"]
  };
}

export function footprintModeKey(spaceId: string, memberId: string) {
  return `${spaceId}:${memberId}`;
}

export function footprintModeNote(mode: V3FootprintMode) {
  if (mode === "simulated") return "当前使用模拟位置，不读取真实定位。";
  if (mode === "manual") return "当前只使用手动点亮区域。";
  if (mode === "realtime") return "实时位置共享已明确授权并开启，只显示当前前台状态，不保存经纬度或后台路线，可随时暂停。";
  if (mode === "paused") return "位置共享已暂停，对方只会看到克制状态。";
  if (mode === "permissionUnavailable") return "浏览器或系统权限暂不可用，真实地图保持默认中心；没有保存经纬度或后台路线。";
  return "实时定位默认未开启；足迹只保存共同区域纪念，不记录精确路线。";
}

function trimText(value: string, maxLength: number) {
  return value.length > maxLength ? `${value.slice(0, maxLength)}…` : value;
}
