import { assembleInspirationBatch, buildTodayInspirationSeeds } from "../shared/todayInspirationRules.js";
import { z } from "zod";
import { resolveTodayInspirationProvider, type TodayInspirationProviderResult } from "./todayInspirationProvider.js";
import {
  buildFootprintAreaInspirationSeed,
  footprintModeKey,
  footprintModeNote
} from "./v3JourneyStore.js";
import {
  catVariants, type MemberSettings,
  footprintRevisitValues,
  footprintVisitPhotoLimit,
  footprintWishlistPriorities,
  v2MemoryVisibilityValues,
  v2ProposalKindValues,
  legacyProposalStatusValues,
  normalizeProposalStatus,
  v2ProposalStatusValues,
  v2ProposalTerminalStatusValues,
  v2SheetIdValues,
  v2SuggestionSourceValues,
  v3FootprintAreaSourceValues,
  v3FootprintCoordinateSystemValues,
  v3FootprintModeValues
} from "../shared/partnerSpaceContracts.js";
import type {
  V2Account,
  V2Draft,
  V2ExplicitReminder,
  V2GameProposal,
  V2Invitation,
  V2MediaAsset,
  V2MediaKind,
  V2Member,
  V2MemberDataExport,
  V2MemoryCard,
  V2MemoryVisibility,
  V2OrganizationJob,
  V2OrganizationJobEngine,
  V2OrganizationSuggestion,
  V2PartnerSpace,
  V2ProposalKind,
  V2ProposalStatus,
  V2ProposalTerminalStatus,
  V2SharedCardNotice,
  V2SharedRecord,
  V2Session,
  V2SheetId,
  V2SpaceContent,
  V2StoreBackup,
  V2StoreSnapshot,
  V2StoreSnapshotCounts,
  V2StoreValidationSummary,
  V2SuggestionSource,
  V2SuggestionStatus,
  V2SummaryCadence,
  V2SummaryPreference,
  V2WeeklyOrganizationSchedule,
  V2WeeklySummary,
  V3CreateFootprintVisit,
  V3FootprintVisitWrite,
  V3FootprintArea,
  V3FootprintAreaSource,
  V3FootprintAreaVisibility,
  V3FootprintFavorite,
  FootprintFavoritePlace,
  V3FootprintCoordinateSystem,
  V3FootprintLocationState,
  V3FootprintMode,
  V3FootprintModeState,
  V3FootprintVisitNote,
  V3TodayInspiration,
  V3TodayInspirationProviderState
} from "../shared/partnerSpaceContracts.js";
export type {
  V2Account,
  V2Draft,
  V2ExplicitReminder,
  V2GameProposal,
  V2Invitation,
  V2MediaAsset,
  V2MediaKind,
  V2MediaParentType,
  V2MediaUploadStatus,
  V2Member,
  V2MemberDataExport,
  V2MemberRole,
  V2MemoryCard,
  V2MemoryVisibility,
  V2OrganizationJob,
  V2OrganizationJobEngine,
  V2OrganizationJobStatus,
  V2OrganizationSuggestion,
  V2PartnerSpace,
  V2ProposalKind,
  V2ProposalStatus,
  V2ReminderStatus,
  V2SharedCardNotice,
  V2SharedRecord,
  V2SheetId,
  V2SpaceContent,
  V2StoreBackup,
  V2StoreSnapshot,
  V2StoreSnapshotCounts,
  V2StoreStatus,
  V2StoreValidationSummary,
  V2SuggestionSource,
  V2SuggestionStatus,
  V2SummaryCadence,
  V2SummaryPreference,
  V2WeeklyOrganizationSchedule,
  V2WeeklySummary,
  V3FootprintArea,
  V3FootprintAreaSource,
  V3FootprintAreaVisibility,
  V3FootprintFavorite,
  V3FootprintCoordinateSystem,
  V3FootprintLocationState,
  V3FootprintMode,
  V3FootprintModeState,
  V3FootprintVisitNote,
  V3TodayInspiration,
  V3TodayInspirationProviderState,
  V3TodayInspirationStatus
} from "../shared/partnerSpaceContracts.js";

export class PartnerSpaceError extends Error {
  constructor(
    readonly code:
      | "SPACE_FULL"
      | "INVITE_NOT_FOUND"
      | "INVITE_NOT_PENDING"
      | "SESSION_NOT_FOUND"
      | "ACCOUNT_ALREADY_BOUND"
      | "NOT_MEMBER"
      | "DRAFT_NOT_FOUND"
      | "MEMORY_NOT_FOUND"
      | "MEDIA_NOT_FOUND"
      | "FORBIDDEN"
      | "INVALID_OPERATION"
      | "SUGGESTION_NOT_FOUND"
      | "PROPOSAL_NOT_FOUND"
      | "NOTICE_NOT_FOUND"
      | "REMINDER_NOT_FOUND"
      | "INSPIRATION_NOT_FOUND"
      | "FOOTPRINT_VISIT_NOT_FOUND"
      | "FOOTPRINT_AREA_NOT_FOUND"
      | "FOOTPRINT_FAVORITE_NOT_FOUND"
      | "FOOTPRINT_LOCATION_NOT_FOUND",
    message: string
  ) {
    super(message);
  }
}

export const createSpaceSchema = z.object({
  spaceName: z.string().trim().min(1).max(40).optional()
});

export const createAccountSchema = z.object({
  displayName: z.string().trim().min(1, "请输入你的称呼。").max(24, "称呼先控制在 24 个字符以内。")
});

export const createInvitationSchema = z.object({
  spaceId: z.string().trim().min(1)
});

export const acceptInvitationSchema = z.object({
  code: z.string().trim().min(1)
});

export const createDraftSchema = z.object({
  content: z.string().trim().min(1, "请输入草稿内容。").max(4000, "草稿太长了，先拆成几段。"),
  mediaAssetIds: z.array(z.string().trim().min(1)).max(8).default([])
});

export const updateDraftSchema = z.object({
  content: z.string().trim().min(1, "请输入草稿内容。").max(4000, "草稿太长了，先拆成几段。")
});

export const createMemoryCardSchema = z.object({
  visibility: z.enum(v2MemoryVisibilityValues).default("private"),
  title: z.string().trim().min(1, "请输入卡片标题。").max(80, "标题先控制在 80 个字符以内。"),
  content: z.string().trim().min(1, "请输入卡片内容。").max(1200, "卡片内容先控制在 1200 个字符以内。"),
  tags: z.array(z.string().trim().min(1).max(20)).max(8).default([]),
  sheetId: z.enum(v2SheetIdValues).optional(),
  sourceDraftId: z.string().trim().min(1).optional(),
  mediaAssetIds: z.array(z.string().trim().min(1)).max(8).default([])
});

export const updateMemoryCardSchema = z.object({
  title: z.string().trim().min(1, "请输入卡片标题。").max(80, "标题先控制在 80 个字符以内。").optional(),
  content: z.string().trim().min(1, "请输入卡片内容。").max(1200, "卡片内容先控制在 1200 个字符以内。").optional(),
  tags: z.array(z.string().trim().min(1).max(20)).max(8).optional(),
  sheetId: z.enum(v2SheetIdValues).nullable().optional()
});

export const updateMemoryDeleteRequestSchema = z.object({
  action: z.enum(["request", "withdraw", "approve"])
});

export const publishDraftSchema = z.object({
  draftId: z.string().trim().min(1),
  memoryCardIds: z.array(z.string().trim().min(1)).max(20).default([])
});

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
  sheetId: z.enum(v2SheetIdValues).optional()
});

export const saveSuggestionSchema = z.object({
  visibility: z.enum(v2MemoryVisibilityValues).default("private")
});

export const runWeeklyOrganizationJobSchema = z.object({
  authorizedPrivateMemoryIds: z.array(z.string().trim().min(1)).max(5).default([]),
  useAi: z.boolean().default(true),
  batchMode: z.enum(["normal", "more"]).default("normal")
});

export const updateSummaryPreferenceSchema = z.object({
  cadence: z.enum(["weekly", "manual"]).optional(),
  paused: z.boolean().optional()
});

export const createProposalSchema = z.object({
  kind: z.enum(v2ProposalKindValues),
  title: z.string().trim().min(1, "请输入提案标题。").max(80, "标题先控制在 80 个字符以内。"),
  note: z.string().trim().max(600, "说明先控制在 600 个字符以内。").optional()
});

export const createReminderSchema = z.object({
  title: z.string().trim().min(1, "请输入提醒标题。").max(80, "提醒标题先控制在 80 个字符以内。"),
  note: z.string().trim().max(300, "提醒说明先控制在 300 个字符以内。").optional(),
  remindAt: z.string().trim().min(1, "请选择提醒时间。"),
  sourceMemoryId: z.string().trim().min(1).optional()
});

export const updateReminderSchema = z.object({
  status: z.literal("dismissed")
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

export const updateFootprintModeSchema = z.object({
  mode: z.enum(v3FootprintModeValues),
  note: z.string().trim().max(240, "说明先控制在 240 个字符以内。").optional(),
  confirmRealtime: z.boolean().default(false)
});

export const updateFootprintLocationSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  accuracyMeters: z.number().min(0).max(100000),
  coordinateSystem: z.enum(["wgs84", "bd09"]).default("wgs84")
});

export const updateFootprintAreaVisitNoteSchema = z.object({
  content: z.string().trim().max(2000, "游玩备注先控制在 2000 个字符以内。")
});

function isExternalHttpUrl(value: string): boolean {
  try {
    const protocol = new URL(value).protocol;
    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
}

const externalHttpUrlSchema = z.string().trim().url().refine(isExternalHttpUrl, "地点详情链接必须使用 HTTP 或 HTTPS。");

export const saveFootprintFavoriteSchema = z.object({
  wishlistPriority: z.enum(footprintWishlistPriorities).optional(),
  placeId: z.string().trim().min(1).max(160),
  name: z.string().trim().min(1).max(120),
  address: z.string().trim().max(500),
  city: z.string().trim().max(80),
  category: z.string().trim().max(80).optional(),
  phoneNumber: z.string().trim().max(80).optional(),
  detailUrl: externalHttpUrlSchema.max(1000).optional(),
  representativeImageUrl: externalHttpUrlSchema.max(2000).optional(),
  center: z.object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    coordinateSystem: z.enum(v3FootprintCoordinateSystemValues)
  })
});

export const createFootprintAreaSchema = z.object({
  visibility: z.enum(v2MemoryVisibilityValues).default("private"),
  name: z.string().trim().min(1, "请输入区域名称。").max(80, "区域名称先控制在 80 个字符以内。"),
  address: z.string().trim().max(500).optional(),
  city: z.string().trim().max(80).optional(),
  note: z.string().trim().max(500, "区域备注先控制在 500 个字符以内。").optional(),
  description: z.string().trim().max(1000, "地点简介先控制在 1000 个字符以内。").optional(),
  category: z.string().trim().max(80, "地点类别先控制在 80 个字符以内。").optional(),
  phoneNumber: z.string().trim().max(80).optional(),
  detailUrl: externalHttpUrlSchema.max(1000).optional(),
  representativeImageUrl: externalHttpUrlSchema.max(2000).optional(),
  placeId: z.string().trim().min(1).max(160).optional(),
  coverMediaAssetId: z.string().trim().min(1).optional(),
  center: z.object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    coordinateSystem: z.enum(v3FootprintCoordinateSystemValues).default("wgs84")
  }),
  radiusMeters: z.number().int().min(50).max(3000).default(300),
  source: z.enum(v3FootprintAreaSourceValues).default("manual"),
  relatedRecordId: z.string().trim().min(1).optional(),
  relatedMemoryCardId: z.string().trim().min(1).optional(),
  relatedProposalId: z.string().trim().min(1).optional(),
  confirmShared: z.boolean().default(false)
});

const footprintVisitFieldsSchema = z.object({
  visitedOn: z.iso.date(),
  visitedTime: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/).optional(),
  rating: z.number().min(0.5).max(5).multipleOf(0.5).optional(),
  pricePerPerson: z.number().min(0).max(100_000).optional(),
  highlights: z.string().trim().max(200).optional(),
  category: z.string().trim().min(1).max(40).optional(),
  subcategory: z.string().trim().min(1).max(40).optional(),
  tags: z.array(z.string().trim().min(1).max(24)).max(8).transform((tags) => [...new Set(tags)]).optional(),
  shopUrl: externalHttpUrlSchema.max(2000).optional(),
  revisit: z.enum(footprintRevisitValues).optional(),
  outingName: z.string().trim().min(1).max(60).optional()
});

export const updateFootprintVisitSchema = footprintVisitFieldsSchema.extend({
  content: z.string().trim().max(2000).default(""),
  mediaAssetIds: z.array(z.string().trim().min(1)).max(footprintVisitPhotoLimit).default([])
});

export const createFootprintVisitSchema = updateFootprintVisitSchema.extend({
  id: z.uuid(),
  destination: z.union([
    z.object({ areaId: z.string().trim().min(1) }),
    z.object({
      place: createFootprintAreaSchema.pick({ name: true, address: true, city: true, category: true, center: true })
        .extend({ placeId: z.string().trim().min(1).max(160) })
    })
  ]),
  confirmShared: z.literal(true)
});

export const updateFootprintAreaCoverSchema = z.object({
  mediaAssetId: z.string().trim().min(1).nullable(),
  confirmShared: z.boolean().default(false)
});

export const sharePrivateFootprintAreaSchema = z.object({
  confirmShared: z.literal(true)
});

export const lightPlannedFootprintAreaSchema = z.object({
  note: z.string().trim().max(500, "区域备注先控制在 500 个字符以内。").optional(),
  confirmLight: z.literal(true)
});

export const saveFootprintAreaAsMemorySchema = z.object({
  visibility: z.enum(v2MemoryVisibilityValues),
  title: z.string().trim().min(1, "请输入卡片标题。").max(80, "标题先控制在 80 个字符以内。"),
  content: z.string().trim().min(1, "请输入卡片内容。").max(1200, "卡片内容先控制在 1200 个字符以内。"),
  tags: z.array(z.string().trim().min(1).max(20)).max(8).default(["足迹"]),
  sheetId: z.enum(v2SheetIdValues).optional(),
  confirmShared: z.boolean().default(false)
});

export const saveFootprintAreaAsRecordSchema = z.object({
  content: z.string().trim().min(1, "请输入共享记录内容。").max(4000, "共享记录太长了，先拆成几段。"),
  confirmShared: z.literal(true)
});

export const updateFootprintAreaDeleteRequestSchema = z.object({
  action: z.enum(["request", "withdraw", "approve"])
});

export const createMediaAssetSchema = z.object({
  kind: z.enum(["image", "video", "audio", "link"]),
  url: z.string().trim().url("请输入有效链接。").max(1000, "链接太长了。"),
  title: z.string().trim().max(80, "标题先控制在 80 个字符以内。").optional()
});

export const uploadMediaAssetSchema = z.object({
  kind: z.enum(["image", "video", "audio"]),
  filename: z.string().trim().min(1, "请选择文件。").max(160, "文件名太长了。"),
  mimeType: z.string().trim().min(1, "缺少文件类型。").max(120, "文件类型太长了。"),
  dataBase64: z.string().trim().min(1, "文件内容为空。"),
  title: z.string().trim().max(80, "标题先控制在 80 个字符以内。").optional()
});

const accountSchema = z.object({
  id: z.string().trim().min(1),
  displayName: z.string().trim().min(1),
  createdAt: z.string().trim().min(1)
});

const sessionSchema = z.object({
  token: z.string().trim().min(1),
  accountId: z.string().trim().min(1),
  createdAt: z.string().trim().min(1)
});

const memberSchema = z.object({
  cat: z.enum(catVariants).optional(),
  id: z.string().trim().min(1),
  accountId: z.string().trim().min(1).optional(),
  displayName: z.string().trim().min(1),
  role: z.enum(["owner", "partner"]),
  joinedAt: z.string().trim().min(1)
});

const partnerSpaceSchema = z.object({
  id: z.string().trim().min(1),
  name: z.string().trim().min(1),
  createdAt: z.string().trim().min(1),
  members: z.array(memberSchema).max(2)
});

const invitationSchema = z.object({
  id: z.string().trim().min(1),
  code: z.string().trim().min(1),
  spaceId: z.string().trim().min(1),
  createdBy: z.string().trim().min(1),
  status: z.enum(["pending", "accepted"]),
  createdAt: z.string().trim().min(1),
  acceptedBy: z.string().trim().min(1).optional(),
  acceptedAt: z.string().trim().min(1).optional()
});

const draftSchema = z.object({
  id: z.string().trim().min(1),
  spaceId: z.string().trim().min(1),
  authorId: z.string().trim().min(1),
  content: z.string(),
  mediaAssetIds: z.array(z.string().trim().min(1)),
  createdAt: z.string().trim().min(1),
  updatedAt: z.string().trim().min(1)
});

const memoryCardSchema = z.object({
  id: z.string().trim().min(1),
  spaceId: z.string().trim().min(1),
  ownerId: z.string().trim().min(1),
  visibility: z.enum(v2MemoryVisibilityValues),
  sourceDraftId: z.string().trim().min(1).optional(),
  sourceRecordId: z.string().trim().min(1).optional(),
  title: z.string(),
  content: z.string(),
  tags: z.array(z.string()),
  sheetId: z.enum(v2SheetIdValues).optional(),
  mediaAssetIds: z.array(z.string().trim().min(1)),
  deleteRequestedBy: z.string().trim().min(1).optional(),
  deleteRequestedAt: z.string().trim().min(1).optional(),
  createdAt: z.string().trim().min(1),
  updatedAt: z.string().trim().min(1)
});

const sharedRecordSchema = z.object({
  comments: z.array(z.object({
    id: z.string(), recordId: z.string(), authorId: z.string(), authorLabel: z.string(),
    content: z.string().trim().min(1).max(2000), createdAt: z.string()
  })).optional(),
  id: z.string().trim().min(1),
  spaceId: z.string().trim().min(1),
  authorId: z.string().trim().min(1),
  sourceDraftId: z.string().trim().min(1).optional(),
  content: z.string(),
  memoryCardIds: z.array(z.string().trim().min(1)),
  mediaAssetIds: z.array(z.string().trim().min(1)),
  visit: footprintVisitFieldsSchema.extend({
    footprintAreaId: z.string().trim().min(1).optional(),
    placeName: z.string().trim().min(1)
  }).optional(),
  createdAt: z.string().trim().min(1)
});

const organizationSuggestionSchema = z.object({
  id: z.string().trim().min(1),
  spaceId: z.string().trim().min(1),
  ownerId: z.string().trim().min(1),
  source: z.enum(v2SuggestionSourceValues),
  status: z.enum(["pending", "ignored", "saved"]),
  title: z.string(),
  content: z.string(),
  tags: z.array(z.string()),
  sheetId: z.enum(v2SheetIdValues).optional(),
  savedAsMemoryId: z.string().trim().min(1).optional(),
  createdAt: z.string().trim().min(1),
  updatedAt: z.string().trim().min(1)
});

const organizationJobSchema = z.object({
  id: z.string().trim().min(1),
  spaceId: z.string().trim().min(1),
  ownerId: z.string().trim().min(1),
  source: z.literal("weekly"),
  status: z.literal("completed"),
  inputScope: z.enum(["sharedOnly", "sharedWithPrivateAuthorization"]),
  engine: z.enum(["rule", "ai", "ruleFallback"]),
  failureCode: z.string().trim().min(1).optional(),
  failureMessage: z.string().trim().min(1).optional(),
  authorizedPrivateMemoryIds: z.array(z.string().trim().min(1)),
  generatedSuggestionIds: z.array(z.string().trim().min(1)),
  createdAt: z.string().trim().min(1),
  completedAt: z.string().trim().min(1)
});

const summaryPreferenceSchema = z.object({
  spaceId: z.string().trim().min(1),
  memberId: z.string().trim().min(1),
  cadence: z.enum(["weekly", "manual"]),
  paused: z.boolean(),
  updatedAt: z.string().trim().min(1)
});

const gameProposalSchema = z.object({
  id: z.string().trim().min(1),
  spaceId: z.string().trim().min(1),
  kind: z.enum(v2ProposalKindValues),
  status: z.enum([...v2ProposalStatusValues, ...legacyProposalStatusValues]).transform(normalizeProposalStatus),
  title: z.string(),
  note: z.string(),
  createdBy: z.string().trim().min(1),
  createdAt: z.string().trim().min(1),
  statusChangedBy: z.string().trim().min(1).optional(),
  statusChangedAt: z.string().trim().min(1).optional()
});

const mediaAssetSchema = z.object({
  id: z.string().trim().min(1),
  spaceId: z.string().trim().min(1),
  ownerId: z.string().trim().min(1),
  kind: z.enum(["image", "video", "audio", "link"]),
  url: z.string().trim().min(1),
  title: z.string().optional(),
  storage: z.enum(["url", "local"]).optional(),
  filename: z.string().trim().min(1).optional(),
  mimeType: z.string().trim().min(1).optional(),
  size: z.number().int().nonnegative().optional(),
  parentType: z.enum(["draft", "memory", "record", "footprint"]).optional(),
  parentId: z.string().trim().min(1).optional(),
  visibility: z.enum(v2MemoryVisibilityValues),
  createdAt: z.string().trim().min(1)
});

const sharedCardNoticeSchema = z.object({
  id: z.string().trim().min(1),
  spaceId: z.string().trim().min(1),
  memoryCardId: z.string().trim().min(1),
  createdBy: z.string().trim().min(1),
  createdAt: z.string().trim().min(1),
  dismissedBy: z.array(z.string().trim().min(1)).default([])
});

const explicitReminderSchema = z.object({
  id: z.string().trim().min(1),
  spaceId: z.string().trim().min(1),
  ownerId: z.string().trim().min(1),
  title: z.string(),
  note: z.string(),
  remindAt: z.string().trim().min(1),
  sourceMemoryId: z.string().trim().min(1).optional(),
  status: z.enum(["active", "dismissed"]),
  createdAt: z.string().trim().min(1),
  updatedAt: z.string().trim().min(1)
});

const todayInspirationSchema = z.object({
  id: z.string().trim().min(1),
  spaceId: z.string().trim().min(1),
  ownerId: z.string().trim().min(1),
  status: z.enum(["candidate", "accepted", "dismissed", "saved"]),
  title: z.string(),
  content: z.string(),
  reason: z.string(),
  kindHint: z.enum(v2ProposalKindValues),
  tags: z.array(z.string()),
  source: z.enum(["localRule", "ai", "aiFallback"]),
  sources: z.array(z.object({
    title: z.string().trim().min(1).max(120),
    url: externalHttpUrlSchema.max(2000)
  })).max(2).optional(),
  travelMinutes: z.number().int().positive().optional(),
  place: z.object({
    name: z.string().trim().min(1).max(120),
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    coordinateSystem: z.literal("bd09")
  }).optional(),
  linkedProposalId: z.string().trim().min(1).optional(),
  savedAsMemoryId: z.string().trim().min(1).optional(),
  generatedAt: z.string().trim().min(1),
  updatedAt: z.string().trim().min(1)
});

const footprintModeStateSchema = z.object({
  spaceId: z.string().trim().min(1),
  memberId: z.string().trim().min(1),
  mode: z.enum(v3FootprintModeValues),
  note: z.string(),
  updatedAt: z.string().trim().min(1)
});

const footprintLocationStateSchema = z.object({
  spaceId: z.string().trim().min(1),
  memberId: z.string().trim().min(1),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  accuracyMeters: z.number().min(0).max(100000),
  coordinateSystem: z.enum(["wgs84", "bd09"]),
  updatedAt: z.string().trim().min(1)
});

const footprintAreaSchema = z.object({
  id: z.string().trim().min(1),
  spaceId: z.string().trim().min(1),
  creatorId: z.string().trim().min(1),
  visibility: z.enum(v2MemoryVisibilityValues),
  name: z.string(),
  address: z.string().optional(),
  city: z.string().optional(),
  note: z.string(),
  description: z.string().optional(),
  category: z.string().optional(),
  phoneNumber: z.string().optional(),
  detailUrl: externalHttpUrlSchema.optional(),
  representativeImageUrl: externalHttpUrlSchema.optional(),
  placeId: z.string().trim().min(1).max(160).optional(),
  coverMediaAssetId: z.string().trim().min(1).optional(),
  visitNotes: z.array(z.object({
    memberId: z.string().trim().min(1),
    content: z.string().max(2000),
    updatedAt: z.string().trim().min(1)
  })).default([]),
  center: z.object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    coordinateSystem: z.enum(v3FootprintCoordinateSystemValues).default("wgs84")
  }),
  radiusMeters: z.number().int().min(50).max(3000),
  source: z.enum(v3FootprintAreaSourceValues),
  relatedRecordId: z.string().trim().min(1).optional(),
  relatedMemoryCardId: z.string().trim().min(1).optional(),
  relatedProposalId: z.string().trim().min(1).optional(),
  deleteRequestedBy: z.string().trim().min(1).optional(),
  deleteRequestedAt: z.string().trim().min(1).optional(),
  createdAt: z.string().trim().min(1),
  updatedAt: z.string().trim().min(1)
});

const footprintFavoriteSchema = saveFootprintFavoriteSchema.extend({
  id: z.string().trim().min(1),
  spaceId: z.string().trim().min(1),
  memberId: z.string().trim().min(1),
  createdAt: z.string().trim().min(1),
  updatedAt: z.string().trim().min(1)
});

export const v2StoreSnapshotSchema = z.object({
  accounts: z.array(accountSchema).default([]),
  sessions: z.array(sessionSchema).default([]),
  spaces: z.array(partnerSpaceSchema),
  invitations: z.array(invitationSchema),
  drafts: z.array(draftSchema),
  memories: z.array(memoryCardSchema),
  records: z.array(sharedRecordSchema),
  suggestions: z.array(organizationSuggestionSchema),
  organizationJobs: z.array(organizationJobSchema),
  summaryPreferences: z.array(summaryPreferenceSchema).default([]),
  proposals: z.array(gameProposalSchema),
  mediaAssets: z.array(mediaAssetSchema),
  sharedCardNotices: z.array(sharedCardNoticeSchema).default([]),
  reminders: z.array(explicitReminderSchema).default([]),
  todayInspirations: z.array(todayInspirationSchema).default([]),
  footprintModes: z.array(footprintModeStateSchema).default([]),
  footprintLocations: z.array(footprintLocationStateSchema).default([]),
  footprintAreas: z.array(footprintAreaSchema).default([]),
  footprintFavorites: z.array(footprintFavoriteSchema).default([])
});

export const v2StoreBackupSchema = z.object({
  version: z.literal(1),
  exportedAt: z.string().trim().min(1),
  snapshot: v2StoreSnapshotSchema
});

const importV2StoreBackupSchema = v2StoreBackupSchema.extend({
  confirmReplace: z.literal(true)
});

export function validateV2StoreSnapshot(snapshot: V2StoreSnapshot): V2StoreValidationSummary {
  const counts = getSnapshotCounts(snapshot);
  const issues: string[] = [];
  const spaceIds = new Set(snapshot.spaces.map((space) => space.id));
  const accountIds = new Set(snapshot.accounts.map((account) => account.id));
  const draftIds = new Set(snapshot.drafts.map((draft) => draft.id));
  const memoryIds = new Set(snapshot.memories.map((memory) => memory.id));
  const recordIds = new Set(snapshot.records.map((record) => record.id));
  const suggestionIds = new Set(snapshot.suggestions.map((suggestion) => suggestion.id));
  const mediaAssetIds = new Set(snapshot.mediaAssets.map((mediaAsset) => mediaAsset.id));
  const proposalIds = new Set(snapshot.proposals.map((proposal) => proposal.id));
  const memberIdsBySpace = new Map<string, Set<string>>();
  const boundSpaceIdsByAccount = new Map<string, Set<string>>();

  reportDuplicateIds("账号", snapshot.accounts.map((account) => account.id), issues);
  reportDuplicateIds("session", snapshot.sessions.map((session) => session.token), issues);
  reportDuplicateIds("伴侣空间", snapshot.spaces.map((space) => space.id), issues);
  reportDuplicateIds("邀请码", snapshot.invitations.map((invitation) => invitation.code), issues);
  reportDuplicateIds("草稿", snapshot.drafts.map((draft) => draft.id), issues);
  reportDuplicateIds("记忆卡片", snapshot.memories.map((memory) => memory.id), issues);
  reportDuplicateIds("共享记录", snapshot.records.map((record) => record.id), issues);
  reportDuplicateIds("整理建议", snapshot.suggestions.map((suggestion) => suggestion.id), issues);
  reportDuplicateIds("整理任务", snapshot.organizationJobs.map((job) => job.id), issues);
  reportDuplicateIds("摘要偏好", snapshot.summaryPreferences.map((preference) => `${preference.spaceId}:${preference.memberId}`), issues);
  reportDuplicateIds("游戏化提案", snapshot.proposals.map((proposal) => proposal.id), issues);
  reportDuplicateIds("媒体素材", snapshot.mediaAssets.map((mediaAsset) => mediaAsset.id), issues);
  reportDuplicateIds("共享卡片告知", snapshot.sharedCardNotices.map((notice) => notice.id), issues);
  reportDuplicateIds("明确提醒", snapshot.reminders.map((reminder) => reminder.id), issues);
  reportDuplicateIds("今日灵感", snapshot.todayInspirations.map((inspiration) => inspiration.id), issues);
  reportDuplicateIds("足迹模式", snapshot.footprintModes.map((mode) => `${mode.spaceId}:${mode.memberId}`), issues);
  reportDuplicateIds(
    "足迹位置",
    (snapshot.footprintLocations ?? []).map((location) => `${location.spaceId}:${location.memberId}`),
    issues
  );
  reportDuplicateIds("足迹区域", snapshot.footprintAreas.map((area) => area.id), issues);
  reportDuplicateIds("足迹收藏", (snapshot.footprintFavorites ?? []).map((favorite) => favorite.id), issues);
  reportDuplicateIds(
    "成员地点收藏",
    (snapshot.footprintFavorites ?? []).map((favorite) => footprintFavoriteKey(favorite)),
    issues
  );

  snapshot.spaces.forEach((space) => {
    const memberIds = new Set(space.members.map((member) => member.id));
    memberIdsBySpace.set(space.id, memberIds);
    reportDuplicateIds(`空间 ${space.id} 的成员`, space.members.map((member) => member.id), issues);
    space.members.forEach((member) => {
      if (member.accountId && !accountIds.has(member.accountId)) {
        issues.push(`空间 ${space.id} 的成员 ${member.id} 绑定了不存在的账号。`);
      }
      if (member.accountId) {
        const boundSpaceIds = boundSpaceIdsByAccount.get(member.accountId) ?? new Set<string>();
        boundSpaceIds.add(space.id);
        boundSpaceIdsByAccount.set(member.accountId, boundSpaceIds);
      }
    });
  });

  boundSpaceIdsByAccount.forEach((boundSpaceIds, accountId) => {
    if (boundSpaceIds.size > 1) {
      issues.push(`账号 ${accountId} 同时绑定了多个 active 伴侣空间。`);
    }
  });

  snapshot.sessions.forEach((session) => {
    if (!accountIds.has(session.accountId)) {
      issues.push(`session ${session.token} 指向不存在的账号。`);
    }
  });

  snapshot.invitations.forEach((invitation) => {
    if (!spaceIds.has(invitation.spaceId)) {
      issues.push(`邀请码 ${invitation.code} 指向不存在的伴侣空间。`);
      return;
    }
    if (!isMemberInSpace(memberIdsBySpace, invitation.spaceId, invitation.createdBy)) {
      issues.push(`邀请码 ${invitation.code} 的创建者不在对应伴侣空间中。`);
    }
    if (invitation.acceptedBy && !isMemberInSpace(memberIdsBySpace, invitation.spaceId, invitation.acceptedBy)) {
      issues.push(`邀请码 ${invitation.code} 的接受者不在对应伴侣空间中。`);
    }
  });

  snapshot.drafts.forEach((draft) => {
    requireSpaceAndMember("草稿", draft.id, draft.spaceId, draft.authorId, memberIdsBySpace, spaceIds, issues);
    draft.mediaAssetIds.forEach((mediaAssetId) => {
      const mediaAsset = snapshot.mediaAssets.find((item) => item.id === mediaAssetId);
      if (!mediaAsset) {
        issues.push(`草稿 ${draft.id} 引用了不存在的媒体素材。`);
      } else if (
        mediaAsset.spaceId !== draft.spaceId ||
        mediaAsset.ownerId !== draft.authorId ||
        mediaAsset.visibility !== "private" ||
        mediaAsset.parentType !== "draft" ||
        mediaAsset.parentId !== draft.id
      ) {
        issues.push(`草稿 ${draft.id} 引用的媒体素材不是同一空间内附加到该草稿且属于作者的私密素材。`);
      }
    });
  });

  snapshot.memories.forEach((memory) => {
    requireSpaceAndMember("记忆卡片", memory.id, memory.spaceId, memory.ownerId, memberIdsBySpace, spaceIds, issues);
    const sourceDraft = memory.sourceDraftId
      ? snapshot.drafts.find((draft) => draft.id === memory.sourceDraftId)
      : undefined;
    if (sourceDraft && (sourceDraft.spaceId !== memory.spaceId || sourceDraft.authorId !== memory.ownerId)) {
      issues.push(`记忆卡片 ${memory.id} 指向的来源草稿不是同一空间内属于卡片创建者的私密草稿。`);
    }
    const sourceRecord = memory.sourceRecordId
      ? snapshot.records.find((record) => record.id === memory.sourceRecordId)
      : undefined;
    if (memory.sourceRecordId && !sourceRecord) {
      issues.push(`记忆卡片 ${memory.id} 指向不存在的来源记录。`);
    } else if (sourceRecord && sourceRecord.spaceId !== memory.spaceId) {
      issues.push(`记忆卡片 ${memory.id} 指向的来源记录不在同一伴侣空间中。`);
    }
    if (memory.deleteRequestedBy && !isMemberInSpace(memberIdsBySpace, memory.spaceId, memory.deleteRequestedBy)) {
      issues.push(`记忆卡片 ${memory.id} 的删除请求发起人不在对应伴侣空间中。`);
    }
    if ((memory.deleteRequestedBy || memory.deleteRequestedAt) && memory.visibility !== "shared") {
      issues.push(`记忆卡片 ${memory.id} 是私密卡片，不能携带共享删除请求状态。`);
    }
    if (memory.deleteRequestedAt && !memory.deleteRequestedBy) {
      issues.push(`记忆卡片 ${memory.id} 存在删除请求时间但缺少删除请求发起人。`);
    }
    memory.mediaAssetIds.forEach((mediaAssetId) => {
      const mediaAsset = snapshot.mediaAssets.find((item) => item.id === mediaAssetId);
      if (!mediaAsset) {
        issues.push(`记忆卡片 ${memory.id} 引用了不存在的媒体素材。`);
      } else if (
        mediaAsset.spaceId !== memory.spaceId ||
        mediaAsset.visibility !== memory.visibility ||
        mediaAsset.parentType !== "memory" ||
        mediaAsset.parentId !== memory.id
      ) {
        issues.push(`记忆卡片 ${memory.id} 引用的媒体素材不是同一空间内附加到该卡片且可见性一致的素材。`);
      }
    });
  });

  snapshot.records.forEach((record) => {
    requireSpaceAndMember("共享记录", record.id, record.spaceId, record.authorId, memberIdsBySpace, spaceIds, issues);
    if (record.visit?.footprintAreaId) {
      const area = snapshot.footprintAreas.find((item) => item.id === record.visit?.footprintAreaId);
      if (!area || area.spaceId !== record.spaceId || area.visibility !== "shared") {
        issues.push(`到访记录 ${record.id} 必须关联同一空间的共享地点。`);
      }
    }
    record.memoryCardIds.forEach((memoryId) => {
      const memory = snapshot.memories.find((item) => item.id === memoryId);
      if (!memory) {
        issues.push(`共享记录 ${record.id} 引用了不存在的记忆卡片。`);
      } else if (memory.spaceId !== record.spaceId || memory.visibility !== "shared") {
        issues.push(`共享记录 ${record.id} 引用的记忆卡片不是同一空间内的共享卡片。`);
      }
    });
    record.mediaAssetIds.forEach((mediaAssetId) => {
      const mediaAsset = snapshot.mediaAssets.find((item) => item.id === mediaAssetId);
      if (!mediaAsset) {
        issues.push(`共享记录 ${record.id} 引用了不存在的媒体素材。`);
      } else if (
        mediaAsset.spaceId !== record.spaceId ||
        mediaAsset.visibility !== "shared" ||
        mediaAsset.parentType !== "record" ||
        mediaAsset.parentId !== record.id
      ) {
        issues.push(`共享记录 ${record.id} 引用的媒体素材不是同一空间内附加到该记录的共享素材。`);
      }
    });
  });

  snapshot.suggestions.forEach((suggestion) => {
    requireSpaceAndMember("整理建议", suggestion.id, suggestion.spaceId, suggestion.ownerId, memberIdsBySpace, spaceIds, issues);
    const savedMemory = suggestion.savedAsMemoryId
      ? snapshot.memories.find((memory) => memory.id === suggestion.savedAsMemoryId)
      : undefined;
    if (suggestion.savedAsMemoryId && !savedMemory) {
      issues.push(`整理建议 ${suggestion.id} 指向不存在的已保存记忆卡片。`);
    } else if (savedMemory && (savedMemory.spaceId !== suggestion.spaceId || savedMemory.ownerId !== suggestion.ownerId)) {
      issues.push(`整理建议 ${suggestion.id} 指向的已保存记忆卡片不是同一空间内属于建议创建者的卡片。`);
    }
  });

  snapshot.organizationJobs.forEach((job) => {
    requireSpaceAndMember("整理任务", job.id, job.spaceId, job.ownerId, memberIdsBySpace, spaceIds, issues);
    job.authorizedPrivateMemoryIds.forEach((memoryId) => {
      const memory = snapshot.memories.find((item) => item.id === memoryId);
      if (!memory) {
        issues.push(`整理任务 ${job.id} 授权了不存在的私密卡片。`);
      } else if (memory.spaceId !== job.spaceId || memory.ownerId !== job.ownerId || memory.visibility !== "private") {
        issues.push(`整理任务 ${job.id} 授权的私密卡片不是同一空间内属于任务创建者的私密卡片。`);
      }
    });
    job.generatedSuggestionIds.forEach((suggestionId) => {
      const suggestion = snapshot.suggestions.find((item) => item.id === suggestionId);
      if (!suggestion) {
        issues.push(`整理任务 ${job.id} 指向不存在的整理建议。`);
      } else if (suggestion.spaceId !== job.spaceId || suggestion.ownerId !== job.ownerId) {
        issues.push(`整理任务 ${job.id} 指向的整理建议不是同一空间内属于任务创建者的个人建议。`);
      }
    });
  });

  snapshot.summaryPreferences.forEach((preference) => {
    requireSpaceAndMember("摘要偏好", `${preference.spaceId}:${preference.memberId}`, preference.spaceId, preference.memberId, memberIdsBySpace, spaceIds, issues);
  });

  snapshot.proposals.forEach((proposal) => {
    requireSpaceAndMember("游戏化提案", proposal.id, proposal.spaceId, proposal.createdBy, memberIdsBySpace, spaceIds, issues);
    if (proposal.statusChangedBy && !isMemberInSpace(memberIdsBySpace, proposal.spaceId, proposal.statusChangedBy)) {
      issues.push(`游戏化提案 ${proposal.id} 的最近操作人不在对应伴侣空间中。`);
    }
  });

  snapshot.mediaAssets.forEach((mediaAsset) => {
    requireSpaceAndMember("媒体素材", mediaAsset.id, mediaAsset.spaceId, mediaAsset.ownerId, memberIdsBySpace, spaceIds, issues);
    if (mediaAsset.parentType && !mediaAsset.parentId) {
      issues.push(`媒体素材 ${mediaAsset.id} 缺少父内容 ID。`);
      return;
    }
    if (mediaAsset.parentType === "draft" && mediaAsset.parentId) {
      const draft = snapshot.drafts.find((item) => item.id === mediaAsset.parentId);
      if (!draft) {
        issues.push(`媒体素材 ${mediaAsset.id} 挂到了不存在的草稿。`);
      } else if (
        draft.spaceId !== mediaAsset.spaceId ||
        draft.authorId !== mediaAsset.ownerId ||
        mediaAsset.visibility !== "private" ||
        !draft.mediaAssetIds.includes(mediaAsset.id)
      ) {
        issues.push(`媒体素材 ${mediaAsset.id} 与父草稿的空间、作者、可见性或反向引用不一致。`);
      }
    }
    if (mediaAsset.parentType === "memory" && mediaAsset.parentId) {
      const memory = snapshot.memories.find((item) => item.id === mediaAsset.parentId);
      if (!memory) {
        issues.push(`媒体素材 ${mediaAsset.id} 挂到了不存在的记忆卡片。`);
      } else if (
        memory.spaceId !== mediaAsset.spaceId ||
        memory.ownerId !== mediaAsset.ownerId ||
        memory.visibility !== mediaAsset.visibility ||
        !memory.mediaAssetIds.includes(mediaAsset.id)
      ) {
        issues.push(`媒体素材 ${mediaAsset.id} 与父记忆卡片的空间、创建者、可见性或反向引用不一致。`);
      }
    }
    if (mediaAsset.parentType === "record" && mediaAsset.parentId) {
      const record = snapshot.records.find((item) => item.id === mediaAsset.parentId);
      if (!record) {
        issues.push(`媒体素材 ${mediaAsset.id} 挂到了不存在的共享记录。`);
      } else if (
        record.spaceId !== mediaAsset.spaceId ||
        record.authorId !== mediaAsset.ownerId ||
        mediaAsset.visibility !== "shared" ||
        !record.mediaAssetIds.includes(mediaAsset.id)
      ) {
        issues.push(`媒体素材 ${mediaAsset.id} 与父共享记录的空间、作者、可见性或反向引用不一致。`);
      }
    }
    if (mediaAsset.parentType === "footprint" && mediaAsset.parentId) {
      const area = snapshot.footprintAreas.find((item) => item.id === mediaAsset.parentId);
      if (!area) {
        issues.push(`媒体素材 ${mediaAsset.id} 挂到了不存在的足迹区域。`);
      } else if (
        area.spaceId !== mediaAsset.spaceId ||
        area.creatorId !== mediaAsset.ownerId ||
        mediaAsset.kind !== "image" ||
        mediaAsset.visibility !== area.visibility ||
        area.coverMediaAssetId !== mediaAsset.id
      ) {
        issues.push(`媒体素材 ${mediaAsset.id} 与父足迹区域的空间、创建者、可见性或封面引用不一致。`);
      }
    }
  });

  snapshot.sharedCardNotices.forEach((notice) => {
    requireSpaceAndMember("共享卡片告知", notice.id, notice.spaceId, notice.createdBy, memberIdsBySpace, spaceIds, issues);
    reportDuplicateIds(`共享卡片告知 ${notice.id} 的关闭成员`, notice.dismissedBy, issues);
    const memory = snapshot.memories.find((item) => item.id === notice.memoryCardId);
    if (!memory) {
      issues.push(`共享卡片告知 ${notice.id} 指向不存在的记忆卡片。`);
    } else if (memory.spaceId !== notice.spaceId || memory.visibility !== "shared") {
      issues.push(`共享卡片告知 ${notice.id} 指向的不是同一空间内的共享卡片。`);
    } else if (memory.ownerId !== notice.createdBy) {
      issues.push(`共享卡片告知 ${notice.id} 的创建者不是对应共享卡片的创建者。`);
    }
    notice.dismissedBy.forEach((memberId) => {
      if (!isMemberInSpace(memberIdsBySpace, notice.spaceId, memberId)) {
        issues.push(`共享卡片告知 ${notice.id} 的关闭成员不在对应伴侣空间中。`);
      }
    });
  });

  snapshot.reminders.forEach((reminder) => {
    requireSpaceAndMember("明确提醒", reminder.id, reminder.spaceId, reminder.ownerId, memberIdsBySpace, spaceIds, issues);
    const sourceMemory = reminder.sourceMemoryId
      ? snapshot.memories.find((memory) => memory.id === reminder.sourceMemoryId)
      : undefined;
    if (reminder.sourceMemoryId && !sourceMemory) {
      issues.push(`明确提醒 ${reminder.id} 指向不存在的记忆卡片。`);
    } else if (sourceMemory && !isMemoryVisibleToMember(sourceMemory, reminder.spaceId, reminder.ownerId)) {
      issues.push(`明确提醒 ${reminder.id} 指向的记忆卡片不在同一空间，或对提醒创建者不可见。`);
    }
  });

  snapshot.todayInspirations.forEach((inspiration) => {
    requireSpaceAndMember("今日灵感", inspiration.id, inspiration.spaceId, inspiration.ownerId, memberIdsBySpace, spaceIds, issues);
    if (inspiration.linkedProposalId) {
      const proposal = snapshot.proposals.find((item) => item.id === inspiration.linkedProposalId);
      if (!proposal) {
        issues.push(`今日灵感 ${inspiration.id} 指向不存在的游戏化提案。`);
      } else if (proposal.spaceId !== inspiration.spaceId || proposal.createdBy !== inspiration.ownerId) {
        issues.push(`今日灵感 ${inspiration.id} 指向的游戏化提案不是同一空间内由灵感 owner 创建。`);
      }
    }
    if (inspiration.savedAsMemoryId) {
      const memory = snapshot.memories.find((item) => item.id === inspiration.savedAsMemoryId);
      if (!memory) {
        issues.push(`今日灵感 ${inspiration.id} 指向不存在的已保存记忆卡片。`);
      } else if (memory.spaceId !== inspiration.spaceId || memory.ownerId !== inspiration.ownerId) {
        issues.push(`今日灵感 ${inspiration.id} 指向的记忆卡片不是同一空间内属于灵感 owner 的卡片。`);
      }
    }
    if (inspiration.status === "accepted" && !inspiration.linkedProposalId) {
      issues.push(`今日灵感 ${inspiration.id} 已接下但缺少关联提案。`);
    }
    if (inspiration.status === "saved" && !inspiration.savedAsMemoryId) {
      issues.push(`今日灵感 ${inspiration.id} 已存入记忆但缺少关联记忆卡片。`);
    }
  });

  snapshot.footprintModes.forEach((mode) => {
    requireSpaceAndMember("足迹模式", `${mode.spaceId}:${mode.memberId}`, mode.spaceId, mode.memberId, memberIdsBySpace, spaceIds, issues);
  });

  (snapshot.footprintLocations ?? []).forEach((location) => {
    requireSpaceAndMember("足迹位置", `${location.spaceId}:${location.memberId}`, location.spaceId, location.memberId, memberIdsBySpace, spaceIds, issues);
    const mode = snapshot.footprintModes.find(
      (item) => item.spaceId === location.spaceId && item.memberId === location.memberId
    );
    if (mode?.mode !== "realtime") {
      issues.push(`足迹位置 ${location.spaceId}:${location.memberId} 没有对应的实时共享模式。`);
    }
  });

  snapshot.footprintAreas.forEach((area) => {
    requireSpaceAndMember("足迹区域", area.id, area.spaceId, area.creatorId, memberIdsBySpace, spaceIds, issues);
    const visitNotes = area.visitNotes ?? [];
    reportDuplicateIds(`足迹区域 ${area.id} 的游玩备注成员`, visitNotes.map((visitNote) => visitNote.memberId), issues);
    visitNotes.forEach((visitNote) => {
      if (!isMemberInSpace(memberIdsBySpace, area.spaceId, visitNote.memberId)) {
        issues.push(`足迹区域 ${area.id} 的游玩备注作者不在对应伴侣空间中。`);
      }
      if (area.visibility === "private" && visitNote.memberId !== area.creatorId) {
        issues.push(`私密足迹区域 ${area.id} 不能包含其他成员的游玩备注。`);
      }
    });
    if (area.coverMediaAssetId) {
      const cover = snapshot.mediaAssets.find((mediaAsset) => mediaAsset.id === area.coverMediaAssetId);
      if (!cover) {
        issues.push(`足迹区域 ${area.id} 的封面图片不存在。`);
      } else if (
        cover.spaceId !== area.spaceId ||
        cover.ownerId !== area.creatorId ||
        cover.kind !== "image" ||
        cover.visibility !== area.visibility ||
        cover.parentType !== "footprint" ||
        cover.parentId !== area.id
      ) {
        issues.push(`足迹区域 ${area.id} 的封面图片与空间、创建者、可见性或附加关系不一致。`);
      }
    }
    if (area.relatedRecordId) {
      const record = snapshot.records.find((item) => item.id === area.relatedRecordId);
      if (!record) {
        issues.push(`足迹区域 ${area.id} 关联了不存在的共享记录。`);
      } else if (record.spaceId !== area.spaceId) {
        issues.push(`足迹区域 ${area.id} 关联的共享记录不在同一伴侣空间中。`);
      }
    }
    if (area.relatedMemoryCardId) {
      const memory = snapshot.memories.find((item) => item.id === area.relatedMemoryCardId);
      if (!memory) {
        issues.push(`足迹区域 ${area.id} 关联了不存在的记忆卡片。`);
      } else if (memory.spaceId !== area.spaceId || (area.visibility === "shared" && memory.visibility !== "shared")) {
        issues.push(`足迹区域 ${area.id} 关联的记忆卡片不在同一空间，或共享足迹关联了私密卡片。`);
      } else if (area.visibility === "private" && memory.visibility === "private" && memory.ownerId !== area.creatorId) {
        issues.push(`足迹区域 ${area.id} 关联的私密记忆卡片不属于地点创建者。`);
      }
    }
    if (area.relatedProposalId && !proposalIds.has(area.relatedProposalId)) {
      issues.push(`足迹区域 ${area.id} 关联了不存在的游戏化提案。`);
    }
    if (area.relatedProposalId) {
      const proposal = snapshot.proposals.find((item) => item.id === area.relatedProposalId);
      if (proposal && proposal.spaceId !== area.spaceId) {
        issues.push(`足迹区域 ${area.id} 关联的游戏化提案不在同一伴侣空间中。`);
      }
    }
    if (area.deleteRequestedBy && !isMemberInSpace(memberIdsBySpace, area.spaceId, area.deleteRequestedBy)) {
      issues.push(`足迹区域 ${area.id} 的删除请求发起人不在对应伴侣空间中。`);
    }
    if ((area.deleteRequestedBy || area.deleteRequestedAt) && area.visibility !== "shared") {
      issues.push(`足迹区域 ${area.id} 是私密地点，不能携带共享删除请求状态。`);
    }
    if (area.deleteRequestedBy && !area.deleteRequestedAt) {
      issues.push(`足迹区域 ${area.id} 存在删除请求发起人但缺少删除请求时间。`);
    }
    if (area.deleteRequestedAt && !area.deleteRequestedBy) {
      issues.push(`足迹区域 ${area.id} 存在删除请求时间但缺少删除请求发起人。`);
    }
  });

  (snapshot.footprintFavorites ?? []).forEach((favorite) => {
    requireSpaceAndMember("足迹收藏", favorite.id, favorite.spaceId, favorite.memberId, memberIdsBySpace, spaceIds, issues);
  });

  return { counts, issues };
}

function getSnapshotCounts(snapshot: V2StoreSnapshot): V2StoreSnapshotCounts {
  return {
    accounts: snapshot.accounts.length,
    sessions: snapshot.sessions.length,
    spaces: snapshot.spaces.length,
    invitations: snapshot.invitations.length,
    drafts: snapshot.drafts.length,
    memories: snapshot.memories.length,
    records: snapshot.records.length,
    suggestions: snapshot.suggestions.length,
    organizationJobs: snapshot.organizationJobs.length,
    summaryPreferences: snapshot.summaryPreferences.length,
    proposals: snapshot.proposals.length,
    mediaAssets: snapshot.mediaAssets.length,
    sharedCardNotices: snapshot.sharedCardNotices.length,
    reminders: snapshot.reminders.length,
    todayInspirations: snapshot.todayInspirations.length,
    footprintModes: snapshot.footprintModes.length,
    footprintLocations: snapshot.footprintLocations?.length ?? 0,
    footprintAreas: snapshot.footprintAreas.length,
    footprintFavorites: snapshot.footprintFavorites?.length ?? 0
  };
}

function reportDuplicateIds(label: string, ids: string[], issues: string[]) {
  const seen = new Set<string>();
  ids.forEach((id) => {
    if (seen.has(id)) {
      issues.push(`${label} 存在重复 ID：${id}`);
      return;
    }
    seen.add(id);
  });
}

function isMemberInSpace(memberIdsBySpace: Map<string, Set<string>>, spaceId: string, memberId: string) {
  return memberIdsBySpace.get(spaceId)?.has(memberId) ?? false;
}

function requireSpaceAndMember(
  label: string,
  id: string,
  spaceId: string,
  memberId: string,
  memberIdsBySpace: Map<string, Set<string>>,
  spaceIds: Set<string>,
  issues: string[]
) {
  if (!spaceIds.has(spaceId)) {
    issues.push(`${label} ${id} 指向不存在的伴侣空间。`);
    return;
  }
  if (!isMemberInSpace(memberIdsBySpace, spaceId, memberId)) {
    issues.push(`${label} ${id} 的成员不在对应伴侣空间中。`);
  }
}

function isMemoryVisibleToMember(memory: V2MemoryCard, spaceId: string, memberId: string) {
  return memory.spaceId === spaceId && (memory.visibility === "shared" || memory.ownerId === memberId);
}

const WEEK_IN_MS = 7 * 24 * 60 * 60 * 1000;

export class InMemoryPartnerSpaceStore {
  private accounts = new Map<string, V2Account>();
  private sessions = new Map<string, V2Session>();
  private spaces = new Map<string, V2PartnerSpace>();
  private invitations = new Map<string, V2Invitation>();
  private drafts = new Map<string, V2Draft>();
  private memories = new Map<string, V2MemoryCard>();
  private records = new Map<string, V2SharedRecord>();
  private suggestions = new Map<string, V2OrganizationSuggestion>();
  private organizationJobs = new Map<string, V2OrganizationJob>();
  private summaryPreferences = new Map<string, V2SummaryPreference>();
  private proposals = new Map<string, V2GameProposal>();
  private mediaAssets = new Map<string, V2MediaAsset>();
  private sharedCardNotices = new Map<string, V2SharedCardNotice>();
  private reminders = new Map<string, V2ExplicitReminder>();
  private todayInspirations = new Map<string, V3TodayInspiration>();
  private footprintModes = new Map<string, V3FootprintModeState>();
  private footprintLocations = new Map<string, V3FootprintLocationState>();
  private footprintAreas = new Map<string, V3FootprintArea>();
  private footprintFavorites = new Map<string, V3FootprintFavorite>();

  createAccount(options: { displayName: string }): { account: V2Account; session: V2Session } {
    const now = new Date().toISOString();
    const account: V2Account = {
      id: crypto.randomUUID(),
      displayName: options.displayName,
      createdAt: now
    };
    const session: V2Session = {
      token: crypto.randomUUID(),
      accountId: account.id,
      createdAt: now
    };

    this.accounts.set(account.id, account);
    this.sessions.set(session.token, session);
    this.afterMutation();
    return {
      account: { ...account },
      session: { ...session }
    };
  }

  getVerifiedAccount(accountId: string, displayName?: string) {
    let account = this.accounts.get(accountId);
    if (!account && displayName) {
      account = { id: accountId, displayName, createdAt: new Date().toISOString() };
      this.accounts.set(accountId, account);
      try {
        this.afterMutation();
      } catch (error) {
        this.accounts.delete(accountId);
        throw error;
      }
    }
    return account ? { ...account } : undefined;
  }

  getSession(token: string): { account: V2Account; session: V2Session; spaces: V2PartnerSpace[] } {
    const session = this.sessions.get(token);
    if (!session) {
      throw new PartnerSpaceError("SESSION_NOT_FOUND", "登录状态不存在或已经失效。");
    }
    const account = this.accounts.get(session.accountId);
    if (!account) {
      throw new PartnerSpaceError("SESSION_NOT_FOUND", "登录状态对应的账号不存在。");
    }
    return {
      account: { ...account },
      session: { ...session },
      spaces: this.getSpacesForAccount(account.id)
    };
  }

  getSpacesForAccount(accountId: string): V2PartnerSpace[] {
    return Array.from(this.spaces.values())
      .filter((space) => space.members.some((member) => member.accountId === accountId))
      .map(cloneSpace);
  }

  getMemberIdForAccount(spaceId: string, accountId: string): string {
    const space = this.requireSpace(spaceId);
    const member = space.members.find((item) => item.accountId === accountId);
    if (!member) {
      throw new PartnerSpaceError("NOT_MEMBER", "当前账号不是这个伴侣空间的成员。");
    }
    return member.id;
  }

  createSpace(options: { creatorName: string; spaceName?: string; accountId?: string }): V2PartnerSpace {
    const now = new Date().toISOString();
    const account = options.accountId ? this.requireAccount(options.accountId) : undefined;
    if (account) {
      this.ensureAccountIsUnbound(account.id);
    }
    const creator: V2Member = {
      id: crypto.randomUUID(),
      accountId: account?.id,
      displayName: account?.displayName ?? options.creatorName,
      role: "owner",
      joinedAt: now
    };
    const space: V2PartnerSpace = {
      id: crypto.randomUUID(),
      name: options.spaceName?.trim() || "我们的存档点",
      createdAt: now,
      members: [creator]
    };

    this.spaces.set(space.id, space);
    this.afterMutation();
    return cloneSpace(space);
  }

  getSpace(spaceId: string, memberId: string): V2PartnerSpace {
    const space = this.requireSpace(spaceId);
    if (!space.members.some((member) => member.id === memberId)) {
      throw new PartnerSpaceError("NOT_MEMBER", "只有伴侣空间成员可以查看这个空间。");
    }
    return cloneSpace(space);
  }

  updateMemberSettings(spaceId: string, memberId: string, names: MemberSettings) {
    const space = this.requireSpace(spaceId);
    const member = this.requireMember(spaceId, memberId);
    const account = member.accountId ? this.requireAccount(member.accountId) : undefined;
    const oldName = space.name;
    const oldLabel = member.displayName;
    const oldCat = member.cat;
    if (names.cat) member.cat = names.cat;
    if (names.spaceName) space.name = names.spaceName;
    if (names.displayName) {
      member.displayName = names.displayName;
      if (account) account.displayName = names.displayName;
    }
    try {
      this.afterMutation();
    } catch (error) {
      space.name = oldName;
      member.displayName = oldLabel;
      member.cat = oldCat;
      if (account) account.displayName = oldLabel;
      throw error;
    }
    return cloneSpace(space);
  }

  createInvitation(options: { spaceId: string; memberId: string }): V2Invitation {
    const space = this.requireSpace(options.spaceId);
    if (!space.members.some((member) => member.id === options.memberId)) {
      throw new PartnerSpaceError("NOT_MEMBER", "只有伴侣空间成员可以创建邀请。");
    }
    if (space.members.length >= 2) {
      throw new PartnerSpaceError("SPACE_FULL", "这个伴侣空间已经有两位成员。");
    }

    const invitation: V2Invitation = {
      id: crypto.randomUUID(),
      code: createInviteCode(),
      spaceId: space.id,
      createdBy: options.memberId,
      status: "pending",
      createdAt: new Date().toISOString()
    };
    this.invitations.set(invitation.code, invitation);
    this.afterMutation();
    return { ...invitation };
  }

  acceptInvitation(options: { code: string; displayName: string; accountId?: string }): {
    space: V2PartnerSpace;
    member: V2Member;
    invitation: V2Invitation;
  } {
    const invitation = this.invitations.get(options.code);
    if (!invitation) {
      throw new PartnerSpaceError("INVITE_NOT_FOUND", "邀请不存在或已经失效。");
    }
    if (invitation.status !== "pending") {
      throw new PartnerSpaceError("INVITE_NOT_PENDING", "这个邀请已经被使用。");
    }

    const space = this.requireSpace(invitation.spaceId);
    if (space.members.length >= 2) {
      throw new PartnerSpaceError("SPACE_FULL", "这个伴侣空间已经有两位成员。");
    }

    const account = options.accountId ? this.requireAccount(options.accountId) : undefined;
    if (account) {
      this.ensureAccountIsUnbound(account.id);
    }

    const now = new Date().toISOString();
    const member: V2Member = {
      id: crypto.randomUUID(),
      accountId: account?.id,
      displayName: account?.displayName ?? options.displayName,
      role: "partner",
      joinedAt: now
    };

    space.members.push(member);
    invitation.status = "accepted";
    invitation.acceptedBy = member.id;
    invitation.acceptedAt = now;
    this.afterMutation();

    return {
      space: cloneSpace(space),
      member: { ...member },
      invitation: { ...invitation }
    };
  }

  createMediaAsset(options: {
    id?: string;
    spaceId: string;
    memberId: string;
    kind: V2MediaKind;
    url: string;
    title?: string;
    storage?: "url" | "local";
    filename?: string;
    mimeType?: string;
    size?: number;
  }): V2MediaAsset {
    this.requireMember(options.spaceId, options.memberId);
    const now = new Date().toISOString();
    const mediaAsset: V2MediaAsset = {
      id: options.id ?? crypto.randomUUID(),
      spaceId: options.spaceId,
      ownerId: options.memberId,
      kind: options.kind,
      url: options.url,
      title: options.title?.trim() || undefined,
      storage: options.storage,
      filename: options.filename,
      mimeType: options.mimeType,
      size: options.size,
      visibility: "private",
      createdAt: now
    };

    this.mediaAssets.set(mediaAsset.id, mediaAsset);
    this.afterMutation();
    return { ...mediaAsset };
  }

  getVisibleMediaAsset(options: { spaceId: string; memberId: string; mediaAssetId: string }): V2MediaAsset {
    this.requireMember(options.spaceId, options.memberId);
    const mediaAsset = this.requireMedia(options.mediaAssetId);
    if (
      mediaAsset.spaceId !== options.spaceId ||
      (mediaAsset.visibility !== "shared" && mediaAsset.ownerId !== options.memberId)
    ) {
      throw new PartnerSpaceError("MEDIA_NOT_FOUND", "媒体素材不存在或不可访问。");
    }
    return { ...mediaAsset };
  }

  deleteUnattachedMediaAsset(options: { spaceId: string; memberId: string; mediaAssetId: string }): V2MediaAsset {
    this.requireMember(options.spaceId, options.memberId);
    const mediaAsset = this.requireMedia(options.mediaAssetId);
    if (
      mediaAsset.spaceId !== options.spaceId ||
      mediaAsset.ownerId !== options.memberId ||
      mediaAsset.visibility !== "private" ||
      mediaAsset.parentId
    ) {
      throw new PartnerSpaceError("MEDIA_NOT_FOUND", "只能删除自己尚未附加的私密素材。");
    }

    this.mediaAssets.delete(mediaAsset.id);
    this.afterMutation();
    return { ...mediaAsset };
  }

  createDraft(options: { spaceId: string; memberId: string; content: string; mediaAssetIds: string[] }): V2Draft {
    this.requireMember(options.spaceId, options.memberId);
    const mediaAssets = this.requireOwnAttachableMedia(options.spaceId, options.memberId, options.mediaAssetIds);
    const now = new Date().toISOString();
    const draft: V2Draft = {
      id: crypto.randomUUID(),
      spaceId: options.spaceId,
      authorId: options.memberId,
      content: options.content,
      mediaAssetIds: mediaAssets.map((mediaAsset) => mediaAsset.id),
      createdAt: now,
      updatedAt: now
    };

    this.drafts.set(draft.id, draft);
    mediaAssets.forEach((mediaAsset) => {
      mediaAsset.parentType = "draft";
      mediaAsset.parentId = draft.id;
    });

    this.afterMutation();
    return cloneDraft(draft);
  }

  updateDraft(options: { spaceId: string; memberId: string; draftId: string; content: string }): V2Draft {
    this.requireMember(options.spaceId, options.memberId);
    const draft = this.requireDraft(options.draftId);
    if (draft.spaceId !== options.spaceId || draft.authorId !== options.memberId) {
      throw new PartnerSpaceError("DRAFT_NOT_FOUND", "只能编辑自己的私密草稿。");
    }

    draft.content = options.content;
    draft.updatedAt = new Date().toISOString();
    this.afterMutation();
    return cloneDraft(draft);
  }

  deleteDraft(options: { spaceId: string; memberId: string; draftId: string }): void {
    this.requireMember(options.spaceId, options.memberId);
    const draft = this.requireDraft(options.draftId);
    if (draft.spaceId !== options.spaceId || draft.authorId !== options.memberId) {
      throw new PartnerSpaceError("DRAFT_NOT_FOUND", "只能丢弃自己的私密草稿。");
    }

    draft.mediaAssetIds.forEach((mediaAssetId) => {
      const mediaAsset = this.mediaAssets.get(mediaAssetId);
      if (!mediaAsset || mediaAsset.ownerId !== options.memberId) return;
      mediaAsset.parentType = undefined;
      mediaAsset.parentId = undefined;
    });
    this.drafts.delete(draft.id);
    this.afterMutation();
  }

  createMemoryCard(options: {
    spaceId: string;
    memberId: string;
    visibility: V2MemoryVisibility;
    title: string;
    content: string;
    tags: string[];
    sheetId?: V2SheetId;
    sourceDraftId?: string;
    mediaAssetIds: string[];
  }): V2MemoryCard {
    this.requireMember(options.spaceId, options.memberId);
    if (options.sourceDraftId) {
      const sourceDraft = this.requireDraft(options.sourceDraftId);
      if (sourceDraft.spaceId !== options.spaceId || sourceDraft.authorId !== options.memberId) {
        throw new PartnerSpaceError("DRAFT_NOT_FOUND", "只能把自己的私密草稿沉淀为记忆卡片。");
      }
    }
    const mediaAssets = this.requireOwnAttachableMedia(options.spaceId, options.memberId, options.mediaAssetIds);

    const now = new Date().toISOString();
    const memory: V2MemoryCard = {
      id: crypto.randomUUID(),
      spaceId: options.spaceId,
      ownerId: options.memberId,
      visibility: options.visibility,
      sourceDraftId: options.sourceDraftId,
      title: options.title,
      content: options.content,
      tags: options.tags.length ? [...new Set(options.tags)] : ["手动记录"],
      sheetId: options.sheetId,
      mediaAssetIds: mediaAssets.map((mediaAsset) => mediaAsset.id),
      createdAt: now,
      updatedAt: now
    };

    this.memories.set(memory.id, memory);
    mediaAssets.forEach((mediaAsset) => {
      mediaAsset.parentType = "memory";
      mediaAsset.parentId = memory.id;
      mediaAsset.visibility = options.visibility;
    });
    if (memory.visibility === "shared") {
      this.createSharedCardNotice(options.spaceId, options.memberId, memory.id, now);
    }

    this.afterMutation();
    return cloneMemory(memory);
  }

  updateMemoryCard(options: {
    spaceId: string;
    memberId: string;
    memoryId: string;
    title?: string;
    content?: string;
    tags?: string[];
    sheetId?: V2SheetId | null;
  }): V2MemoryCard {
    this.requireMember(options.spaceId, options.memberId);
    const memory = this.requireMemory(options.memoryId);
    this.requireMemoryVisibleToMember(memory, options.spaceId, options.memberId);
    if (memory.visibility === "private" && memory.ownerId !== options.memberId) {
      throw new PartnerSpaceError("MEMORY_NOT_FOUND", "只能编辑自己的私密卡片。");
    }

    if (options.title !== undefined) memory.title = options.title;
    if (options.content !== undefined) memory.content = options.content;
    if (options.tags !== undefined) memory.tags = options.tags.length ? [...new Set(options.tags)] : ["手动记录"];
    if (options.sheetId !== undefined) memory.sheetId = options.sheetId ?? undefined;
    memory.updatedAt = new Date().toISOString();
    this.afterMutation();
    return cloneMemory(memory);
  }

  deletePrivateMemoryCard(options: { spaceId: string; memberId: string; memoryId: string }): void {
    this.requireMember(options.spaceId, options.memberId);
    const memory = this.requireMemory(options.memoryId);
    if (memory.spaceId !== options.spaceId || memory.visibility !== "private" || memory.ownerId !== options.memberId) {
      throw new PartnerSpaceError("MEMORY_NOT_FOUND", "只能删除自己的私密卡片。");
    }

    this.detachMemoryMedia(memory);
    this.memories.delete(memory.id);
    this.afterMutation();
  }

  updateSharedMemoryDeleteRequest(options: {
    spaceId: string;
    memberId: string;
    memoryId: string;
    action: "request" | "withdraw" | "approve";
  }): V2MemoryCard | null {
    this.requireMember(options.spaceId, options.memberId);
    const memory = this.requireMemory(options.memoryId);
    if (memory.spaceId !== options.spaceId || memory.visibility !== "shared") {
      throw new PartnerSpaceError("MEMORY_NOT_FOUND", "只能对共享卡片发起双方删除确认。");
    }

    if (options.action === "request") {
      if (!memory.deleteRequestedBy) {
        memory.deleteRequestedBy = options.memberId;
        memory.deleteRequestedAt = new Date().toISOString();
        memory.updatedAt = memory.deleteRequestedAt;
        this.afterMutation();
      }
      return cloneMemory(memory);
    }

    if (options.action === "withdraw") {
      if (memory.deleteRequestedBy !== options.memberId) {
        throw new PartnerSpaceError("FORBIDDEN", "只有删除请求发起方可以撤回。");
      }
      memory.deleteRequestedBy = undefined;
      memory.deleteRequestedAt = undefined;
      memory.updatedAt = new Date().toISOString();
      this.afterMutation();
      return cloneMemory(memory);
    }

    if (!memory.deleteRequestedBy) {
      throw new PartnerSpaceError("INVALID_OPERATION", "这张共享卡片还没有删除请求。");
    }
    if (memory.deleteRequestedBy === options.memberId) {
      throw new PartnerSpaceError("FORBIDDEN", "共享卡片需要 TA 同意后才能删除。");
    }

    this.deleteSharedMemory(memory);
    this.afterMutation();
    return null;
  }

  addRecordComment(spaceId: string, memberId: string, recordId: string, content: string): V2SharedRecord {
    const member = this.requireMember(spaceId, memberId);
    const record = this.records.get(recordId);
    if (!record || record.spaceId !== spaceId) throw new PartnerSpaceError("FORBIDDEN", "无法访问这条记录。");
    const updated = { ...record, comments: [...(record.comments ?? []), {
      id: crypto.randomUUID(), recordId, authorId: member.id, authorLabel: member.displayName,
      content, createdAt: new Date().toISOString()
    }] };
    this.records.set(recordId, updated);
    try {
      this.afterMutation();
    } catch (error) {
      this.records.set(recordId, record);
      throw error;
    }
    return cloneRecord(updated);
  }

  publishDraft(options: { spaceId: string; memberId: string; draftId: string; memoryCardIds: string[] }): {
    record: V2SharedRecord;
    memories: V2MemoryCard[];
  } {
    this.requireMember(options.spaceId, options.memberId);
    const draft = this.requireDraft(options.draftId);
    if (draft.spaceId !== options.spaceId || draft.authorId !== options.memberId) {
      throw new PartnerSpaceError("DRAFT_NOT_FOUND", "只能发布自己的私密草稿。");
    }

    const selectedMemories = options.memoryCardIds.map((memoryId) => {
      const memory = this.requireMemory(memoryId);
      if (memory.spaceId !== options.spaceId || memory.ownerId !== options.memberId) {
        throw new PartnerSpaceError("MEMORY_NOT_FOUND", "只能选择自己的记忆卡片跟随发布。");
      }
      return memory;
    });

    const now = new Date().toISOString();
    const record: V2SharedRecord = {
      id: crypto.randomUUID(),
      spaceId: options.spaceId,
      authorId: options.memberId,
      sourceDraftId: draft.id,
      content: draft.content,
      memoryCardIds: selectedMemories.map((memory) => memory.id),
      mediaAssetIds: [...draft.mediaAssetIds],
      createdAt: now
    };

    this.records.set(record.id, record);
    this.drafts.delete(draft.id);
    record.mediaAssetIds.forEach((mediaAssetId) => {
      const mediaAsset = this.mediaAssets.get(mediaAssetId);
      if (!mediaAsset) return;
      mediaAsset.parentType = "record";
      mediaAsset.parentId = record.id;
      mediaAsset.visibility = "shared";
    });
    selectedMemories.forEach((memory) => {
      const wasPrivate = memory.visibility === "private";
      memory.visibility = "shared";
      memory.sourceRecordId = record.id;
      memory.updatedAt = now;
      memory.mediaAssetIds.forEach((mediaAssetId) => {
        const mediaAsset = this.mediaAssets.get(mediaAssetId);
        if (mediaAsset) mediaAsset.visibility = "shared";
      });
      if (wasPrivate) {
        this.createSharedCardNotice(options.spaceId, options.memberId, memory.id, now);
      }
    });

    this.afterMutation();
    return {
      record: cloneRecord(record),
      memories: selectedMemories.map(cloneMemory)
    };
  }

  createSuggestion(options: {
    spaceId: string;
    memberId: string;
    source: V2SuggestionSource;
    title: string;
    content: string;
    tags: string[];
    sheetId?: V2SheetId;
  }): V2OrganizationSuggestion {
    this.requireMember(options.spaceId, options.memberId);
    const now = new Date().toISOString();
    const suggestion: V2OrganizationSuggestion = {
      id: crypto.randomUUID(),
      spaceId: options.spaceId,
      ownerId: options.memberId,
      source: options.source,
      status: "pending",
      title: options.title,
      content: options.content,
      tags: options.tags.length ? [...new Set(options.tags)] : ["整理建议"],
      sheetId: options.sheetId,
      createdAt: now,
      updatedAt: now
    };

    this.suggestions.set(suggestion.id, suggestion);
    this.afterMutation();
    return cloneSuggestion(suggestion);
  }

  runWeeklyOrganizationJob(options: {
    spaceId: string;
    memberId: string;
    authorizedPrivateMemoryIds?: string[];
    batchMode?: "normal" | "more";
    engine?: V2OrganizationJobEngine;
    failureCode?: string;
    failureMessage?: string;
    suggestionSeeds?: Array<{
      title: string;
      content: string;
      tags: string[];
      sheetId?: V2SheetId;
    }>;
  }): {
    job: V2OrganizationJob;
    suggestions: V2OrganizationSuggestion[];
  } {
    this.requireMember(options.spaceId, options.memberId);
    const organizationInput = this.getWeeklyOrganizationInput({
      spaceId: options.spaceId,
      memberId: options.memberId,
      authorizedPrivateMemoryIds: options.authorizedPrivateMemoryIds
    });
    const existingFingerprints = new Set(
      Array.from(this.suggestions.values())
        .filter((suggestion) => suggestion.spaceId === options.spaceId && suggestion.ownerId === options.memberId)
        .map((suggestion) => suggestionFingerprint(suggestion.title, suggestion.content))
    );
    const fallbackSeeds = buildWeeklyOrganizationSeeds(
      organizationInput.sharedRecords,
      organizationInput.sharedMemories,
      organizationInput.authorizedPrivateMemories
    );
    const seeds = (options.suggestionSeeds?.length ? options.suggestionSeeds : fallbackSeeds)
      .filter((seed) => {
        const fingerprint = suggestionFingerprint(seed.title, seed.content);
        if (existingFingerprints.has(fingerprint)) return false;
        existingFingerprints.add(fingerprint);
        return true;
      })
      .slice(0, options.batchMode === "more" ? 5 : 3);
    const now = new Date().toISOString();
    const suggestions = seeds.map((seed) => {
      const suggestion: V2OrganizationSuggestion = {
        id: crypto.randomUUID(),
        spaceId: options.spaceId,
        ownerId: options.memberId,
        source: "weekly",
        status: "pending",
        title: seed.title,
        content: seed.content,
        tags: seed.tags,
        sheetId: seed.sheetId,
        createdAt: now,
        updatedAt: now
      };
      this.suggestions.set(suggestion.id, suggestion);
      return suggestion;
    });
    const job: V2OrganizationJob = {
      id: crypto.randomUUID(),
      spaceId: options.spaceId,
      ownerId: options.memberId,
      source: "weekly",
      status: "completed",
      inputScope: organizationInput.authorizedPrivateMemories.length ? "sharedWithPrivateAuthorization" : "sharedOnly",
      engine: options.engine ?? "rule",
      failureCode: options.failureCode,
      failureMessage: options.failureMessage,
      authorizedPrivateMemoryIds: organizationInput.authorizedPrivateMemories.map((memory) => memory.id),
      generatedSuggestionIds: suggestions.map((suggestion) => suggestion.id),
      createdAt: now,
      completedAt: now
    };

    this.organizationJobs.set(job.id, job);
    this.afterMutation();
    return {
      job: cloneOrganizationJob(job),
      suggestions: suggestions.map(cloneSuggestion)
    };
  }

  getWeeklyOrganizationInput(options: {
    spaceId: string;
    memberId: string;
    authorizedPrivateMemoryIds?: string[];
  }): {
    sharedRecords: V2SharedRecord[];
    sharedMemories: V2MemoryCard[];
    authorizedPrivateMemories: V2MemoryCard[];
  } {
    this.requireMember(options.spaceId, options.memberId);
    const sharedRecords = Array.from(this.records.values())
      .filter((record) => record.spaceId === options.spaceId)
      .sort(sortByCreatedAt)
      .map(cloneRecord);
    const sharedMemories = Array.from(this.memories.values())
      .filter((memory) => memory.spaceId === options.spaceId && memory.visibility === "shared")
      .sort(sortByCreatedAt)
      .map(cloneMemory);
    const authorizedPrivateMemories = (options.authorizedPrivateMemoryIds ?? []).map((memoryId) => {
      const memory = this.requireMemory(memoryId);
      if (memory.spaceId !== options.spaceId || memory.ownerId !== options.memberId || memory.visibility !== "private") {
        throw new PartnerSpaceError("MEMORY_NOT_FOUND", "只能授权整理自己的私密卡片。");
      }
      return cloneMemory(memory);
    });

    return {
      sharedRecords,
      sharedMemories,
      authorizedPrivateMemories
    };
  }

  updateSuggestion(options: {
    spaceId: string;
    memberId: string;
    suggestionId: string;
    title?: string;
    content?: string;
    tags?: string[];
    sheetId?: V2SheetId;
  }): V2OrganizationSuggestion {
    this.requireMember(options.spaceId, options.memberId);
    const suggestion = this.requireOwnPendingSuggestion(options.spaceId, options.memberId, options.suggestionId);

    if (options.title !== undefined) suggestion.title = options.title;
    if (options.content !== undefined) suggestion.content = options.content;
    if (options.tags !== undefined) suggestion.tags = options.tags.length ? [...new Set(options.tags)] : ["整理建议"];
    if (options.sheetId !== undefined) suggestion.sheetId = options.sheetId;
    suggestion.updatedAt = new Date().toISOString();

    this.afterMutation();
    return cloneSuggestion(suggestion);
  }

  ignoreSuggestion(options: { spaceId: string; memberId: string; suggestionId: string }): V2OrganizationSuggestion {
    this.requireMember(options.spaceId, options.memberId);
    const suggestion = this.requireOwnPendingSuggestion(options.spaceId, options.memberId, options.suggestionId);
    suggestion.status = "ignored";
    suggestion.updatedAt = new Date().toISOString();
    this.afterMutation();
    return cloneSuggestion(suggestion);
  }

  listSuggestions(options: {
    spaceId: string;
    memberId: string;
    status?: V2SuggestionStatus;
  }): V2OrganizationSuggestion[] {
    this.requireMember(options.spaceId, options.memberId);
    return Array.from(this.suggestions.values())
      .filter(
        (suggestion) =>
          suggestion.spaceId === options.spaceId &&
          suggestion.ownerId === options.memberId &&
          (!options.status || suggestion.status === options.status)
      )
      .sort(sortByUpdatedAt)
      .map(cloneSuggestion);
  }

  restoreIgnoredSuggestion(options: { spaceId: string; memberId: string; suggestionId: string }): V2OrganizationSuggestion {
    this.requireMember(options.spaceId, options.memberId);
    const suggestion = this.requireOwnSuggestion(options.spaceId, options.memberId, options.suggestionId);
    if (suggestion.status !== "ignored") {
      throw new PartnerSpaceError("SUGGESTION_NOT_FOUND", "只能恢复已忽略的整理建议。");
    }

    suggestion.status = "pending";
    suggestion.updatedAt = new Date().toISOString();
    this.afterMutation();
    return cloneSuggestion(suggestion);
  }

  saveSuggestionAsMemory(options: {
    spaceId: string;
    memberId: string;
    suggestionId: string;
    visibility: V2MemoryVisibility;
  }): { suggestion: V2OrganizationSuggestion; memory: V2MemoryCard } {
    this.requireMember(options.spaceId, options.memberId);
    const suggestion = this.requireOwnPendingSuggestion(options.spaceId, options.memberId, options.suggestionId);
    const now = new Date().toISOString();
    const memory: V2MemoryCard = {
      id: crypto.randomUUID(),
      spaceId: options.spaceId,
      ownerId: options.memberId,
      visibility: options.visibility,
      title: suggestion.title,
      content: suggestion.content,
      tags: suggestion.tags.length ? [...new Set(suggestion.tags)] : ["整理建议"],
      sheetId: suggestion.sheetId,
      mediaAssetIds: [],
      createdAt: now,
      updatedAt: now
    };

    this.memories.set(memory.id, memory);
    if (memory.visibility === "shared") {
      this.createSharedCardNotice(options.spaceId, options.memberId, memory.id, now);
    }
    suggestion.status = "saved";
    suggestion.savedAsMemoryId = memory.id;
    suggestion.updatedAt = now;

    this.afterMutation();
    return {
      suggestion: cloneSuggestion(suggestion),
      memory: cloneMemory(memory)
    };
  }

  createProposal(options: {
    spaceId: string;
    memberId: string;
    kind: V2ProposalKind;
    title: string;
    note?: string;
  }): V2GameProposal {
    this.requireMember(options.spaceId, options.memberId);
    const now = new Date().toISOString();
    const proposal: V2GameProposal = {
      id: crypto.randomUUID(),
      spaceId: options.spaceId,
      kind: options.kind,
      status: "active",
      title: options.title,
      note: options.note?.trim() || "先把这个想法放在这里，之后再慢慢补细节。",
      createdBy: options.memberId,
      createdAt: now
    };

    this.proposals.set(proposal.id, proposal);
    this.afterMutation();
    return { ...proposal };
  }

  updateProposalStatus(options: {
    spaceId: string;
    memberId: string;
    proposalId: string;
    status: V2ProposalTerminalStatus;
  }): V2GameProposal {
    this.requireMember(options.spaceId, options.memberId);
    const proposal = this.requireProposal(options.proposalId);
    if (proposal.spaceId !== options.spaceId) {
      throw new PartnerSpaceError("PROPOSAL_NOT_FOUND", "提案不存在或不可访问。");
    }
    if (proposal.status === options.status) return { ...proposal };
    if (proposal.status !== "active") {
      throw new PartnerSpaceError("INVALID_OPERATION", "这条提案已结束。");
    }

    const now = new Date().toISOString();
    proposal.status = options.status;
    proposal.statusChangedBy = options.memberId;
    proposal.statusChangedAt = now;
    this.afterMutation();
    return { ...proposal };
  }

  generateTodayInspirations(options: {
    spaceId: string;
    memberId: string;
    batchMode?: "normal" | "more";
    onlineResult?: TodayInspirationProviderResult;
    city?: string;
    preference?: string;
  }): {
    inspirations: V3TodayInspiration[];
    provider: V3TodayInspirationProviderState;
    inputScope: {
      sharedRecords: number;
      sharedMemories: number;
      acceptedProposals: number;
      sharedFootprintAreas: number;
    };
  } {
    this.requireMember(options.spaceId, options.memberId);
    const input = this.getTodayInspirationInput(options.spaceId, options.memberId);
    const recentTitles = Array.from(this.todayInspirations.values())
      .filter((inspiration) => inspiration.spaceId === options.spaceId && inspiration.ownerId === options.memberId)
      .sort(sortByUpdatedAt).slice(0, 12).map((inspiration) => inspiration.title);
    const limit = options.batchMode === "more" ? 5 : 3;
    const fallbackSeeds = buildTodayInspirationSeeds({ ...input, city: options.city, preference: options.preference });
    const providerResult = options.onlineResult ?? resolveTodayInspirationProvider({
      limit: fallbackSeeds.length,
      city: options.city,
      fallbackSeeds
    });
    const seeds = assembleInspirationBatch({
      candidates: providerResult.seeds,
      localSuggestions: fallbackSeeds.map((seed) => ({ ...seed, source: "localRule" })),
      recentTitles,
      limit
    });
    const now = new Date().toISOString();
    const inspirations = seeds.map((seed) => {
      const inspiration: V3TodayInspiration = {
        id: crypto.randomUUID(),
        spaceId: options.spaceId,
        ownerId: options.memberId,
        status: "candidate",
        ...seed,
        generatedAt: now,
        updatedAt: now
      };
      this.todayInspirations.set(inspiration.id, inspiration);
      return inspiration;
    });

    if (inspirations.length) {
      this.todayInspirations.forEach((inspiration) => {
        if (
          inspiration.spaceId !== options.spaceId ||
          inspiration.ownerId !== options.memberId ||
          inspiration.status !== "candidate" ||
          inspirations.some((created) => created.id === inspiration.id)
        ) {
          return;
        }
        inspiration.status = "dismissed";
        inspiration.updatedAt = now;
      });
    }

    this.afterMutation();
    return {
      inspirations: inspirations.map(cloneTodayInspiration),
      provider: providerResult.provider,
      inputScope: {
        sharedRecords: input.sharedRecords.length,
        sharedMemories: input.sharedMemories.length,
        acceptedProposals: input.acceptedProposals.length,
        sharedFootprintAreas: input.sharedFootprintAreas.length
      }
    };
  }

  acceptTodayInspiration(options: {
    spaceId: string;
    memberId: string;
    inspirationId: string;
    kind: V2ProposalKind;
    title: string;
    note?: string;
    footprintPlan?: {
      name: string;
      note?: string;
      center: { lat: number; lng: number };
      radiusMeters: number;
    };
  }): { inspiration: V3TodayInspiration; proposal: V2GameProposal; footprintArea?: V3FootprintArea } {
    this.requireMember(options.spaceId, options.memberId);
    const inspiration = this.requireOwnCandidateInspiration(options.spaceId, options.memberId, options.inspirationId);
    const proposal = this.createProposal({
      spaceId: options.spaceId,
      memberId: options.memberId,
      kind: options.kind,
      title: options.title,
      note: options.note ?? `${inspiration.content}\n\n出现原因：${inspiration.reason}`
    });
    inspiration.status = "accepted";
    inspiration.linkedProposalId = proposal.id;
    inspiration.updatedAt = new Date().toISOString();
    const footprintArea = options.footprintPlan
      ? this.createFootprintArea({
          spaceId: options.spaceId,
          memberId: options.memberId,
          visibility: "shared",
          name: options.footprintPlan.name,
          note: options.footprintPlan.note ?? `从今日灵感「${options.title}」接下的待探索区域。`,
          center: options.footprintPlan.center,
          radiusMeters: options.footprintPlan.radiusMeters,
          source: "proposal",
          relatedProposalId: proposal.id,
          confirmShared: true
        })
      : undefined;
    this.afterMutation();
    return {
      inspiration: cloneTodayInspiration(inspiration),
      proposal,
      footprintArea
    };
  }

  dismissTodayInspiration(options: { spaceId: string; memberId: string; inspirationId: string }): V3TodayInspiration {
    this.requireMember(options.spaceId, options.memberId);
    const inspiration = this.requireOwnCandidateInspiration(options.spaceId, options.memberId, options.inspirationId);
    inspiration.status = "dismissed";
    inspiration.updatedAt = new Date().toISOString();
    this.afterMutation();
    return cloneTodayInspiration(inspiration);
  }

  saveTodayInspirationAsMemory(options: {
    spaceId: string;
    memberId: string;
    inspirationId: string;
    visibility: V2MemoryVisibility;
    title: string;
    content: string;
    tags: string[];
    sheetId?: V2SheetId;
    confirmShared?: boolean;
  }): { inspiration: V3TodayInspiration; memory: V2MemoryCard } {
    this.requireMember(options.spaceId, options.memberId);
    const inspiration = this.requireOwnCandidateInspiration(options.spaceId, options.memberId, options.inspirationId);
    if (options.visibility === "shared" && !options.confirmShared) {
      throw new PartnerSpaceError("FORBIDDEN", "今日灵感存为共享记忆前需要明确确认 TA 可见。");
    }
    const now = new Date().toISOString();
    const memory: V2MemoryCard = {
      id: crypto.randomUUID(),
      spaceId: options.spaceId,
      ownerId: options.memberId,
      visibility: options.visibility,
      title: options.title,
      content: options.content,
      tags: options.tags.length ? [...new Set(options.tags)] : ["今日灵感"],
      sheetId: options.sheetId,
      mediaAssetIds: [],
      createdAt: now,
      updatedAt: now
    };

    this.memories.set(memory.id, memory);
    if (memory.visibility === "shared") {
      this.createSharedCardNotice(options.spaceId, options.memberId, memory.id, now);
    }
    inspiration.status = "saved";
    inspiration.savedAsMemoryId = memory.id;
    inspiration.updatedAt = now;

    this.afterMutation();
    return {
      inspiration: cloneTodayInspiration(inspiration),
      memory: cloneMemory(memory)
    };
  }

  getTodayInspirationInput(spaceId: string, memberId: string): {
    sharedRecords: V2SharedRecord[];
    sharedMemories: V2MemoryCard[];
    acceptedProposals: V2GameProposal[];
    sharedFootprintAreas: V3FootprintArea[];
  } {
    this.requireMember(spaceId, memberId);
    return {
      sharedRecords: Array.from(this.records.values())
        .filter((record) => record.spaceId === spaceId)
        .sort(sortByCreatedAt)
        .map(cloneRecord),
      sharedMemories: Array.from(this.memories.values())
        .filter((memory) => memory.spaceId === spaceId && memory.visibility === "shared")
        .sort(sortByCreatedAt)
        .map(cloneMemory),
      acceptedProposals: Array.from(this.proposals.values())
        .filter((proposal) => proposal.spaceId === spaceId && proposal.status !== "abandoned")
        .sort(sortByCreatedAt)
        .map((proposal) => ({ ...proposal })),
      sharedFootprintAreas: Array.from(this.footprintAreas.values())
        .filter((area) => area.spaceId === spaceId && area.visibility === "shared" && area.source !== "proposal")
        .sort(sortByUpdatedAt)
        .map(cloneFootprintArea)
    };
  }

  generateFootprintAreaInspiration(options: {
    spaceId: string;
    memberId: string;
    areaId: string;
  }): { inspiration: V3TodayInspiration; existing: boolean } {
    this.requireMember(options.spaceId, options.memberId);
    const area = this.requireFootprintArea(options.areaId);
    if (area.spaceId !== options.spaceId || area.visibility !== "shared") {
      throw new PartnerSpaceError("FOOTPRINT_AREA_NOT_FOUND", "只能从双方可见的已点亮足迹区域生成候选灵感。");
    }
    if (area.source === "proposal") {
      throw new PartnerSpaceError("INVALID_OPERATION", "待探索区域需要先点亮为共同足迹，再生成附近支线候选。");
    }

    const seed = buildFootprintAreaInspirationSeed(area);
    const fingerprint = suggestionFingerprint(seed.title, seed.content);
    const existing = Array.from(this.todayInspirations.values()).find(
      (inspiration) =>
        inspiration.spaceId === options.spaceId &&
        inspiration.ownerId === options.memberId &&
        inspiration.status === "candidate" &&
        suggestionFingerprint(inspiration.title, inspiration.content) === fingerprint
    );
    if (existing) {
      return { inspiration: cloneTodayInspiration(existing), existing: true };
    }

    const now = new Date().toISOString();
    const inspiration: V3TodayInspiration = {
      id: crypto.randomUUID(),
      spaceId: options.spaceId,
      ownerId: options.memberId,
      status: "candidate",
      title: seed.title,
      content: seed.content,
      reason: seed.reason,
      kindHint: seed.kindHint,
      tags: seed.tags,
      source: "localRule",
      generatedAt: now,
      updatedAt: now
    };
    this.todayInspirations.set(inspiration.id, inspiration);
    this.afterMutation();
    return { inspiration: cloneTodayInspiration(inspiration), existing: false };
  }

  updateFootprintMode(options: {
    spaceId: string;
    memberId: string;
    mode: V3FootprintMode;
    note?: string;
    confirmRealtime?: boolean;
  }): V3FootprintModeState {
    this.requireMember(options.spaceId, options.memberId);
    if (options.mode === "realtime" && !options.confirmRealtime) {
      throw new PartnerSpaceError("FORBIDDEN", "实时足迹共享需要明确授权后才能开启。");
    }
    const now = new Date().toISOString();
    const state: V3FootprintModeState = {
      spaceId: options.spaceId,
      memberId: options.memberId,
      mode: options.mode,
      note: options.note?.trim() || footprintModeNote(options.mode),
      updatedAt: now
    };
    this.footprintModes.set(footprintModeKey(options.spaceId, options.memberId), state);
    if (options.mode !== "realtime") {
      this.footprintLocations.delete(footprintLocationKey(options.spaceId, options.memberId));
    }
    this.afterMutation();
    return cloneFootprintModeState(state);
  }

  updateFootprintLocation(options: {
    spaceId: string;
    memberId: string;
    lat: number;
    lng: number;
    accuracyMeters: number;
    coordinateSystem: V3FootprintCoordinateSystem;
  }): V3FootprintLocationState {
    this.requireMember(options.spaceId, options.memberId);
    const mode = this.getFootprintMode(options.spaceId, options.memberId);
    if (mode.mode !== "realtime") {
      throw new PartnerSpaceError("FORBIDDEN", "只有实时足迹共享模式可以更新当前位置。");
    }

    const location: V3FootprintLocationState = {
      spaceId: options.spaceId,
      memberId: options.memberId,
      lat: options.lat,
      lng: options.lng,
      accuracyMeters: options.accuracyMeters,
      coordinateSystem: options.coordinateSystem,
      updatedAt: new Date().toISOString()
    };
    this.footprintLocations.set(footprintLocationKey(options.spaceId, options.memberId), location);
    this.afterMutation();
    return cloneFootprintLocationState(location);
  }

  saveFootprintFavorite(options: FootprintFavoritePlace & { spaceId: string; memberId: string }): {
    footprintFavorite: V3FootprintFavorite; created: boolean;
  } {
    this.requireMember(options.spaceId, options.memberId);
    const key = footprintFavoriteKey(options);
    const existing = this.footprintFavorites.get(key);
    const now = new Date().toISOString();
    const favorite: V3FootprintFavorite = {
      ...options,
      id: existing?.id ?? crypto.randomUUID(),
      memberId: existing?.memberId ?? options.memberId,
      name: options.name.trim(),
      address: options.address.trim(),
      city: options.city.trim(),
      center: { ...options.center },
      createdAt: existing?.createdAt ?? now,
      updatedAt: now
    };
    this.footprintFavorites.set(key, favorite);
    try {
      this.afterMutation();
    } catch (error) {
      if (existing) this.footprintFavorites.set(key, existing);
      else this.footprintFavorites.delete(key);
      throw error;
    }
    return { footprintFavorite: cloneFootprintFavorite(favorite), created: !existing };
  }

  removeFootprintFavorite(options: { spaceId: string; memberId: string; favoriteId: string }): void {
    this.requireMember(options.spaceId, options.memberId);
    const match = Array.from(this.footprintFavorites.entries()).find(
      ([, favorite]) => favorite.id === options.favoriteId && favorite.spaceId === options.spaceId &&
        (favorite.wishlistPriority || favorite.memberId === options.memberId)
    );
    if (!match) throw new PartnerSpaceError("FOOTPRINT_FAVORITE_NOT_FOUND", "收藏地点不存在或不可访问。");
    const [key, favorite] = match;
    this.footprintFavorites.delete(key);
    try {
      this.afterMutation();
    } catch (error) {
      this.footprintFavorites.set(key, favorite);
      throw error;
    }
  }

  createFootprintArea(options: {
    spaceId: string;
    memberId: string;
    visibility: V3FootprintAreaVisibility;
    name: string;
    placeId?: string;
    address?: string;
    city?: string;
    note?: string;
    description?: string;
    category?: string;
    phoneNumber?: string;
    detailUrl?: string;
    representativeImageUrl?: string;
    coverMediaAssetId?: string;
    center: { lat: number; lng: number; coordinateSystem?: V3FootprintCoordinateSystem };
    radiusMeters: number;
    source: V3FootprintAreaSource;
    relatedRecordId?: string;
    relatedMemoryCardId?: string;
    relatedProposalId?: string;
    confirmShared?: boolean;
  }): V3FootprintArea {
    const area = this.addFootprintArea(options);
    this.afterMutation();
    return cloneFootprintArea(area);
  }

  private addFootprintArea(options: Parameters<InMemoryPartnerSpaceStore["createFootprintArea"]>[0]): V3FootprintArea {
    this.requireMember(options.spaceId, options.memberId);
    if (options.visibility === "shared" && !options.confirmShared) {
      throw new PartnerSpaceError("FORBIDDEN", "共享足迹区域需要明确确认后才会对 TA 可见。");
    }
    this.ensureFootprintLinksVisible({
      spaceId: options.spaceId,
      memberId: options.memberId,
      visibility: options.visibility,
      relatedRecordId: options.relatedRecordId,
      relatedMemoryCardId: options.relatedMemoryCardId,
      relatedProposalId: options.relatedProposalId
    });

    const cover = options.coverMediaAssetId ? this.requireMedia(options.coverMediaAssetId) : undefined;
    if (
      cover &&
      (cover.spaceId !== options.spaceId ||
        cover.ownerId !== options.memberId ||
        cover.kind !== "image" ||
        cover.visibility !== "private" ||
        cover.parentType ||
        cover.parentId)
    ) {
      throw new PartnerSpaceError("MEDIA_NOT_FOUND", "足迹封面只能使用自己尚未附加的私密图片。");
    }

    const now = new Date().toISOString();
    const area: V3FootprintArea = {
      id: crypto.randomUUID(),
      spaceId: options.spaceId,
      creatorId: options.memberId,
      visibility: options.visibility,
      name: options.name,
      placeId: options.placeId,
      address: options.address?.trim() || undefined,
      city: options.city?.trim() || undefined,
      note: options.note?.trim() || "这里被轻轻点亮了，只保存区域纪念，不记录精确路线。",
      description: options.description?.trim() || undefined,
      category: options.category?.trim() || undefined,
      phoneNumber: options.phoneNumber?.trim() || undefined,
      detailUrl: options.detailUrl?.trim() || undefined,
      representativeImageUrl: options.representativeImageUrl?.trim() || undefined,
      coverMediaAssetId: cover?.id,
      visitNotes: [],
      center: { ...options.center, coordinateSystem: options.center.coordinateSystem ?? "wgs84" },
      radiusMeters: options.radiusMeters,
      source: options.source,
      relatedRecordId: options.relatedRecordId,
      relatedMemoryCardId: options.relatedMemoryCardId,
      relatedProposalId: options.relatedProposalId,
      createdAt: now,
      updatedAt: now
    };
    if (cover) {
      cover.parentType = "footprint";
      cover.parentId = area.id;
      cover.visibility = area.visibility;
    }
    this.footprintAreas.set(area.id, area);
    return area;
  }

  sharePrivateFootprintArea(options: {
    spaceId: string;
    memberId: string;
    areaId: string;
    confirmShared?: boolean;
  }): V3FootprintArea {
    this.requireMember(options.spaceId, options.memberId);
    if (!options.confirmShared) {
      throw new PartnerSpaceError("FORBIDDEN", "私密地点转为共享足迹前需要明确确认 TA 可见。");
    }
    const area = this.requireFootprintArea(options.areaId);
    if (area.spaceId !== options.spaceId || area.creatorId !== options.memberId || area.visibility !== "private") {
      throw new PartnerSpaceError("FOOTPRINT_AREA_NOT_FOUND", "只能共享自己创建的私密足迹区域。");
    }
    this.ensureFootprintLinksVisible({
      spaceId: options.spaceId,
      memberId: options.memberId,
      visibility: "shared",
      relatedRecordId: area.relatedRecordId,
      relatedMemoryCardId: area.relatedMemoryCardId,
      relatedProposalId: area.relatedProposalId
    });
    area.visibility = "shared";
    if (area.coverMediaAssetId) {
      const cover = this.mediaAssets.get(area.coverMediaAssetId);
      if (cover?.parentType === "footprint" && cover.parentId === area.id) cover.visibility = "shared";
    }
    area.updatedAt = new Date().toISOString();
    this.afterMutation();
    return cloneFootprintArea(area);
  }

  updateFootprintAreaVisitNote(options: { spaceId: string; memberId: string; areaId: string; content: string }): V3FootprintArea {
    this.requireMember(options.spaceId, options.memberId);
    const area = this.requireFootprintArea(options.areaId);
    if (area.spaceId !== options.spaceId || (area.visibility === "private" && area.creatorId !== options.memberId)) {
      throw new PartnerSpaceError("FOOTPRINT_AREA_NOT_FOUND", "足迹区域不存在或不可访问。");
    }

    const existingNotes = area.visitNotes ?? [];
    const content = options.content.trim();
    area.visitNotes = content
      ? [
          ...existingNotes.filter((note) => note.memberId !== options.memberId),
          { memberId: options.memberId, content, updatedAt: new Date().toISOString() }
        ]
      : existingNotes.filter((note) => note.memberId !== options.memberId);
    area.updatedAt = new Date().toISOString();
    this.afterMutation();
    return cloneFootprintArea(area);
  }

  updateFootprintAreaCover(options: {
    spaceId: string;
    memberId: string;
    areaId: string;
    mediaAssetId: string | null;
    confirmShared?: boolean;
  }): V3FootprintArea {
    this.requireMember(options.spaceId, options.memberId);
    const area = this.requireFootprintArea(options.areaId);
    if (area.spaceId !== options.spaceId || area.creatorId !== options.memberId) {
      throw new PartnerSpaceError("FOOTPRINT_AREA_NOT_FOUND", "只能编辑自己创建地点的实拍封面。");
    }
    if (area.visibility === "shared" && !options.confirmShared) {
      throw new PartnerSpaceError("FORBIDDEN", "更换共享地点封面前需要确认 TA 可见。");
    }

    const nextCover = options.mediaAssetId ? this.requireMedia(options.mediaAssetId) : undefined;
    if (
      nextCover &&
      (nextCover.spaceId !== options.spaceId ||
        nextCover.ownerId !== options.memberId ||
        nextCover.kind !== "image" ||
        nextCover.visibility !== "private" ||
        nextCover.parentType ||
        nextCover.parentId)
    ) {
      throw new PartnerSpaceError("MEDIA_NOT_FOUND", "封面只能使用自己尚未附加的私密图片。");
    }

    this.releaseFootprintAreaCover(area);
    area.coverMediaAssetId = nextCover?.id;
    if (nextCover) {
      nextCover.parentType = "footprint";
      nextCover.parentId = area.id;
      nextCover.visibility = area.visibility;
    }
    area.updatedAt = new Date().toISOString();
    this.afterMutation();
    return cloneFootprintArea(area);
  }

  lightPlannedFootprintArea(options: {
    spaceId: string;
    memberId: string;
    areaId: string;
    note?: string;
    confirmLight?: boolean;
  }): { footprintArea: V3FootprintArea; record?: V2SharedRecord } {
    const member = this.requireMember(options.spaceId, options.memberId);
    if (!options.confirmLight) {
      throw new PartnerSpaceError("FORBIDDEN", "点亮待探索区域前需要明确确认这次共同区域纪念。");
    }
    const area = this.requireFootprintArea(options.areaId);
    if (area.spaceId !== options.spaceId || area.visibility !== "shared" || area.source !== "proposal") {
      throw new PartnerSpaceError("FOOTPRINT_AREA_NOT_FOUND", "只能点亮共享的待探索区域。");
    }
    if (!area.relatedProposalId) {
      throw new PartnerSpaceError("INVALID_OPERATION", "待探索区域需要关联提案后才能点亮。");
    }
    const proposal = this.requireProposal(area.relatedProposalId);
    if (proposal.spaceId !== options.spaceId || proposal.status === "abandoned") {
      throw new PartnerSpaceError("INVALID_OPERATION", "已放弃的提案无法点亮为共同足迹。");
    }

    area.source = "manual";
    area.note =
      options.note?.trim() ||
      `${area.note}\n\n已手动点亮为共同区域；这里只保存片区纪念，不保存精确路线。`;
    area.updatedAt = new Date().toISOString();
    const record = area.relatedRecordId
      ? undefined
      : {
          id: crypto.randomUUID(),
          spaceId: options.spaceId,
          authorId: options.memberId,
          content: `回看入口：${member.displayName} 点亮了「${area.name}」。${area.note}\n\n这条记录由足迹点亮自动生成，只保存共同区域纪念，不保存精确路线或后台连续移动。`,
          memoryCardIds: [],
          mediaAssetIds: [],
          createdAt: area.updatedAt
        };
    if (record) {
      this.records.set(record.id, record);
      area.relatedRecordId = record.id;
    }
    this.afterMutation();
    return {
      footprintArea: cloneFootprintArea(area),
      record: record ? cloneRecord(record) : undefined
    };
  }

  saveFootprintAreaAsMemory(options: {
    spaceId: string;
    memberId: string;
    areaId: string;
    visibility: V2MemoryVisibility;
    title: string;
    content: string;
    tags: string[];
    sheetId?: V2SheetId;
    confirmShared?: boolean;
  }): { footprintArea: V3FootprintArea; memory: V2MemoryCard } {
    this.requireMember(options.spaceId, options.memberId);
    const area = this.requireFootprintArea(options.areaId);
    if (area.spaceId !== options.spaceId || (area.visibility === "private" && area.creatorId !== options.memberId)) {
      throw new PartnerSpaceError("FOOTPRINT_AREA_NOT_FOUND", "足迹区域不存在或不可访问。");
    }
    if (area.relatedMemoryCardId) {
      throw new PartnerSpaceError("INVALID_OPERATION", "这个足迹区域已经关联了记忆卡片。");
    }
    if (area.visibility === "private" && options.visibility === "shared") {
      throw new PartnerSpaceError("FORBIDDEN", "私密足迹需要先确认转为共享区域，才能保存为共享记忆。");
    }
    if (area.visibility === "shared" && options.visibility !== "shared") {
      throw new PartnerSpaceError("FORBIDDEN", "共享足迹区域只能沉淀为双方可见的共享记忆。");
    }
    if (options.visibility === "shared" && !options.confirmShared) {
      throw new PartnerSpaceError("FORBIDDEN", "足迹区域存为共享记忆前需要明确确认 TA 可见。");
    }

    const now = new Date().toISOString();
    const memory: V2MemoryCard = {
      id: crypto.randomUUID(),
      spaceId: options.spaceId,
      ownerId: options.memberId,
      visibility: options.visibility,
      title: options.title,
      content: options.content,
      tags: options.tags.length ? [...new Set(options.tags)] : ["足迹"],
      sheetId: options.sheetId,
      mediaAssetIds: [],
      createdAt: now,
      updatedAt: now
    };

    this.memories.set(memory.id, memory);
    if (memory.visibility === "shared") {
      this.createSharedCardNotice(options.spaceId, options.memberId, memory.id, now);
    }
    area.relatedMemoryCardId = memory.id;
    if (area.relatedRecordId) {
      const record = this.records.get(area.relatedRecordId);
      if (record && record.spaceId === options.spaceId && !record.memoryCardIds.includes(memory.id)) {
        record.memoryCardIds.push(memory.id);
        memory.sourceRecordId = record.id;
      }
    }
    area.updatedAt = now;
    this.afterMutation();
    return {
      footprintArea: cloneFootprintArea(area),
      memory: cloneMemory(memory)
    };
  }

  recordFootprintVisit(options: V3CreateFootprintVisit & { spaceId: string; memberId: string }): V2SharedRecord {
    const { spaceId, memberId, destination, id, content, mediaAssetIds, confirmShared, ...details } = options;
    this.requireMember(spaceId, memberId);
    if (!confirmShared) {
      throw new PartnerSpaceError("FORBIDDEN", "到访记录需要明确确认双方可见。");
    }

    const existing = this.records.get(id);
    if (existing) {
      if (existing.spaceId !== spaceId || existing.authorId !== memberId || !existing.visit) {
        throw new PartnerSpaceError("INVALID_OPERATION", "已有其他记录使用此标识。");
      }
      return cloneRecord(existing);
    }

    const photos = this.requireOwnVisitPhotos(spaceId, memberId, [...new Set(mediaAssetIds)]);

    let area: V3FootprintArea;
    let addedArea = false;
    if ("areaId" in destination) {
      area = this.requireFootprintArea(destination.areaId);
      if (area.spaceId !== spaceId || area.visibility !== "shared") {
        throw new PartnerSpaceError("FOOTPRINT_AREA_NOT_FOUND", "只能在当前空间的共享地点记到访。");
      }
    } else {
      const { place } = destination;
      const saved = Array.from(this.footprintAreas.values()).find((item) =>
        item.spaceId === spaceId && item.visibility === "shared" && item.placeId === place.placeId
      );
      addedArea = !saved;
      area = saved ?? this.addFootprintArea({ ...place, spaceId, memberId, visibility: "shared", source: "manual", radiusMeters: 120, confirmShared: true });
    }

    const previousAreaState = { source: area.source, updatedAt: area.updatedAt };
    if (area.source === "proposal") {
      if (!area.relatedProposalId || this.requireProposal(area.relatedProposalId).status === "abandoned") {
        throw new PartnerSpaceError("INVALID_OPERATION", "已放弃的待探索地点无法记到访。");
      }
      area.source = "manual";
    }

    const now = new Date().toISOString();
    const record: V2SharedRecord = {
      id,
      spaceId,
      authorId: memberId,
      content,
      memoryCardIds: [],
      mediaAssetIds: photos.map(({ id }) => id),
      visit: { footprintAreaId: area.id, placeName: area.name, ...details },
      createdAt: now
    };
    const previousPhotos = photos.map((photo) => ({ ...photo }));
    for (const photo of photos) {
      photo.parentType = "record";
      photo.parentId = record.id;
      photo.visibility = "shared";
    }
    this.records.set(record.id, record);
    area.updatedAt = now;
    try {
      this.afterMutation();
    } catch (error) {
      this.records.delete(record.id);
      if (addedArea) this.footprintAreas.delete(area.id);
      else Object.assign(area, previousAreaState);
      previousPhotos.forEach((photo) => this.mediaAssets.set(photo.id, photo));
      throw error;
    }
    return cloneRecord(record);
  }

  updateFootprintVisit(options: V3FootprintVisitWrite & {
    spaceId: string; memberId: string; recordId: string;
  }): { record: V2SharedRecord; removedPhotos: V2MediaAsset[] } {
    const { spaceId, memberId, recordId, content, mediaAssetIds, ...details } = options;
    const before = this.requireOwnFootprintVisit(spaceId, memberId, recordId);
    const ids = [...new Set(mediaAssetIds)];
    const retained = new Set(before.mediaAssetIds);
    const added = this.requireOwnVisitPhotos(spaceId, memberId, ids.filter((id) => !retained.has(id)));
    const upcoming = new Set(ids);
    const removedPhotos = this.footprintVisitPhotos(before).filter((photo) => !upcoming.has(photo.id));
    const beforeAdded = added.map((photo) => ({ ...photo }));
    const record: V2SharedRecord = {
      ...before,
      content,
      mediaAssetIds: ids,
      visit: { footprintAreaId: before.visit.footprintAreaId, placeName: before.visit.placeName, ...details }
    };

    for (const photo of removedPhotos) this.mediaAssets.delete(photo.id);
    for (const photo of added) {
      photo.parentType = "record";
      photo.parentId = record.id;
      photo.visibility = "shared";
    }
    this.records.set(recordId, record);

    try {
      this.afterMutation();
    } catch (error) {
      this.records.set(recordId, before);
      for (const photo of [...removedPhotos, ...beforeAdded]) this.mediaAssets.set(photo.id, photo);
      throw error;
    }
    return { record: cloneRecord(record), removedPhotos };
  }

  deleteFootprintVisit(options: { spaceId: string; memberId: string; recordId: string }): V2MediaAsset[] {
    const { spaceId, memberId, recordId } = options;
    const record = this.requireOwnFootprintVisit(spaceId, memberId, recordId);
    const photos = this.footprintVisitPhotos(record);
    const linkedMemories = Array.from(this.memories.values()).filter((memory) =>
      memory.spaceId === spaceId && memory.sourceRecordId === recordId
    );
    const linkedAreas = Array.from(this.footprintAreas.values()).filter((area) =>
      area.spaceId === spaceId && area.relatedRecordId === recordId
    );

    this.records.delete(recordId);
    for (const photo of photos) this.mediaAssets.delete(photo.id);
    for (const memory of linkedMemories) delete memory.sourceRecordId;
    for (const area of linkedAreas) delete area.relatedRecordId;

    try {
      this.afterMutation();
    } catch (error) {
      this.records.set(recordId, record);
      for (const photo of photos) this.mediaAssets.set(photo.id, photo);
      for (const memory of linkedMemories) memory.sourceRecordId = recordId;
      for (const area of linkedAreas) area.relatedRecordId = recordId;
      throw error;
    }
    return photos;
  }

  saveFootprintAreaAsRecord(options: {
    spaceId: string;
    memberId: string;
    areaId: string;
    content: string;
    confirmShared?: boolean;
  }): { footprintArea: V3FootprintArea; record: V2SharedRecord; memories: V2MemoryCard[] } {
    this.requireMember(options.spaceId, options.memberId);
    if (!options.confirmShared) {
      throw new PartnerSpaceError("FORBIDDEN", "足迹区域保存为共享记录前需要明确确认双方可见。");
    }
    const area = this.requireFootprintArea(options.areaId);
    if (area.spaceId !== options.spaceId || area.visibility !== "shared") {
      throw new PartnerSpaceError("FOOTPRINT_AREA_NOT_FOUND", "只能把共享足迹区域保存为共享记录。");
    }
    if (area.relatedRecordId) {
      throw new PartnerSpaceError("INVALID_OPERATION", "这个足迹区域已经关联了共享记录。");
    }

    const linkedMemory = area.relatedMemoryCardId ? this.requireMemory(area.relatedMemoryCardId) : undefined;
    if (linkedMemory && (linkedMemory.spaceId !== options.spaceId || linkedMemory.visibility !== "shared")) {
      throw new PartnerSpaceError("FORBIDDEN", "共享足迹区域只能关联同一空间内的共享记忆卡片。");
    }

    const now = new Date().toISOString();
    const record: V2SharedRecord = {
      id: crypto.randomUUID(),
      spaceId: options.spaceId,
      authorId: options.memberId,
      content: options.content,
      memoryCardIds: linkedMemory ? [linkedMemory.id] : [],
      mediaAssetIds: [],
      createdAt: now
    };

    this.records.set(record.id, record);
    if (linkedMemory && !linkedMemory.sourceRecordId) {
      linkedMemory.sourceRecordId = record.id;
      linkedMemory.updatedAt = now;
    }
    area.relatedRecordId = record.id;
    area.updatedAt = now;
    this.afterMutation();
    return {
      footprintArea: cloneFootprintArea(area),
      record: cloneRecord(record),
      memories: linkedMemory ? [cloneMemory(linkedMemory)] : []
    };
  }

  deletePrivateFootprintArea(options: { spaceId: string; memberId: string; areaId: string }): void {
    this.requireMember(options.spaceId, options.memberId);
    const area = this.requireFootprintArea(options.areaId);
    if (area.spaceId !== options.spaceId || area.creatorId !== options.memberId || area.visibility !== "private") {
      throw new PartnerSpaceError("FOOTPRINT_AREA_NOT_FOUND", "只能删除自己创建的私密足迹区域。");
    }

    this.releaseFootprintAreaCover(area);
    this.footprintAreas.delete(area.id);
    this.afterMutation();
  }

  updateSharedFootprintAreaDeleteRequest(options: {
    spaceId: string;
    memberId: string;
    areaId: string;
    action: "request" | "withdraw" | "approve";
  }): V3FootprintArea | null {
    this.requireMember(options.spaceId, options.memberId);
    const area = this.requireFootprintArea(options.areaId);
    if (area.spaceId !== options.spaceId || area.visibility !== "shared") {
      throw new PartnerSpaceError("FOOTPRINT_AREA_NOT_FOUND", "只能对共享足迹区域发起双方删除确认。");
    }

    if (options.action === "request") {
      if (!area.deleteRequestedBy) {
        area.deleteRequestedBy = options.memberId;
        area.deleteRequestedAt = new Date().toISOString();
        area.updatedAt = area.deleteRequestedAt;
        this.afterMutation();
      }
      return cloneFootprintArea(area);
    }

    if (options.action === "withdraw") {
      if (area.deleteRequestedBy !== options.memberId) {
        throw new PartnerSpaceError("FORBIDDEN", "只有删除请求发起方可以撤回。");
      }
      area.deleteRequestedBy = undefined;
      area.deleteRequestedAt = undefined;
      area.updatedAt = new Date().toISOString();
      this.afterMutation();
      return cloneFootprintArea(area);
    }

    if (!area.deleteRequestedBy) {
      throw new PartnerSpaceError("INVALID_OPERATION", "这个共享足迹区域还没有删除请求。");
    }
    if (area.deleteRequestedBy === options.memberId) {
      throw new PartnerSpaceError("FORBIDDEN", "共享足迹区域需要 TA 同意后才能删除。");
    }

    this.releaseFootprintAreaCover(area);
    // 地点撤下后，保留各次到访的照片、正文和历史地点名称。
    for (const record of this.records.values()) {
      if (record.visit?.footprintAreaId === area.id) delete record.visit.footprintAreaId;
    }
    this.footprintAreas.delete(area.id);
    this.afterMutation();
    return null;
  }

  generateWeeklySummary(spaceId: string, memberId: string): V2WeeklySummary {
    const member = this.requireMember(spaceId, memberId);
    const weekStart = Date.now() - WEEK_IN_MS;
    const partnerIds = this.requireSpace(spaceId).members
      .filter((spaceMember) => spaceMember.id !== member.id)
      .map((spaceMember) => spaceMember.id);
    const records = Array.from(this.records.values())
      .filter((record) => record.spaceId === spaceId && isWithinWeek(record.createdAt, weekStart))
      .sort(sortByCreatedAt)
      .map(cloneRecord);
    const memories = Array.from(this.memories.values())
      .filter(
        (memory) =>
          memory.spaceId === spaceId && memory.visibility === "shared" && isWithinWeek(memory.createdAt, weekStart)
      )
      .sort(sortByCreatedAt)
      .map(cloneMemory);
    const changedProposals = Array.from(this.proposals.values())
      .filter(
        (proposal) =>
          proposal.spaceId === spaceId &&
          proposal.status !== "active" &&
          isWithinWeek(proposal.statusChangedAt, weekStart)
      )
      .sort((left, right) => dateValue(right.statusChangedAt) - dateValue(left.statusChangedAt))
      .map((proposal) => ({ ...proposal }));

    return {
      generatedAt: new Date().toISOString(),
      records,
      memories,
      changedProposals,
      partnerSignals: buildV2PartnerSignals({
        records,
        memories,
        partnerIds
      }),
      followUpTopics: buildV2FollowUpTopics(records, memories, changedProposals)
    };
  }

  getSummaryPreference(spaceId: string, memberId: string): V2SummaryPreference {
    this.requireMember(spaceId, memberId);
    return cloneSummaryPreference(this.getOrCreateSummaryPreference(spaceId, memberId));
  }

  updateSummaryPreference(options: {
    spaceId: string;
    memberId: string;
    cadence?: V2SummaryCadence;
    paused?: boolean;
  }): V2SummaryPreference {
    this.requireMember(options.spaceId, options.memberId);
    const preference = this.getOrCreateSummaryPreference(options.spaceId, options.memberId);
    if (options.cadence !== undefined) preference.cadence = options.cadence;
    if (options.paused !== undefined) preference.paused = options.paused;
    preference.updatedAt = new Date().toISOString();
    this.summaryPreferences.set(summaryPreferenceKey(options.spaceId, options.memberId), preference);
    this.afterMutation();
    return cloneSummaryPreference(preference);
  }

  createReminder(options: {
    spaceId: string;
    memberId: string;
    title: string;
    note?: string;
    remindAt: string;
    sourceMemoryId?: string;
  }): V2ExplicitReminder {
    this.requireMember(options.spaceId, options.memberId);
    if (options.sourceMemoryId) {
      const memory = this.requireMemory(options.sourceMemoryId);
      this.requireMemoryVisibleToMember(memory, options.spaceId, options.memberId);
    }

    const now = new Date().toISOString();
    const reminder: V2ExplicitReminder = {
      id: crypto.randomUUID(),
      spaceId: options.spaceId,
      ownerId: options.memberId,
      title: options.title,
      note: options.note?.trim() || "",
      remindAt: options.remindAt,
      sourceMemoryId: options.sourceMemoryId,
      status: "active",
      createdAt: now,
      updatedAt: now
    };

    this.reminders.set(reminder.id, reminder);
    this.afterMutation();
    return cloneReminder(reminder);
  }

  dismissReminder(options: { spaceId: string; memberId: string; reminderId: string }): V2ExplicitReminder {
    this.requireMember(options.spaceId, options.memberId);
    const reminder = this.requireOwnReminder(options.spaceId, options.memberId, options.reminderId);
    reminder.status = "dismissed";
    reminder.updatedAt = new Date().toISOString();
    this.afterMutation();
    return cloneReminder(reminder);
  }

  listContent(spaceId: string, memberId: string): V2SpaceContent {
    this.requireMember(spaceId, memberId);
    const organizationJobs = Array.from(this.organizationJobs.values())
      .filter((job) => job.spaceId === spaceId && job.ownerId === memberId)
      .sort(sortByCreatedAt);
    return {
      drafts: Array.from(this.drafts.values())
        .filter((draft) => draft.spaceId === spaceId && draft.authorId === memberId)
        .map(cloneDraft),
      records: Array.from(this.records.values())
        .filter((record) => record.spaceId === spaceId)
        .map(cloneRecord),
      memories: Array.from(this.memories.values())
        .filter(
          (memory) => memory.spaceId === spaceId && (memory.visibility === "shared" || memory.ownerId === memberId)
        )
        .map(cloneMemory),
      suggestions: Array.from(this.suggestions.values())
        .filter(
          (suggestion) =>
            suggestion.spaceId === spaceId && suggestion.ownerId === memberId && suggestion.status === "pending"
        )
        .map(cloneSuggestion),
      organizationJobs: organizationJobs.map(cloneOrganizationJob),
      weeklyOrganizationSchedule: buildWeeklyOrganizationSchedule(organizationJobs[0]),
      summaryPreference: this.getSummaryPreference(spaceId, memberId),
      proposals: Array.from(this.proposals.values())
        .filter((proposal) => proposal.spaceId === spaceId && proposal.status !== "abandoned")
        .map((proposal) => ({ ...proposal })),
      mediaAssets: Array.from(this.mediaAssets.values())
        .filter(
          (mediaAsset) =>
            mediaAsset.spaceId === spaceId && (mediaAsset.visibility === "shared" || mediaAsset.ownerId === memberId)
        )
        .map((mediaAsset) => ({ ...mediaAsset })),
      sharedCardNotices: this.listVisibleSharedCardNotices(spaceId, memberId),
      reminders: this.listActiveReminders(spaceId, memberId),
      todayInspirations: Array.from(this.todayInspirations.values())
        .filter((inspiration) => inspiration.spaceId === spaceId && inspiration.ownerId === memberId)
        .sort(sortByUpdatedAt)
        .map(cloneTodayInspiration),
      footprintMode: this.getFootprintMode(spaceId, memberId),
      footprintLocations: this.listVisibleFootprintLocations(spaceId, memberId),
      footprintAreas: Array.from(this.footprintAreas.values())
        .filter((area) => area.spaceId === spaceId && (area.visibility === "shared" || area.creatorId === memberId))
        .filter((area) => area.source !== "proposal" || !area.relatedProposalId || this.proposals.get(area.relatedProposalId)?.status !== "abandoned")
        .sort(sortByUpdatedAt)
        .map(cloneFootprintArea),
      footprintFavorites: Array.from(this.footprintFavorites.values())
        .filter((favorite) => favorite.spaceId === spaceId && (favorite.wishlistPriority || favorite.memberId === memberId))
        .sort(sortByUpdatedAt)
        .map(cloneFootprintFavorite)
    };
  }

  dismissSharedCardNotice(options: { spaceId: string; memberId: string; noticeId: string }): V2SharedCardNotice {
    this.requireMember(options.spaceId, options.memberId);
    const notice = this.sharedCardNotices.get(options.noticeId);
    if (!notice || notice.spaceId !== options.spaceId) {
      throw new PartnerSpaceError("NOTICE_NOT_FOUND", "共享卡片告知不存在或不可访问。");
    }
    const memory = this.memories.get(notice.memoryCardId);
    if (!memory || memory.spaceId !== options.spaceId || memory.visibility !== "shared") {
      throw new PartnerSpaceError("NOTICE_NOT_FOUND", "共享卡片告知不存在或不可访问。");
    }

    const noticeCreatedAt = dateValue(notice.createdAt);
    let dismissedAny = false;
    this.sharedCardNotices.forEach((candidate) => {
      if (candidate.spaceId !== options.spaceId || candidate.createdBy === options.memberId) return;
      if (dateValue(candidate.createdAt) > noticeCreatedAt) return;
      const candidateMemory = this.memories.get(candidate.memoryCardId);
      if (!candidateMemory || candidateMemory.spaceId !== options.spaceId || candidateMemory.visibility !== "shared") {
        return;
      }
      if (!candidate.dismissedBy.includes(options.memberId)) {
        candidate.dismissedBy.push(options.memberId);
        dismissedAny = true;
      }
    });
    if (dismissedAny) {
      this.afterMutation();
    }
    return cloneSharedCardNotice(notice);
  }

  exportMemberData(spaceId: string, memberId: string): V2MemberDataExport {
    return {
      version: 1,
      exportedAt: new Date().toISOString(),
      scope: "memberVisible",
      space: this.getSpace(spaceId, memberId),
      currentMemberId: memberId,
      content: this.listContent(spaceId, memberId)
    };
  }

  clear(): void {
    this.accounts.clear();
    this.sessions.clear();
    this.spaces.clear();
    this.invitations.clear();
    this.drafts.clear();
    this.memories.clear();
    this.records.clear();
    this.suggestions.clear();
    this.organizationJobs.clear();
    this.summaryPreferences.clear();
    this.proposals.clear();
    this.mediaAssets.clear();
    this.sharedCardNotices.clear();
    this.reminders.clear();
    this.todayInspirations.clear();
    this.footprintModes.clear();
    this.footprintLocations.clear();
    this.footprintAreas.clear();
    this.footprintFavorites.clear();
    this.afterMutation();
  }

  exportSnapshot(): V2StoreSnapshot {
    return {
      accounts: Array.from(this.accounts.values()).map((account) => ({ ...account })),
      sessions: Array.from(this.sessions.values()).map((session) => ({ ...session })),
      spaces: Array.from(this.spaces.values()).map(cloneSpace),
      invitations: Array.from(this.invitations.values()).map((invitation) => ({ ...invitation })),
      drafts: Array.from(this.drafts.values()).map(cloneDraft),
      memories: Array.from(this.memories.values()).map(cloneMemory),
      records: Array.from(this.records.values()).map(cloneRecord),
      suggestions: Array.from(this.suggestions.values()).map(cloneSuggestion),
      organizationJobs: Array.from(this.organizationJobs.values()).map(cloneOrganizationJob),
      summaryPreferences: Array.from(this.summaryPreferences.values()).map(cloneSummaryPreference),
      proposals: Array.from(this.proposals.values()).map((proposal) => ({ ...proposal })),
      mediaAssets: Array.from(this.mediaAssets.values()).map((mediaAsset) => ({ ...mediaAsset })),
      sharedCardNotices: Array.from(this.sharedCardNotices.values()).map(cloneSharedCardNotice),
      reminders: Array.from(this.reminders.values()).map(cloneReminder),
      todayInspirations: Array.from(this.todayInspirations.values()).map(cloneTodayInspiration),
      footprintModes: Array.from(this.footprintModes.values()).map(cloneFootprintModeState),
      footprintLocations: Array.from(this.footprintLocations.values()).map(cloneFootprintLocationState),
      footprintAreas: Array.from(this.footprintAreas.values()).map(cloneFootprintArea),
      footprintFavorites: Array.from(this.footprintFavorites.values()).map(cloneFootprintFavorite)
    };
  }

  importSnapshot(snapshot: V2StoreSnapshot): void {
    this.accounts = new Map((snapshot.accounts ?? []).map((account) => [account.id, { ...account }]));
    this.sessions = new Map((snapshot.sessions ?? []).map((session) => [session.token, { ...session }]));
    this.spaces = new Map(snapshot.spaces.map((space) => [space.id, cloneSpace(space)]));
    this.invitations = new Map(snapshot.invitations.map((invitation) => [invitation.code, { ...invitation }]));
    this.drafts = new Map(snapshot.drafts.map((draft) => [draft.id, cloneDraft(draft)]));
    this.memories = new Map(snapshot.memories.map((memory) => [memory.id, cloneMemory(memory)]));
    this.records = new Map(snapshot.records.map((record) => [record.id, cloneRecord(record)]));
    this.suggestions = new Map(snapshot.suggestions.map((suggestion) => [suggestion.id, cloneSuggestion(suggestion)]));
    this.organizationJobs = new Map(snapshot.organizationJobs.map((job) => [job.id, cloneOrganizationJob(job)]));
    this.summaryPreferences = new Map(
      (snapshot.summaryPreferences ?? []).map((preference) => [summaryPreferenceKey(preference.spaceId, preference.memberId), cloneSummaryPreference(preference)])
    );
    this.proposals = new Map(snapshot.proposals.map((proposal) => [proposal.id, { ...proposal, status: normalizeProposalStatus(proposal.status) }]));
    this.mediaAssets = new Map(snapshot.mediaAssets.map((mediaAsset) => [mediaAsset.id, { ...mediaAsset }]));
    this.sharedCardNotices = new Map(
      (snapshot.sharedCardNotices ?? []).map((notice) => [notice.id, cloneSharedCardNotice(notice)])
    );
    this.reminders = new Map((snapshot.reminders ?? []).map((reminder) => [reminder.id, cloneReminder(reminder)]));
    this.todayInspirations = new Map(
      (snapshot.todayInspirations ?? []).map((inspiration) => [inspiration.id, cloneTodayInspiration(inspiration)])
    );
    this.footprintModes = new Map(
      (snapshot.footprintModes ?? []).map((mode) => [footprintModeKey(mode.spaceId, mode.memberId), cloneFootprintModeState(mode)])
    );
    this.footprintLocations = new Map(
      (snapshot.footprintLocations ?? []).map((location) => [
        footprintLocationKey(location.spaceId, location.memberId),
        cloneFootprintLocationState(location)
      ])
    );
    this.footprintAreas = new Map((snapshot.footprintAreas ?? []).map((area) => [area.id, cloneFootprintArea(area)]));
    this.footprintFavorites = new Map(
      (snapshot.footprintFavorites ?? []).map((favorite) => [footprintFavoriteKey(favorite), cloneFootprintFavorite(favorite)])
    );
    this.afterMutation();
  }

  exportBackup(): V2StoreBackup {
    return {
      version: 1,
      exportedAt: new Date().toISOString(),
      snapshot: this.exportSnapshot()
    };
  }

  restoreBackup(backup: unknown) {
    const parsed = importV2StoreBackupSchema.safeParse(backup);
    if (!parsed.success) {
      return { ok: false, code: "INVALID_INPUT", message: "备份文件格式不正确或未确认替换。" } as const;
    }

    const validation = validateV2StoreSnapshot(parsed.data.snapshot);
    if (validation.issues.length) {
      return { ok: false, code: "INVALID_BACKUP", message: `备份文件内部引用不一致：${validation.issues[0]}`, validation } as const;
    }

    this.importSnapshot(parsed.data.snapshot);
    return { ok: true, counts: this.getSnapshotCounts(), validation } as const;
  }

  getSnapshotCounts(): V2StoreSnapshotCounts {
    const snapshot = this.exportSnapshot();
    return getSnapshotCounts(snapshot);
  }

  protected afterMutation(): void {
    // In-memory store has nothing to persist. File-backed stores override this hook.
  }

  private requireSpace(spaceId: string): V2PartnerSpace {
    const space = this.spaces.get(spaceId);
    if (!space) {
      throw new PartnerSpaceError("NOT_MEMBER", "伴侣空间不存在或不可访问。");
    }
    return space;
  }

  private requireAccount(accountId: string): V2Account {
    const account = this.accounts.get(accountId);
    if (!account) {
      throw new PartnerSpaceError("SESSION_NOT_FOUND", "登录状态对应的账号不存在。");
    }
    return account;
  }

  private ensureAccountIsUnbound(accountId: string): void {
    const alreadyBound = Array.from(this.spaces.values()).some((space) =>
      space.members.some((member) => member.accountId === accountId)
    );
    if (alreadyBound) {
      throw new PartnerSpaceError("ACCOUNT_ALREADY_BOUND", "这个账号已经绑定了一个 V2 伴侣空间。");
    }
  }

  private requireMember(spaceId: string, memberId: string): V2Member {
    const space = this.requireSpace(spaceId);
    const member = space.members.find((item) => item.id === memberId);
    if (!member) {
      throw new PartnerSpaceError("NOT_MEMBER", "只有伴侣空间成员可以操作这个空间。");
    }
    return member;
  }

  private requireDraft(draftId: string): V2Draft {
    const draft = this.drafts.get(draftId);
    if (!draft) {
      throw new PartnerSpaceError("DRAFT_NOT_FOUND", "私密草稿不存在或不可访问。");
    }
    return draft;
  }

  private requireMemory(memoryId: string): V2MemoryCard {
    const memory = this.memories.get(memoryId);
    if (!memory) {
      throw new PartnerSpaceError("MEMORY_NOT_FOUND", "记忆卡片不存在或不可访问。");
    }
    return memory;
  }

  private requireMemoryVisibleToMember(memory: V2MemoryCard, spaceId: string, memberId: string): void {
    if (!isMemoryVisibleToMember(memory, spaceId, memberId)) {
      throw new PartnerSpaceError("MEMORY_NOT_FOUND", "记忆卡片不存在或不可访问。");
    }
  }

  private detachMemoryMedia(memory: V2MemoryCard): void {
    memory.mediaAssetIds.forEach((mediaAssetId) => {
      const mediaAsset = this.mediaAssets.get(mediaAssetId);
      if (!mediaAsset || mediaAsset.parentType !== "memory" || mediaAsset.parentId !== memory.id) return;
      mediaAsset.parentType = undefined;
      mediaAsset.parentId = undefined;
    });
  }

  private deleteSharedMemory(memory: V2MemoryCard): void {
    this.detachMemoryMedia(memory);
    this.records.forEach((record) => {
      if (record.spaceId !== memory.spaceId) return;
      record.memoryCardIds = record.memoryCardIds.filter((memoryCardId) => memoryCardId !== memory.id);
    });
    this.sharedCardNotices.forEach((notice, noticeId) => {
      if (notice.memoryCardId === memory.id) this.sharedCardNotices.delete(noticeId);
    });
    this.memories.delete(memory.id);
  }

  private createSharedCardNotice(
    spaceId: string,
    createdBy: string,
    memoryCardId: string,
    createdAt = new Date().toISOString()
  ): void {
    const id = crypto.randomUUID();
    this.sharedCardNotices.set(id, {
      id,
      spaceId,
      memoryCardId,
      createdBy,
      createdAt,
      dismissedBy: []
    });
  }

  private listVisibleSharedCardNotices(spaceId: string, memberId: string): V2SharedCardNotice[] {
    return Array.from(this.sharedCardNotices.values())
      .filter((notice) => {
        if (notice.spaceId !== spaceId || notice.createdBy === memberId || notice.dismissedBy.includes(memberId)) {
          return false;
        }
        const memory = this.memories.get(notice.memoryCardId);
        return Boolean(memory && memory.spaceId === spaceId && memory.visibility === "shared");
      })
      .sort((left, right) => dateValue(right.createdAt) - dateValue(left.createdAt))
      .map(cloneSharedCardNotice);
  }

  private listActiveReminders(spaceId: string, memberId: string): V2ExplicitReminder[] {
    return Array.from(this.reminders.values())
      .filter((reminder) => reminder.spaceId === spaceId && reminder.ownerId === memberId && reminder.status === "active")
      .sort((left, right) => dateValue(left.remindAt) - dateValue(right.remindAt))
      .map(cloneReminder);
  }

  private getFootprintMode(spaceId: string, memberId: string): V3FootprintModeState {
    this.requireMember(spaceId, memberId);
    const key = footprintModeKey(spaceId, memberId);
    const existing = this.footprintModes.get(key);
    if (existing) return cloneFootprintModeState(existing);

    return {
      spaceId,
      memberId,
      mode: "realtimeOff",
      note: footprintModeNote("realtimeOff"),
      updatedAt: new Date().toISOString()
    };
  }

  listVisibleFootprintLocations(spaceId: string, memberId: string): V3FootprintLocationState[] {
    this.requireMember(spaceId, memberId);
    return Array.from(this.footprintLocations.values())
      .filter((location) => {
        if (location.spaceId !== spaceId) return false;
        if (Date.now() - dateValue(location.updatedAt) > 60_000) return false;
        if (location.memberId === memberId) return true;
        return this.getFootprintMode(spaceId, location.memberId).mode === "realtime";
      })
      .sort((left, right) => dateValue(right.updatedAt) - dateValue(left.updatedAt))
      .map(cloneFootprintLocationState);
  }

  private releaseFootprintAreaCover(area: V3FootprintArea): void {
    if (!area.coverMediaAssetId) return;
    const cover = this.mediaAssets.get(area.coverMediaAssetId);
    if (cover?.parentType === "footprint" && cover.parentId === area.id) {
      cover.parentType = undefined;
      cover.parentId = undefined;
      cover.visibility = "private";
    }
    area.coverMediaAssetId = undefined;
  }

  private requireOwnCandidateInspiration(
    spaceId: string,
    memberId: string,
    inspirationId: string
  ): V3TodayInspiration {
    const inspiration = this.todayInspirations.get(inspirationId);
    if (
      !inspiration ||
      inspiration.spaceId !== spaceId ||
      inspiration.ownerId !== memberId ||
      inspiration.status !== "candidate"
    ) {
      throw new PartnerSpaceError("INSPIRATION_NOT_FOUND", "今日灵感不存在或已经不在候选列表。");
    }
    return inspiration;
  }

  private requireFootprintArea(areaId: string): V3FootprintArea {
    const area = this.footprintAreas.get(areaId);
    if (!area) {
      throw new PartnerSpaceError("FOOTPRINT_AREA_NOT_FOUND", "足迹区域不存在或不可访问。");
    }
    return area;
  }

  private ensureFootprintLinksVisible(options: {
    spaceId: string;
    memberId: string;
    visibility: V3FootprintAreaVisibility;
    relatedRecordId?: string;
    relatedMemoryCardId?: string;
    relatedProposalId?: string;
  }): void {
    if (options.relatedRecordId) {
      const record = this.records.get(options.relatedRecordId);
      if (!record || record.spaceId !== options.spaceId) {
        throw new PartnerSpaceError("INVALID_OPERATION", "足迹区域只能关联同一空间内的共享记录。");
      }
    }
    if (options.relatedMemoryCardId) {
      const memory = this.requireMemory(options.relatedMemoryCardId);
      this.requireMemoryVisibleToMember(memory, options.spaceId, options.memberId);
      if (options.visibility === "shared" && memory.visibility !== "shared") {
        throw new PartnerSpaceError("FORBIDDEN", "共享足迹区域不能关联私密记忆卡片。");
      }
    }
    if (options.relatedProposalId) {
      const proposal = this.requireProposal(options.relatedProposalId);
      if (proposal.spaceId !== options.spaceId || proposal.status === "abandoned") {
        throw new PartnerSpaceError("PROPOSAL_NOT_FOUND", "足迹区域只能关联当前空间内未放弃的提案。");
      }
    }
  }

  private requireOwnReminder(spaceId: string, memberId: string, reminderId: string): V2ExplicitReminder {
    const reminder = this.reminders.get(reminderId);
    if (!reminder || reminder.spaceId !== spaceId || reminder.ownerId !== memberId) {
      throw new PartnerSpaceError("REMINDER_NOT_FOUND", "提醒不存在或不可访问。");
    }
    return reminder;
  }

  private requireMedia(mediaAssetId: string): V2MediaAsset {
    const mediaAsset = this.mediaAssets.get(mediaAssetId);
    if (!mediaAsset) {
      throw new PartnerSpaceError("MEDIA_NOT_FOUND", "媒体素材不存在或不可访问。");
    }
    return mediaAsset;
  }

  private requireOwnAttachableMedia(spaceId: string, memberId: string, mediaAssetIds: string[]): V2MediaAsset[] {
    return mediaAssetIds.map((mediaAssetId) => {
      const mediaAsset = this.requireMedia(mediaAssetId);
      if (
        mediaAsset.spaceId !== spaceId ||
        mediaAsset.ownerId !== memberId ||
        mediaAsset.visibility !== "private" ||
        mediaAsset.parentId
      ) {
        throw new PartnerSpaceError("MEDIA_NOT_FOUND", "只能使用自己尚未发布的媒体素材。");
      }
      return mediaAsset;
    });
  }

  private requireOwnFootprintVisit(spaceId: string, memberId: string, recordId: string) {
    this.requireMember(spaceId, memberId);
    const record = this.records.get(recordId);
    if (!record || record.spaceId !== spaceId || !record.visit) {
      throw new PartnerSpaceError("FOOTPRINT_VISIT_NOT_FOUND", "到访记录不存在或不可访问。");
    }
    if (record.authorId !== memberId) {
      throw new PartnerSpaceError("FORBIDDEN", "只有记录人可以修改这次到访。");
    }
    return { ...record, visit: record.visit };
  }

  private requireOwnVisitPhotos(spaceId: string, memberId: string, ids: string[]) {
    const photos = this.requireOwnAttachableMedia(spaceId, memberId, ids);
    if (photos.some((photo) => photo.kind !== "image")) {
      throw new PartnerSpaceError("MEDIA_NOT_FOUND", "到访记录只能附加照片。");
    }
    return photos;
  }

  private footprintVisitPhotos(record: V2SharedRecord): V2MediaAsset[] {
    return record.mediaAssetIds.flatMap((id) => {
      const asset = this.mediaAssets.get(id);
      return asset?.spaceId === record.spaceId && asset.parentType === "record" && asset.parentId === record.id ? [asset] : [];
    });
  }

  private requireProposal(proposalId: string): V2GameProposal {
    const proposal = this.proposals.get(proposalId);
    if (!proposal) {
      throw new PartnerSpaceError("PROPOSAL_NOT_FOUND", "提案不存在或已经不在当前列表。");
    }
    return proposal;
  }

  private requireOwnPendingSuggestion(
    spaceId: string,
    memberId: string,
    suggestionId: string
  ): V2OrganizationSuggestion {
    const suggestion = this.requireOwnSuggestion(spaceId, memberId, suggestionId);
    if (suggestion.status !== "pending") {
      throw new PartnerSpaceError("SUGGESTION_NOT_FOUND", "整理建议不存在或不可访问。");
    }
    return suggestion;
  }

  private requireOwnSuggestion(spaceId: string, memberId: string, suggestionId: string): V2OrganizationSuggestion {
    const suggestion = this.suggestions.get(suggestionId);
    if (!suggestion || suggestion.spaceId !== spaceId || suggestion.ownerId !== memberId) {
      throw new PartnerSpaceError("SUGGESTION_NOT_FOUND", "整理建议不存在或不可访问。");
    }
    return suggestion;
  }

  private getOrCreateSummaryPreference(spaceId: string, memberId: string): V2SummaryPreference {
    const key = summaryPreferenceKey(spaceId, memberId);
    const existing = this.summaryPreferences.get(key);
    if (existing) return existing;
    const preference: V2SummaryPreference = {
      spaceId,
      memberId,
      cadence: "weekly",
      paused: false,
      updatedAt: new Date().toISOString()
    };
    this.summaryPreferences.set(key, preference);
    return preference;
  }
}

function summaryPreferenceKey(spaceId: string, memberId: string) {
  return `${spaceId}:${memberId}`;
}

function buildV2PartnerSignals(options: {
  records: V2SharedRecord[];
  memories: V2MemoryCard[];
  partnerIds: string[];
}): string[] {
  const partnerIdSet = new Set(options.partnerIds);
  const recordLines = options.records
    .filter((record) => partnerIdSet.has(record.authorId))
    .flatMap((record) => pickV2SignalLines(record.content));
  const memoryLines = options.memories.flatMap((memory) => {
    const text = `${memory.tags.join(" ")} ${memory.title} ${memory.content}`;
    if (!/(偏好|喜欢|压力|计划|想去|纪念|梗)/.test(text)) return [];
    return [`TA 相关：${trimText(memory.title, 22)} - ${trimText(memory.content, 34)}`];
  });

  return uniqueLines([...recordLines, ...memoryLines]).map(formatLowNoiseLine);
}

function pickV2SignalLines(content: string): string[] {
  const buckets: Array<[RegExp, string]> = [
    [/(喜欢|想去|想吃|偏好|不喜欢)/, "偏好"],
    [/(压力|累|忙|焦虑|评审|ddl|deadline)/i, "压力"],
    [/(计划|周末|下次|以后|旅行|约|见面)/, "计划"]
  ];

  return buckets
    .filter(([pattern]) => pattern.test(content))
    .map(([, label]) => `TA 最近提到的${label}：${trimText(content, 42)}`);
}

function buildV2FollowUpTopics(
  records: V2SharedRecord[],
  memories: V2MemoryCard[],
  proposals: V2GameProposal[]
): string[] {
  const topics: string[] = [];
  const recentPlans = memories.filter((memory) => /计划|支线|主线|约会|旅行|想去/.test(memory.tags.join(" ") + memory.content));
  const completedProposals = proposals.filter((proposal) => proposal.status === "completed");

  recentPlans.forEach((memory) => {
    topics.push(`可以把「${trimText(memory.title, 14)}」留给下一次慢慢聊。`);
  });

  completedProposals.forEach((proposal) => {
    topics.push(`「${trimText(proposal.title, 14)}」已经完成，可以回看当时的共同经历。`);
  });

  if (records.length) {
    topics.push("最近的共享记录，可以当作一个轻话题入口。");
  }

  if (!topics.length) {
    topics.push("这周可以先保留安静，等有新的小事再放进来。");
  }

  return uniqueLines(topics).slice(0, 8).map(formatLowNoiseLine);
}

function buildWeeklyOrganizationSeeds(
  records: V2SharedRecord[],
  memories: V2MemoryCard[],
  authorizedPrivateMemories: V2MemoryCard[] = []
): Array<{
  title: string;
  content: string;
  tags: string[];
  sheetId?: V2SheetId;
}> {
  const memorySeeds = memories.slice(0, 3).map((memory) => ({
    title: `回看：${trimText(memory.title, 28)}`,
    content: trimText(memory.content, 96),
    tags: uniqueLines(["本周整理", ...memory.tags]).slice(0, 4),
    sheetId: memory.sheetId
  }));
  const recordSeeds = records.slice(0, 3).map((record) => ({
    title: "共享记录里的小线索",
    content: trimText(record.content, 96),
    tags: ["本周整理", "共享记录"],
    sheetId: inferSheetId(record.content)
  }));
  const privateMemorySeeds = authorizedPrivateMemories.slice(0, 3).map((memory) => ({
    title: `私密回看：${trimText(memory.title, 24)}`,
    content: trimText(memory.content, 96),
    tags: uniqueLines(["本周整理", "一次性私密授权", ...memory.tags]).slice(0, 4),
    sheetId: memory.sheetId
  }));

  return uniqueSuggestionSeeds([...privateMemorySeeds, ...memorySeeds, ...recordSeeds]);
}

function inferSheetId(content: string): V2SheetId | undefined {
  if (/(喜欢|想吃|不喜欢|偏好|口味)/.test(content)) return "preferences";
  if (/(计划|周末|下次|旅行|想去|约|见面)/.test(content)) return "plans";
  if (/(纪念|生日|周年|日期)/.test(content)) return "anniversaries";
  if (/(梗|暗号|玩笑)/.test(content)) return "insideJokes";
  return undefined;
}

function uniqueSuggestionSeeds<T extends { title: string; content: string }>(seeds: T[]): T[] {
  const seen = new Set<string>();
  return seeds.filter((seed) => {
    const fingerprint = suggestionFingerprint(seed.title, seed.content);
    if (seen.has(fingerprint)) return false;
    seen.add(fingerprint);
    return true;
  });
}

function suggestionFingerprint(title: string, content: string): string {
  return `${title.trim().toLowerCase()}::${content.trim().toLowerCase()}`;
}

function formatLowNoiseLine(line: string): string {
  return ["应该", "必须", "需要", "赶紧", "一定要"].reduce(
    (current, word) => current.replaceAll(word, "可以"),
    line
  );
}

function trimText(value: string, maxLength: number): string {
  return value.length > maxLength ? `${value.slice(0, maxLength)}...` : value;
}

function uniqueLines(lines: string[]): string[] {
  return Array.from(new Set(lines.filter(Boolean)));
}

function sortByCreatedAt(left: { createdAt?: string }, right: { createdAt?: string }) {
  return dateValue(right.createdAt) - dateValue(left.createdAt);
}

function sortByUpdatedAt(left: { updatedAt?: string; createdAt?: string }, right: { updatedAt?: string; createdAt?: string }) {
  return dateValue(right.updatedAt ?? right.createdAt) - dateValue(left.updatedAt ?? left.createdAt);
}

function dateValue(value?: string): number {
  return value ? new Date(value).getTime() : 0;
}

function isWithinWeek(value: string | undefined, weekStart: number): boolean {
  const time = dateValue(value);
  return time >= weekStart && time <= Date.now();
}

function buildWeeklyOrganizationSchedule(latestWeeklyJob?: V2OrganizationJob): V2WeeklyOrganizationSchedule {
  const now = Date.now();
  const lastRunAt = latestWeeklyJob?.completedAt;
  const lastRunTime = dateValue(lastRunAt);
  const nextRunTime = lastRunTime ? lastRunTime + WEEK_IN_MS : now;
  const nextRunAfter = new Date(nextRunTime).toISOString();

  return {
    cadence: "weekly",
    mode: "simulated",
    lastRunAt,
    nextRunAfter,
    canRunNow: now >= nextRunTime,
    note: "MVP Beta 先按每周一次模拟整理节奏展示；当前仍由用户手动运行，不做红点或催办。"
  };
}

function createInviteCode() {
  return crypto.randomUUID().slice(0, 8).toUpperCase();
}

function cloneSpace(space: V2PartnerSpace): V2PartnerSpace {
  return {
    ...space,
    members: space.members.map((member) => ({ ...member }))
  };
}

function cloneMemory(memory: V2MemoryCard): V2MemoryCard {
  return {
    ...memory,
    tags: [...memory.tags],
    mediaAssetIds: [...memory.mediaAssetIds]
  };
}

function cloneDraft(draft: V2Draft): V2Draft {
  return {
    ...draft,
    mediaAssetIds: [...draft.mediaAssetIds]
  };
}

function cloneRecord(record: V2SharedRecord): V2SharedRecord {
  return {
    ...record,
    ...(record.comments && { comments: record.comments.map(comment => ({ ...comment })) }),
    visit: record.visit ? { ...record.visit, tags: record.visit.tags ? [...record.visit.tags] : undefined } : undefined,
    memoryCardIds: [...record.memoryCardIds],
    mediaAssetIds: [...record.mediaAssetIds]
  };
}

function cloneOrganizationJob(job: V2OrganizationJob): V2OrganizationJob {
  return {
    ...job,
    authorizedPrivateMemoryIds: [...job.authorizedPrivateMemoryIds],
    generatedSuggestionIds: [...job.generatedSuggestionIds]
  };
}

function cloneSharedCardNotice(notice: V2SharedCardNotice): V2SharedCardNotice {
  return {
    ...notice,
    dismissedBy: [...notice.dismissedBy]
  };
}

function cloneReminder(reminder: V2ExplicitReminder): V2ExplicitReminder {
  return { ...reminder };
}

function cloneSummaryPreference(preference: V2SummaryPreference): V2SummaryPreference {
  return { ...preference };
}

function cloneSuggestion(suggestion: V2OrganizationSuggestion): V2OrganizationSuggestion {
  return {
    ...suggestion,
    tags: [...suggestion.tags]
  };
}

function cloneTodayInspiration(inspiration: V3TodayInspiration): V3TodayInspiration {
  return {
    ...inspiration,
    tags: [...inspiration.tags],
    sources: inspiration.sources?.map((source) => ({ ...source })),
    place: inspiration.place ? { ...inspiration.place } : undefined
  };
}

function cloneFootprintModeState(state: V3FootprintModeState): V3FootprintModeState {
  return { ...state };
}

function cloneFootprintLocationState(state: V3FootprintLocationState): V3FootprintLocationState {
  return { ...state };
}

function cloneFootprintArea(area: V3FootprintArea): V3FootprintArea {
  return {
    ...area,
    center: { ...area.center },
    visitNotes: (area.visitNotes ?? []).map((visitNote) => ({ ...visitNote }))
  };
}

function cloneFootprintFavorite(favorite: V3FootprintFavorite): V3FootprintFavorite {
  return { ...favorite, center: { ...favorite.center } };
}

function footprintLocationKey(spaceId: string, memberId: string): string {
  return `${spaceId}:${memberId}`;
}

export function footprintFavoriteKey({ spaceId, memberId, placeId, wishlistPriority }: Pick<V3FootprintFavorite, "spaceId" | "memberId" | "placeId" | "wishlistPriority">): string {
  return JSON.stringify([spaceId, wishlistPriority ? null : memberId, placeId]);
}
