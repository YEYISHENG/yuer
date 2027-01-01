import { ratingSchema } from "../../shared/rating.js";
import { calendarSchema, planSchema } from "../../shared/planner.js";
import { memoryJournalSchema, memoryReviewSchema } from "../../shared/memoryJournal.js";
import { z } from "zod";
import {
  catVariants,
  legacyProposalStatusValues,
  normalizeProposalStatus,
  v2MemoryVisibilityValues,
  v2ProposalKindValues,
  v2ProposalStatusValues,
  v2SheetIdValues,
  v2SuggestionSourceValues,
  v3FootprintAreaSourceValues,
  v3FootprintCoordinateSystemValues,
  v3FootprintModeValues,
} from "../../shared/partnerSpaceContracts.js";
import {
  externalHttpUrlSchema,
  footprintVisitFieldsSchema,
  saveFootprintFavoriteSchema,
} from "./footprintSchemas.js";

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
  avatarMediaId: z.string().trim().min(1).optional(),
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
  journal: memoryJournalSchema.optional(),
  reviews: z.record(z.string(), memoryReviewSchema).optional(),
  deleteRequestedBy: z.string().trim().min(1).optional(),
  deleteRequestedAt: z.string().trim().min(1).optional(),
  createdAt: z.string().trim().min(1),
  updatedAt: z.string().trim().min(1)
});

const sharedRecordSchema = z.object({
  comments: z.array(z.object({
    unreadBy: z.array(z.string()).optional(),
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
    ratings: z.record(z.string(), ratingSchema).optional(),
    revision: z.int().nonnegative().optional(),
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

const proposalStepSchema = z.object({
  id: z.string().trim().min(1),
  title: z.string().trim().min(1),
  done: z.boolean(),
  doneBy: z.string().trim().min(1).optional(),
  doneAt: z.string().trim().min(1).optional()
});

const proposalStageSchema = z.object({
  id: z.string().trim().min(1),
  title: z.string().trim().min(1),
  steps: z.array(proposalStepSchema)
});

const gameProposalSchema = z.object({
  id: z.string().trim().min(1),
  spaceId: z.string().trim().min(1),
  kind: z.enum(v2ProposalKindValues),
  status: z.enum([...v2ProposalStatusValues, ...legacyProposalStatusValues]).transform(normalizeProposalStatus),
  title: z.string(),
  note: z.string(),
  sourceMemoryId: z.string().trim().min(1).optional(),
  stages: z.array(proposalStageSchema).optional(),
  createdBy: z.string().trim().min(1),
  createdAt: z.string().trim().min(1),
  statusChangedBy: z.string().trim().min(1).optional(),
  statusChangedAt: z.string().trim().min(1).optional()
});

const mediaAssetSchema = z.object({
  hasPreview: z.boolean().optional(),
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
  parentType: z.enum(["draft", "memory", "record", "footprint", "member"]).optional(),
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
  sourceProposalId: z.string().trim().min(1).optional(),
  sourceStepId: z.string().trim().min(1).optional(),
  status: z.enum(["active", "dismissed"]),
  createdAt: z.string().trim().min(1),
  updatedAt: z.string().trim().min(1)
});

const todayInspirationSchema = z.object({
  plan: planSchema.optional(),
  personal: z.boolean().optional(),
  reminderId: z.string().optional(),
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
  calendars: z.array(calendarSchema).default([]),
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

export const importV2StoreBackupSchema = v2StoreBackupSchema.extend({
  confirmReplace: z.literal(true)
});
