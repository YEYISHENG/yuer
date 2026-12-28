import { type FootprintCatVariant } from "../../../shared/partnerSpaceContracts";
import {
  type Actor,
  type ProposalKind,
  type ProposalStatus,
  type SheetId,
  type SuggestionSource,
} from "../../domain";
import { type V2MediaKind, type V2MediaUploadStatus } from "../../services/partnerSpaceClient";

export const footprintCatVariantOptions: Array<{ variant: FootprintCatVariant; label: string }> = [
  { variant: "calico", label: "三花" },
  { variant: "silver", label: "银渐层" },
  { variant: "orange", label: "橘猫" },
  { variant: "black", label: "黑猫" },
  { variant: "tuxedo", label: "奶牛" }
];

export const proposalLabels: Record<ProposalKind, string> = {
  main: "主线",
  side: "支线",
  dlc: "DLC"
};

export const statusLabels: Record<ProposalStatus, string> = {
  active: "进行中",
  completed: "已完成",
  abandoned: "已放弃"
};

export const actorLabels: Record<Actor, string> = {
  me: "我",
  partner: "TA"
};

export const sheetDescriptions: Record<SheetId, string> = {
  preferences: "口味、雷点、喜欢的小东西",
  plans: "下次见面、旅行、未来想法",
  anniversaries: "重要日期和值得记住的时刻",
  insideJokes: "只有你们懂的小暗号"
};

export const suggestionSourceLabels: Record<SuggestionSource, string> = {
  weekly: "本周自动整理",
  aiQuestion: "问 AI",
  draft: "草稿整理"
};

export type V3ServerInspirationNotice = {
  state: "idle" | "loading" | "ready" | "fallback" | "error";
  message: string;
  detail: string;
};

export const mediaKindLabels: Record<V2MediaKind, string> = {
  image: "图片",
  video: "视频",
  audio: "语音",
  link: "链接"
};

const LEGACY_DEV_TAG_PATTERN = /^(?:V[123]\s*(?:私密|共享)|本地规则|演示)$/i;

/** 过滤历史开发阶段写入的内部标签（如「V2 共享」「V2 私密」「本地规则」） */
export function filterVisibleTags(tags: readonly string[]): string[] {
  return tags.filter((tag) => !LEGACY_DEV_TAG_PATTERN.test(tag.trim()));
}

export type RelationshipSide = "inviter" | "invitee";

export type ApiHealth = {
  ok: boolean;
  aiConfigured: boolean;
  model: string;
  v2MediaUpload?: V2MediaUploadStatus;
};

export type AiQuestionContextSummary = {
  total: number;
  sharedRecords: number;
  sharedMemories: number;
  privateMemories: number;
};

export type V2ContentStatus = "idle" | "loading" | "saving" | "publishing" | "proposal" | "media" | "inspiration" | "footprint";

export type V2SuggestionAction =
  | "creatingSuggestion"
  | "editingSuggestion"
  | "ignoringSuggestion"
  | "loadingIgnoredSuggestions"
  | "restoringSuggestion"
  | "savingSuggestion"
  | "runningWeeklyJob"
  | "runningWeeklyMore";

export function formatMemoryTime(value?: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const now = new Date();
  const dateKey = date.toDateString();
  if (dateKey === now.toDateString()) return "今天";

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (dateKey === yesterday.toDateString()) return "昨天";

  return `${date.getMonth() + 1}月${date.getDate()}日`;
}

export function formatScheduleTime(value?: string) {
  if (!value) return "还没有安排";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "时间未知";

  return date.toLocaleString("zh-CN", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  });
}

export function trimText(value: string, maxLength: number) {
  return value.length > maxLength ? `${value.slice(0, maxLength)}...` : value;
}
