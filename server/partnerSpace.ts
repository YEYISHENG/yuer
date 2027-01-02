import { rateVisit, visitRatings } from "../shared/footprintVisit.js";
import { createReminderSchema, type ReminderUpdate } from "../shared/reminder.js";
import { adjustment } from "./planner.js";
import type { Calendar, Schedule, TakePlan, Forecast } from "../shared/planner.js";
import { proposalStageLimit, proposalStepLimits } from "../shared/partnerSpaceContracts.js";
import { DateTime } from "luxon";
import type { MemoryJournal, MemoryReview } from "../shared/memoryJournal.js";
import {
  normalizeProposalStatus,
  type FootprintFavoritePlace,
  type MemberSettings,
  type V2Account,
  type V2Draft,
  type V2ExplicitReminder,
  type V2GameProposal,
  type V2Invitation,
  type V2MediaAsset,
  type V2MediaKind,
  type V2Member,
  type V2MemberDataExport,
  type V2MemoryCard,
  type V2MemoryVisibility,
  type V2OrganizationJob,
  type V2OrganizationJobEngine,
  type V2OrganizationSuggestion,
  type V2PartnerSpace,
  type V2ProposalKind,
  type V2ProposalStage,
  type ProposalStageDraft,
  type V2ProposalStep,
  type V2ProposalTerminalStatus,
  type V2Session,
  type V2SharedCardNotice,
  type V2SharedRecord,
  type V2SheetId,
  type V2SpaceContent,
  type V2StoreBackup,
  type V2StoreSnapshot,
  type V2StoreSnapshotCounts,
  type V2SuggestionSource,
  type V2SuggestionStatus,
  type V2SummaryCadence,
  type V2SummaryPreference,
  type V2WeeklyOrganizationSchedule,
  type V2WeeklySummary,
  type V3CreateFootprintVisit,
  type V3FootprintArea,
  type V3FootprintAreaSource,
  type V3FootprintAreaVisibility,
  type V3FootprintCoordinateSystem,
  type V3FootprintFavorite,
  type V3FootprintLocationState,
  type V3FootprintMode,
  type V3FootprintModeState,
  type V3UpdateFootprintVisit,
  type V3TodayInspiration,
  type V3TodayInspirationProviderState,
} from "../shared/partnerSpaceContracts.js";
import {
  resolveTodayInspirationProvider,
  type TodayInspirationProviderResult,
} from "./todayInspirationProvider.js";
import {
  assembleInspirationBatch,
  buildTodayInspirationSeeds,
} from "../shared/todayInspirationRules.js";
import {
  buildFootprintAreaInspirationSeed,
  footprintModeKey,
  footprintModeNote,
} from "./v3JourneyStore.js";
import { footprintFavoriteKey, isMemoryVisibleToMember } from "./space/identity.js";
import { importV2StoreBackupSchema } from "./space/snapshotSchema.js";
import { getSnapshotCounts, validateV2StoreSnapshot } from "./space/snapshotValidation.js";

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
  V2ProposalStage,
  V2ProposalStatus,
  V2ProposalStep,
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
export {
  createSpaceSchema,
  createAccountSchema,
  createInvitationSchema,
  acceptInvitationSchema,
  updateSummaryPreferenceSchema,
  createReminderSchema,
  updateReminderSchema,
} from "./space/memberSchemas.js";
export {
  createDraftSchema,
  updateDraftSchema,
  publishDraftSchema,
  createMediaAssetSchema,
  uploadMediaAssetSchema,
} from "./space/recordSchemas.js";
export {
  createMemoryCardSchema,
  updateMemoryCardSchema,
  updateMemoryDeleteRequestSchema,
} from "./space/memorySchemas.js";
export {
  createSuggestionSchema,
  updateSuggestionSchema,
  saveSuggestionSchema,
  runWeeklyOrganizationJobSchema,
  createProposalSchema,
  updateProposalStagesSchema,
  breakdownProposalSchema,
  updateProposalStatusSchema,
  inspirationLocationSchema,
  runTodayInspirationJobSchema,
  acceptTodayInspirationSchema,
  saveTodayInspirationSchema,
} from "./space/ideaSchemas.js";
export {
  updateFootprintModeSchema,
  updateFootprintLocationSchema,
  updateFootprintAreaVisitNoteSchema,
  saveFootprintFavoriteSchema,
  createFootprintAreaSchema,
  updateFootprintVisitSchema,
  createFootprintVisitSchema,
  updateFootprintAreaCoverSchema,
  sharePrivateFootprintAreaSchema,
  lightPlannedFootprintAreaSchema,
  saveFootprintAreaAsMemorySchema,
  saveFootprintAreaAsRecordSchema,
  updateFootprintAreaDeleteRequestSchema,
} from "./space/footprintSchemas.js";
export { v2StoreSnapshotSchema, v2StoreBackupSchema } from "./space/snapshotSchema.js";
export { validateV2StoreSnapshot } from "./space/snapshotValidation.js";
export { footprintFavoriteKey } from "./space/identity.js";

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
  private calendars: Calendar[] = [];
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
    return this.updateMemberSettingsWithMedia(spaceId, memberId, names).space;
  }

  updateMemberSettingsWithMedia(spaceId: string, memberId: string, names: MemberSettings): {
    space: V2PartnerSpace;
    removedMedia?: V2MediaAsset;
  } {
    const space = this.requireSpace(spaceId);
    const member = this.requireMember(spaceId, memberId);
    const account = member.accountId ? this.requireAccount(member.accountId) : undefined;
    const oldName = space.name;
    const oldLabel = member.displayName;
    const oldCat = member.cat;
    const oldAvatarId = member.avatarMediaId;
    const oldAvatarAsset = oldAvatarId ? this.mediaAssets.get(oldAvatarId) : undefined;
    let nextAvatarAsset: V2MediaAsset | undefined;
    let previousAvatarState: Pick<V2MediaAsset, "parentType" | "parentId" | "visibility"> | undefined;
    let removedMedia: V2MediaAsset | undefined;

    if (names.avatarMediaId !== undefined) {
      if (names.avatarMediaId === null) {
        if (oldAvatarAsset && oldAvatarAsset.parentType === "member" && oldAvatarAsset.parentId === member.id) {
          removedMedia = { ...oldAvatarAsset };
        }
      } else if (names.avatarMediaId !== oldAvatarId) {
        const [asset] = this.requireOwnAttachableMedia(spaceId, memberId, [names.avatarMediaId]);
        if (asset.kind !== "image") {
          throw new PartnerSpaceError("INVALID_OPERATION", "头像必须是图片。");
        }
        nextAvatarAsset = asset;
        previousAvatarState = {
          parentType: asset.parentType,
          parentId: asset.parentId,
          visibility: asset.visibility
        };
        if (oldAvatarAsset && oldAvatarAsset.parentType === "member" && oldAvatarAsset.parentId === member.id) {
          removedMedia = { ...oldAvatarAsset };
        }
      }
    }

    if (names.cat) member.cat = names.cat;
    if (names.spaceName) space.name = names.spaceName;
    if (names.displayName) {
      member.displayName = names.displayName;
      if (account) account.displayName = names.displayName;
    }
    if (names.avatarMediaId === null) {
      delete member.avatarMediaId;
    } else if (nextAvatarAsset) {
      member.avatarMediaId = nextAvatarAsset.id;
      nextAvatarAsset.parentType = "member";
      nextAvatarAsset.parentId = member.id;
      nextAvatarAsset.visibility = "shared";
    }
    if (removedMedia) {
      this.mediaAssets.delete(removedMedia.id);
    }

    try {
      this.afterMutation();
    } catch (error) {
      space.name = oldName;
      member.displayName = oldLabel;
      member.cat = oldCat;
      if (oldAvatarId) member.avatarMediaId = oldAvatarId;
      else delete member.avatarMediaId;
      if (account) account.displayName = oldLabel;
      if (nextAvatarAsset && previousAvatarState) {
        nextAvatarAsset.parentType = previousAvatarState.parentType;
        nextAvatarAsset.parentId = previousAvatarState.parentId;
        nextAvatarAsset.visibility = previousAvatarState.visibility;
      }
      if (removedMedia && oldAvatarAsset) {
        this.mediaAssets.set(oldAvatarAsset.id, oldAvatarAsset);
      }
      throw error;
    }
    return { space: cloneSpace(space), removedMedia };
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

  uploadedMedia(spaceId: string, memberId: string, id: string) {
    this.requireMember(spaceId, memberId);
    const asset = this.mediaAssets.get(id);
    if (!asset) return;
    if (asset.spaceId !== spaceId || asset.ownerId !== memberId || asset.storage !== "local") {
      throw new PartnerSpaceError("INVALID_OPERATION", "此素材编号已被使用。");
    }
    return { ...asset };
  }

  createMediaAsset(options: {
    hasPreview?: boolean;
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
      ...(options.hasPreview && { hasPreview: true }),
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
    if (!this.isMediaVisible(mediaAsset, options.spaceId, options.memberId)) {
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

  createDraft(options: { clientId?: string; spaceId: string; memberId: string; content: string; mediaAssetIds: string[] }): V2Draft {
    this.requireMember(options.spaceId, options.memberId);
    const existing = options.clientId && this.drafts.get(options.clientId);
    if (existing) {
      if (existing.spaceId !== options.spaceId || existing.authorId !== options.memberId) {
        throw new PartnerSpaceError("INVALID_OPERATION", "此编号已被使用。");
      }
      return cloneDraft(existing);
    }
    const mediaAssets = this.requireOwnAttachableMedia(options.spaceId, options.memberId, options.mediaAssetIds);
    const now = new Date().toISOString();
    const draft: V2Draft = {
      id: options.clientId ?? crypto.randomUUID(),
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

  createMemoryCard(options: { clientId?: string;
    spaceId: string;
    memberId: string;
    visibility: V2MemoryVisibility;
    title: string;
    content: string;
    tags: string[];
    sheetId?: V2SheetId;
    journal?: MemoryJournal;
    review?: MemoryReview;
    sourceDraftId?: string;
    mediaAssetIds: string[];
  }): V2MemoryCard {
    this.requireMember(options.spaceId, options.memberId);
    const existing = options.clientId && this.memories.get(options.clientId);
    if (existing) {
      if (existing.spaceId !== options.spaceId || existing.ownerId !== options.memberId) {
        throw new PartnerSpaceError("INVALID_OPERATION", "此编号已被使用。");
      }
      return cloneMemory(existing);
    }
    if (options.sourceDraftId) {
      const sourceDraft = this.requireDraft(options.sourceDraftId);
      if (sourceDraft.spaceId !== options.spaceId || sourceDraft.authorId !== options.memberId) {
        throw new PartnerSpaceError("DRAFT_NOT_FOUND", "只能把自己的私密草稿沉淀为记忆卡片。");
      }
    }
    const mediaAssets = this.requireOwnAttachableMedia(options.spaceId, options.memberId, options.mediaAssetIds);

    const journal = this.checkMemoryJournal(options, options.mediaAssetIds);
    const now = new Date().toISOString();
    const memory: V2MemoryCard = {
      id: options.clientId ?? crypto.randomUUID(),
      spaceId: options.spaceId,
      ownerId: options.memberId,
      visibility: options.visibility,
      sourceDraftId: options.sourceDraftId,
      title: options.title,
      content: options.content,
      tags: options.tags.length ? [...new Set(options.tags)] : ["手动记录"],
      sheetId: options.sheetId,
      journal,
      reviews: journal?.work && options.review && (options.review.text || options.review.score)
        ? { [options.memberId]: options.review } : undefined,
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
    expectedUpdatedAt?: string;
    spaceId: string;
    memberId: string;
    memoryId: string;
    title?: string;
    content?: string;
    tags?: string[];
    visibility?: V2MemoryVisibility;
    mediaAssetIds?: string[];
    journal?: MemoryJournal | null;
    review?: MemoryReview | null;
    sheetId?: V2SheetId | null;
  }): V2MemoryCard {
    this.requireMember(options.spaceId, options.memberId);
    const memory = this.requireMemory(options.memoryId);
    this.requireMemoryVisibleToMember(memory, options.spaceId, options.memberId);
    if (memory.visibility === "private" && memory.ownerId !== options.memberId) {
      throw new PartnerSpaceError("MEMORY_NOT_FOUND", "只能编辑自己的私密卡片。");
    }

    if (options.expectedUpdatedAt && memory.updatedAt !== options.expectedUpdatedAt) {
      throw new PartnerSpaceError("INVALID_OPERATION", "记忆已被更新，请对照本地修改和最新版本。");
    }
    const nextVisibility = options.visibility ?? memory.visibility;
    const visibilityChanged = nextVisibility !== memory.visibility;
    if (visibilityChanged && (memory.ownerId !== options.memberId || memory.deleteRequestedBy)) {
      throw new PartnerSpaceError("FORBIDDEN", "仅创建者可以切换可见范围，请先处理删除请求。");
    }

    const nextIds = options.mediaAssetIds ? [...new Set(options.mediaAssetIds)] : memory.mediaAssetIds;
    const attachments = this.requireOwnAttachableMedia(options.spaceId, options.memberId,
      nextIds.filter((id) => !memory.mediaAssetIds.includes(id)));
    const journal = this.checkMemoryJournal({
      ...options, visibility: nextVisibility,
      journal: options.journal === undefined ? memory.journal : options.journal ?? undefined
    }, nextIds, memory.journal?.areaId, visibilityChanged);
    if (options.content === "" && !journal) {
      throw new PartnerSpaceError("INVALID_OPERATION", "请输入卡片内容。");
    }
    if (options.review && !journal?.work) {
      throw new PartnerSpaceError("INVALID_OPERATION", "请先关联书影音作品。");
    }
    if (Object.keys(memory.reviews ?? {}).some(id => id !== options.memberId) &&
        (memory.journal?.work?.title !== journal?.work?.title || memory.journal?.work?.kind !== journal?.work?.kind)) {
      throw new PartnerSpaceError("FORBIDDEN", "已有另一位成员的评论，无法更换作品。");
    }

    const removed = memory.mediaAssetIds.filter(id => !nextIds.includes(id)).map(id => this.requireMedia(id));
    if (removed.some(asset => asset.ownerId !== options.memberId && memory.ownerId !== options.memberId)) {
      throw new PartnerSpaceError("FORBIDDEN", "无法移除其他成员添加的照片。");
    }
    removed.forEach(asset => {
      asset.parentId = undefined;
      asset.parentType = undefined;
      asset.visibility = "private";
    });
    attachments.forEach(asset => {
      asset.parentId = memory.id;
      asset.parentType = "memory";
    });
    memory.mediaAssetIds = nextIds;
    memory.journal = journal;
    if (options.review !== undefined) {
      const reviews = { ...memory.reviews };
      if (options.review && (options.review.text || options.review.score)) reviews[options.memberId] = { ...options.review };
      else delete reviews[options.memberId];
      memory.reviews = Object.keys(reviews).length ? reviews : undefined;
    }
    if (!journal?.work) delete memory.reviews;
    nextIds.forEach(id => { this.requireMedia(id).visibility = nextVisibility; });
    if (visibilityChanged) {
      memory.visibility = nextVisibility;
      if (nextVisibility === "shared") this.createSharedCardNotice(memory.spaceId, options.memberId, memory.id);
      else this.unlinkSharedMemory(memory, false);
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

    this.unlinkSharedMemory(memory, true);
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

  markCommentsRead(spaceId: string, memberId: string, recordId: string, ids: Set<string>) {
    this.requireMember(spaceId, memberId);
    const record = this.records.get(recordId);
    if (!record || record.spaceId !== spaceId) throw new PartnerSpaceError("FORBIDDEN", "无法访问这条记录。");
    let changed = false;
    const comments = record.comments?.map(comment => {
      if (!ids.has(comment.id) || !comment.unreadBy?.includes(memberId)) return comment;
      changed = true;
      return { ...comment, unreadBy: comment.unreadBy.filter(id => id !== memberId) };
    });
    if (!changed) return;
    this.records.set(recordId, { ...record, comments });
    try { this.afterMutation(); } catch (error) {
      this.records.set(recordId, record);
      throw error;
    }
  }

  addRecordComment(spaceId: string, memberId: string, recordId: string, content: string): V2SharedRecord {
    const member = this.requireMember(spaceId, memberId);
    const record = this.records.get(recordId);
    if (!record || record.spaceId !== spaceId) throw new PartnerSpaceError("FORBIDDEN", "无法访问这条记录。");
    const updated = { ...record, comments: [...(record.comments ?? []), {
      unreadBy: this.requireSpace(spaceId).members.filter(person => person.id !== memberId).map(person => person.id),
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

  publishDraft(options: { clientId?: string; spaceId: string; memberId: string; draftId: string; memoryCardIds: string[] }): {
    record: V2SharedRecord;
    memories: V2MemoryCard[];
  } {
    this.requireMember(options.spaceId, options.memberId);
    const existing = options.clientId && this.records.get(options.clientId);
    if (existing) {
      if (existing.spaceId !== options.spaceId || existing.authorId !== options.memberId || existing.sourceDraftId !== options.draftId)
        throw new PartnerSpaceError("INVALID_OPERATION", "此编号已被使用。");
      return { record: cloneRecord(existing), memories: [] };
    }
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
      id: options.clientId ?? crypto.randomUUID(),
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
      if (memory.journal?.areaId && this.footprintAreas.get(memory.journal.areaId)?.visibility !== "shared") {
        delete memory.journal.areaId;
      }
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
    sheetId?: V2SheetId | null;
  }): V2OrganizationSuggestion {
    this.requireMember(options.spaceId, options.memberId);
    const suggestion = this.requireOwnPendingSuggestion(options.spaceId, options.memberId, options.suggestionId);

    if (options.title !== undefined) suggestion.title = options.title;
    if (options.content !== undefined) suggestion.content = options.content;
    if (options.tags !== undefined) suggestion.tags = options.tags.length ? [...new Set(options.tags)] : ["整理建议"];
    if (options.sheetId !== undefined) suggestion.sheetId = options.sheetId ?? undefined;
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

  createProposal(options: { clientId?: string;
    spaceId: string;
    memberId: string;
    kind: V2ProposalKind;
    title: string;
    note?: string;
    sourceMemoryId?: string;
    stages?: ProposalStageDraft[];
  }): V2GameProposal {
    this.requireMember(options.spaceId, options.memberId);
    const existing = options.clientId && this.proposals.get(options.clientId);
    if (existing) {
      if (existing.spaceId !== options.spaceId || existing.createdBy !== options.memberId) {
        throw new PartnerSpaceError("INVALID_OPERATION", "此编号已被使用。");
      }
      return cloneProposal(existing);
    }
    if (options.sourceMemoryId) {
      const memory = this.requireMemory(options.sourceMemoryId);
      this.requireMemoryVisibleToMember(memory, options.spaceId, options.memberId);
    }
    const now = new Date().toISOString();
    const stages = options.stages?.length
      ? normalizeProposalStagesInput(options.stages, undefined, options.memberId, now)
      : undefined;
    const proposal: V2GameProposal = {
      id: options.clientId ?? crypto.randomUUID(),
      spaceId: options.spaceId,
      kind: options.kind,
      status: "active",
      title: options.title,
      note: options.note?.trim() || "先把这个想法放在这里，之后再慢慢补细节。",
      ...(options.sourceMemoryId ? { sourceMemoryId: options.sourceMemoryId } : {}),
      ...(stages?.length ? { stages } : {}),
      createdBy: options.memberId,
      createdAt: now
    };

    this.proposals.set(proposal.id, proposal);
    this.afterMutation();
    return cloneProposal(proposal);
  }

  getProposalForMember(spaceId: string, memberId: string, proposalId: string): V2GameProposal {
    this.requireMember(spaceId, memberId);
    const proposal = this.requireProposal(proposalId);
    if (proposal.spaceId !== spaceId) {
      throw new PartnerSpaceError("PROPOSAL_NOT_FOUND", "提案不存在或不可访问。");
    }
    return cloneProposal(proposal);
  }

  updateProposalStages(options: {
    expectedStages?: ProposalStageDraft[];
    spaceId: string;
    memberId: string;
    proposalId: string;
    stages: ProposalStageDraft[];
  }): V2GameProposal {
    this.requireMember(options.spaceId, options.memberId);
    const proposal = this.requireProposal(options.proposalId);
    if (proposal.spaceId !== options.spaceId) {
      throw new PartnerSpaceError("PROPOSAL_NOT_FOUND", "提案不存在或不可访问。");
    }
    if (proposal.status !== "active") {
      throw new PartnerSpaceError("INVALID_OPERATION", "这条提案已结束，不能再修改阶段步骤。");
    }
    if (options.expectedStages) {
      const version = (stages: ProposalStageDraft[]) => JSON.stringify(stages.map(stage =>
        [stage.id, stage.title, stage.steps.map(step => [step.id, step.title, !!step.done])]));
      if (version(options.expectedStages) !== version(proposal.stages ?? [])) {
        throw new PartnerSpaceError("INVALID_OPERATION", "副本已被更新，请对照最新阶段。");
      }
    }
    const now = new Date().toISOString();
    const normalized = normalizeProposalStagesInput(options.stages, proposal.stages, options.memberId, now);
    if (normalized.length) proposal.stages = normalized;
    else delete proposal.stages;
    this.syncProposalReminders(proposal, now);
    this.afterMutation();
    return cloneProposal(proposal);
  }

  deleteCompletedProposal(spaceId: string, memberId: string, id: string) {
    this.requireMember(spaceId, memberId);
    const task = this.requireProposal(id);
    if (task.spaceId !== spaceId) throw new PartnerSpaceError("PROPOSAL_NOT_FOUND", "任务不存在。");
    if (task.status !== "completed") throw new PartnerSpaceError("INVALID_OPERATION", "只能删除已完成任务。");
    const rollback: (() => void)[] = [];
    this.proposals.delete(id);
    for (const area of this.footprintAreas.values()) {
      if (area.relatedProposalId !== id) continue;
      rollback.push(() => { area.relatedProposalId = id; });
      delete area.relatedProposalId;
    }
    for (const reminder of this.reminders.values()) {
      if (reminder.sourceProposalId !== id) continue;
      const before = { ...reminder };
      rollback.push(() => this.reminders.set(before.id, before));
      delete reminder.sourceProposalId;
      delete reminder.sourceStepId;
    }
    for (const item of this.todayInspirations.values()) {
      if (item.linkedProposalId !== id && item.plan?.proposalId !== id) continue;
      rollback.push(() => this.todayInspirations.set(item.id, item));
      this.todayInspirations.delete(item.id);
    }
    try {
      this.afterMutation();
    } catch (error) {
      this.proposals.set(id, task);
      rollback.forEach(restore => restore());
      throw error;
    }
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
    if (proposal.status === options.status) return cloneProposal(proposal);
    if (proposal.status !== "active") {
      throw new PartnerSpaceError("INVALID_OPERATION", "这条提案已结束。");
    }

    const now = new Date().toISOString();
    proposal.status = options.status;
    proposal.statusChangedBy = options.memberId;
    proposal.statusChangedAt = now;
    this.syncProposalReminders(proposal, now);
    this.afterMutation();
    return cloneProposal(proposal);
  }

  calendar(spaceId: string, memberId: string) {
    return structuredClone(this.calendars.find((c) => c.spaceId === spaceId && c.memberId === memberId));
  }

  setCalendar(spaceId: string, memberId: string, schedule: Schedule, stamp?: string, weather?: Forecast[]) {
    this.requireMember(spaceId, memberId);
    this.calendars = this.calendars.filter((c) => c.spaceId !== spaceId || c.memberId !== memberId);
    this.calendars.push({
      spaceId,
      memberId,
      schedule: structuredClone(schedule),
      stamp,
      weather,
      checked: Date.now()
    });
    this.afterMutation();
  }

  takePlan(spaceId: string, memberId: string, id: string, input: TakePlan) {
    const candidate = this.requireOwnCandidateInspiration(spaceId, memberId, id);
    const plan = candidate.plan;
    this.requireMember(spaceId, memberId);
    const stale = () => new PartnerSpaceError("INVALID_OPERATION", "计划或进度已变化，请刷新灵感。");
    if (!plan || (!input.shared && !plan.memoryId)) throw stale();
    const when = DateTime.fromISO(input.when, { zone: plan.zone ?? "UTC" });
    if (!when.isValid || when.toMillis() < Date.now())
      throw new PartnerSpaceError("INVALID_OPERATION", "请选择未来的有效时间。");
    const memory = plan.memoryId ? this.requireMemory(plan.memoryId) : undefined;
    if (memory) {
      this.requireMemoryVisibleToMember(memory, spaceId, memberId);
      if (
        memory.journal?.done ||
        memory.deleteRequestedBy ||
        memory.sheetId !== "plans" ||
        (memory.visibility === "private") !== plan.private
      )
        throw stale();
    }
    if (!memory && !plan.proposalId) throw stale();
    let proposal = plan.proposalId
      ? this.getProposalForMember(spaceId, memberId, plan.proposalId)
      : memory
        ? Array.from(this.proposals.values()).find(
            (p) => p.spaceId === spaceId && p.sourceMemoryId === memory.id && p.status !== "abandoned"
          )
        : undefined;
    if (proposal && proposal.status !== "active") throw stale();
    if (!input.shared && this.listActiveReminders(spaceId, memberId).some((r) => r.sourceMemoryId === memory?.id))
      throw stale();
    if (memory && proposal) throw stale();
    const stages = proposal?.stages ?? [];
    const steps = stages.flatMap((s) => s.steps);
    let step = steps.find((s) => (plan.stepId ? s.id === plan.stepId : s.title === input.title));
    if (step?.done || (plan.stepId && !step)) throw stale();
    if (input.shared) {
      if (!proposal) {
        if (!memory || !input.project) throw stale();
        proposal = this.createProposal({
          spaceId,
          memberId,
          kind: input.kind,
          title: input.project,
          sourceMemoryId: memory.id,
          stages: [{ title: "准备清单", steps: [{ title: input.title }] }]
        });
        step = proposal.stages![0].steps[0];
      } else if (!step) {
        const stage = stages.find((s) => s.steps.length < proposalStepLimits.count);
        const stepId = crypto.randomUUID();
        if (stage) stage.steps.push({ id: stepId, title: input.title, done: false });
        else if (stages.length < proposalStageLimit)
          stages.push({
            id: crypto.randomUUID(),
            title: "下一步",
            steps: [{ id: stepId, title: input.title, done: false }]
          });
        else throw new PartnerSpaceError("INVALID_OPERATION", "副本阶段已满。");
        proposal = this.updateProposalStages({ spaceId, memberId, proposalId: proposal.id, stages });
        step = proposal.stages!.flatMap((s) => s.steps).find((s) => s.id === stepId);
      }
    }
    const sourceProposalId = input.shared ? proposal?.id : undefined;
    const sourceStepId = input.shared ? step?.id : undefined;
    const existing = sourceStepId
      ? this.listActiveReminders(spaceId, memberId).find(
          (r) => r.sourceProposalId === sourceProposalId && r.sourceStepId === sourceStepId
        )
      : undefined;
    if (existing) throw stale();
    const reminder = this.createReminder({
      spaceId,
      memberId,
      title: step?.title ?? input.title,
      remindAt: when.toISO()!,
      note: plan.minutes + " 分钟 · " + plan.title,
      sourceMemoryId: input.shared ? undefined : memory?.id,
      sourceProposalId,
      sourceStepId
    });
    plan.when = input.when;
    candidate.reminderId = reminder.id;
    candidate.status = "accepted";
    candidate.title = reminder.title;
    candidate.personal = !input.shared;
    candidate.linkedProposalId = sourceProposalId;
    if (sourceProposalId) plan.proposalId = sourceProposalId;
    if (sourceStepId) plan.stepId = sourceStepId;
    candidate.updatedAt = new Date().toISOString();
    this.afterMutation();
    return cloneTodayInspiration(candidate);
  }

  generateTodayInspirations(options: {
    planned?: import("../shared/partnerSpaceContracts.js").InspirationSeed[];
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
    const planned = options.planned ?? [];
    const other = seeds.filter(seed => !planned.some(plan => plan.title === seed.title));
    // 给不同来源留出空间，避免计划挤掉随机奇遇。
    const surprise = other.find(seed => seed.kindHint === "dlc");
    const batch = planned.length && surprise
      ? [...planned, ...other.filter(seed => seed !== surprise).slice(0, limit - planned.length - 1), surprise]
      : [...planned, ...other].slice(0, limit);
    const inspirations = batch.map((seed) => {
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
    const inspiration = this.requireOwnCandidateInspiration(
      options.spaceId,
      options.memberId,
      options.inspirationId
    );
    if (inspiration.plan) throw new PartnerSpaceError("INVALID_OPERATION", "请确认计划任务的时间与共享方式。");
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
    if (inspiration.plan) inspiration.plan.skipped = true;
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
        .filter((memory) => memory.spaceId === spaceId && memory.visibility === "shared" && memory.sheetId !== "plans")
        .sort(sortByCreatedAt)
        .map(cloneMemory),
      acceptedProposals: Array.from(this.proposals.values())
        .filter((proposal) => proposal.spaceId === spaceId && proposal.status !== "abandoned" && !proposal.sourceMemoryId && !proposal.stages?.length)
        .sort(sortByCreatedAt)
        .map(cloneProposal),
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

  createFootprintArea(options: { clientId?: string;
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
    this.requireMember(options.spaceId, options.memberId);
    const existing = options.clientId && this.footprintAreas.get(options.clientId);
    if (existing) {
      if (existing.spaceId !== options.spaceId || existing.creatorId !== options.memberId) {
        throw new PartnerSpaceError("INVALID_OPERATION", "此编号已被使用。");
      }
      return cloneFootprintArea(existing);
    }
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
      id: options.clientId ?? crypto.randomUUID(),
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
    let promotedCover: { id: string; visibility: V2MediaAsset["visibility"] } | undefined;
    if ("areaId" in destination) {
      area = this.requireFootprintArea(destination.areaId);
      if (area.spaceId !== spaceId || area.visibility !== "shared") {
        throw new PartnerSpaceError("FOOTPRINT_AREA_NOT_FOUND", "只能在当前空间的共享地点记到访。");
      }
    } else {
      const { place } = destination;
      const savedShared = Array.from(this.footprintAreas.values()).find((item) =>
        item.spaceId === spaceId && item.visibility === "shared" && item.placeId === place.placeId
      );
      const savedPrivate = savedShared
        ? undefined
        : Array.from(this.footprintAreas.values()).find((item) => {
            if (
              item.spaceId !== spaceId ||
              item.visibility !== "private" ||
              item.creatorId !== memberId ||
              item.placeId !== place.placeId
            ) {
              return false;
            }
            // 仅当旧私密足迹不含个人私密备注/关联内容时才自动合并升级为共享，防止泄漏私密信息。
            const trimmedNote = item.note.trim();
            const isBoilerplateNote = !trimmedNote || trimmedNote === "通过地图地点选择添加的足迹纪念。";
            return (
              isBoilerplateNote &&
              !item.visitNotes?.length &&
              !item.relatedMemoryCardId &&
              !item.relatedRecordId &&
              !item.relatedProposalId
            );
          });
      const saved = savedShared ?? savedPrivate;
      addedArea = !saved;
      if (!saved && destination.clientId && this.footprintAreas.has(destination.clientId)) {
        throw new PartnerSpaceError("INVALID_OPERATION", "此地点编号已被使用。");
      }
      area = saved ?? this.addFootprintArea({ ...place, clientId: destination.clientId, spaceId, memberId, visibility: "shared", source: "manual", radiusMeters: 120, confirmShared: true });
    }

    const previousAreaState = { visibility: area.visibility, note: area.note, source: area.source, updatedAt: area.updatedAt };
    if (area.visibility === "private") {
      area.visibility = "shared";
      area.note = "";
      if (area.coverMediaAssetId) {
        const cover = this.mediaAssets.get(area.coverMediaAssetId);
        if (cover && cover.parentType === "footprint" && cover.parentId === area.id && cover.visibility !== "shared") {
          promotedCover = { id: cover.id, visibility: cover.visibility };
          cover.visibility = "shared";
        }
      }
    }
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
      visit: { footprintAreaId: area.id, placeName: area.name, ...details, ...rateVisit({}, memberId, details.rating) },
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
      if (promotedCover) {
        const cover = this.mediaAssets.get(promotedCover.id);
        if (cover) cover.visibility = promotedCover.visibility;
      }
      previousPhotos.forEach((photo) => this.mediaAssets.set(photo.id, photo));
      throw error;
    }
    return cloneRecord(record);
  }

  updateFootprintVisit(options: V3UpdateFootprintVisit & {
    spaceId: string; memberId: string; recordId: string;
  }): { record: V2SharedRecord; removedPhotos: V2MediaAsset[] } {
    const { spaceId, memberId, recordId, content, mediaAssetIds, expectedRevision, ...details } = options;
    const before = this.requireFootprintVisit(spaceId, memberId, recordId);
    // 在空间事务内检查，云端并发重试时也必须与用户打开表单时的版本一致。
    if (expectedRevision !== (before.visit.revision ?? 0)) {
      throw new PartnerSpaceError("INVALID_OPERATION", "这次到访已更新，本次修改未保存。请先复制要保留的内容，再刷新并重新编辑。");
    }
    const ids = [...new Set(mediaAssetIds)];
    const retained = new Set(before.mediaAssetIds);
    const added = this.requireOwnVisitPhotos(spaceId, memberId, ids.filter((id) => !retained.has(id)));
    const upcoming = new Set(ids);
    const removedPhotos = this.recordAttachments(before).filter((photo) => !upcoming.has(photo.id));
    if (removedPhotos.some(photo => photo.ownerId !== memberId)) {
      throw new PartnerSpaceError("FORBIDDEN", "只能移除自己上传的到访照片。");
    }
    const beforeAdded = added.map((photo) => ({ ...photo }));
    const record: V2SharedRecord = {
      ...before,
      content,
      mediaAssetIds: ids,
      visit: { footprintAreaId: before.visit.footprintAreaId, placeName: before.visit.placeName, ...details, ...rateVisit(visitRatings(before.visit, before.authorId), memberId, details.rating), revision: expectedRevision + 1 }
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

  deleteRecord(options: { visitOnly?: boolean; spaceId: string; memberId: string; recordId: string }): V2MediaAsset[] {
    const { spaceId, memberId, recordId } = options;
    this.requireMember(spaceId, memberId);
    const record = options.visitOnly ? this.requireFootprintVisit(spaceId, memberId, recordId) : this.records.get(recordId);
    if (!record || record.spaceId !== spaceId) throw new PartnerSpaceError("FORBIDDEN", "无法访问这条记录。");
    if (record.authorId !== memberId) {
      throw new PartnerSpaceError("FORBIDDEN", "只有作者可以删除这条记录。");
    }
    const photos = this.recordAttachments(record);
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

  createReminder(options: { clientId?: string;
    spaceId: string;
    memberId: string;
    title: string;
    note?: string;
    remindAt: string;
    sourceMemoryId?: string;
    sourceProposalId?: string;
    sourceStepId?: string;
  }): V2ExplicitReminder {
    this.requireMember(options.spaceId, options.memberId);
    const existing = options.clientId && this.reminders.get(options.clientId);
    if (existing) {
      if (existing.spaceId !== options.spaceId || existing.ownerId !== options.memberId) {
        throw new PartnerSpaceError("INVALID_OPERATION", "此编号已被使用。");
      }
      return cloneReminder(existing);
    }
    if (options.sourceMemoryId) {
      const memory = this.requireMemory(options.sourceMemoryId);
      this.requireMemoryVisibleToMember(memory, options.spaceId, options.memberId);
    }
    if (options.sourceProposalId || options.sourceStepId) {
      if (!options.sourceProposalId || !options.sourceStepId) {
        throw new PartnerSpaceError("INVALID_OPERATION", "请选择副本中的具体步骤。");
      }
      const proposal = this.requireProposal(options.sourceProposalId);
      if (proposal.spaceId !== options.spaceId) {
        throw new PartnerSpaceError("PROPOSAL_NOT_FOUND", "提案不存在或不可访问。");
      }
      if (proposal.status !== "active" || !proposal.stages?.some(stage =>
        stage.steps.some(step => step.id === options.sourceStepId && !step.done)
      )) {
        throw new PartnerSpaceError("INVALID_OPERATION", "只能为待完成的步骤添加提醒。");
      }
    }

    const now = new Date().toISOString();
    const reminder: V2ExplicitReminder = {
      id: options.clientId ?? crypto.randomUUID(),
      spaceId: options.spaceId,
      ownerId: options.memberId,
      title: options.title,
      note: options.note?.trim() || "",
      remindAt: options.remindAt,
      ...(options.sourceMemoryId ? { sourceMemoryId: options.sourceMemoryId } : {}),
      ...(options.sourceProposalId ? { sourceProposalId: options.sourceProposalId } : {}),
      ...(options.sourceProposalId && options.sourceStepId ? { sourceStepId: options.sourceStepId } : {}),
      status: "active",
      createdAt: now,
      updatedAt: now
    };

    this.reminders.set(reminder.id, reminder);
    this.afterMutation();
    return cloneReminder(reminder);
  }

  private syncProposalReminders(proposal: V2GameProposal, now: string) {
    const pending = new Set(proposal.status === "active"
      ? proposal.stages?.flatMap(stage => stage.steps.filter(step => !step.done).map(step => step.id))
      : []);
    for (const reminder of this.reminders.values()) {
      if (reminder.sourceProposalId !== proposal.id || !reminder.sourceStepId || reminder.status !== "active") continue;
      if (!pending.has(reminder.sourceStepId)) {
        reminder.status = "dismissed";
        reminder.updatedAt = now;
      }
    }
  }

  updateReminder(options: { change: ReminderUpdate; spaceId: string; memberId: string; reminderId: string }): V2ExplicitReminder {
    this.requireMember(options.spaceId, options.memberId);
    const reminder = this.requireOwnReminder(options.spaceId, options.memberId, options.reminderId);
    const { change } = options;
    const now = new Date().toISOString();
    if (change.status === "active") {
      if (reminder.status !== "active") throw new PartnerSpaceError("INVALID_OPERATION","提醒已收起。");
      const fields = createReminderSchema.safeParse({ ...reminder, ...change });
      if (!fields.success) throw new PartnerSpaceError("INVALID_OPERATION",fields.error.issues[0].message);
      reminder.title = fields.data.title;
      reminder.note = fields.data.note ?? "";
      reminder.remindAt = fields.data.remindAt;
      reminder.updatedAt = now;
      this.afterMutation();
      return cloneReminder(reminder);
    }
    if (reminder.status === "dismissed") return cloneReminder(reminder);
    reminder.status = "dismissed";
    reminder.updatedAt = now;
    if (!change.onlyReminder && reminder.sourceProposalId && reminder.sourceStepId) {
      const proposal = this.proposals.get(reminder.sourceProposalId);
      if (proposal && proposal.spaceId === options.spaceId && proposal.status === "active" && proposal.stages) {
        for (const stage of proposal.stages) {
          const step = stage.steps.find((item) => item.id === reminder.sourceStepId);
          if (step && !step.done) {
            step.done = true;
            step.doneBy = options.memberId;
            step.doneAt = now;
            this.syncProposalReminders(proposal, now);
            break;
          }
        }
      }
    }
    this.afterMutation();
    return cloneReminder(reminder);
  }

  listRecords(spaceId: string, memberId: string) {
    this.requireMember(spaceId, memberId);
    return Array.from(this.records.values()).filter(record => record.spaceId === spaceId).map(cloneRecord);
  }

  listContent(spaceId: string, memberId: string): V2SpaceContent {
    this.requireMember(spaceId, memberId);
    const organizationJobs = Array.from(this.organizationJobs.values())
      .filter((job) => job.spaceId === spaceId && job.ownerId === memberId)
      .sort(sortByCreatedAt);
    const calendar = this.calendar(spaceId, memberId);
    const reminders = this.listActiveReminders(spaceId, memberId);
    if (calendar && reminders.length) {
      const partner = this.calendars.find((c) => c.spaceId === spaceId && c.memberId !== memberId)?.schedule;
      const active = new Map(reminders.map((r) => [r.id, r]));
      for (const item of this.todayInspirations.values()) {
        if (item.ownerId !== memberId || !item.plan || !item.reminderId || item.status !== "accepted") continue;
        const reminder = active.get(item.reminderId);
        if (reminder)
          reminder.adjustment = adjustment(item.plan, calendar.schedule, partner, calendar.weather ?? []);
      }
    }
    return {
      drafts: Array.from(this.drafts.values())
        .filter((draft) => draft.spaceId === spaceId && draft.authorId === memberId)
        .map(cloneDraft),
      records: this.listRecords(spaceId, memberId),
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
      schedule: calendar?.schedule,
      summaryPreference: this.getSummaryPreference(spaceId, memberId),
      proposals: Array.from(this.proposals.values())
        .filter((proposal) => proposal.spaceId === spaceId && proposal.status !== "abandoned")
        .map(cloneProposal),
      mediaAssets: Array.from(this.mediaAssets.values())
        .filter((asset) => this.isMediaVisible(asset, spaceId, memberId))
        .map((mediaAsset) => ({ ...mediaAsset })),
      sharedCardNotices: this.listVisibleSharedCardNotices(spaceId, memberId),
      reminders,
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

    if (!notice.dismissedBy.includes(options.memberId)) {
      notice.dismissedBy.push(options.memberId);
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
    this.calendars = [];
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
      calendars: structuredClone(this.calendars),
      summaryPreferences: Array.from(this.summaryPreferences.values()).map(cloneSummaryPreference),
      proposals: Array.from(this.proposals.values()).map(cloneProposal),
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
    this.suggestions = new Map(
      snapshot.suggestions.map((suggestion) => [suggestion.id, cloneSuggestion(suggestion)])
    );
    this.organizationJobs = new Map(snapshot.organizationJobs.map((job) => [job.id, cloneOrganizationJob(job)]));
    this.calendars = structuredClone(snapshot.calendars ?? []);
    this.summaryPreferences = new Map(
      (snapshot.summaryPreferences ?? []).map((preference) => [
        summaryPreferenceKey(preference.spaceId, preference.memberId),
        cloneSummaryPreference(preference)
      ])
    );
    this.proposals = new Map(
      snapshot.proposals.map((proposal) => [
        proposal.id,
        cloneProposal({ ...proposal, status: normalizeProposalStatus(proposal.status) })
      ])
    );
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
      throw new PartnerSpaceError("ACCOUNT_ALREADY_BOUND", "这个账号已经绑定了一个伴侣空间。");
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

  private isMediaVisible(asset: V2MediaAsset, spaceId: string, memberId: string) {
    if (asset.spaceId !== spaceId) return false;
    if (asset.parentType === "memory" && asset.parentId) {
      const memory = this.memories.get(asset.parentId);
      return !!memory && isMemoryVisibleToMember(memory, spaceId, memberId);
    }
    return asset.visibility === "shared" || asset.ownerId === memberId;
  }

  private checkMemoryJournal(options: {
    spaceId: string; memberId: string; visibility: V2MemoryVisibility; journal?: MemoryJournal;
  }, mediaIds: string[], previousAreaId?: string, visibilityChanged = false) {
    const journal = options.journal ? structuredClone(options.journal) : undefined;
    if (journal?.posterId && (!journal.work || !mediaIds.includes(journal.posterId))) {
      throw new PartnerSpaceError("INVALID_OPERATION", "封面必须是这张卡片的照片。");
    }
    if (journal?.areaId && (journal.areaId !== previousAreaId || visibilityChanged)) {
      const area = this.footprintAreas.get(journal.areaId);
      if (!area || area.spaceId !== options.spaceId || (area.visibility !== "shared" &&
          (options.visibility === "shared" || area.creatorId !== options.memberId))) {
        throw new PartnerSpaceError("FORBIDDEN", "这个足迹地点无法用于当前可见范围。");
      }
    }
    return journal;
  }

  private unlinkSharedMemory(memory: V2MemoryCard, deleting: boolean) {
    this.records.forEach((record) => {
      if (record.spaceId === memory.spaceId)
        record.memoryCardIds = record.memoryCardIds.filter((id) => id !== memory.id);
    });
    this.sharedCardNotices.forEach((notice, id) => {
      if (notice.memoryCardId === memory.id) this.sharedCardNotices.delete(id);
    });
    this.footprintAreas.forEach((area) => {
      if (
        area.relatedMemoryCardId === memory.id &&
        (deleting || area.visibility === "shared" || area.creatorId !== memory.ownerId)
      ) {
        delete area.relatedMemoryCardId;
      }
    });
    this.reminders.forEach((reminder) => {
      if (reminder.sourceMemoryId === memory.id && (deleting || reminder.ownerId !== memory.ownerId)) {
        delete reminder.sourceMemoryId;
      }
    });
    for (const [id, candidate] of this.todayInspirations) {
      if (candidate.plan?.memoryId !== memory.id) continue;
      if (candidate.status === "candidate") this.todayInspirations.delete(id);
      else delete candidate.plan.memoryId;
    }
    if (deleting) {
      this.proposals.forEach((proposal) => {
        if (proposal.sourceMemoryId === memory.id) delete proposal.sourceMemoryId;
      });
    }
  }

  private detachMemoryMedia(memory: V2MemoryCard): void {
    memory.mediaAssetIds.forEach((mediaAssetId) => {
      const mediaAsset = this.mediaAssets.get(mediaAssetId);
      if (!mediaAsset || mediaAsset.parentType !== "memory" || mediaAsset.parentId !== memory.id) return;
      mediaAsset.parentType = undefined;
      mediaAsset.parentId = undefined;
      mediaAsset.visibility = "private";
    });
  }

  private deleteSharedMemory(memory: V2MemoryCard): void {
    this.detachMemoryMedia(memory);
    this.unlinkSharedMemory(memory, true);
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
      .reverse()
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

  private requireFootprintVisit(spaceId: string, memberId: string, recordId: string) {
    this.requireMember(spaceId, memberId);
    const record = this.records.get(recordId);
    if (!record || record.spaceId !== spaceId || !record.visit) {
      throw new PartnerSpaceError("FOOTPRINT_VISIT_NOT_FOUND", "到访记录不存在或不可访问。");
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

  private recordAttachments(record: V2SharedRecord): V2MediaAsset[] {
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
    note: "按每周一次节奏轻回看，当前由你主动触发，不做红点或催办。"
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
    journal: memory.journal ? structuredClone(memory.journal) : undefined,
    reviews: memory.reviews ? structuredClone(memory.reviews) : undefined,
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
    ...(record.comments && { comments: record.comments.map(comment => ({ ...comment, unreadBy: comment.unreadBy?.slice() })) }),
    visit: record.visit ? { ...record.visit, ratings: { ...visitRatings(record.visit, record.authorId) }, tags: record.visit.tags ? [...record.visit.tags] : undefined } : undefined,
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

function cloneProposal(proposal: V2GameProposal): V2GameProposal {
  return {
    ...proposal,
    ...(proposal.stages
      ? {
          stages: proposal.stages.map((stage) => ({
            ...stage,
            steps: stage.steps.map((step) => ({ ...step }))
          }))
        }
      : {})
  };
}

function normalizeProposalStagesInput(
  stages: ProposalStageDraft[],
  previous: V2ProposalStage[] | undefined,
  memberId: string,
  now: string
): V2ProposalStage[] {
  const prevSteps = new Map<string, V2ProposalStep>();
  previous?.forEach((stage) => stage.steps.forEach((step) => prevSteps.set(step.id, step)));
  return stages.map((stage) => ({
    id: stage.id?.trim() || crypto.randomUUID(),
    title: stage.title.trim(),
    steps: stage.steps.map((step) => {
      const id = step.id?.trim() || crypto.randomUUID();
      const done = Boolean(step.done);
      const existing = prevSteps.get(id);
      if (!done) return { id, title: step.title.trim(), done: false };
      return {
        id,
        title: step.title.trim(),
        done: true,
        doneBy: existing?.done ? existing.doneBy ?? memberId : memberId,
        doneAt: existing?.done ? existing.doneAt ?? now : now
      };
    })
  }));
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
    plan: inspiration.plan && {...inspiration.plan},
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
