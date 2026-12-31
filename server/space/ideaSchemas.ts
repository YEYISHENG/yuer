import { z } from "zod";
import {
  v2MemoryVisibilityValues,
  proposalStageLimit,
  proposalStepLimits,
  v2ProposalKindValues,
  v2ProposalTerminalStatusValues,
  v2SheetIdValues,
  v2SuggestionSourceValues,
  v3FootprintCoordinateSystemValues,
} from "../../shared/partnerSpaceContracts.js";

export const createSuggestionSchema = z.object({
  source: z.enum(v2SuggestionSourceValues),
  title: z.string().trim().min(1, "请输入建议标题。").max(80, "标题先控制在 80 个字符以内。"),
  content: z.string().trim().min(1, "请输入建议内容。").max(1200, "建议内容先控制在 1200 个字符以内。"),
  tags: z.array(z.string().trim().min(1).max(20)).max(8).default([]),
  sheetId: z.enum(v2SheetIdValues).optional()
});

export const updateSuggestionSchema = z.object({
  title: z.string().trim().min(1, "请输入建议标题。").max(80, "标题先控制在 80 个字符以内。").optional(),
  content: z.string().trim().min(1, "请输入建议内容。").max(1200, "建议内容先控制在 1200 个字符以内。").optional(),
  tags: z.array(z.string().trim().min(1).max(20)).max(8).optional(),
  sheetId: z.enum(v2SheetIdValues).nullable().optional()
});

export const saveSuggestionSchema = z.object({
  visibility: z.enum(v2MemoryVisibilityValues).default("private")
});

export const runWeeklyOrganizationJobSchema = z.object({
  authorizedPrivateMemoryIds: z.array(z.string().trim().min(1)).max(5).default([]),
  useAi: z.boolean().default(true),
  batchMode: z.enum(["normal", "more"]).default("normal")
});

export const proposalStepInputSchema = z.object({
  id: z.string().trim().min(1).max(80).optional(),
  title: z.string().trim().min(1, "请输入步骤内容。").max(proposalStepLimits.title, `步骤内容先控制在 ${proposalStepLimits.title} 个字符以内。`),
  done: z.boolean().default(false)
});

export const proposalStageInputSchema = z.object({
  id: z.string().trim().min(1).max(80).optional(),
  title: z.string().trim().min(1, "请输入阶段标题。").max(60, "阶段标题先控制在 60 个字符以内。"),
  steps: z.array(proposalStepInputSchema).max(proposalStepLimits.count, `每个阶段最多保留 ${proposalStepLimits.count} 条步骤。`).default([])
});

export const createProposalSchema = z.object({
  clientId: z.uuid().optional(),
  kind: z.enum(v2ProposalKindValues),
  title: z.string().trim().min(1, "请输入提案标题。").max(80, "标题先控制在 80 个字符以内。"),
  note: z.string().trim().max(600, "说明先控制在 600 个字符以内。").optional(),
  sourceMemoryId: z.string().trim().min(1).optional(),
  stages: z.array(proposalStageInputSchema).max(proposalStageLimit, `最多拆分成 ${proposalStageLimit} 个阶段。`).optional()
});

export const updateProposalStagesSchema = z.object({
  expectedStages: z.array(proposalStageInputSchema).max(proposalStageLimit).optional(),
  stages: z.array(proposalStageInputSchema).max(proposalStageLimit, `最多拆分成 ${proposalStageLimit} 个阶段。`)
});

export const breakdownProposalSchema = z.object({
  kind: z.enum(v2ProposalKindValues).default("main"),
  title: z.string().trim().min(1, "请输入副本标题。").max(80, "标题先控制在 80 个字符以内。"),
  note: z.string().trim().max(600, "说明先控制在 600 个字符以内。").optional()
});

export const updateProposalStatusSchema = z.object({
  status: z.enum(v2ProposalTerminalStatusValues)
});

export const inspirationLocationSchema = z.object({
  city: z.string().trim().min(1).max(40),
  district: z.string().trim().min(1).max(40).optional(),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180)
});

export const runTodayInspirationJobSchema = z.object({
  automatic: z.boolean().optional(),
  batchMode: z.enum(["normal", "more"]).default("normal"),
  providerMode: z.enum(["localRule", "online"]).default("localRule"),
  location: inspirationLocationSchema.optional(),
  timeZone: z.string().trim().max(80).optional(),
  avoidTitles: z.array(z.string().trim().max(80)).max(12).optional(),
  city: z.string().trim().max(40, "城市名先控制在 40 个字符以内。").optional(),
  preference: z.string().trim().max(120, "偏好描述先控制在 120 个字符以内。").optional()
});

export const acceptTodayInspirationSchema = z.object({
  kind: z.enum(v2ProposalKindValues),
  title: z.string().trim().min(1, "请输入提案标题。").max(80, "标题先控制在 80 个字符以内。"),
  note: z.string().trim().max(600, "说明先控制在 600 个字符以内。").optional(),
  footprintPlan: z
    .object({
      name: z.string().trim().min(1, "请输入待探索区域名称。").max(80, "区域名称先控制在 80 个字符以内。"),
      note: z.string().trim().max(500, "区域备注先控制在 500 个字符以内。").optional(),
      center: z.object({
        lat: z.number().min(-90).max(90),
        lng: z.number().min(-180).max(180),
        coordinateSystem: z.enum(v3FootprintCoordinateSystemValues).default("wgs84")
      }),
      radiusMeters: z.number().int().min(50).max(3000).default(300),
      confirmShared: z.literal(true)
    })
    .optional()
});

export const saveTodayInspirationSchema = z.object({
  visibility: z.enum(v2MemoryVisibilityValues).default("private"),
  title: z.string().trim().min(1, "请输入卡片标题。").max(80, "标题先控制在 80 个字符以内。"),
  content: z.string().trim().min(1, "请输入卡片内容。").max(1200, "卡片内容先控制在 1200 个字符以内。"),
  tags: z.array(z.string().trim().min(1).max(20)).max(8).default(["今日灵感"]),
  sheetId: z.enum(v2SheetIdValues).optional(),
  confirmShared: z.boolean().default(false)
});
