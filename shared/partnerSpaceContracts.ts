import type { Calendar, Plan, Schedule } from "./planner.js";
import type { MemoryJournal, MemoryReview } from "./memoryJournal.js";

export const v2MemoryVisibilityValues = ["private", "shared"] as const;
export const v2SheetIdValues = ["preferences", "plans", "anniversaries", "insideJokes"] as const;
export const v2SuggestionSourceValues = ["weekly", "aiQuestion", "draft"] as const;
export const proposalStageLimit = 6;
export const proposalStepLimits = { count: 12, title: 120 } as const;
export const v2ProposalKindValues = ["main", "side", "dlc"] as const;
export const v2ProposalTerminalStatusValues = ["completed", "abandoned"] as const;
export const v2ProposalStatusValues = ["active", ...v2ProposalTerminalStatusValues] as const;
export const legacyProposalStatusValues = ["proposed", "accepted", "crossedOut"] as const;
export const v3FootprintModeValues = ["realtimeOff", "simulated", "manual", "realtime", "paused", "permissionUnavailable"] as const;
export const v3FootprintCoordinateSystemValues = ["wgs84", "bd09"] as const;
export const v3FootprintAreaSourceValues = ["manual", "simulatedMeetup", "proposal", "memory"] as const;

export type V2MemberRole = "owner" | "partner";
export type V2MemoryVisibility = (typeof v2MemoryVisibilityValues)[number];
export type V2SheetId = (typeof v2SheetIdValues)[number];
export type V2SuggestionSource = (typeof v2SuggestionSourceValues)[number];
export type V2SuggestionStatus = "pending" | "ignored" | "saved";
export type V2OrganizationJobStatus = "completed";
export type V2OrganizationJobEngine = "rule" | "ai" | "ruleFallback";
export type V2ProposalKind = (typeof v2ProposalKindValues)[number];
export type V2ProposalStatus = (typeof v2ProposalStatusValues)[number];
export type V2ProposalTerminalStatus = (typeof v2ProposalTerminalStatusValues)[number];

export function normalizeProposalStatus(status: V2ProposalStatus | (typeof legacyProposalStatusValues)[number]): V2ProposalStatus {
  switch (status) {
    case "proposed":
    case "accepted":
      return "active";
    case "crossedOut":
      return "abandoned";
    default:
      return status;
  }
}
export type V2MediaKind = "image" | "video" | "audio" | "link";
export type V2MediaParentType = "draft" | "memory" | "record" | "footprint" | "member";
export type V2SummaryCadence = "weekly" | "manual";
export type V2ReminderStatus = "active" | "dismissed";
export type V3TodayInspirationStatus = "candidate" | "accepted" | "dismissed" | "saved";
export type V3FootprintMode = (typeof v3FootprintModeValues)[number];
export type V3FootprintCoordinateSystem = (typeof v3FootprintCoordinateSystemValues)[number];
export type V3FootprintAreaVisibility = "private" | "shared";
export type V3FootprintAreaSource = (typeof v3FootprintAreaSourceValues)[number];

export type V2Account = {
  id: string;
  displayName: string;
  createdAt: string;
};

export type V2Session = {
  token: string;
  accountId: string;
  createdAt: string;
};

export const catVariants = ["calico", "silver", "orange", "black", "tuxedo"] as const;
export type FootprintCatVariant = typeof catVariants[number];
export type MemberSettings = {
  spaceName?: string;
  displayName?: string;
  cat?: FootprintCatVariant;
  avatarMediaId?: string | null;
};

export type V2Member = {
  cat?: FootprintCatVariant;
  avatarMediaId?: string;
  id: string;
  accountId?: string;
  displayName: string;
  role: V2MemberRole;
  joinedAt: string;
};

export type V2PartnerSpace = {
  id: string;
  name: string;
  createdAt: string;
  members: V2Member[];
};

export type V2Invitation = {
  id: string;
  code: string;
  spaceId: string;
  createdBy: string;
  status: "pending" | "accepted";
  createdAt: string;
  acceptedBy?: string;
  acceptedAt?: string;
};

export type V2Draft = {
  id: string;
  spaceId: string;
  authorId: string;
  content: string;
  mediaAssetIds: string[];
  createdAt: string;
  updatedAt: string;
};

export type V2MemoryCard = {
  id: string;
  spaceId: string;
  ownerId: string;
  visibility: V2MemoryVisibility;
  sourceDraftId?: string;
  sourceRecordId?: string;
  title: string;
  content: string;
  tags: string[];
  sheetId?: V2SheetId;
  mediaAssetIds: string[];
  journal?: MemoryJournal;
  reviews?: Record<string, MemoryReview>;
  deleteRequestedBy?: string;
  deleteRequestedAt?: string;
  createdAt: string;
  updatedAt: string;
};

export const footprintVisitPhotoLimit = 6;

export const footprintRevisitValues = ["yes", "maybe", "no"] as const;
export type FootprintRevisit = (typeof footprintRevisitValues)[number];

export type V3FootprintVisitFields = {
  visitedOn: string;
  visitedTime?: string;
  rating?: number;
  pricePerPerson?: number;
  highlights?: string;
  category?: string;
  subcategory?: string;
  tags?: string[];
  shopUrl?: string;
  revisit?: FootprintRevisit;
  outingName?: string;
};

export type V3FootprintVisit = V3FootprintVisitFields & {
  ratings?: Record<string, number>;
  revision?: number;
  footprintAreaId?: string;
  placeName: string;
};

export type V3FootprintVisitWrite = V3FootprintVisitFields & {
  content: string;
  mediaAssetIds: string[];
};

export type V3UpdateFootprintVisit = V3FootprintVisitWrite & { expectedRevision: number };

export type V3FootprintVisitDestination = { areaId: string } | {
  clientId?: string;
  place: {
    placeId: string;
    name: string;
    address?: string;
    city?: string;
    category?: string;
    center: { lat: number; lng: number; coordinateSystem?: V3FootprintCoordinateSystem };
  };
};

export type V3CreateFootprintVisit = V3FootprintVisitWrite & {
  id: string;
  destination: V3FootprintVisitDestination;
  confirmShared: true;
};

export type RecordComment = {
  unreadBy?: string[];
  id: string;
  recordId: string;
  authorId: string;
  authorLabel: string;
  content: string;
  createdAt: string;
};

export type V2SharedRecord = {
  comments?: RecordComment[];
  id: string;
  spaceId: string;
  authorId: string;
  sourceDraftId?: string;
  content: string;
  memoryCardIds: string[];
  mediaAssetIds: string[];
  visit?: V3FootprintVisit;
  createdAt: string;
};

export type V2MediaAsset = {
  hasPreview?: boolean;
  id: string;
  spaceId: string;
  ownerId: string;
  kind: V2MediaKind;
  url: string;
  title?: string;
  storage?: "url" | "local";
  filename?: string;
  mimeType?: string;
  size?: number;
  parentType?: V2MediaParentType;
  parentId?: string;
  visibility: V2MemoryVisibility;
  createdAt: string;
};

export type V2OrganizationSuggestion = {
  id: string;
  spaceId: string;
  ownerId: string;
  source: V2SuggestionSource;
  status: V2SuggestionStatus;
  title: string;
  content: string;
  tags: string[];
  sheetId?: V2SheetId;
  savedAsMemoryId?: string;
  createdAt: string;
  updatedAt: string;
};

export type V2OrganizationJob = {
  id: string;
  spaceId: string;
  ownerId: string;
  source: Extract<V2SuggestionSource, "weekly">;
  status: V2OrganizationJobStatus;
  inputScope: "sharedOnly" | "sharedWithPrivateAuthorization";
  engine: V2OrganizationJobEngine;
  failureCode?: string;
  failureMessage?: string;
  authorizedPrivateMemoryIds: string[];
  generatedSuggestionIds: string[];
  createdAt: string;
  completedAt: string;
};

export type V2WeeklyOrganizationSchedule = {
  cadence: "weekly";
  mode: "simulated";
  lastRunAt?: string;
  nextRunAfter: string;
  canRunNow: boolean;
  note: string;
};

export type ProposalStageDraft = {
  id?: string;
  title: string;
  steps: Array<{ id?: string; title: string; done?: boolean }>;
};

export type V2ProposalStep = {
  id: string;
  title: string;
  done: boolean;
  doneBy?: string;
  doneAt?: string;
};

export type V2ProposalStage = {
  id: string;
  title: string;
  steps: V2ProposalStep[];
};

export type V2GameProposal = {
  id: string;
  spaceId: string;
  kind: V2ProposalKind;
  status: V2ProposalStatus;
  title: string;
  note: string;
  sourceMemoryId?: string;
  stages?: V2ProposalStage[];
  createdBy: string;
  createdAt: string;
  statusChangedBy?: string;
  statusChangedAt?: string;
};

export type V2WeeklySummary = {
  generatedAt: string;
  records: V2SharedRecord[];
  memories: V2MemoryCard[];
  changedProposals: V2GameProposal[];
  partnerSignals: string[];
  followUpTopics: string[];
};

export type V2SummaryPreference = {
  spaceId: string;
  memberId: string;
  cadence: V2SummaryCadence;
  paused: boolean;
  updatedAt: string;
};

export type V2SharedCardNotice = {
  id: string;
  spaceId: string;
  memoryCardId: string;
  createdBy: string;
  createdAt: string;
  dismissedBy: string[];
};

export type V2ExplicitReminder = {
  adjustment?: string;
  id: string;
  spaceId: string;
  ownerId: string;
  title: string;
  note: string;
  remindAt: string;
  sourceMemoryId?: string;
  sourceProposalId?: string;
  sourceStepId?: string;
  status: V2ReminderStatus;
  createdAt: string;
  updatedAt: string;
};

export const inspirationFarTravelMinutes = 90;

export type InspirationLocation = {
  city: string;
  district?: string;
  lat: number;
  lng: number;
};

export type InspirationSharedContext = {
  availability?: Array<{start:string;minutes:number;holiday?:string}>;
  weather?: import("./planner.js").Forecast[];
  sharedRecords: Array<{ content: string }>;
  sharedMemories: Array<{ title: string; content: string; tags: string[] }>;
  acceptedProposals: Array<{ title: string; note?: string }>;
  sharedFootprintAreas: Array<{ name: string; category?: string }>;
};

export type InspirationEvidence = {
  sources?: Array<{ title: string; url: string }>;
  travelMinutes?: number;
  place?: { name: string; lat: number; lng: number; coordinateSystem: "bd09" };
};

export type InspirationSeed = InspirationEvidence & {
  plan?: Plan;
  title: string;
  content: string;
  reason: string;
  kindHint: V2ProposalKind;
  tags: string[];
  source: "localRule" | "ai" | "aiFallback";
};

export type InspirationGenerationOptions = {
  automatic?: boolean;
  batchMode?: "normal" | "more";
  city?: string;
  preference?: string;
  location?: InspirationLocation;
  timeZone?: string;
  avoidTitles?: string[];
};

export type V3TodayInspiration = InspirationSeed & {
  id: string;
  spaceId: string;
  ownerId: string;
  status: V3TodayInspirationStatus;
  linkedProposalId?: string;
  personal?: boolean;
  reminderId?:string;
  savedAsMemoryId?: string;
  generatedAt: string;
  updatedAt: string;
};

export type V3TodayInspirationProviderState = {
  engine: "localRule" | "ai" | "aiFallback";
  status: "ready" | "fallback";
  message: string;
};

export type V3FootprintModeState = {
  spaceId: string;
  memberId: string;
  mode: V3FootprintMode;
  note: string;
  updatedAt: string;
};

export type V3FootprintLocationState = {
  spaceId: string;
  memberId: string;
  lat: number;
  lng: number;
  accuracyMeters: number;
  coordinateSystem: V3FootprintCoordinateSystem;
  updatedAt: string;
};

export type V3FootprintVisitNote = {
  memberId: string;
  content: string;
  updatedAt: string;
};

export const footprintWishlistPriorities = ["want", "must"] as const;
export type FootprintWishlistPriority = (typeof footprintWishlistPriorities)[number];

export type V3FootprintFavorite = {
  id: string;
  spaceId: string;
  memberId: string;
  wishlistPriority?: FootprintWishlistPriority;
  placeId: string;
  name: string;
  address: string;
  city: string;
  category?: string;
  phoneNumber?: string;
  detailUrl?: string;
  representativeImageUrl?: string;
  center: {
    lat: number;
    lng: number;
    coordinateSystem: V3FootprintCoordinateSystem;
  };
  createdAt: string;
  updatedAt: string;
};

export type FootprintFavoritePlace = Omit<V3FootprintFavorite, "id" | "spaceId" | "memberId" | "createdAt" | "updatedAt">;

export type V3FootprintArea = {
  id: string;
  spaceId: string;
  creatorId: string;
  visibility: V3FootprintAreaVisibility;
  name: string;
  placeId?: string;
  address?: string;
  city?: string;
  note: string;
  description?: string;
  category?: string;
  phoneNumber?: string;
  detailUrl?: string;
  representativeImageUrl?: string;
  coverMediaAssetId?: string;
  visitNotes?: V3FootprintVisitNote[];
  center: {
    lat: number;
    lng: number;
    coordinateSystem?: V3FootprintCoordinateSystem;
  };
  radiusMeters: number;
  source: V3FootprintAreaSource;
  relatedRecordId?: string;
  relatedMemoryCardId?: string;
  relatedProposalId?: string;
  deleteRequestedBy?: string;
  deleteRequestedAt?: string;
  createdAt: string;
  updatedAt: string;
};

export type V2SpaceContent = {
  schedule?: Schedule;
  drafts: V2Draft[];
  records: V2SharedRecord[];
  memories: V2MemoryCard[];
  suggestions: V2OrganizationSuggestion[];
  organizationJobs: V2OrganizationJob[];
  weeklyOrganizationSchedule: V2WeeklyOrganizationSchedule;
  summaryPreference: V2SummaryPreference;
  proposals: V2GameProposal[];
  mediaAssets: V2MediaAsset[];
  sharedCardNotices: V2SharedCardNotice[];
  reminders: V2ExplicitReminder[];
  todayInspirations: V3TodayInspiration[];
  footprintMode: V3FootprintModeState;
  footprintLocations: V3FootprintLocationState[];
  footprintAreas: V3FootprintArea[];
  footprintFavorites: V3FootprintFavorite[];
};

export type V2StoreSnapshot = {
  calendars?: Calendar[];
  accounts: V2Account[];
  sessions: V2Session[];
  spaces: V2PartnerSpace[];
  invitations: V2Invitation[];
  drafts: V2Draft[];
  memories: V2MemoryCard[];
  records: V2SharedRecord[];
  suggestions: V2OrganizationSuggestion[];
  organizationJobs: V2OrganizationJob[];
  summaryPreferences: V2SummaryPreference[];
  proposals: V2GameProposal[];
  mediaAssets: V2MediaAsset[];
  sharedCardNotices: V2SharedCardNotice[];
  reminders: V2ExplicitReminder[];
  todayInspirations: V3TodayInspiration[];
  footprintModes: V3FootprintModeState[];
  footprintLocations: V3FootprintLocationState[];
  footprintAreas: V3FootprintArea[];
  footprintFavorites: V3FootprintFavorite[];
};

export type V2StoreSnapshotCounts = Record<keyof V2StoreSnapshot, number>;

export type V2StoreBackup = {
  version: 1;
  exportedAt: string;
  snapshot: V2StoreSnapshot;
};

export type V2StoreValidationSummary = {
  counts: V2StoreSnapshotCounts;
  issues: string[];
};

export type V2MemberDataExport = {
  version: 1;
  exportedAt: string;
  scope: "memberVisible";
  space: V2PartnerSpace;
  currentMemberId: string;
  content: V2SpaceContent;
};

export type V2StoreStatus = {
  persistence:
    | {
        type: "memory";
        enabled: false;
      }
    | {
        type: "file";
        enabled: true;
        filePath: string;
      };
  counts: V2StoreSnapshotCounts;
};

export type V2MediaUploadStatus = {
  directory: string;
  directoryConfigured: boolean;
  maxBytes: number;
};

export const importLabels = {
  drafts: "草稿", records: "记录与到访", memories: "记忆", proposals: "提案",
  footprintAreas: "足迹", footprintFavorites: "收藏与想去", todayInspirations: "灵感",
  suggestions: "整理建议", reminders: "提醒", photos: "照片"
} as const;
export type ImportSummary = {
  previewId: string;
  counts: Record<keyof typeof importLabels, { added: number; duplicates: number; skipped: number }>;
  photoIds: string[];
  shared: number;
};
