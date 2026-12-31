import { memoryJournalSchema, memoryReviewSchema } from "../../shared/memoryJournal.js";
import { z } from "zod";
import { v2MemoryVisibilityValues, v2SheetIdValues } from "../../shared/partnerSpaceContracts.js";

export const createMemoryCardSchema = z.object({
  clientId: z.uuid().optional(),
  visibility: z.enum(v2MemoryVisibilityValues).default("private"),
  title: z.string().trim().min(1, "请输入卡片标题。").max(80, "标题先控制在 80 个字符以内。"),
  content: z.string().trim().max(1200, "卡片内容先控制在 1200 个字符以内。"),
  tags: z.array(z.string().trim().min(1).max(20)).max(8).default([]),
  sheetId: z.enum(v2SheetIdValues).optional(),
  sourceDraftId: z.string().trim().min(1).optional(),
  mediaAssetIds: z.array(z.string().trim().min(1)).max(8).default([]),
  journal: memoryJournalSchema.optional(),
  review: memoryReviewSchema.optional()
}).refine(data => Boolean(data.content || data.journal), "请输入卡片内容。");

export const updateMemoryCardSchema = z.object({
  expectedUpdatedAt: z.string().optional(),
  title: z.string().trim().min(1, "请输入卡片标题。").max(80, "标题先控制在 80 个字符以内。").optional(),
  content: z.string().trim().max(1200, "卡片内容先控制在 1200 个字符以内。").optional(),
  tags: z.array(z.string().trim().min(1).max(20)).max(8).optional(),
  sheetId: z.enum(v2SheetIdValues).nullable().optional(),
  visibility: z.enum(v2MemoryVisibilityValues).optional(),
  mediaAssetIds: z.array(z.string().trim().min(1)).max(8).optional(),
  journal: memoryJournalSchema.nullable().optional(),
  review: memoryReviewSchema.nullable().optional()
});

export const updateMemoryDeleteRequestSchema = z.object({
  action: z.enum(["request", "withdraw", "approve"])
});
