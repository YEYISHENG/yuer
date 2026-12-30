import { ratingSchema } from "./rating.js";
import { z } from "zod";

export const workKinds = ["movie", "series", "anime", "music", "book"] as const;
export const workLabels = { movie: "电影", series: "剧集", anime: "番剧", music: "音乐", book: "书籍" };
export type WorkKind = (typeof workKinds)[number];

export function workStatusLabels(kind: WorkKind) {
  const verb = kind === "book" ? "读" : kind === "music" ? "听" : "看";
  return { doing: `在${verb}`, done: `${verb}过`, wish: `想${verb}` };
}

const https = z.url({ protocol: /^https$/ }).max(1024);
export const workSchema = z.object({
  kind: z.enum(workKinds),
  title: z.string().trim().min(1).max(160),
  originalTitle: z.string().max(160).optional(),
  released: z.string().max(20).optional(),
  creators: z.string().max(180).optional(),
  poster: https.optional(),
  total: z.number().int().positive().max(10000).optional(),
  links: z.array(z.object({ label: z.string().max(24), url: https })).max(5)
});
export type CatalogWork = z.infer<typeof workSchema>;
// 旧卡片可能同时存有多个平台的搜索页；详情只采用作品直链。
export function workActions(work: CatalogWork) {
  const first = (pattern: RegExp) => work.links.find(link => pattern.test(link.url));
  const player = first(/^https:\/\/(?:www\.)?bilibili\.com\/(?:bangumi\/play\/(?:ss|ep)\d+|video\/BV[a-zA-Z0-9]+)(?:[/?#]|$)/)
    ?? first(/^https:\/\/v\.qq\.com\/x\/(?:cover|page)\/.+\.html(?:[?#]|$)/);
  const primary = work.kind === "book" ? first(/^https:\/\/weread\.qq\.com\/web\/reader\/[a-z0-9]+/i)
    : work.kind === "music" ? player ?? first(/^https:\/\/(?:y\.qq\.com\/n\/ryqq\/songDetail\/|(?:music|itunes)\.apple\.com\/[^/]+\/album\/)/)
    : player;
  const subject = first(/^https:\/\/(?:movie|book|music)\.douban\.com\/subject\/\d+\/?(?:[?#]|$)/);
  const douban = subject?.url ?? `https://www.douban.com/search?q=${encodeURIComponent(work.title)}`;
  const doubanLogin = `https://accounts.douban.com/passport/login?redir=${encodeURIComponent(douban)}`;
  return { primary, douban, doubanLogin };
}

export const memoryReviewSchema = z.object({
  text: z.string().trim().max(1200),
  score: ratingSchema.optional()
});
export const memoryJournalSchema = z.object({
  date: z.iso.date().optional(),
  yearly: z.boolean().optional(),
  place: z.string().trim().max(100).optional(),
  areaId: z.string().min(1).max(160).optional(),
  done: z.boolean().optional(),
  steps: z.string().trim().max(800).optional(),
  pinned: z.boolean().optional(),
  caption: z.string().trim().max(180).optional(),
  work: workSchema.optional(),
  status: z.enum(["doing", "done", "wish"]).optional(),
  progress: z.number().int().nonnegative().max(10000).optional(),
  posterId: z.string().min(1).max(160).optional()
}).refine(({ work, progress }) => progress === undefined || (
  !!work && progress <= (work.kind === "anime" || work.kind === "series" ? work.total ?? 10000 : 100)
), "请输入有效的进度。");

export type MemoryJournal = z.infer<typeof memoryJournalSchema>;
export type MemoryReview = z.infer<typeof memoryReviewSchema>;

export function localDate(date = new Date()) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0")].join("-");
}

const dayNumber = (date: string) => Date.parse(date + "T00:00:00Z") / 86400000;

export function daysUntil(date: string, today = new Date()) {
  return dayNumber(date) - dayNumber(localDate(today));
}

export function anniversaryClock(date: string, yearly: boolean, today = new Date()) {
  const age = -daysUntil(date, today);
  if (age <= 0) return { mode: "countdown", days: Math.abs(age) } as const;
  if (yearly) {
    const [, month, day] = date.split("-").map(Number);
    const now = dayNumber(localDate(today));
    const anniversary = (year: number) => Date.UTC(year, month - 1,
      Math.min(day, new Date(Date.UTC(year, month, 0)).getUTCDate())) / 86400000;
    const thisYear = anniversary(today.getFullYear());
    const next = thisYear >= now ? thisYear : anniversary(today.getFullYear() + 1);
    if (next - now <= 14) return { mode: "countdown", days: next - now } as const;
  }
  return { mode: "elapsed", days: age } as const;
}
