import { daysUntil, type CatalogWork } from "../../../shared/memoryJournal";
import type { V2MemoryCard } from "../../services/partnerSpaceClient";
import { sheetDescriptions } from "../shared/presentation";
import { sheetLabels } from "../../components/SheetCategoryPicker";

export const journalCategories = ["anniversaries", "plans", "media", "preferences", "insideJokes"] as const;
export type JournalCategory = (typeof journalCategories)[number];
export type JournalFilter = "all" | JournalCategory | "other";

export const journalLabels = { ...sheetLabels, media: "书影音", other: "未归类", all: "全部" };
export const journalDescriptions = { ...sheetDescriptions, media: "电影、剧集、番剧、音乐与书籍", other: "", all: "" };
export const categoryOf = (card: V2MemoryCard): JournalFilter => card.journal?.work ? "media" : card.sheetId ?? "other";

export function progressInfo(work: Pick<CatalogWork, "kind" | "total">) {
  if (work.kind === "book") return { label: "阅读进度", unit: "%", total: 100 };
  if (work.kind === "anime" || work.kind === "series") return { label: "观看进度", unit: "集", total: work.total };
  return { label: work.kind === "music" ? "收听进度" : "观看进度", unit: "%", total: 100 };
}

export function planUpcoming(card: V2MemoryCard, today?: Date) {
  if (card.journal?.done) return false;
  const date = card.journal?.date;
  return !!card.journal?.pinned || (!!date && daysUntil(date, today) <= 7);
}
