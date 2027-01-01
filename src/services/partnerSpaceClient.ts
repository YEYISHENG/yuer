import { photoPreview } from "./photoUpload";
import type { Schedule, TakePlan } from "../../shared/planner";
import { recordVersions, type RecordDelta, type RecordPage } from "../../shared/recordBrowsing";
import type { CatalogWork, MemoryJournal, MemoryReview, WorkKind } from "../../shared/memoryJournal";
import { apiFetch } from "./emailAuth";
import type { MemberSettings, ImportSummary, InspirationGenerationOptions, InspirationSeed, InspirationSharedContext, V2ProposalTerminalStatus } from "../../shared/partnerSpaceContracts";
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
  V2OrganizationSuggestion,
  V2PartnerSpace,
  V2ProposalKind,
  ProposalStageDraft,
  V2ProposalStage,
  V2ProposalStatus,
  V2ProposalStep,
  V2SharedCardNotice,
  V2SharedRecord,
  V2Session,
  V2SheetId,
  V2SpaceContent,
  V2SuggestionSource,
  V2SuggestionStatus,
  V2SummaryCadence,
  V2SummaryPreference,
  V2WeeklySummary,
  V3FootprintArea,
  V3FootprintAreaSource,
  V3FootprintAreaVisibility,
  V3FootprintCoordinateSystem,
  FootprintFavoritePlace,
  V3FootprintFavorite,
  V3FootprintLocationState,
  V3FootprintMode,
  V3FootprintModeState,
  V3TodayInspiration,
  V3TodayInspirationProviderState
} from "../../shared/partnerSpaceContracts";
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
  ProposalStageDraft,
  V2ProposalStage,
  V2ProposalStatus,
  V2ProposalStep,
  V2ReminderStatus,
  V2SharedCardNotice,
  V2SharedRecord,
  V2SheetId,
  V2SpaceContent,
  V2SuggestionSource,
  V2SuggestionStatus,
  V2SummaryCadence,
  V2SummaryPreference,
  V2WeeklyOrganizationSchedule,
  V2WeeklySummary,
  V3FootprintArea,
  V3FootprintFavorite,
  V3FootprintAreaSource,
  V3FootprintAreaVisibility,
  V3FootprintCoordinateSystem,
  V3FootprintLocationState,
  V3FootprintMode,
  V3FootprintModeState,
  V3TodayInspiration,
  V3TodayInspirationProviderState,
  V3TodayInspirationStatus
} from "../../shared/partnerSpaceContracts";

type CreateSpaceResponse = {
  space: V2PartnerSpace;
  currentMember: V2Member;
};

type AccountSessionResponse = {
  account: V2Account;
  session: V2Session;
  spaces: V2PartnerSpace[];
};

type CreateInvitationResponse = {
  invitation: V2Invitation;
};

type AcceptInvitationResponse = {
  space: V2PartnerSpace;
  member: V2Member;
  invitation: V2Invitation;
};

type GetSpaceResponse = {
  space: V2PartnerSpace;
};

type GetContentResponse = {
  content: V2SpaceContent;
};

type GetWeeklySummaryResponse = {
  summary: V2WeeklySummary;
};

type UpdateSummaryPreferenceResponse = {
  summaryPreference: V2SummaryPreference;
};

type CreateDraftResponse = {
  draft: V2Draft;
};

type CreateMediaAssetResponse = {
  mediaAsset: V2MediaAsset;
};

type CreateMemoryCardResponse = {
  memory: V2MemoryCard;
};

type UpdateMemoryCardResponse = {
  memory: V2MemoryCard;
};

type UpdateMemoryDeleteRequestResponse = {
  memory: V2MemoryCard | null;
  deleted: boolean;
};

type DismissSharedCardNoticeResponse = {
  notice: V2SharedCardNotice;
};

type CreateReminderResponse = {
  reminder: V2ExplicitReminder;
};

type UpdateReminderResponse = {
  reminder: V2ExplicitReminder;
  proposal?: V2GameProposal;
};

type PublishDraftResponse = {
  record: V2SharedRecord;
  memories: V2MemoryCard[];
};

type CreateSuggestionResponse = {
  suggestion: V2OrganizationSuggestion;
};

type RunWeeklyOrganizationJobResponse = {
  job: V2OrganizationJob;
  suggestions: V2OrganizationSuggestion[];
};

type UpdateSuggestionResponse = {
  suggestion: V2OrganizationSuggestion;
};

type ListSuggestionsResponse = {
  suggestions: V2OrganizationSuggestion[];
};

type SaveSuggestionResponse = {
  suggestion: V2OrganizationSuggestion;
  memory: V2MemoryCard;
};

export type RunTodayInspirationJobResponse = {
  inspirations: V3TodayInspiration[];
  provider: V3TodayInspirationProviderState;
  inputScope: {
    sharedRecords: number;
    sharedMemories: number;
    acceptedProposals: number;
    sharedFootprintAreas: number;
  };
};

export type AcceptTodayInspirationResponse = {
  inspiration: V3TodayInspiration;
  proposal: V2GameProposal;
  footprintArea?: V3FootprintArea;
};

type UpdateTodayInspirationResponse = {
  inspiration: V3TodayInspiration;
};

export type SaveTodayInspirationResponse = {
  inspiration: V3TodayInspiration;
  memory: V2MemoryCard;
};

export type SaveFootprintAreaAsMemoryResponse = {
  footprintArea: V3FootprintArea;
  memory: V2MemoryCard;
};

export type SaveFootprintAreaAsRecordResponse = {
  footprintArea: V3FootprintArea;
  record: V2SharedRecord;
  memories: V2MemoryCard[];
};

export type GenerateFootprintAreaInspirationResponse = {
  inspiration: V3TodayInspiration;
  existing: boolean;
};

type UpdateFootprintModeResponse = {
  footprintMode: V3FootprintModeState;
};

type UpdateFootprintLocationResponse = {
  footprintLocation: V3FootprintLocationState;
};

type CreateFootprintAreaResponse = {
  footprintArea: V3FootprintArea;
};

type UpdateFootprintAreaResponse = {
  footprintArea: V3FootprintArea;
};

type SaveFootprintFavoriteResponse = {
  footprintFavorite: V3FootprintFavorite;
};

type LightFootprintAreaResponse = {
  footprintArea: V3FootprintArea;
  record?: V2SharedRecord;
};

export type UpdateFootprintAreaDeleteRequestResponse = {
  footprintArea: V3FootprintArea | null;
  deleted: boolean;
};

type CreateProposalResponse = {
  proposal: V2GameProposal;
};

type UpdateProposalStatusResponse = {
  proposal: V2GameProposal;
};

export async function createPartnerSpace(options: {
  spaceName?: string;
  sessionToken: string;
}): Promise<CreateSpaceResponse> {
  return requestJson<CreateSpaceResponse>("/api/v2/spaces", {
    method: "POST",
    headers: authHeaders(options.sessionToken),
    body: JSON.stringify({
      spaceName: options.spaceName
    })
  });
}

export function deletePublished(spaceId: string, collection: "records" | "proposals", id: string, token?: string) {
  return requestJson<void>(`/api/v2/spaces/${spaceId}/${collection}/${encodeURIComponent(id)}`, {
    method: "DELETE", headers: authHeaders(token)
  });
}

export async function createV2Account(displayName: string): Promise<AccountSessionResponse> {
  return requestJson<AccountSessionResponse>("/api/v2/accounts", {
    method: "POST",
    body: JSON.stringify({ displayName })
  });
}

export async function getV2Session(sessionToken: string): Promise<AccountSessionResponse> {
  return requestJson<AccountSessionResponse>("/api/v2/session", {
    headers: authHeaders(sessionToken)
  });
}

export function getPresence(spaceId: string, token: string, signal?: AbortSignal) {
  return requestJson<{ space: V2PartnerSpace; footprintLocations: V2SpaceContent["footprintLocations"] }>(
    `/api/v2/spaces/${spaceId}/presence`, { headers: authHeaders(token), signal }
  );
}

export async function updateMemberSettings(spaceId: string, names: MemberSettings, token?: string) {
  const { space } = await requestJson<GetSpaceResponse>(`/api/v2/spaces/${spaceId}`, {
    method: "PATCH", headers: authHeaders(token), body: JSON.stringify(names)
  });
  return space;
}

export async function getPartnerSpace(spaceId: string, sessionToken?: string): Promise<V2PartnerSpace> {
  const response = await requestJson<GetSpaceResponse>(`/api/v2/spaces/${spaceId}`, {
    headers: authHeaders(sessionToken)
  });
  return response.space;
}

export async function createInvitation(spaceId: string, sessionToken?: string): Promise<V2Invitation> {
  const response = await requestJson<CreateInvitationResponse>("/api/v2/invitations", {
    method: "POST",
    headers: authHeaders(sessionToken),
    body: JSON.stringify({ spaceId })
  });
  return response.invitation;
}

export async function acceptInvitation(
  code: string,
  sessionToken: string
): Promise<AcceptInvitationResponse> {
  return requestJson<AcceptInvitationResponse>("/api/v2/invitations/accept", {
    method: "POST",
    headers: authHeaders(sessionToken),
    body: JSON.stringify({ code })
  });
}

// 仅重试读取。写入请求即使响应中断也可能已提交，不能自动重放。
export async function getSpaceContent(spaceId: string, sessionToken?: string, signal?: AbortSignal): Promise<V2SpaceContent> {
  for (const delay of [0, 500, 1500]) {
    if (delay) await new Promise(resolve => setTimeout(resolve, delay));
    signal?.throwIfAborted();
    const timeout = AbortSignal.timeout(15000);
    try {
      const result = await requestJson<GetContentResponse>(`/api/v2/spaces/${spaceId}/content`, {
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
        headers: authHeaders(sessionToken)
      });
      const data = result?.content;
      if (data && data.summaryPreference && data.footprintMode && data.weeklyOrganizationSchedule &&
        [data.records, data.drafts, data.memories, data.suggestions, data.organizationJobs, data.proposals,
          data.mediaAssets, data.sharedCardNotices, data.reminders, data.todayInspirations,
          data.footprintLocations, data.footprintAreas, data.footprintFavorites].every(Array.isArray)) {
        return data;
      }
    } catch (error) {
      signal?.throwIfAborted();
      if (error instanceof ApiResponseError && error.status < 500 && error.status !== 408) throw error;
      if (!(error instanceof ApiResponseError || error instanceof TypeError || timeout.aborted)) throw error;
    }
  }
  throw new Error("暂时无法读取空间，请稍后重试。");
}

export async function getV2WeeklySummary(spaceId: string, sessionToken?: string): Promise<V2WeeklySummary> {
  const response = await requestJson<GetWeeklySummaryResponse>(`/api/v2/spaces/${spaceId}/summary`, {
    headers: authHeaders(sessionToken)
  });
  return response.summary;
}

export async function updateV2SummaryPreference(
  spaceId: string,
  options: {
    cadence?: V2SummaryCadence;
    paused?: boolean;
  },
  sessionToken?: string
): Promise<V2SummaryPreference> {
  const response = await requestJson<UpdateSummaryPreferenceResponse>(`/api/v2/spaces/${spaceId}/summary-preference`, {
    method: "PATCH",
    headers: authHeaders(sessionToken),
    body: JSON.stringify(options)
  });
  return response.summaryPreference;
}

export async function createV2Reminder(
  spaceId: string,
  options: {
    clientId?: string;
    title: string;
    note?: string;
    remindAt: string;
    sourceMemoryId?: string;
    sourceProposalId?: string;
    sourceStepId?: string;
  },
  sessionToken?: string
): Promise<V2ExplicitReminder> {
  const response = await requestJson<CreateReminderResponse>(`/api/v2/spaces/${spaceId}/reminders`, {
    method: "POST",
    headers: authHeaders(sessionToken),
    body: JSON.stringify(options)
  });
  return response.reminder;
}

export async function updateV2Reminder(
  spaceId: string,
  reminderId: string,
  change: import("../../shared/reminder").ReminderUpdate,
  sessionToken?: string
): Promise<V2ExplicitReminder> {
  const response = await requestJson<UpdateReminderResponse>(`/api/v2/spaces/${spaceId}/reminders/${reminderId}`, {
    method: "PATCH",
    headers: authHeaders(sessionToken),
    body: JSON.stringify(change)
  });
  return response.reminder;
}

export async function exportMyV2Data(
  spaceId: string,
  sessionToken?: string
): Promise<V2MemberDataExport> {
  return requestJson<V2MemberDataExport>(`/api/v2/spaces/${spaceId}/export`, {
    headers: authHeaders(sessionToken)
  });
}

export async function createV2MediaAsset(
  spaceId: string,
  options: {
    kind: V2MediaKind;
    url: string;
    title?: string;
  },
  sessionToken?: string
): Promise<V2MediaAsset> {
  const response = await requestJson<CreateMediaAssetResponse>(`/api/v2/spaces/${spaceId}/media-assets`, {
    method: "POST",
    headers: authHeaders(sessionToken),
    body: JSON.stringify(options)
  });
  return response.mediaAsset;
}

export async function uploadSpacePhoto(spaceId: string, photo: File, token: string | undefined, title = photo.name, clientId?: string) {
  const preview = await photoPreview(photo);
  return uploadV2MediaAsset(spaceId, {
    kind: "image", filename: photo.name, mimeType: photo.type, title, clientId,
    dataBase64: await readFileAsBase64(photo),
    previewBase64: preview && (await readFileAsBase64(preview)).split(",")[1]
  }, token);
}

export async function uploadV2MediaAsset(
  spaceId: string,
  options: {
    clientId?: string;
    kind: Exclude<V2MediaKind, "link">;
    filename: string;
    mimeType: string;
    dataBase64: string;
    previewBase64?: string;
    title?: string;
  },
  sessionToken?: string
): Promise<V2MediaAsset> {
  const response = await requestJson<CreateMediaAssetResponse>(`/api/v2/spaces/${spaceId}/media-assets/upload`, {
    method: "POST",
    headers: authHeaders(sessionToken),
    body: JSON.stringify(options)
  });
  return response.mediaAsset;
}

export async function deleteV2MediaAsset(
  spaceId: string,
  mediaAssetId: string,
  sessionToken?: string
): Promise<void> {
  await requestJson<void>(`/api/v2/spaces/${spaceId}/media-assets/${mediaAssetId}`, {
    method: "DELETE",
    headers: authHeaders(sessionToken)
  });
}

export async function createV2Draft(
  spaceId: string,
  content: string,
  mediaAssetIds: string[] = [],
  sessionToken?: string,
  clientId?: string
): Promise<V2Draft> {
  const response = await requestJson<CreateDraftResponse>(`/api/v2/spaces/${spaceId}/drafts`, {
    method: "POST",
    headers: authHeaders(sessionToken),
    body: JSON.stringify({ content, mediaAssetIds, clientId })
  });
  return response.draft;
}

export async function updateV2Draft(
  spaceId: string,
  draftId: string,
  content: string,
  sessionToken?: string
): Promise<V2Draft> {
  const response = await requestJson<CreateDraftResponse>(`/api/v2/spaces/${spaceId}/drafts/${draftId}`, {
    method: "PATCH",
    headers: authHeaders(sessionToken),
    body: JSON.stringify({ content })
  });
  return response.draft;
}

export async function deleteV2Draft(
  spaceId: string,
  draftId: string,
  sessionToken?: string
): Promise<void> {
  await requestJson<void>(`/api/v2/spaces/${spaceId}/drafts/${draftId}`, {
    method: "DELETE",
    headers: authHeaders(sessionToken)
  });
}

export async function searchMemoryWorks(spaceId: string, token: string, kind: WorkKind, query: string, signal: AbortSignal) {
  return requestJson<{ works: CatalogWork[] }>(
    `/api/v2/spaces/${spaceId}/memories/work-search?${new URLSearchParams({ q: query, kind })}`,
    { headers: authHeaders(token), signal }
  );
}

export async function getMemoryWorkPoster(spaceId: string, token: string, url: string) {
  return requestJson<{ mimeType: string; dataBase64: string }>(
    `/api/v2/spaces/${spaceId}/memories/work-poster?${new URLSearchParams({ url })}`,
    { headers: authHeaders(token) }
  );
}

export async function createV2MemoryCard(
  spaceId: string,
  options: {
    clientId?: string;
    visibility: V2MemoryVisibility;
    title: string;
    content: string;
    tags?: string[];
    sheetId?: V2SheetId;
    journal?: MemoryJournal;
    review?: MemoryReview;
    sourceDraftId?: string;
    mediaAssetIds?: string[];
  },
  sessionToken?: string
): Promise<V2MemoryCard> {
  const response = await requestJson<CreateMemoryCardResponse>(`/api/v2/spaces/${spaceId}/memories`, {
    method: "POST",
    headers: authHeaders(sessionToken),
    body: JSON.stringify(options)
  });
  return response.memory;
}

export async function updateV2MemoryCard(
  spaceId: string,
  memoryId: string,
  options: {
    expectedUpdatedAt?: string;
    title?: string;
    content?: string;
    tags?: string[];
    visibility?: V2MemoryVisibility;
    mediaAssetIds?: string[];
    journal?: MemoryJournal | null;
    review?: MemoryReview | null;
    sheetId?: V2SheetId | null;
  },
  sessionToken?: string
): Promise<V2MemoryCard> {
  const response = await requestJson<UpdateMemoryCardResponse>(`/api/v2/spaces/${spaceId}/memories/${memoryId}`, {
    method: "PATCH",
    headers: authHeaders(sessionToken),
    body: JSON.stringify(options)
  });
  return response.memory;
}

export async function deleteV2PrivateMemoryCard(
  spaceId: string,
  memoryId: string,
  sessionToken?: string
): Promise<void> {
  await requestJson<void>(`/api/v2/spaces/${spaceId}/memories/${memoryId}`, {
    method: "DELETE",
    headers: authHeaders(sessionToken)
  });
}

export async function updateV2SharedMemoryDeleteRequest(
  spaceId: string,
  memoryId: string,
  action: "request" | "withdraw" | "approve",
  sessionToken?: string
): Promise<UpdateMemoryDeleteRequestResponse> {
  return requestJson<UpdateMemoryDeleteRequestResponse>(`/api/v2/spaces/${spaceId}/memories/${memoryId}/delete-request`, {
    method: "POST",
    headers: authHeaders(sessionToken),
    body: JSON.stringify({ action })
  });
}

export async function dismissV2SharedCardNotice(
  spaceId: string,
  noticeId: string,
  sessionToken?: string
): Promise<V2SharedCardNotice> {
  const response = await requestJson<DismissSharedCardNoticeResponse>(
    `/api/v2/spaces/${spaceId}/shared-card-notices/${noticeId}/dismiss`,
    {
      method: "POST",
      headers: authHeaders(sessionToken)
    }
  );
  return response.notice;
}

export async function postRecordComment(spaceId: string, recordId: string, content: string, sessionToken: string) {
  const { record } = await requestJson<{ record: V2SharedRecord }>(
    `/api/v2/spaces/${spaceId}/records/${encodeURIComponent(recordId)}/comments`,
    { method: "POST", headers: authHeaders(sessionToken), body: JSON.stringify({ content }) }
  );
  return record;
}

export async function publishV2Draft(
  spaceId: string,
  draftId: string,
  memoryCardIds: string[] = [],
  sessionToken?: string,
  clientId?: string
): Promise<PublishDraftResponse> {
  return requestJson<PublishDraftResponse>(`/api/v2/spaces/${spaceId}/records`, {
    method: "POST",
    headers: authHeaders(sessionToken),
    body: JSON.stringify({ draftId, memoryCardIds, clientId })
  });
}

export async function createV2Suggestion(
  spaceId: string,
  options: {
    source: V2SuggestionSource;
    title: string;
    content: string;
    tags?: string[];
    sheetId?: V2SheetId;
  },
  sessionToken?: string
): Promise<V2OrganizationSuggestion> {
  const response = await requestJson<CreateSuggestionResponse>(`/api/v2/spaces/${spaceId}/suggestions`, {
    method: "POST",
    headers: authHeaders(sessionToken),
    body: JSON.stringify(options)
  });
  return response.suggestion;
}

export async function runV2WeeklyOrganizationJob(
  spaceId: string,
  options: { authorizedPrivateMemoryIds?: string[]; useAi?: boolean; batchMode?: "normal" | "more" } = {},
  sessionToken?: string
): Promise<RunWeeklyOrganizationJobResponse> {
  return requestJson<RunWeeklyOrganizationJobResponse>(`/api/v2/spaces/${spaceId}/organization-jobs/weekly`, {
    method: "POST",
    headers: authHeaders(sessionToken),
    body: JSON.stringify({
      authorizedPrivateMemoryIds: options.authorizedPrivateMemoryIds ?? [],
      useAi: options.useAi ?? true,
      batchMode: options.batchMode ?? "normal"
    })
  });
}

export async function updateV2Suggestion(
  spaceId: string,
  suggestionId: string,
  options: {
    title?: string;
    content?: string;
    tags?: string[];
    sheetId?: V2SheetId | null;
  },
  sessionToken?: string
): Promise<V2OrganizationSuggestion> {
  const response = await requestJson<UpdateSuggestionResponse>(
    `/api/v2/spaces/${spaceId}/suggestions/${suggestionId}`,
    {
      method: "PATCH",
      headers: authHeaders(sessionToken),
      body: JSON.stringify(options)
    }
  );
  return response.suggestion;
}

export async function listV2Suggestions(
  spaceId: string,
  status: V2SuggestionStatus,
  sessionToken?: string
): Promise<V2OrganizationSuggestion[]> {
  const response = await requestJson<ListSuggestionsResponse>(
    `/api/v2/spaces/${spaceId}/suggestions?status=${encodeURIComponent(status)}`,
    {
      headers: authHeaders(sessionToken)
    }
  );
  return response.suggestions;
}

export async function ignoreV2Suggestion(
  spaceId: string,
  suggestionId: string,
  sessionToken?: string
): Promise<V2OrganizationSuggestion> {
  const response = await requestJson<UpdateSuggestionResponse>(
    `/api/v2/spaces/${spaceId}/suggestions/${suggestionId}/ignore`,
    {
      method: "POST",
      headers: authHeaders(sessionToken),
      body: JSON.stringify({})
    }
  );
  return response.suggestion;
}

export async function restoreV2Suggestion(
  spaceId: string,
  suggestionId: string,
  sessionToken?: string
): Promise<V2OrganizationSuggestion> {
  const response = await requestJson<UpdateSuggestionResponse>(
    `/api/v2/spaces/${spaceId}/suggestions/${suggestionId}/restore`,
    {
      method: "POST",
      headers: authHeaders(sessionToken)
    }
  );
  return response.suggestion;
}

export async function saveV2SuggestionAsMemory(
  spaceId: string,
  suggestionId: string,
  visibility: V2MemoryVisibility,
  sessionToken?: string
): Promise<SaveSuggestionResponse> {
  return requestJson<SaveSuggestionResponse>(`/api/v2/spaces/${spaceId}/suggestions/${suggestionId}/save`, {
    method: "POST",
    headers: authHeaders(sessionToken),
    body: JSON.stringify({ visibility })
  });
}

export async function generateV3TodayInspirations(
  spaceId: string,
  options: InspirationGenerationOptions & { providerMode?: "localRule" | "online" } = {},
  sessionToken?: string
): Promise<RunTodayInspirationJobResponse> {
  return requestJson<RunTodayInspirationJobResponse>(`/api/v2/spaces/${spaceId}/today-inspirations/generate`, {
    method: "POST",
    headers: authHeaders(sessionToken),
    body: JSON.stringify({ batchMode: "normal", ...options })
  });
}

export function generateLocalTodayInspirations(options: InspirationGenerationOptions, context: InspirationSharedContext) {
  return requestJson<{ seeds: InspirationSeed[]; provider: V3TodayInspirationProviderState }>("/api/today-inspirations/generate", {
    method: "POST",
    body: JSON.stringify({ ...options, context })
  });
}

export function clearInspirationLocation(spaceId: string, sessionToken?: string) {
  return requestJson<null>(`/api/v2/spaces/${spaceId}/today-inspirations/location`, {
    method: "DELETE",
    headers: authHeaders(sessionToken)
  });
}

export async function acceptV3TodayInspiration(
  spaceId: string,
  inspirationId: string,
  options: {
    kind: V2ProposalKind;
    title: string;
    note?: string;
    footprintPlan?: {
      name: string;
      note?: string;
      center: {
        lat: number;
        lng: number;
        coordinateSystem?: V3FootprintCoordinateSystem;
      };
      radiusMeters?: number;
      confirmShared: true;
    };
  },
  sessionToken?: string
): Promise<AcceptTodayInspirationResponse> {
  return requestJson<AcceptTodayInspirationResponse>(
    `/api/v2/spaces/${spaceId}/today-inspirations/${inspirationId}/accept`,
    {
      method: "POST",
      headers: authHeaders(sessionToken),
      body: JSON.stringify(options)
    }
  );
}

export async function dismissV3TodayInspiration(
  spaceId: string,
  inspirationId: string,
  sessionToken?: string
): Promise<V3TodayInspiration> {
  const response = await requestJson<UpdateTodayInspirationResponse>(
    `/api/v2/spaces/${spaceId}/today-inspirations/${inspirationId}/dismiss`,
    {
      method: "POST",
      headers: authHeaders(sessionToken),
      body: JSON.stringify({})
    }
  );
  return response.inspiration;
}

export async function saveV3TodayInspirationAsMemory(
  spaceId: string,
  inspirationId: string,
  options: {
    visibility: V2MemoryVisibility;
    title: string;
    content: string;
    tags?: string[];
    sheetId?: V2SheetId;
    confirmShared?: boolean;
  },
  sessionToken?: string
): Promise<SaveTodayInspirationResponse> {
  return requestJson<SaveTodayInspirationResponse>(
    `/api/v2/spaces/${spaceId}/today-inspirations/${inspirationId}/save`,
    {
      method: "POST",
      headers: authHeaders(sessionToken),
      body: JSON.stringify({
        visibility: options.visibility,
        title: options.title,
        content: options.content,
        tags: options.tags ?? ["今日灵感"],
        sheetId: options.sheetId,
        confirmShared: options.confirmShared
      })
    }
  );
}

export async function updateV3FootprintMode(
  spaceId: string,
  options: {
    mode: V3FootprintMode;
    note?: string;
    confirmRealtime?: boolean;
  },
  sessionToken?: string
): Promise<V3FootprintModeState> {
  const response = await requestJson<UpdateFootprintModeResponse>(`/api/v2/spaces/${spaceId}/footprint-mode`, {
    method: "PATCH",
    headers: authHeaders(sessionToken),
    body: JSON.stringify(options)
  });
  return response.footprintMode;
}

export async function updateV3FootprintLocation(
  spaceId: string,
  location: {
    lat: number;
    lng: number;
    accuracyMeters: number;
    coordinateSystem: V3FootprintCoordinateSystem;
  },
  sessionToken?: string
): Promise<V3FootprintLocationState> {
  const response = await requestJson<UpdateFootprintLocationResponse>(`/api/v2/spaces/${spaceId}/footprint-location`, {
    method: "PATCH",
    headers: authHeaders(sessionToken),
    body: JSON.stringify(location)
  });
  return response.footprintLocation;
}

export async function updateV3FootprintAreaVisitNote(
  spaceId: string,
  areaId: string,
  content: string,
  sessionToken?: string
): Promise<V3FootprintArea> {
  const response = await requestJson<UpdateFootprintAreaResponse>(
    `/api/v2/spaces/${spaceId}/footprint-areas/${areaId}/visit-note`,
    {
      method: "PATCH",
      headers: authHeaders(sessionToken),
      body: JSON.stringify({ content })
    }
  );
  return response.footprintArea;
}

export async function updateV3FootprintAreaCover(
  spaceId: string,
  areaId: string,
  options: { mediaAssetId: string | null; confirmShared?: boolean },
  sessionToken?: string
): Promise<V3FootprintArea> {
  const response = await requestJson<UpdateFootprintAreaResponse>(
    `/api/v2/spaces/${spaceId}/footprint-areas/${areaId}/cover`,
    {
      method: "PATCH",
      headers: authHeaders(sessionToken),
      body: JSON.stringify(options)
    }
  );
  return response.footprintArea;
}

export async function createV3FootprintArea(
  spaceId: string,
  options: {
    clientId?: string;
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
    center: { lat: number; lng: number; coordinateSystem?: V3FootprintCoordinateSystem };
    radiusMeters?: number;
    source?: V3FootprintAreaSource;
    relatedRecordId?: string;
    relatedMemoryCardId?: string;
    relatedProposalId?: string;
    confirmShared?: boolean;
  },
  sessionToken?: string
): Promise<V3FootprintArea> {
  const response = await requestJson<CreateFootprintAreaResponse>(`/api/v2/spaces/${spaceId}/footprint-areas`, {
    method: "POST",
    headers: authHeaders(sessionToken),
    body: JSON.stringify({
      clientId: options.clientId,
      visibility: options.visibility,
      name: options.name,
      placeId: options.placeId,
      address: options.address,
      city: options.city,
      note: options.note,
      description: options.description,
      category: options.category,
      phoneNumber: options.phoneNumber,
      detailUrl: options.detailUrl,
      representativeImageUrl: options.representativeImageUrl,
      center: options.center,
      radiusMeters: options.radiusMeters ?? 300,
      source: options.source ?? "manual",
      relatedRecordId: options.relatedRecordId,
      relatedMemoryCardId: options.relatedMemoryCardId,
      relatedProposalId: options.relatedProposalId,
      confirmShared: options.confirmShared ?? false
    })
  });
  return response.footprintArea;
}

export async function saveV3FootprintFavorite(
  spaceId: string,
  place: FootprintFavoritePlace,
  sessionToken?: string
): Promise<V3FootprintFavorite> {
  const response = await requestJson<SaveFootprintFavoriteResponse>(`/api/v2/spaces/${spaceId}/footprint-favorites`, {
    method: "POST",
    headers: authHeaders(sessionToken),
    body: JSON.stringify(place)
  });
  return response.footprintFavorite;
}

export async function removeV3FootprintFavorite(
  spaceId: string,
  favoriteId: string,
  sessionToken?: string
): Promise<void> {
  await requestJson<void>(`/api/v2/spaces/${spaceId}/footprint-favorites/${favoriteId}`, {
    method: "DELETE",
    headers: authHeaders(sessionToken)
  });
}


export async function shareV3PrivateFootprintArea(
  spaceId: string,
  areaId: string,
  sessionToken?: string
): Promise<V3FootprintArea> {
  const response = await requestJson<CreateFootprintAreaResponse>(
    `/api/v2/spaces/${spaceId}/footprint-areas/${areaId}/share`,
    {
      method: "POST",
      headers: authHeaders(sessionToken),
      body: JSON.stringify({ confirmShared: true })
    }
  );
  return response.footprintArea;
}

export async function lightV3PlannedFootprintArea(
  spaceId: string,
  areaId: string,
  options: {
    note?: string;
    confirmLight: true;
  },
  sessionToken?: string
): Promise<V3FootprintArea> {
  const response = await requestJson<LightFootprintAreaResponse>(
    `/api/v2/spaces/${spaceId}/footprint-areas/${areaId}/light`,
    {
      method: "POST",
      headers: authHeaders(sessionToken),
      body: JSON.stringify({
        note: options.note,
        confirmLight: options.confirmLight
      })
    }
  );
  return response.footprintArea;
}

export async function saveV3FootprintAreaAsMemory(
  spaceId: string,
  areaId: string,
  options: {
    visibility: V2MemoryVisibility;
    title: string;
    content: string;
    tags?: string[];
    sheetId?: V2SheetId;
    confirmShared?: boolean;
  },
  sessionToken?: string
): Promise<SaveFootprintAreaAsMemoryResponse> {
  return requestJson<SaveFootprintAreaAsMemoryResponse>(
    `/api/v2/spaces/${spaceId}/footprint-areas/${areaId}/save-memory`,
    {
      method: "POST",
      headers: authHeaders(sessionToken),
      body: JSON.stringify({
        visibility: options.visibility,
        title: options.title,
        content: options.content,
        tags: options.tags ?? ["足迹"],
        sheetId: options.sheetId,
        confirmShared: options.confirmShared
      })
    }
  );
}

export async function recordV3FootprintVisit(
  spaceId: string,
  options: import("../../shared/partnerSpaceContracts").V3CreateFootprintVisit,
  sessionToken?: string
): Promise<V2SharedRecord> {
  const result = await requestJson<{ record: V2SharedRecord }>(`/api/v2/spaces/${spaceId}/footprint-visits`, {
    method: "POST",
    headers: authHeaders(sessionToken),
    body: JSON.stringify(options)
  });
  return result.record;
}

export async function updateV3FootprintVisit(
  spaceId: string, recordId: string,
  visit: import("../../shared/partnerSpaceContracts").V3UpdateFootprintVisit, sessionToken: string
): Promise<V2SharedRecord> {
  const result = await requestJson<{ record: V2SharedRecord }>(`/api/v2/spaces/${spaceId}/footprint-visits/${encodeURIComponent(recordId)}`, {
    method: "PATCH",
    headers: authHeaders(sessionToken),
    body: JSON.stringify(visit)
  });
  return result.record;
}

export async function deleteV3FootprintVisit(spaceId: string, recordId: string, sessionToken: string): Promise<void> {
  await requestJson<void>(`/api/v2/spaces/${spaceId}/footprint-visits/${encodeURIComponent(recordId)}`, {
    method: "DELETE",
    headers: authHeaders(sessionToken)
  });
}

export async function saveV3FootprintAreaAsSharedRecord(
  spaceId: string,
  areaId: string,
  options: {
    content: string;
    confirmShared: true;
  },
  sessionToken?: string
): Promise<SaveFootprintAreaAsRecordResponse> {
  return requestJson<SaveFootprintAreaAsRecordResponse>(
    `/api/v2/spaces/${spaceId}/footprint-areas/${areaId}/save-record`,
    {
      method: "POST",
      headers: authHeaders(sessionToken),
      body: JSON.stringify({
        content: options.content,
        confirmShared: options.confirmShared
      })
    }
  );
}

export async function generateV3FootprintAreaInspiration(
  spaceId: string,
  areaId: string,
  sessionToken?: string
): Promise<GenerateFootprintAreaInspirationResponse> {
  return requestJson<GenerateFootprintAreaInspirationResponse>(
    `/api/v2/spaces/${spaceId}/footprint-areas/${areaId}/generate-inspiration`,
    {
      method: "POST",
      headers: authHeaders(sessionToken),
      body: JSON.stringify({})
    }
  );
}

export async function deleteV3PrivateFootprintArea(
  spaceId: string,
  areaId: string,
  sessionToken?: string
): Promise<void> {
  await requestJson<void>(`/api/v2/spaces/${spaceId}/footprint-areas/${areaId}`, {
    method: "DELETE",
    headers: authHeaders(sessionToken)
  });
}

export async function updateV3SharedFootprintAreaDeleteRequest(
  spaceId: string,
  areaId: string,
  action: "request" | "withdraw" | "approve",
  sessionToken?: string
): Promise<UpdateFootprintAreaDeleteRequestResponse> {
  return requestJson<UpdateFootprintAreaDeleteRequestResponse>(
    `/api/v2/spaces/${spaceId}/footprint-areas/${areaId}/delete-request`,
    {
      method: "POST",
      headers: authHeaders(sessionToken),
      body: JSON.stringify({ action })
    }
  );
}

export type ProposalBreakdownStage = {
  title: string;
  steps: string[];
};

export async function createV2Proposal(
  spaceId: string,
  options: {
    clientId?: string;
    kind: V2ProposalKind;
    title: string;
    note?: string;
    sourceMemoryId?: string;
    stages?: ProposalStageDraft[];
  },
  sessionToken?: string
): Promise<V2GameProposal> {
  const response = await requestJson<CreateProposalResponse>(`/api/v2/spaces/${spaceId}/proposals`, {
    method: "POST",
    headers: authHeaders(sessionToken),
    body: JSON.stringify(options)
  });
  return response.proposal;
}

export async function updateV2ProposalStages(
  spaceId: string,
  proposalId: string,
  stages: ProposalStageDraft[],
  sessionToken?: string,
  expectedStages?: ProposalStageDraft[]
): Promise<V2GameProposal> {
  const response = await requestJson<UpdateProposalStatusResponse>(
    `/api/v2/spaces/${spaceId}/proposals/${proposalId}/stages`,
    {
      method: "PATCH",
      headers: authHeaders(sessionToken),
      body: JSON.stringify({ stages, expectedStages })
    }
  );
  return response.proposal;
}

export async function breakdownV2Proposal(
  spaceId: string,
  proposalId: string,
  sessionToken?: string
): Promise<ProposalBreakdownStage[]> {
  const response = await requestJson<{ stages: ProposalBreakdownStage[] }>(
    `/api/v2/spaces/${spaceId}/proposals/${proposalId}/breakdown`,
    {
      method: "POST",
      headers: authHeaders(sessionToken),
      body: JSON.stringify({})
    }
  );
  return response.stages;
}

export async function updateV2ProposalStatus(
  spaceId: string,
  proposalId: string,
  status: V2ProposalTerminalStatus,
  sessionToken?: string
): Promise<V2GameProposal> {
  const response = await requestJson<UpdateProposalStatusResponse>(
    `/api/v2/spaces/${spaceId}/proposals/${proposalId}/status`,
    {
      method: "POST",
      headers: authHeaders(sessionToken),
      body: JSON.stringify({ status })
    }
  );
  return response.proposal;
}

function authHeaders(sessionToken?: string): Record<string, string> {
  return sessionToken
    ? {
        Authorization: `Bearer ${sessionToken}`
      }
    : {};
}

export class ApiResponseError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

async function requestJson<T>(url: string, init: RequestInit = {}): Promise<T> {
  const response = await apiFetch(url, {
    ...init,
    headers: {
      "content-type": "application/json",
      ...(init.headers ?? {})
    }
  });
  const payload = (await response.json().catch(() => null)) as { message?: string } | null;

  if (!response.ok) {
    throw new ApiResponseError(response.status, payload?.message ?? `请求失败：HTTP ${response.status}`);
  }

  return payload as T;
}

export function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("读取文件失败。"));
      }
    });
    reader.addEventListener("error", () => reject(new Error("读取文件失败。")));
    reader.readAsDataURL(file);
  });
}

export async function importPersonalData(spaceId: string, token: string, exported: unknown, photos: Map<string, File>, preview?: ImportSummary) {
  const uploads: Record<string, string> = {};
  let result: ImportSummary | undefined;
  try {
    for (const id of preview?.photoIds ?? []) {
      const photo = photos.get(id);
      if (!photo) throw new Error("备份缺少照片。");
      const asset = await uploadV2MediaAsset(spaceId, {
        kind: "image", filename: photo.name, mimeType: photo.type, dataBase64: await readFileAsBase64(photo)
      }, token);
      uploads[id] = asset.id;
    }
    result = await requestJson<ImportSummary>(`/api/v2/spaces/${spaceId}/import`, {
      method: "POST", headers: authHeaders(token),
      body: JSON.stringify({ exported, photoIds: [...photos.keys()], uploads, previewId: preview?.previewId, confirm: Boolean(preview) })
    });
    return result;
  } finally {
    // 并发写入可能让部分预览项变成重复项。删除接口只允许清理尚未关联的本人素材。
    const attached = new Set(result?.photoIds);
    await Promise.allSettled(Object.entries(uploads).filter(([id]) => !attached.has(id))
      .map(([, asset]) => deleteV2MediaAsset(spaceId, asset, token)));
  }
}

export function markCommentsRead(spaceId: string, recordId: string, ids: string[], token: string) {
  return requestJson<{ ok: true }>(`/api/v2/spaces/${spaceId}/records/${encodeURIComponent(recordId)}/read`, {
    method: "POST", headers: authHeaders(token), body: JSON.stringify({ ids })
  });
}

export async function syncRecords(spaceId: string, token: string, records: V2SharedRecord[], signal: AbortSignal) {
  return requestJson<RecordDelta>(`/api/v2/spaces/${spaceId}/records/sync`, {
    method: "POST", headers: authHeaders(token), signal, body: JSON.stringify({ versions: await recordVersions(records) })
  });
}

export function searchRecords(spaceId: string, token: string, query: string, cursor: RecordPage["next"], signal: AbortSignal) {
  return requestJson<RecordPage>(`/api/v2/spaces/${spaceId}/records/page`, {
    method: "POST", headers: authHeaders(token), signal, body: JSON.stringify({ query, cursor })
  });
}

export function saveSchedule(spaceId: string, token: string, schedule: Schedule) {
  return requestJson<Schedule>(`/api/v2/spaces/${spaceId}/schedule`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify(schedule)
  });
}

export function takePlan(spaceId: string, token: string, id: string, input: TakePlan) {
  return requestJson<V3TodayInspiration>(`/api/v2/spaces/${spaceId}/today-inspirations/${id}/plan`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify(input)
  });
}
