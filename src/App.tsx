import { Suspense, lazy, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { GlassActivePill, useGlidingPill } from "./ui/GlassPillBar";
import { resolveFootprintMapCenter, type FootprintMapCenter } from "./services/footprintMapProvider";
import {
  actorLabels,
  filterVisibleTags,
  proposalLabels,
  statusLabels,
  trimText,
  type AiQuestionContextSummary,
  type ApiHealth,
  type V2ContentStatus,
  type V2SuggestionAction,
  type V3ServerInspirationNotice,
} from "./features/shared/presentation";
import {
  type Actor,
  type CandidateMemory,
  type Draft,
  type FootprintArea,
  type GameProposal,
  type MemoryCard,
  type MemoryVisibility,
  type ProposalKind,
  type ProposalStatus,
  type RecordComment,
  type SharedRecord,
  type SheetId,
  type SpaceData,
  type SuggestionSource,
  type TodayInspiration,
} from "./domain";
import {
  acceptInvitation,
  acceptV3TodayInspiration,
  clearInspirationLocation,
  createInvitation,
  createPartnerSpace,
  createV2Account,
  createV2MemoryCard,
  createV2Proposal,
  createV2Reminder,
  createV2Suggestion,
  createV3FootprintArea,
  deleteV2Draft,
  deleteV2MediaAsset,
  deleteV2PrivateMemoryCard,
  deleteV3FootprintVisit,
  deleteV3PrivateFootprintArea,
  dismissV2Reminder,
  dismissV2SharedCardNotice,
  dismissV3TodayInspiration,
  exportMyV2Data,
  generateLocalTodayInspirations,
  generateV3FootprintAreaInspiration,
  generateV3TodayInspirations,
  getPartnerSpace,
  getPresence,
  getSpaceContent,
  getV2Session,
  getV2WeeklySummary,
  ignoreV2Suggestion,
  lightV3PlannedFootprintArea,
  listV2Suggestions,
  postRecordComment,
  publishV2Draft,
  readFileAsBase64,
  recordV3FootprintVisit,
  removeV3FootprintFavorite,
  restoreV2Suggestion,
  runV2WeeklyOrganizationJob,
  saveV2SuggestionAsMemory,
  saveV3FootprintAreaAsMemory,
  saveV3FootprintFavorite,
  saveV3TodayInspirationAsMemory,
  shareV3PrivateFootprintArea,
  type V2Draft,
  type V2GameProposal,
  type V2Invitation,
  type V2MediaAsset,
  type V2Member,
  type V2MemoryCard,
  type V2MemoryVisibility,
  type V2OrganizationSuggestion,
  type V2PartnerSpace,
  type V2ProposalKind,
  type V2SharedRecord,
  type V2SheetId,
  type V2SpaceContent,
  type V2SummaryCadence,
  type V2WeeklySummary,
  type V3FootprintArea,
  type V3TodayInspiration,
  updateMemberSettings,
  updateV2Draft,
  updateV2MemoryCard,
  updateV2ProposalStatus,
  updateV2SharedMemoryDeleteRequest,
  updateV2Suggestion,
  updateV2SummaryPreference,
  updateV3FootprintAreaCover,
  updateV3FootprintAreaVisitNote,
  updateV3FootprintVisit,
  updateV3SharedFootprintAreaDeleteRequest,
  uploadV2MediaAsset,
} from "./services/partnerSpaceClient";
import {
  askAi,
  organizeMemory,
  type AiAnswer,
  type AiAnswerSuggestion,
  type AiQuestionContextItem,
} from "./services/aiClient";
import {
  createDraft,
  createFootprintArea,
  createManualMemoryCard,
  createMemoryCard,
  createMemoryCardFromInspiration,
  createMemoryCardFromSuggestion,
  createProposal,
  createSuggestion,
  createTodayInspiration,
  loadSpaceData,
  publishDraft,
  saveLocalFootprintFavorite,
  saveSpaceData,
} from "./services/localRepository";
import {
  type FootprintCatVariant,
  type FootprintFavoritePlace,
  type FootprintWishlistPriority,
  type InspirationGenerationOptions,
  type InspirationSeed,
  type InspirationSharedContext,
  type MemberSettings,
  type V2ProposalTerminalStatus,
  type V3FootprintVisitDestination,
} from "../shared/partnerSpaceContracts";
import { PartnerSpaceSettings, type PartnerSpaceStatus } from "./components/PartnerSpaceSettings";
import { generateWeeklySummary } from "./services/weeklySummary";
import { useSpaceComposer } from "./services/useSpaceComposer";
import { useOnboardingExamples } from "./services/useOnboardingExamples";
import { useFootprintSharing } from "./services/useFootprintSharing";
import { FeedSection, RecordDetailView, type FeedItem } from "./features/records/RecordFeed";
import { describeSharedRecord, describeSharedRecordForInspiration } from "../shared/footprintVisit";
import { apiFetch, emailAuth } from "./services/emailAuth";
import {
  buildAcceptV3TodayInspirationOptions,
  buildSaveV3TodayInspirationMemoryOptions,
  createV3ServerInspirationDraft,
  describePlannedFootprint,
} from "./services/v3JourneyFlow";
import { type FootprintVisitDraft } from "./components/footprint/FootprintVisits";
import {
  deleteLocalFootprintCover,
  saveLocalFootprintCover,
  saveLocalFootprintPhotos,
} from "./services/localFootprintMedia";
import { type FootprintPlace } from "./services/baiduMapSdk";
import { type ServerFootprintDeleteAction } from "./components/footprint/AreaCard";
import { assembleInspirationBatch, buildTodayInspirationSeeds } from "../shared/todayInspirationRules";
import {
  Archive,
  ArrowLeft,
  Bot,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ClipboardList,
  Download,
  MapPin,
  PenLine,
  Plus,
  Save,
  Settings,
  Swords,
  Trash2,
  X,
} from "lucide-react";
import { SheetCategoryPicker, sheetLabels } from "./components/SheetCategoryPicker";
import { ProposalCard, ProposalEmptyCard, V2MainProposalCard } from "./features/ideas/ProposalCards";
import { OnboardingExample } from "./components/OnboardingExample";
import { AppModal } from "./components/AppModal";
import { MapServiceProvider } from "./components/MapService";
import { MediaSessionContext } from "./services/mediaAssetUrl";
import { HomeV2ReminderPanel, HomeV2WeeklySummary, RecordWeekChart, SummaryBlock } from "./features/records/WeeklyReview";
import { DraftBox } from "./features/ideas/DraftBox";
import { ServerInspirationPreview, TodayInspirationPanel } from "./features/ideas/InspirationPanel";
import { MemorySection } from "./features/memories/MemorySection";
import { SheetBoard } from "./features/memories/SheetBoard";
import { FootprintView } from "./features/footprints/FootprintView";


const AiServices = lazy(() => import("./components/AiServices"));

const PersonalImport = lazy(() => import("./components/PersonalImport"));

const SettingsDataTools = lazy(() => import("./components/SettingsDataTools"));

const configuredFootprintMapCenter = resolveFootprintMapCenter({
  lat: import.meta.env.VITE_FOOTPRINT_MAP_CENTER_LAT,
  lng: import.meta.env.VITE_FOOTPRINT_MAP_CENTER_LNG,
  zoom: import.meta.env.VITE_FOOTPRINT_MAP_ZOOM
});

const V2_MEDIA_UPLOAD_MAX_BYTES = 2 * 1024 * 1024;

const defaultV3ServerInspirationNotice: V3ServerInspirationNotice = {
  state: "idle",
  message: "今日灵感还没有生成；它们只会进入候选列表。",
  detail: "缺少真实 AI、地图或活动线索时，会用内置建议准备少量候选，不会自动创建正式提案或记忆。"
};

type ViewMode = "records" | "drafts" | "memories" | "footprints" | "settings";

const viewModes: ReadonlyArray<ViewMode> = ["records", "drafts", "memories", "footprints", "settings"];

function readViewModeFromHash(fallback: ViewMode): ViewMode {
  if (typeof window === "undefined") return fallback;
  const raw = window.location.hash.replace(/^#\/?/, "");
  return (viewModes as readonly string[]).includes(raw) ? (raw as ViewMode) : fallback;
}

type IdeasMode = "feed" | "compose";

type MainProposalDetail =
  | { source: "local"; proposal: GameProposal }
  | { source: "v2"; proposal: V2GameProposal };

type SuggestionSeed = {
  owner: Actor;
  source: SuggestionSource;
  title: string;
  content: string;
  tags: string[];
  sheetId?: SheetId;
};

type V2SummaryStatus = "idle" | "generating";

const V2_SESSION_STORAGE_KEY = "shared-memory-space:v2-session";

const RECORD_COMMENTS_STORAGE_KEY = "shared-memory-space:record-comments";

type V2StoredSession = { spaceId: string; token: string; inviteCode?: string };

function readStoredV2Session(): V2StoredSession | null {
  try {
    const raw = window.localStorage.getItem(V2_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const stored = JSON.parse(raw) as Partial<V2StoredSession> & {
      currentMemberId?: string;
      sessionTokensByMemberId?: Record<string, string>;
    };
    const token = stored.token ?? (stored.currentMemberId && stored.sessionTokensByMemberId?.[stored.currentMemberId]);
    if (typeof stored.spaceId !== "string" || typeof token !== "string" || !token) return null;
    return { spaceId: stored.spaceId, token, inviteCode: typeof stored.inviteCode === "string" ? stored.inviteCode : undefined };
  } catch {
    return null;
  }
}

function writeStoredV2Session(session: V2StoredSession) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(V2_SESSION_STORAGE_KEY, JSON.stringify(session));
}

function clearStoredV2Session() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(V2_SESSION_STORAGE_KEY);
}

function formatBytes(bytes: number) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "未知大小";
  if (bytes >= 1024 * 1024) return `${Math.round((bytes / 1024 / 1024) * 10) / 10}MB`;
  if (bytes >= 1024) return `${Math.ceil(bytes / 1024)}KB`;
  return `${bytes}B`;
}

function loadRecordComments(key: string): RecordComment[] {
  const raw = window.localStorage.getItem(key);
  if (!raw) return [];

  try {
    const parsed = JSON.parse(raw) as Partial<RecordComment>[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((comment): comment is RecordComment => Boolean(comment.id && comment.recordId && comment.content))
      .map((comment) => ({
        id: comment.id,
        recordId: comment.recordId,
        authorId: comment.authorId ?? "unknown",
        authorLabel: comment.authorLabel ?? "成员",
        content: comment.content,
        createdAt: comment.createdAt ?? new Date().toISOString()
      }));
  } catch {
    return [];
  }
}

function saveRecordComments(key: string, comments: RecordComment[]) {
  window.localStorage.setItem(key, JSON.stringify(comments));
}

function getCandidateFingerprint(candidate: CandidateMemory) {
  return `${candidate.title.trim().toLowerCase()}::${candidate.content.trim().toLowerCase()}`;
}

function dedupeCandidates(candidates: CandidateMemory[]) {
  const seen = new Set<string>();
  return candidates.filter((candidate) => {
    const fingerprint = getCandidateFingerprint(candidate);
    if (seen.has(fingerprint)) return false;
    seen.add(fingerprint);
    return true;
  });
}

function dedupeSuggestionSeeds(suggestions: SuggestionSeed[]) {
  const seen = new Set<string>();
  return suggestions.filter((suggestion) => {
    const fingerprint = `${suggestion.title.trim().toLowerCase()}::${suggestion.content.trim().toLowerCase()}`;
    if (seen.has(fingerprint)) return false;
    seen.add(fingerprint);
    return true;
  });
}

function createWeeklySuggestionSeeds(data: SpaceData, owner: Actor) {
  const sharedRecords = data.records.slice(0, 2).map((record) => ({
    owner,
    source: "weekly" as const,
    title: `${actorLabels[record.author]}留下的一条记录`,
    content: trimText(record.content, 72),
    tags: ["本周整理", "共享记录"],
    sheetId: /咖啡|想去|周末|下次|计划|旅行|约/.test(record.content) ? ("plans" as SheetId) : undefined
  }));

  const sharedMemories = data.memories
    .filter((memory) => memory.visibility === "shared")
    .slice(0, 2)
    .map((memory) => ({
      owner,
      source: "weekly" as const,
      title: memory.title,
      content: trimText(memory.content, 72),
      tags: ["本周整理", ...memory.tags.slice(0, 2)],
      sheetId: memory.sheetId
    }));

  return dedupeSuggestionSeeds([...sharedMemories, ...sharedRecords]).slice(0, 3);
}

function looksLikeRelationshipJudgment(question: string) {
  return /(谁对谁错|对不对|爱不爱|是不是不在乎|该不该|应该怎么回|怎么拿捏|操控|分手|真实想法|责任|关系好坏|关系健康|评分)/.test(
    question
  );
}

function buildAiQuestionContext(data: SpaceData, actor: Actor): AiQuestionContextItem[] {
  const sharedRecordContext = data.records.slice(0, 6).map((record) => ({
    type: "sharedRecord" as const,
    title: `${actorLabels[record.author]}的共享记录`,
    content: record.content,
    tags: ["共享记录"]
  }));

  const memoryContext = data.memories
    .filter((memory) => memory.visibility === "shared" || memory.owner === actor)
    .slice(0, 12)
    .map((memory) => ({
      type: memory.visibility === "shared" ? ("sharedMemory" as const) : ("privateMemory" as const),
      title: memory.title,
      content: memory.content,
      tags: memory.tags
    }));

  return [...memoryContext, ...sharedRecordContext].slice(0, 18);
}

function summarizeAiQuestionContext(context: AiQuestionContextItem[]): AiQuestionContextSummary {
  return {
    total: context.length,
    sharedRecords: context.filter((item) => item.type === "sharedRecord").length,
    sharedMemories: context.filter((item) => item.type === "sharedMemory").length,
    privateMemories: context.filter((item) => item.type === "privateMemory").length
  };
}

export default function App({ emailUserId }: { emailUserId?: string }) {
  const commentsKey = emailUserId ? `${RECORD_COMMENTS_STORAGE_KEY}:${emailUserId}` : RECORD_COMMENTS_STORAGE_KEY;
  const [recordComments, setRecordComments] = useState<RecordComment[]>(() => loadRecordComments(commentsKey));
  const [spaceData, setSpaceData] = useState<SpaceData>(() => loadSpaceData(recordComments.flatMap((comment) =>
    comment.recordId.startsWith("local:") ? [comment.recordId.slice(6)] : []
  ), emailUserId));
  const [activeActor, setActiveActor] = useState<Actor>("me");
  const [viewMode, setViewMode] = useState<ViewMode>(() =>
    emailUserId ? "settings" : readViewModeFromHash("records")
  );
  const [ideasMode, setIdeasMode] = useState<IdeasMode>("feed");
  const [ideasProposalCollapsed, setIdeasProposalCollapsed] = useState(false);
  const [ideasInspirationCollapsed, setIdeasInspirationCollapsed] = useState(true);
  const [ideasRecordsCollapsed, setIdeasRecordsCollapsed] = useState(false);
  const [composerActor, setComposerActor] = useState<Actor>("me");
  const [activeDraft, setActiveDraft] = useState<Draft | null>(null);
  const [draftContent, setDraftContent] = useState("");
  const [candidates, setCandidates] = useState<CandidateMemory[]>([]);
  const [selectedCandidateIds, setSelectedCandidateIds] = useState<Set<string>>(new Set());
  const [confirmedCandidateIds, setConfirmedCandidateIds] = useState<Set<string>>(new Set());
  const [publishMemoryIds, setPublishMemoryIds] = useState<Set<string>>(new Set());
  const [isOrganizing, setIsOrganizing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [organizeStatus, setOrganizeStatus] = useState<string>("AI 只会在你点击“帮我整理”后出现。");
  const [selectedMemoryId, setSelectedMemoryId] = useState<string | null>(null);
  const [selectedV2MemoryId, setSelectedV2MemoryId] = useState<string | null>(null);
  const [editingV2MemoryId, setEditingV2MemoryId] = useState<string | null>(null);
  const [editingV2MemoryTitle, setEditingV2MemoryTitle] = useState("");
  const [editingV2MemoryContent, setEditingV2MemoryContent] = useState("");
  const [editingV2MemorySheetId, setEditingV2MemorySheetId] = useState<V2SheetId | "">("");
  const [memoryFormOpen, setMemoryFormOpen] = useState(false);
  const [memoryFormVisibility, setMemoryFormVisibility] = useState<MemoryVisibility>("private");
  const [memoryFormTitle, setMemoryFormTitle] = useState("");
  const [memoryFormContent, setMemoryFormContent] = useState("");
  const [memoryFormSheetId, setMemoryFormSheetId] = useState<SheetId | "">("");
  const [memoryFormInspirationId, setMemoryFormInspirationId] = useState<string | null>(null);
  const [suggestionInboxOpen, setSuggestionInboxOpen] = useState(false);
  const [todayInspirationStatus, setTodayInspirationStatus] = useState("");
  const [footprintMapCenter, setFootprintMapCenter] = useState<FootprintMapCenter>(configuredFootprintMapCenter);
  const [selfFootprintCatVariant, setSelfFootprintCatVariant] = useState<FootprintCatVariant>("calico");

  const [aiQuestion, setAiQuestion] = useState("");
  const [aiAnswer, setAiAnswer] = useState<AiAnswer | null>(null);
  const [aiQuestionContextSummary, setAiQuestionContextSummary] = useState<AiQuestionContextSummary | null>(null);
  const [isAskingAi, setIsAskingAi] = useState(false);
  const [aiQuestionError, setAiQuestionError] = useState<string | null>(null);
  const [highlightRecordId, setHighlightRecordId] = useState<string | null>(null);
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null);
  const [recordCommentDraft, setRecordCommentDraft] = useState("");
  const [summaryGeneratedAt, setSummaryGeneratedAt] = useState(() => Date.now());
  const [summaryNotice, setSummaryNotice] = useState("摘要不会自动推送给对方，随时可以手动整理。");
  const [proposalFormOpen, setProposalFormOpen] = useState(false);
  const [proposalHistoryOpen, setProposalHistoryOpen] = useState(false);
  const [proposalKind, setProposalKind] = useState<ProposalKind>("side");
  const [proposalTitle, setProposalTitle] = useState("");
  const [proposalNote, setProposalNote] = useState("");
  const [proposalInspirationId, setProposalInspirationId] = useState<string | null>(null);
  const [selectedProposalDetail, setSelectedProposalDetail] = useState<MainProposalDetail | null>(null);
  const [proposalDetailTearing, setProposalDetailTearing] = useState(false);
  const [removingProposalIds, setRemovingProposalIds] = useState<Set<string>>(new Set());
  const [removingV2ProposalIds, setRemovingV2ProposalIds] = useState<Set<string>>(new Set());
  const [apiHealth, setApiHealth] = useState<ApiHealth | null>(null);
  const [v2StoreMessage, setV2StoreMessage] = useState<string | null>(null);
  const [isV2StoreBusy, setIsV2StoreBusy] = useState(false);
  const [v2Space, setV2Space] = useState<V2PartnerSpace | null>(null);
  const [v2CurrentMember, setV2CurrentMember] = useState<V2Member | null>(null);
  const [v2Invitation, setV2Invitation] = useState<V2Invitation | null>(null);
  const [v2CreatorName, setV2CreatorName] = useState("我");
  const [v2SpaceName, setV2SpaceName] = useState("我们的存档点");
  const [v2InviteCode, setV2InviteCode] = useState("");
  const [v2RecoveryToken, setV2RecoveryToken] = useState("");
  const [v2Status, setV2Status] = useState<PartnerSpaceStatus>("idle");
  const [v2Error, setV2Error] = useState<string | null>(null);
  const [v2Content, setV2Content] = useState<V2SpaceContent | null>(null);
  const [v2ActiveSessionToken, setV2ActiveSessionToken] = useState<string>();
  const v2SessionTokenRef = useRef<string | undefined>(undefined);
  const phoneContentRef = useRef<HTMLDivElement>(null);
  const recordFeedScroll = useRef<{ view: ViewMode; top: number } | undefined>(undefined);
  const recordWeekRef = useRef<HTMLElement>(null);
  const [visibleDiaryDays, setVisibleDiaryDays] = useState(14);
  const [v2ContentStatus, setV2ContentStatus] = useState<V2ContentStatus>("idle");
  const [v2ContentError, setV2ContentError] = useState<string | null>(null);
  const [v3ServerInspirationNotice, setV3ServerInspirationNotice] =
    useState<V3ServerInspirationNotice>(defaultV3ServerInspirationNotice);
  const [editingV2DraftId, setEditingV2DraftId] = useState<string | null>(null);
  const [editingV2DraftContent, setEditingV2DraftContent] = useState("");
  const [previewV2DraftId, setPreviewV2DraftId] = useState<string | null>(null);
  const [v2MemoryTitle, setV2MemoryTitle] = useState("");
  const [v2MemoryContent, setV2MemoryContent] = useState("");
  const [v2MemoryVisibility, setV2MemoryVisibility] = useState<V2MemoryVisibility>("private");
  const [v2MemorySheetId, setV2MemorySheetId] = useState<SheetId | "">("");
  const [v2AuthorizedPrivateMemoryIds, setV2AuthorizedPrivateMemoryIds] = useState<Set<string>>(new Set());
  const [v2SuggestionAction, setV2SuggestionAction] = useState<V2SuggestionAction | null>(null);
  const [v2IgnoredSuggestionsOpen, setV2IgnoredSuggestionsOpen] = useState(false);
  const [v2IgnoredSuggestions, setV2IgnoredSuggestions] = useState<V2OrganizationSuggestion[]>([]);
  const [v2ReminderTitle, setV2ReminderTitle] = useState("");
  const [v2ReminderNote, setV2ReminderNote] = useState("");
  const [v2ReminderDate, setV2ReminderDate] = useState("");
  const [v2ReminderSourceMemoryId, setV2ReminderSourceMemoryId] = useState("");
  const [v2WeeklySummary, setV2WeeklySummary] = useState<V2WeeklySummary | null>(null);
  const [v2SummaryStatus, setV2SummaryStatus] = useState<V2SummaryStatus>("idle");
  const [selectedFootprintAreaId, setSelectedFootprintAreaId] = useState<string | null>(null);

  useEffect(() => {
    saveSpaceData(spaceData, emailUserId);
  }, [spaceData, emailUserId]);

  useEffect(() => {
    void refreshApiHealth();
  }, []);

  useEffect(() => {
    if (emailUserId) {
      void restoreV2Session(emailUserId);
      return;
    }
    const storedSession = readStoredV2Session();
    if (storedSession) void restoreV2Session(storedSession.token, storedSession.spaceId, storedSession.inviteCode);
  }, []);

  useEffect(() => {
    if (emailUserId || !v2Space || !v2CurrentMember || !v2ActiveSessionToken) return;
    writeStoredV2Session({ spaceId: v2Space.id, token: v2ActiveSessionToken, inviteCode: v2Invitation?.code ?? (v2CurrentMember.role === "owner" ? v2InviteCode || undefined : undefined) });
  }, [v2Space, v2CurrentMember, v2ActiveSessionToken, v2Invitation?.code, v2InviteCode]);

  useEffect(() => {
    if (!selectedV2MemoryId) return;
    const memoryStillVisible = (v2Content?.memories ?? []).some((memory) => memory.id === selectedV2MemoryId);
    if (memoryStillVisible) return;
    setSelectedV2MemoryId(null);
    setEditingV2MemoryId(null);
    setEditingV2MemoryTitle("");
    setEditingV2MemoryContent("");
    setEditingV2MemorySheetId("");
  }, [selectedV2MemoryId, v2Content?.memories]);

  const visibleMemories = useMemo(
    () => spaceData.memories.filter((memory) => memory.visibility === "shared" || memory.owner === activeActor),
    [activeActor, spaceData.memories]
  );

  const summarySpaceData = useMemo(
    () => ({ ...spaceData, memories: visibleMemories }),
    [spaceData, visibleMemories]
  );

  const weeklySummary = useMemo(
    () => generateWeeklySummary(summarySpaceData),
    [summarySpaceData, summaryGeneratedAt]
  );

  const selectedMemory = useMemo(
    () => visibleMemories.find((memory) => memory.id === selectedMemoryId) ?? visibleMemories[0] ?? null,
    [selectedMemoryId, visibleMemories]
  );
  const selectedV2Memory = useMemo(
    () => (v2Content?.memories ?? []).find((memory) => memory.id === selectedV2MemoryId) ?? null,
    [selectedV2MemoryId, v2Content?.memories]
  );

  const visibleSuggestions = useMemo(
    () =>
      spaceData.suggestions
        .filter((suggestion) => suggestion.owner === activeActor && suggestion.status === "pending")
        .sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime()),
    [activeActor, spaceData.suggestions]
  );

  const visibleInspirations = useMemo(
    () =>
      spaceData.inspirations
        .filter((inspiration) => inspiration.owner === activeActor && inspiration.status === "candidate")
        .sort((left, right) => new Date(right.generatedAt).getTime() - new Date(left.generatedAt).getTime())
        .slice(0, 5),
    [activeActor, spaceData.inspirations]
  );


  const visibleFootprintAreas = useMemo(
    () => spaceData.footprintAreas.filter((area) => area.visibility === "shared" || area.createdBy === activeActor)
        .filter((area) => area.source !== "proposal" ||
          !spaceData.proposals.some((proposal) => proposal.id === area.relatedProposalId && proposal.status === "abandoned")),
    [activeActor, spaceData.footprintAreas, spaceData.proposals]
  );

  const selectedFootprintArea = visibleFootprintAreas.find((area) => area.id === selectedFootprintAreaId) ?? visibleFootprintAreas[0] ?? null;

  const v2Members = useMemo(() => v2Space?.members ?? [], [v2Space]);
  const v2ActiveMember = v2CurrentMember;
  const otherMember = v2Members.find(member => member.id !== v2ActiveMember?.id);
  const partnerFootprintCatVariant = otherMember?.cat ?? (v2ActiveMember?.role === "partner" ? "calico" : "silver");
  const spaceComposer = useSpaceComposer(v2Space?.id, v2ActiveSessionToken);
  const onboardingExamples = useOnboardingExamples(
    v2ActiveMember && v2Space ? `space:${v2Space.id}` : "local",
    v2Status !== "recovering" && (!v2ActiveMember || Boolean(v2Content)),
    {
      records: Boolean(v2ActiveMember ? v2Content?.records.length : spaceData.records.length),
      proposals: Boolean(v2ActiveMember ? v2Content?.proposals.length : spaceData.proposals.length),
      memories: Boolean(v2ActiveMember ? v2Content?.memories.length : spaceData.memories.length),
      footprints: v2ActiveMember
        ? Boolean(v2Content?.footprintAreas.some((area) => area.source !== "proposal") || v2Content?.records.some((record) => record.visit))
        : spaceData.footprintAreas.some((area) => area.source !== "proposal") || spaceData.records.some((record) => record.visit)
    }
  );


  const sharing = useFootprintSharing(v2Space?.id, v2ActiveSessionToken, (snapshot) => {
    setFootprintMapCenter(resolveFootprintMapCenter({ ...snapshot, locatedAt: snapshot.timestamp, zoom: 15, source: "foreground" }));
  });

  const activeSpaceId = v2Space?.id;
  useEffect(() => {
    if (viewMode !== "footprints" || !activeSpaceId || !v2ActiveSessionToken || v2Status !== "idle") return;
    const token = v2ActiveSessionToken;
    const spaceId = activeSpaceId;
    let disposed = false;
    let fetching = false;

    async function refreshFootprintLocations() {
      if (fetching) return;
      fetching = true;
      try {
        const { space, footprintLocations } = await getPresence(spaceId, token);
        if (!disposed && token === v2SessionTokenRef.current) {
          setV2Space(space);
          setV2CurrentMember(current => space.members.find(member => member.id === current?.id) ?? current);
          setV2Content((content) => content ? { ...content, footprintLocations } : content);
        }
      } catch {
        // 短暂读不到位置时，保留地图和地点操作。
      } finally {
        fetching = false;
      }
    }

    void refreshFootprintLocations();
    const timer = window.setInterval(() => void refreshFootprintLocations(), 5000);
    return () => {
      disposed = true;
      window.clearInterval(timer);
    };
  }, [viewMode, activeSpaceId, v2ActiveSessionToken, v2Status]);
  const v2PrivateDrafts = useMemo(() => v2Content?.drafts ?? [], [v2Content]);
  const v2VisiblePrivateMemories = useMemo(
    () => (v2Content?.memories ?? []).filter((memory) => memory.visibility === "private"),
    [v2Content]
  );
  const v2AuthorizedPrivateMemoryIdsForCurrentView = useMemo(() => {
    const visiblePrivateMemoryIds = new Set(v2VisiblePrivateMemories.map((memory) => memory.id));
    return Array.from(v2AuthorizedPrivateMemoryIds).filter((memoryId) => visiblePrivateMemoryIds.has(memoryId));
  }, [v2AuthorizedPrivateMemoryIds, v2VisiblePrivateMemories]);
  const v2VisibleSharedMemories = useMemo(
    () => (v2Content?.memories ?? []).filter((memory) => memory.visibility === "shared"),
    [v2Content]
  );
  const v2PendingSuggestions = useMemo(() => v2Content?.suggestions ?? [], [v2Content]);
  const v2OrganizationJobs = useMemo(() => v2Content?.organizationJobs ?? [], [v2Content]);
  const v2WeeklyOrganizationSchedule = v2Content?.weeklyOrganizationSchedule ?? null;
  const v2SummaryPreference = v2Content?.summaryPreference ?? null;
  const v2Proposals = useMemo(() => v2Content?.proposals ?? [], [v2Content]);
  const v2CandidateInspirations = useMemo(
    () => (v2Content?.todayInspirations ?? []).filter((inspiration) => inspiration.status === "candidate").slice(0, 5),
    [v2Content]
  );
  const v2Reminders = useMemo(() => v2Content?.reminders ?? [], [v2Content]);
  const v2VisibleMediaAssets = useMemo(() => v2Content?.mediaAssets ?? [], [v2Content]);

  const currentDraftActor = activeDraft?.author ?? composerActor;
  const currentDraftActorLabel = v2ActiveMember?.displayName ?? actorLabels[currentDraftActor];

  const activeDraftMemories = useMemo(
    () =>
      activeDraft
        ? spaceData.memories.filter((memory) => memory.sourceDraftId === activeDraft.id && !memory.sourceRecordId)
        : [],
    [activeDraft, spaceData.memories]
  );

  const publishPreviewMemories = useMemo(
    () => v2Space
      ? v2VisiblePrivateMemories.filter(memory => spaceComposer.draft && memory.sourceDraftId === spaceComposer.draft.id)
      : visibleMemories.filter((memory) => publishMemoryIds.has(memory.id)),
    [publishMemoryIds, visibleMemories, v2Space, v2VisiblePrivateMemories, spaceComposer.draft]
  );

  const v2MemberNames = useMemo(() => new Map(v2Members.map((member) => [member.id, member.displayName])), [v2Members]);
  const v2MemberSides = useMemo(
    () => new Map(v2Members.map((member) => [member.id, member.role === "owner" ? "inviter" : "invitee"] as const)),
    [v2Members]
  );
  const v2MediaById = useMemo(
    () => new Map(v2VisibleMediaAssets.map((mediaAsset) => [mediaAsset.id, mediaAsset])),
    [v2VisibleMediaAssets]
  );
  const selectedRecordDetail = useMemo<FeedItem | null>(() => {
    const v2Record = (v2Content?.records ?? []).find((record) => `v2:${record.id}` === selectedRecordId);
    if (v2Record) {
      return {
        source: "v2",
        id: v2Record.id,
        recordKey: `v2:${v2Record.id}`,
        authorId: v2Record.authorId,
        authorLabel: v2MemberNames.get(v2Record.authorId) ?? "成员",
        authorSide: v2MemberSides.get(v2Record.authorId) ?? "invitee",
        content: describeSharedRecord(v2Record),
        visit: v2Record.visit,
        comments: v2Record.comments ?? [],
        createdAt: v2Record.createdAt,
        memoryCount: v2Record.memoryCardIds.length,
        mediaAssets: v2Record.mediaAssetIds
          .map((mediaAssetId) => v2MediaById.get(mediaAssetId))
          .filter((mediaAsset): mediaAsset is V2MediaAsset => Boolean(mediaAsset))
      };
    }

    const localRecord = spaceData.records.find((record) => `local:${record.id}` === selectedRecordId);
    if (!localRecord) return null;

    return {
      source: "local",
      id: localRecord.id,
      recordKey: `local:${localRecord.id}`,
      authorId: localRecord.author,
      authorLabel: actorLabels[localRecord.author],
      authorSide: localRecord.author === "me" ? "inviter" : "invitee",
      content: describeSharedRecord(localRecord),
      visit: localRecord.visit,
      localPhotoIds: localRecord.mediaAssetIds,
      createdAt: localRecord.createdAt,
      memoryCount: localRecord.memoryCardIds.length,
      mediaAssets: []
    };
  }, [selectedRecordId, spaceData.records, v2Content?.records, v2MediaById, v2MemberNames, v2MemberSides]);

  async function refreshApiHealth() {
    try {
      const response = await apiFetch("/api/health");
      if (!response.ok) throw new Error(`API 状态请求失败：HTTP ${response.status}`);
      setApiHealth((await response.json()) as ApiHealth);
    } catch {
      setApiHealth(null);
    }
  }

  function setV2SessionToken(token: string | undefined) {
    v2SessionTokenRef.current = token;
    setV2ActiveSessionToken(token);
  }

  async function handleCreateV2Space() {
    if (!v2CreatorName.trim()) return;
    setV2Status("creating");
    setV2Error(null);

    try {
      const { session } = await createV2Account(v2CreatorName.trim());
      const token = emailUserId ?? session.token;
      const response = await createPartnerSpace({
        spaceName: v2SpaceName.trim() || undefined,
        sessionToken: token
      });
      setV2Space(response.space);
      setV2CurrentMember(response.currentMember);
      setActiveActor("me");
      setV2SessionToken(token);
      setV2Content(null);
      setV2WeeklySummary(null);
      setV2Invitation(null);
      setV2InviteCode("");
      await refreshV2Content(response.space.id, token);
    } catch (caught) {
      setV2Error(caught instanceof Error ? caught.message : "创建真实双人空间失败。");
    } finally {
      setV2Status("idle");
    }
  }

  async function handleCreateV2Invitation() {
    if (!v2Space || !v2CurrentMember) return;
    setV2Status("inviting");
    setV2Error(null);

    try {
      const invitation = await createInvitation(v2Space.id, v2ActiveSessionToken);
      setV2Invitation(invitation);
      setV2InviteCode(invitation.code);
    } catch (caught) {
      setV2Error(caught instanceof Error ? caught.message : "生成邀请失败。");
    } finally {
      setV2Status("idle");
    }
  }

  async function handleAcceptV2Invitation() {
    if (v2CurrentMember || !v2InviteCode.trim() || !v2CreatorName.trim()) return;
    setV2Status("accepting");
    setV2Error(null);

    try {
      const { session } = await createV2Account(v2CreatorName.trim());
      const token = emailUserId ?? session.token;
      const { space, member } = await acceptInvitation(v2InviteCode.trim(), token);
      setV2Space(space);
      setV2CurrentMember(member);
      setV2SessionToken(token);
      setActiveActor("partner");
      setV2InviteCode("");
      await refreshV2Content(space.id, token);
    } catch (caught) {
      setV2Error(caught instanceof Error ? caught.message : "加入邀请失败。");
    } finally {
      setV2Status("idle");
    }
  }

  async function restoreV2Session(token: string, spaceId?: string, inviteCode?: string) {
    setV2Status("recovering");
    setV2Error(null);

    try {
      const { account, spaces } = await getV2Session(token);
      const space = spaceId ? spaces.find((item) => item.id === spaceId) : spaces[0];
      const member = space?.members.find((item) => item.accountId === account.id);
      if (emailUserId && !space) {
        setViewMode("settings");
        return;
      }
      if (!space || !member) throw new Error("这个会话没有加入该伴侣空间。");

      setV2Space(space);
      setV2CurrentMember(member);
      setV2SessionToken(token);
      setActiveActor(member.role === "owner" ? "me" : "partner");
      if (emailUserId) setViewMode("records");
      setV2CreatorName(member.displayName);
      setV2SpaceName(space.name);
      setV2Invitation(null);
      setV2InviteCode(inviteCode ?? "");
      setV2RecoveryToken("");
      await refreshV2Content(space.id, token);
    } catch (caught) {
      if (emailUserId) setViewMode("settings");
      setV2Error(caught instanceof Error ? `会话恢复失败：${caught.message}` : "会话恢复失败。");
    } finally {
      setV2Status("idle");
    }
  }

  async function handleRefreshV2Space(names?: MemberSettings) {
    if (!v2Space || !v2CurrentMember) return false;
    setV2Status("refreshing");
    setV2Error(null);

    try {
      const updated = names
        ? await updateMemberSettings(v2Space.id, names, v2ActiveSessionToken)
        : await getPartnerSpace(v2Space.id, v2ActiveSessionToken);
      setV2Space(updated);
      setV2CurrentMember(updated.members.find(member => member.id === v2CurrentMember.id) ?? null);
      if (!names) await refreshV2Content();
      return true;
    } catch (caught) {
      setV2Error(caught instanceof Error ? caught.message : "更新空间失败。");
      return false;
    } finally {
      setV2Status("idle");
    }
  }

  async function handleLeaveV2LocalSession() {
    if (emailAuth) {
      if (!window.confirm("退出当前账号？下次可用邮箱和密码登录。")) return;
      await sharing.stop();
      const { error } = await emailAuth.signOut({ scope: "local" });
      if (error) setV2Error("暂时无法退出，请稍后重试。");
      return;
    }
    if (!v2Space) return;
    const confirmed = window.confirm(
      "退出后只会清除这台设备上的登录状态，不会删除伴侣空间、共享记录、共享卡片或双方私密内容。请确认已经保存恢复码或个人备份。继续吗？"
    );
    if (!confirmed) return;
    void sharing.stop();
    clearStoredV2Session();
    setV2Space(null);
    setV2CurrentMember(null);
    setV2Invitation(null);
    setV2SessionToken(undefined);
    setActiveActor("me");
    setV2Content(null);
    setV2ContentStatus("idle");
    setV2StoreMessage(null);
    setV2WeeklySummary(null);
    setV2IgnoredSuggestions([]);
    setV2IgnoredSuggestionsOpen(false);
    setV2InviteCode("");
    setV2CreatorName("我");
    setV2SpaceName("我们的存档点");
    setV2Error("已在这台设备上退出。空间数据仍保留在云端，可以用恢复码或个人备份找回；这不是注销账号或退出伴侣空间。");
    setV2ContentError(null);
  }

  async function refreshV2Content(
    spaceId = v2Space?.id,
    sessionToken = v2ActiveSessionToken
  ) {
    if (!spaceId || !sessionToken || sessionToken !== v2SessionTokenRef.current) return;
    setV2ContentStatus("loading");
    setV2ContentError(null);

    try {
      const content = await getSpaceContent(spaceId, sessionToken);
      if (sessionToken !== v2SessionTokenRef.current) return;
      setV2Content(content);
      setV2WeeklySummary(null);
      setV2IgnoredSuggestionsOpen(false);
      setV2IgnoredSuggestions([]);
    } catch (caught) {
      if (sessionToken === v2SessionTokenRef.current) {
        setV2ContentError(caught instanceof Error ? caught.message : "读取内容失败。");
      }
    } finally {
      if (sessionToken === v2SessionTokenRef.current) setV2ContentStatus("idle");
    }
  }

  async function addRecordComment() {
    if (!selectedRecordDetail || !recordCommentDraft.trim()) return;
    if (selectedRecordDetail.source === "v2") {
      if (!v2Space || !v2ActiveSessionToken || v2ContentStatus === "saving") return;
      setV2ContentStatus("saving");
      setV2ContentError(null);
      try {
        const record = await postRecordComment(v2Space.id, selectedRecordDetail.id, recordCommentDraft.trim(), v2ActiveSessionToken);
        setV2Content(current => current && {
          ...current, records: current.records.map(item => item.id === record.id ? record : item)
        });
        setRecordCommentDraft("");
      } catch (error) {
        setV2ContentError(error instanceof Error ? error.message : "留言发送失败。");
      } finally {
        setV2ContentStatus("idle");
      }
      return;
    }
    const authorId = activeActor;
    const authorLabel = actorLabels[activeActor];
    const nextComments = [
      ...recordComments,
      {
        id: crypto.randomUUID(),
        recordId: selectedRecordDetail.recordKey,
        authorId,
        authorLabel,
        content: recordCommentDraft.trim(),
        createdAt: new Date().toISOString()
      }
    ];
    setRecordComments(nextComments);
    saveRecordComments(commentsKey, nextComments);
    setRecordCommentDraft("");
  }

  const viewOrder: readonly ViewMode[] = ["records", "drafts", "memories", "footprints", "settings"];
  const prevViewModeRef = useRef<ViewMode>(viewMode);
  const viewTransitionDir = useMemo<"none" | "forward" | "backward">(() => {
    const prevIndex = viewOrder.indexOf(prevViewModeRef.current);
    const nextIndex = viewOrder.indexOf(viewMode);
    if (prevIndex === nextIndex) return "none";
    return nextIndex > prevIndex ? "forward" : "backward";
  }, [viewMode]);
  useEffect(() => {
    prevViewModeRef.current = viewMode;
  }, [viewMode]);

  function openView(nextViewMode: ViewMode) {
    recordFeedScroll.current = undefined;
    setViewMode(nextViewMode);
    setIdeasMode("feed");
    setSelectedRecordId(null);
    setRecordCommentDraft("");
    if (typeof window !== "undefined") {
      const nextHash = `#${nextViewMode}`;
      if (window.location.hash !== nextHash) {
        window.history.pushState(null, "", nextHash);
      }
    }
  }

  const bottomNavPill = useGlidingPill<HTMLElement>({
    activeIndex: Math.max(0, viewOrder.indexOf(viewMode)),
    itemCount: viewOrder.length,
    onSelectIndex: (index) => {
      const target = viewOrder[index];
      if (target && target !== viewMode) openView(target);
    },
  });

  useEffect(() => {
    const syncViewFromHash = () => {
      const target = readViewModeFromHash(emailUserId ? "settings" : "records");
      setViewMode(target);
      setIdeasMode("feed");
      setSelectedRecordId(null);
    };
    window.addEventListener("hashchange", syncViewFromHash);
    window.addEventListener("popstate", syncViewFromHash);
    return () => {
      window.removeEventListener("hashchange", syncViewFromHash);
      window.removeEventListener("popstate", syncViewFromHash);
    };
  }, [emailUserId]);

  function openIdeaComposer() {
    openComposer();
  }

  async function handleGenerateV2Summary() {
    if (!v2Space || !v2ActiveMember) return;
    setV2SummaryStatus("generating");
    setV2ContentError(null);

    try {
      setV2WeeklySummary(await getV2WeeklySummary(v2Space.id, v2ActiveSessionToken));
    } catch (caught) {
      setV2ContentError(caught instanceof Error ? caught.message : "生成本周摘要失败。");
    } finally {
      setV2SummaryStatus("idle");
    }
  }

  async function handleUpdateV2SummaryPreference(options: { cadence?: V2SummaryCadence; paused?: boolean }) {
    if (!v2Space || !v2ActiveMember) return;
    setV2ContentStatus("saving");
    setV2ContentError(null);

    try {
      const summaryPreference = await updateV2SummaryPreference(
        v2Space.id,
        options,
        v2ActiveSessionToken
      );
      setV2Content((current) => (current ? { ...current, summaryPreference } : current));
      setSummaryNotice(
        summaryPreference.paused
          ? "已把摘要先放安静；之后仍可以手动生成。"
          : summaryPreference.cadence === "manual"
            ? "摘要已改为只在你主动点击时生成。"
            : "摘要已回到每周轻回看节奏。"
      );
    } catch (caught) {
      setV2ContentError(caught instanceof Error ? caught.message : "更新摘要偏好失败。");
    } finally {
      setV2ContentStatus("idle");
    }
  }

  async function handleCreateV2Memory() {
    if (!v2Space || !v2ActiveMember || !v2MemoryTitle.trim() || !v2MemoryContent.trim()) return;
    if (
      v2MemoryVisibility === "shared" &&
      !window.confirm("保存为共享卡片后，TA 也可以看到。继续吗？")
    ) {
      return;
    }

    setV2ContentStatus("saving");
    setV2ContentError(null);

    try {
      await createV2MemoryCard(v2Space.id, {
        visibility: v2MemoryVisibility,
        title: v2MemoryTitle.trim(),
        content: v2MemoryContent.trim(),
        tags: [],
        sheetId: v2MemorySheetId || undefined,
      }, v2ActiveSessionToken);
      setV2MemoryTitle("");
      setV2MemoryContent("");
      setV2MemoryVisibility("private");
      setV2MemorySheetId("");
      setMemoryFormOpen(false);
      await refreshV2Content(v2Space.id, v2ActiveSessionToken);
    } catch (caught) {
      setV2ContentError(caught instanceof Error ? caught.message : "保存记忆卡片失败。");
    } finally {
      setV2ContentStatus("idle");
    }
  }

  async function handlePublishV2Draft(draft: V2Draft, memoryCardIds: string[] = []) {
    if (!v2Space || !v2ActiveMember) return;
    const selectedPrivateMemories = (v2Content?.memories ?? []).filter(
      (memory) => memoryCardIds.includes(memory.id) && memory.visibility === "private"
    );

    if (
      selectedPrivateMemories.length &&
      !window.confirm("发布后，勾选的私密卡片会变为共享卡片，TA 也可以看到。继续吗？")
    ) {
      return;
    }

    setV2ContentStatus("publishing");
    setV2ContentError(null);

    try {
      await publishV2Draft(v2Space.id, draft.id, memoryCardIds, v2ActiveSessionToken);
      clearComposerState();
      await refreshV2Content(v2Space.id, v2ActiveSessionToken);
      setViewMode("drafts");
      setIdeasMode("feed");
      setSelectedRecordId(null);
      setRecordCommentDraft("");
    } catch (caught) {
      setV2ContentError(caught instanceof Error ? caught.message : "发布共享记录失败。");
    } finally {
      setV2ContentStatus("idle");
    }
  }

  function handleStartEditV2Draft(draft: V2Draft) {
    setEditingV2DraftId(draft.id);
    setEditingV2DraftContent(draft.content);
    setPreviewV2DraftId(null);
  }

  function handleCancelEditV2Draft() {
    setEditingV2DraftId(null);
    setEditingV2DraftContent("");
  }

  async function handleSaveV2DraftEdit(draft: V2Draft) {
    if (!v2Space || !v2ActiveMember || !editingV2DraftContent.trim()) return;
    setV2ContentStatus("saving");
    setV2ContentError(null);

    try {
      await updateV2Draft(
        v2Space.id,
        draft.id,
        editingV2DraftContent.trim(),
        v2ActiveSessionToken
      );
      setEditingV2DraftId(null);
      setEditingV2DraftContent("");
      await refreshV2Content(v2Space.id, v2ActiveSessionToken);
    } catch (caught) {
      setV2ContentError(caught instanceof Error ? caught.message : "保存草稿修改失败。");
    } finally {
      setV2ContentStatus("idle");
    }
  }

  async function handleDiscardV2Draft(draft: V2Draft) {
    if (!v2Space || !v2ActiveMember) return;
    if (!window.confirm("这条私密草稿会被丢弃，不会通知 TA。继续吗？")) return;
    setV2ContentStatus("saving");
    setV2ContentError(null);

    try {
      await deleteV2Draft(v2Space.id, draft.id, v2ActiveSessionToken);
      if (editingV2DraftId === draft.id) handleCancelEditV2Draft();
      if (previewV2DraftId === draft.id) setPreviewV2DraftId(null);
      setV2Content((current) =>
        current
          ? {
              ...current,
              drafts: current.drafts.filter((currentDraft) => currentDraft.id !== draft.id)
            }
          : current
      );
      await refreshV2Content(v2Space.id, v2ActiveSessionToken);
      setV2Content((current) =>
        current
          ? {
              ...current,
              drafts: current.drafts.filter((currentDraft) => currentDraft.id !== draft.id)
            }
          : current
      );
    } catch (caught) {
      setV2ContentError(caught instanceof Error ? caught.message : "丢弃草稿失败。");
    } finally {
      setV2ContentStatus("idle");
    }
  }

  function handlePreviewV2Draft(draft: V2Draft) {
    setPreviewV2DraftId((current) => (current === draft.id ? null : draft.id));
    setEditingV2DraftId(null);
    setEditingV2DraftContent("");
  }

  function handleStartEditV2Memory(memory: V2MemoryCard) {
    setEditingV2MemoryId(memory.id);
    setEditingV2MemoryTitle(memory.title);
    setEditingV2MemoryContent(memory.content);
    setEditingV2MemorySheetId(memory.sheetId ?? "");
  }

  function handleCancelEditV2Memory() {
    setEditingV2MemoryId(null);
    setEditingV2MemoryTitle("");
    setEditingV2MemoryContent("");
    setEditingV2MemorySheetId("");
  }

  async function handleSaveV2MemoryEdit(memory: V2MemoryCard) {
    if (!v2Space || !v2ActiveMember || !editingV2MemoryTitle.trim() || !editingV2MemoryContent.trim()) return;
    setV2ContentStatus("saving");
    setV2ContentError(null);

    try {
      await updateV2MemoryCard(
        v2Space.id,
        memory.id,
        {
          title: editingV2MemoryTitle.trim(),
          content: editingV2MemoryContent.trim(),
          sheetId: editingV2MemorySheetId || null
        },
        v2ActiveSessionToken
      );
      handleCancelEditV2Memory();
      await refreshV2Content(v2Space.id, v2ActiveSessionToken);
    } catch (caught) {
      setV2ContentError(caught instanceof Error ? caught.message : "保存记忆卡片失败。");
    } finally {
      setV2ContentStatus("idle");
    }
  }

  async function handleDeleteV2PrivateMemory(memory: V2MemoryCard) {
    if (!v2Space || !v2ActiveMember) return;
    if (!window.confirm("这张私密卡片会被删除，不会通知 TA。继续吗？")) return;
    setV2ContentStatus("saving");
    setV2ContentError(null);

    try {
      await deleteV2PrivateMemoryCard(v2Space.id, memory.id, v2ActiveSessionToken);
      if (selectedV2MemoryId === memory.id) setSelectedV2MemoryId(null);
      if (editingV2MemoryId === memory.id) handleCancelEditV2Memory();
      setV2Content((current) =>
        current
          ? {
              ...current,
              memories: current.memories.filter((currentMemory) => currentMemory.id !== memory.id)
            }
          : current
      );
      await refreshV2Content(v2Space.id, v2ActiveSessionToken);
    } catch (caught) {
      setV2ContentError(caught instanceof Error ? caught.message : "删除私密卡片失败。");
    } finally {
      setV2ContentStatus("idle");
    }
  }

  async function handleUpdateV2SharedMemoryDeleteRequest(
    memory: V2MemoryCard,
    action: "request" | "withdraw" | "approve"
  ) {
    if (!v2Space || !v2ActiveMember) return;
    const confirmMessage =
      action === "request"
        ? "这会向 TA 发起共享卡片删除确认。TA 同意前，卡片仍会保留。继续吗？"
        : action === "withdraw"
          ? "撤回这次共享卡片删除请求？"
          : "同意后，这张共享卡片会从双方记忆中移除。继续吗？";
    if (!window.confirm(confirmMessage)) return;
    setV2ContentStatus("saving");
    setV2ContentError(null);

    try {
      const result = await updateV2SharedMemoryDeleteRequest(
        v2Space.id,
        memory.id,
        action,
        v2ActiveSessionToken
      );
      if (result.deleted) {
        if (selectedV2MemoryId === memory.id) setSelectedV2MemoryId(null);
        if (editingV2MemoryId === memory.id) handleCancelEditV2Memory();
        setV2Content((current) =>
          current
            ? {
                ...current,
                memories: current.memories.filter((currentMemory) => currentMemory.id !== memory.id),
                records: current.records.map((record) => ({
                  ...record,
                  memoryCardIds: record.memoryCardIds.filter((memoryCardId) => memoryCardId !== memory.id)
                }))
              }
            : current
        );
      }
      await refreshV2Content(v2Space.id, v2ActiveSessionToken);
    } catch (caught) {
      setV2ContentError(caught instanceof Error ? caught.message : "更新共享卡片删除请求失败。");
    } finally {
      setV2ContentStatus("idle");
    }
  }

  async function handleDismissV2SharedCardNotice(noticeId: string) {
    if (!v2Space || !v2ActiveMember) return;
    setV2ContentError(null);

    try {
      await dismissV2SharedCardNotice(v2Space.id, noticeId, v2ActiveSessionToken);
      setV2Content((current) =>
        current
          ? {
              ...current,
              sharedCardNotices: current.sharedCardNotices.filter((notice) => notice.id !== noticeId)
            }
          : current
      );
      await refreshV2Content(v2Space.id, v2ActiveSessionToken);
    } catch (caught) {
      setV2ContentError(caught instanceof Error ? caught.message : "关闭共享卡片告知失败。");
    }
  }

  async function handleRunV2WeeklyOrganizationJob(batchMode: "normal" | "more" = "normal") {
    if (!v2Space || !v2ActiveMember) return;
    setV2SuggestionAction(batchMode === "more" ? "runningWeeklyMore" : "runningWeeklyJob");
    setV2ContentError(null);

    try {
      await runV2WeeklyOrganizationJob(v2Space.id, {
        authorizedPrivateMemoryIds: v2AuthorizedPrivateMemoryIdsForCurrentView,
        batchMode
      }, v2ActiveSessionToken);
      setV2AuthorizedPrivateMemoryIds(new Set());
      await refreshV2Content(v2Space.id, v2ActiveSessionToken);
    } catch (caught) {
      setV2ContentError(caught instanceof Error ? caught.message : "运行每周整理失败。");
    } finally {
      setV2SuggestionAction(null);
    }
  }

  async function handleCreateV2Reminder() {
    if (!v2Space || !v2ActiveMember || !v2ReminderTitle.trim() || !v2ReminderDate) return;
    setV2ContentStatus("saving");
    setV2ContentError(null);

    try {
      await createV2Reminder(v2Space.id, {
        title: v2ReminderTitle.trim(),
        note: v2ReminderNote.trim() || undefined,
        remindAt: new Date(`${v2ReminderDate}T12:00:00`).toISOString(),
        sourceMemoryId: v2ReminderSourceMemoryId || undefined
      }, v2ActiveSessionToken);
      setV2ReminderTitle("");
      setV2ReminderNote("");
      setV2ReminderDate("");
      setV2ReminderSourceMemoryId("");
      await refreshV2Content(v2Space.id, v2ActiveSessionToken);
    } catch (caught) {
      setV2ContentError(caught instanceof Error ? caught.message : "创建安静提醒失败。");
    } finally {
      setV2ContentStatus("idle");
    }
  }

  async function handleDismissV2Reminder(reminderId: string) {
    if (!v2Space || !v2ActiveMember) return;
    setV2ContentStatus("saving");
    setV2ContentError(null);

    try {
      await dismissV2Reminder(v2Space.id, reminderId, v2ActiveSessionToken);
      setV2Content((current) =>
        current
          ? {
              ...current,
              reminders: current.reminders.filter((reminder) => reminder.id !== reminderId)
            }
          : current
      );
      await refreshV2Content(v2Space.id, v2ActiveSessionToken);
    } catch (caught) {
      setV2ContentError(caught instanceof Error ? caught.message : "关闭安静提醒失败。");
    } finally {
      setV2ContentStatus("idle");
    }
  }

  function handleToggleV2PrivateMemoryAuthorization(memoryId: string) {
    setV2AuthorizedPrivateMemoryIds((current) => {
      const next = new Set(current);
      if (next.has(memoryId)) {
        next.delete(memoryId);
      } else {
        next.add(memoryId);
      }
      return next;
    });
  }

  async function handleUpdateV2Suggestion(
    suggestion: V2OrganizationSuggestion,
    field: "title" | "content" | "sheetId",
    value: string
  ) {
    if (!v2Space || !v2ActiveMember) return;
    setV2SuggestionAction("editingSuggestion");
    setV2ContentError(null);

    try {
      await updateV2Suggestion(v2Space.id, suggestion.id, {
        title: field === "title" ? value.trim() : suggestion.title,
        content: field === "content" ? value.trim() : suggestion.content,
        tags: suggestion.tags,
        sheetId: field === "sheetId" ? ((value || undefined) as V2SheetId | undefined) : suggestion.sheetId
      }, v2ActiveSessionToken);
      await refreshV2Content(v2Space.id, v2ActiveSessionToken);
    } catch (caught) {
      setV2ContentError(caught instanceof Error ? caught.message : "更新整理建议失败。");
    } finally {
      setV2SuggestionAction(null);
    }
  }

  async function handleIgnoreV2Suggestion(suggestionId: string) {
    if (!v2Space || !v2ActiveMember) return;
    setV2SuggestionAction("ignoringSuggestion");
    setV2ContentError(null);

    try {
      await ignoreV2Suggestion(v2Space.id, suggestionId, v2ActiveSessionToken);
      await refreshV2Content(v2Space.id, v2ActiveSessionToken);
    } catch (caught) {
      setV2ContentError(caught instanceof Error ? caught.message : "忽略整理建议失败。");
    } finally {
      setV2SuggestionAction(null);
    }
  }

  async function handleToggleV2IgnoredSuggestions() {
    if (!v2Space || !v2ActiveMember) return;
    if (v2IgnoredSuggestionsOpen) {
      setV2IgnoredSuggestionsOpen(false);
      return;
    }

    setV2SuggestionAction("loadingIgnoredSuggestions");
    setV2ContentError(null);

    try {
      setV2IgnoredSuggestions(
        await listV2Suggestions(v2Space.id, "ignored", v2ActiveSessionToken)
      );
      setV2IgnoredSuggestionsOpen(true);
    } catch (caught) {
      setV2ContentError(caught instanceof Error ? caught.message : "读取已忽略整理建议失败。");
    } finally {
      setV2SuggestionAction(null);
    }
  }

  async function handleRestoreV2Suggestion(suggestionId: string) {
    if (!v2Space || !v2ActiveMember) return;
    setV2SuggestionAction("restoringSuggestion");
    setV2ContentError(null);

    try {
      await restoreV2Suggestion(v2Space.id, suggestionId, v2ActiveSessionToken);
      setV2IgnoredSuggestions((current) => current.filter((suggestion) => suggestion.id !== suggestionId));
      await refreshV2Content(v2Space.id, v2ActiveSessionToken);
    } catch (caught) {
      setV2ContentError(caught instanceof Error ? caught.message : "恢复整理建议失败。");
    } finally {
      setV2SuggestionAction(null);
    }
  }

  async function handleSaveV2Suggestion(suggestionId: string, visibility: V2MemoryVisibility) {
    if (!v2Space || !v2ActiveMember) return;
    if (visibility === "shared" && !window.confirm("保存为共享卡片后，TA 也可以看到。继续吗？")) {
      return;
    }

    setV2SuggestionAction("savingSuggestion");
    setV2ContentError(null);

    try {
      await saveV2SuggestionAsMemory(v2Space.id, suggestionId, visibility, v2ActiveSessionToken);
      await refreshV2Content(v2Space.id, v2ActiveSessionToken);
    } catch (caught) {
      setV2ContentError(caught instanceof Error ? caught.message : "保存整理建议失败。");
    } finally {
      setV2SuggestionAction(null);
    }
  }

  async function handleUpdateV2ProposalStatus(proposalId: string, status: V2ProposalTerminalStatus) {
    if (!v2Space || !v2ActiveMember) return false;
    setV2ContentStatus("proposal");
    setV2ContentError(null);

    try {
      await updateV2ProposalStatus(v2Space.id, proposalId, status, v2ActiveSessionToken);
      await refreshV2Content(v2Space.id, v2ActiveSessionToken);
      return true;
    } catch (caught) {
      setV2ContentError(caught instanceof Error ? caught.message : "暂时无法更新提案。");
      return false;
    } finally {
      setV2ContentStatus("idle");
    }
  }

  async function addMainV2Proposal() {
    if (!v2Space || !v2ActiveMember || !proposalTitle.trim()) return;
    setV2ContentStatus("proposal");
    setV2ContentError(null);

    try {
      await createV2Proposal(v2Space.id, {
        kind: proposalKind as V2ProposalKind,
        title: proposalTitle.trim(),
        note: proposalNote.trim() || undefined
      }, v2ActiveSessionToken);
      setProposalTitle("");
      setProposalNote("");
      setProposalKind("side");
      setProposalFormOpen(false);
      await refreshV2Content(v2Space.id, v2ActiveSessionToken);
    } catch (caught) {
      setV2ContentError(caught instanceof Error ? caught.message : "创建提案失败。");
    } finally {
      setV2ContentStatus("idle");
    }
  }

  async function handleGenerateV3TodayInspirations(options: InspirationGenerationOptions) {
    if (!v2Space || !v2ActiveMember) return;
    setV2ContentStatus("inspiration");
    setV3ServerInspirationNotice({ state: "loading", message: "正在搜索周末线索。", detail: "" });

    try {
      const result = await generateV3TodayInspirations(
        v2Space.id, { ...options, providerMode: "online" }, v2ActiveSessionToken
      );
      await refreshV2Content(v2Space.id, v2ActiveSessionToken);
      setV3ServerInspirationNotice({
        state: result.provider.status,
        message: result.inspirations.length ? result.provider.message : "这次没有找到不同的建议，保留了现有灵感。",
        detail: ""
      });
    } catch (caught) {
      setV3ServerInspirationNotice({
        state: "error",
        message: caught instanceof Error ? caught.message : "今日灵感暂时没有生成成功，可以稍后再试。",
        detail: ""
      });
    } finally {
      setV2ContentStatus("idle");
    }
  }

  async function handleAcceptV3TodayInspirationCandidate(
    inspiration: V3TodayInspiration,
    draft = createV3ServerInspirationDraft(inspiration),
    options: { openFootprintPlan?: boolean } = {}
  ) {
    if (!v2Space || !v2ActiveMember) return;
    setV2ContentStatus("inspiration");
    setV2ContentError(null);

    try {
      const acceptOptions = buildAcceptV3TodayInspirationOptions(inspiration, draft);
      const result = await acceptV3TodayInspiration(
        v2Space.id,
        inspiration.id,
        acceptOptions,
        v2ActiveSessionToken
      );
      await refreshV2Content(v2Space.id, v2ActiveSessionToken);
      if (result.footprintArea && options.openFootprintPlan) {
        setSelectedRecordId(null);
        setRecordCommentDraft("");
        setIdeasMode("feed");
        setViewMode("footprints");
      }
      setSummaryNotice(
        result.footprintArea
          ? `已接下「${acceptOptions.title}」，并在足迹里生成待探索区域。`
          : `已接下「${acceptOptions.title}」，它已进入提案列表。`
      );
    } catch (caught) {
      setV2ContentError(caught instanceof Error ? caught.message : "接下今日灵感失败。");
    } finally {
      setV2ContentStatus("idle");
    }
  }

  async function handleDismissV3TodayInspirationCandidate(inspirationId: string) {
    if (!v2Space || !v2ActiveMember) return;
    setV2ContentStatus("inspiration");
    setV2ContentError(null);

    try {
      await dismissV3TodayInspiration(v2Space.id, inspirationId, v2ActiveSessionToken);
      await refreshV2Content(v2Space.id, v2ActiveSessionToken);
      setSummaryNotice("已从候选列表轻轻划掉这条今日灵感。");
    } catch (caught) {
      setV2ContentError(caught instanceof Error ? caught.message : "划掉今日灵感失败。");
    } finally {
      setV2ContentStatus("idle");
    }
  }

  async function handleSaveV3TodayInspirationCandidateAsMemory(
    inspiration: V3TodayInspiration,
    draft = createV3ServerInspirationDraft(inspiration)
  ) {
    if (!v2Space || !v2ActiveMember) return;
    if (
      draft.memoryVisibility === "shared" &&
      !window.confirm("存为共享记忆后，TA 也可以看到标题、内容和归类。继续吗？")
    ) {
      return;
    }

    setV2ContentStatus("inspiration");
    setV2ContentError(null);
    try {
      const memoryOptions = buildSaveV3TodayInspirationMemoryOptions(
        inspiration,
        draft,
        proposalLabels[inspiration.kindHint as ProposalKind]
      );
      const result = await saveV3TodayInspirationAsMemory(
        v2Space.id,
        inspiration.id,
        memoryOptions,
        v2ActiveSessionToken
      );
      await refreshV2Content(v2Space.id, v2ActiveSessionToken);
      setSelectedV2MemoryId(result.memory.id);
      setSelectedMemoryId(null);
      setViewMode("memories");
      setSummaryNotice(
        `已把「${memoryOptions.title}」存入${memoryOptions.visibility === "shared" ? "共享" : "私密"}记忆。`
      );
    } catch (caught) {
      setV2ContentError(caught instanceof Error ? caught.message : "存入今日灵感失败。");
    } finally {
      setV2ContentStatus("idle");
    }
  }

  async function handleLightV3PlannedFootprintArea(area: V3FootprintArea) {
    if (!v2Space || !v2ActiveMember || area.source !== "proposal") return;
    setV2ContentStatus("footprint");
    setV2ContentError(null);

    try {
      await lightV3PlannedFootprintArea(
        v2Space.id,
        area.id,
        { confirmLight: true },
        v2ActiveSessionToken
      );
      await refreshV2Content(v2Space.id, v2ActiveSessionToken);
      setSummaryNotice(`已把「${area.name}」点亮为共同足迹区域，并自动生成一条共享回看记录。`);
    } catch (caught) {
      setV2ContentError(caught instanceof Error ? caught.message : "点亮足迹区域失败。");
    } finally {
      setV2ContentStatus("idle");
    }
  }

  async function handleSaveV3FootprintAreaAsMemory(area: V3FootprintArea) {
    if (!v2Space || !v2ActiveMember || area.source === "proposal" || area.relatedMemoryCardId) return;
    if (
      area.visibility === "shared" &&
      !window.confirm("存入共享记忆后，TA 也可以看到区域名称、备注和归类。继续吗？")
    ) {
      return;
    }
    setV2ContentStatus("footprint");
    setV2ContentError(null);

    try {
      const visibility: V2MemoryVisibility = area.visibility === "shared" ? "shared" : "private";
      const result = await saveV3FootprintAreaAsMemory(
        v2Space.id,
        area.id,
        {
          visibility,
          title: area.name,
          content: `我们点亮了「${area.name}」：${area.note}\n\n这张卡片来自足迹区域，只保存片区纪念，不保存精确路线。`,
          tags: ["足迹", area.visibility === "shared" ? "共同区域" : "私密地点"],
          sheetId: "plans",
          confirmShared: visibility === "shared"
        },
        v2ActiveSessionToken
      );
      await refreshV2Content(v2Space.id, v2ActiveSessionToken);
      setSelectedV2MemoryId(result.memory.id);
      setSelectedMemoryId(null);
      setViewMode("memories");
      setSummaryNotice(`已把足迹「${area.name}」沉淀为记忆卡片。`);
    } catch (caught) {
      setV2ContentError(caught instanceof Error ? caught.message : "存入记忆失败。");
    } finally {
      setV2ContentStatus("idle");
    }
  }

  async function handleGenerateV3FootprintAreaInspiration(area: V3FootprintArea) {
    if (!v2Space || !v2ActiveMember || area.source === "proposal" || area.visibility !== "shared") return;
    setV2ContentStatus("inspiration");
    setV2ContentError(null);
    setV3ServerInspirationNotice({
      state: "loading",
      message: "正在从足迹准备附近支线候选。",
      detail: "它只会进入今日灵感候选列表，不会自动创建正式提案。"
    });

    try {
      const result = await generateV3FootprintAreaInspiration(v2Space.id, area.id, v2ActiveSessionToken);
      await refreshV2Content(v2Space.id, v2ActiveSessionToken);
      setV3ServerInspirationNotice({
        state: "fallback",
        message: result.existing ? "这个足迹附近支线候选已经在列表里。" : "已从足迹生成附近支线候选。",
        detail: `「${result.inspiration.title}」仍是今日灵感候选；接下前可以继续编辑分类、标题和说明。`
      });
      setSelectedRecordId(null);
      setRecordCommentDraft("");
      setIdeasMode("feed");
      setIdeasInspirationCollapsed(false);
      setViewMode("drafts");
      setSummaryNotice(
        result.existing
          ? `「${result.inspiration.title}」已在今日灵感候选列表里。`
          : `已从足迹「${area.name}」生成今日灵感候选。`
      );
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "从足迹生成今日灵感失败。";
      setV3ServerInspirationNotice({
        state: "error",
        message: "足迹暂时没有生成新的候选；已有内容不会改变。",
        detail: message
      });
      setV2ContentError(message);
    } finally {
      setV2ContentStatus("idle");
    }
  }

  async function saveWithUploadedFootprintPhotos(
    spaceId: string, token: string, photos: File[], save: (photoIds: string[]) => Promise<V2SharedRecord>
  ): Promise<V2SharedRecord> {
    const photoIds: string[] = [];
    let saved: V2SharedRecord | undefined;
    try {
      for (const photo of photos) {
        const asset = await uploadV2MediaAsset(spaceId, {
          kind: "image", filename: photo.name, mimeType: photo.type,
          dataBase64: await readFileAsBase64(photo), title: photo.name
        }, token);
        photoIds.push(asset.id);
      }
      saved = await save(photoIds);
      return saved;
    } finally {
      const unused = photoIds.filter((id) => !saved?.mediaAssetIds.includes(id));
      await Promise.allSettled(unused.map((id) => deleteV2MediaAsset(spaceId, id, token)));
    }
  }

  async function handleRecordFootprintVisit(
    destination: V3FootprintVisitDestination, draft: FootprintVisitDraft, photos: File[]
  ): Promise<string | undefined> {
    if (v2Space && v2ActiveSessionToken) {
      const { id: spaceId } = v2Space;
      const token = v2ActiveSessionToken;
      const record = await saveWithUploadedFootprintPhotos(spaceId, token, photos, (photoIds) =>
        recordV3FootprintVisit(spaceId, { ...draft, destination, mediaAssetIds: photoIds, confirmShared: true }, token)
      );
      await refreshV2Content(spaceId, token);
      return record.visit?.footprintAreaId;
    }

    const recorded = spaceData.records.find((record) => record.id === draft.id);
    if (recorded) return recorded.visit?.footprintAreaId;
    let area = "areaId" in destination
      ? spaceData.footprintAreas.find((item) => item.id === destination.areaId && item.visibility === "shared")
      : spaceData.footprintAreas.find((item) => item.visibility === "shared" && item.placeId === destination.place.placeId);
    if (!area && "place" in destination) {
      area = createFootprintArea({
        ...destination.place, visibility: "shared", createdBy: activeActor, source: "manual", note: "一起到过的地方。"
      });
    }
    if (!area) throw new Error("请先选择要记录的共享地点。");
    const visitArea = { ...area, source: area.source === "proposal" ? "manual" as const : area.source };

    const { id, content, ...details } = draft;
    const record: SharedRecord = {
      id,
      content,
      author: activeActor,
      memoryCardIds: [],
      mediaAssetIds: await saveLocalFootprintPhotos(photos),
      visit: { ...details, footprintAreaId: visitArea.id, placeName: visitArea.name },
      createdAt: new Date().toISOString()
    };
    setSpaceData((current) => ({
      ...current,
      footprintAreas: [visitArea, ...current.footprintAreas.filter((item) => item.id !== visitArea.id)],
      records: [record, ...current.records]
    }));
    return visitArea.id;
  }

  async function removeUnusedLocalVisitPhotos(recordId: string, photoIds: string[]) {
    const unused = photoIds.filter((id) =>
      !spaceData.footprintAreas.some((area) => area.coverMediaId === id) &&
      !spaceData.records.some((item) => item.id !== recordId && item.mediaAssetIds?.includes(id))
    );
    await Promise.allSettled(unused.map((id) => deleteLocalFootprintCover(id)));
  }

  async function handleUpdateFootprintVisit(
    { id, content, ...details }: FootprintVisitDraft, photos: File[], retainedPhotoIds: string[]
  ): Promise<void> {
    if (v2Space && v2ActiveSessionToken) {
      const { id: spaceId } = v2Space;
      const token = v2ActiveSessionToken;
      await saveWithUploadedFootprintPhotos(spaceId, token, photos, (newPhotoIds) =>
        updateV3FootprintVisit(spaceId, id, {
          ...details, content, mediaAssetIds: [...retainedPhotoIds, ...newPhotoIds]
        }, token)
      );
      await refreshV2Content(spaceId, token);
      return;
    }

    const original = spaceData.records.find((item) => item.id === id);
    if (!original?.visit || original.author !== activeActor) throw new Error("只有记录人可以编辑这次到访。");
    const originalPhotoIds = original.mediaAssetIds ?? [];
    const kept = originalPhotoIds.filter((photoId) => retainedPhotoIds.includes(photoId));
    const newPhotoIds = await saveLocalFootprintPhotos(photos);
    const updated: SharedRecord = {
      ...original,
      content,
      mediaAssetIds: [...kept, ...newPhotoIds],
      visit: { ...details, footprintAreaId: original.visit.footprintAreaId, placeName: original.visit.placeName }
    };
    setSpaceData((current) => ({
      ...current,
      records: current.records.map((record) => record.id === id ? updated : record)
    }));
    await removeUnusedLocalVisitPhotos(id, originalPhotoIds.filter((photoId) => !kept.includes(photoId)));
  }

  async function handleDeleteFootprintVisit(recordId: string): Promise<void> {
    if (v2Space && v2ActiveSessionToken) {
      await deleteV3FootprintVisit(v2Space.id, recordId, v2ActiveSessionToken);
      await refreshV2Content(v2Space.id, v2ActiveSessionToken);
      return;
    }

    const record = spaceData.records.find((item) => item.id === recordId && item.visit);
    if (!record || record.author !== activeActor) throw new Error("只有记录人可以删除这次到访。");

    setSpaceData((current) => ({
      ...current,
      records: current.records.filter((item) => item.id !== recordId),
      memories: current.memories.map((memory) => memory.sourceRecordId === recordId
        ? { ...memory, sourceRecordId: undefined }
        : memory),
      footprintAreas: current.footprintAreas.map((area) => area.relatedRecordId === recordId
        ? { ...area, relatedRecordId: undefined }
        : area)
    }));
    await removeUnusedLocalVisitPhotos(recordId, record.mediaAssetIds ?? []);
  }

  async function handleSaveSearchedFootprintPlace(place: FootprintPlace) {
    const center = {
      lat: place.lat,
      lng: place.lng,
      coordinateSystem: place.coordinateSystem
    };
    const note = "通过地图地点选择添加的足迹纪念。";

    if (v2Space && v2ActiveMember) {
      setV2ContentStatus("footprint");
      setV2ContentError(null);
      try {
        await createV3FootprintArea(
          v2Space.id,
          {
            visibility: "private",
            name: place.name,
            placeId: place.id,
            address: place.address,
            city: place.city,
            note,
            category: place.category,
            phoneNumber: place.phoneNumber,
            detailUrl: place.detailUrl,
            representativeImageUrl: place.representativeImageUrl,
            center,
            radiusMeters: 120,
            source: "manual"
          },
          v2ActiveSessionToken
        );
        await refreshV2Content(v2Space.id, v2ActiveSessionToken);
        setSummaryNotice(`已把「${place.name}」添加到你的私密足迹纪念。`);
      } catch (caught) {
        setV2ContentError(caught instanceof Error ? caught.message : "添加地图地点到足迹失败。");
        throw caught;
      } finally {
        setV2ContentStatus("idle");
      }
      return;
    }

    const area = createFootprintArea({
      name: place.name,
      note,
      visibility: "private",
      createdBy: activeActor,
      source: "manual",
      center,
      placeId: place.id,
      address: place.address,
      city: place.city,
      category: place.category,
      phoneNumber: place.phoneNumber,
      detailUrl: place.detailUrl,
      representativeImageUrl: place.representativeImageUrl
    });
    setSpaceData((current) => ({
      ...current,
      footprintAreas: [area, ...current.footprintAreas]
    }));
    setSelectedFootprintAreaId(area.id);
    setSummaryNotice(`已把「${place.name}」添加到你的私密足迹纪念。`);
  }

  async function handleUpdateFootprintFavorite(
    place: FootprintFavoritePlace, action: FootprintWishlistPriority | "remove" | "togglePrivate"
  ) {
    const isWishlist = action !== "togglePrivate";
    const wishlistPriority = action === "want" || action === "must" ? action : undefined;
    const matchesPlace = (favorite: FootprintFavoritePlace) =>
      favorite.placeId === place.placeId && Boolean(favorite.wishlistPriority) === isWishlist;

    if (v2Space && v2ActiveSessionToken) {
      const favorite = v2Content?.footprintFavorites.find(matchesPlace);
      if (action === "remove" || (action === "togglePrivate" && favorite)) {
        if (favorite) await removeV3FootprintFavorite(v2Space.id, favorite.id, v2ActiveSessionToken);
      } else {
        await saveV3FootprintFavorite(v2Space.id, { ...place, wishlistPriority }, v2ActiveSessionToken);
      }
      await refreshV2Content(v2Space.id, v2ActiveSessionToken);
      return;
    }

    setSpaceData((current) => {
      const favorite = current.footprintFavorites.find((item) =>
        matchesPlace(item) && (isWishlist || item.createdBy === activeActor)
      );
      if (action === "remove" || (action === "togglePrivate" && favorite)) {
        return { ...current, footprintFavorites: current.footprintFavorites.filter((item) => item.id !== favorite?.id) };
      }
      return {
        ...current,
        footprintFavorites: favorite
          ? current.footprintFavorites.map((item) => item.id === favorite.id ? { ...item, wishlistPriority } : item)
          : [saveLocalFootprintFavorite({ ...place, createdBy: activeActor, wishlistPriority }), ...current.footprintFavorites]
      };
    });
  }

  async function handleUpdateLocalFootprintVisitNote(areaId: string, content: string) {
    const area = spaceData.footprintAreas.find((item) => item.id === areaId);
    if (!area || (area.visibility === "private" && area.createdBy !== activeActor)) return;
    const visitNotes = area.visitNotes ?? [];
    const nextNotes = content.trim()
      ? [
          ...visitNotes.filter((note) => note.memberId !== activeActor),
          { memberId: activeActor, content: content.trim(), updatedAt: new Date().toISOString() }
        ]
      : visitNotes.filter((note) => note.memberId !== activeActor);
    setSpaceData((current) => ({
      ...current,
      footprintAreas: current.footprintAreas.map((item) => item.id === areaId ? { ...item, visitNotes: nextNotes } : item)
    }));
  }

  async function handleUpdateServerFootprintVisitNote(areaId: string, content: string) {
    if (!v2Space || !v2ActiveMember) return;
    setV2ContentStatus("footprint");
    setV2ContentError(null);
    try {
      await updateV3FootprintAreaVisitNote(v2Space.id, areaId, content, v2ActiveSessionToken);
      await refreshV2Content(v2Space.id, v2ActiveSessionToken);
    } catch (caught) {
      setV2ContentError(caught instanceof Error ? caught.message : "保存足迹游玩备注失败。");
      throw caught;
    } finally {
      setV2ContentStatus("idle");
    }
  }

  async function handleUpdateLocalFootprintCover(areaId: string, file: File | null) {
    const area = spaceData.footprintAreas.find((item) => item.id === areaId);
    if (!area || area.createdBy !== activeActor) return;
    if (file && file.size > V2_MEDIA_UPLOAD_MAX_BYTES) throw new Error(`照片请控制在 ${formatBytes(V2_MEDIA_UPLOAD_MAX_BYTES)} 以内。`);
    const nextCoverId = file ? await saveLocalFootprintCover(file) : undefined;
    const previousCoverId = area.coverMediaId;
    setSpaceData((current) => ({
      ...current,
      footprintAreas: current.footprintAreas.map((item) => item.id === areaId ? { ...item, coverMediaId: nextCoverId } : item)
    }));
    if (previousCoverId) await deleteLocalFootprintCover(previousCoverId);
  }

  async function handleUpdateServerFootprintCover(area: V3FootprintArea, file: File | null) {
    if (!v2Space || !v2ActiveMember) return;
    if (area.visibility === "shared" && !window.confirm("这张地点实拍照片会对 TA 可见，继续吗？")) return;
    const maxBytes = apiHealth?.v2MediaUpload?.maxBytes ?? V2_MEDIA_UPLOAD_MAX_BYTES;
    if (file && file.size > maxBytes) throw new Error(`照片请控制在 ${formatBytes(maxBytes)} 以内。`);

    setV2ContentStatus("footprint");
    setV2ContentError(null);
    let uploadedAssetId: string | null = null;
    let coverWasUpdated = false;
    try {
      if (file) {
        const mediaAsset = await uploadV2MediaAsset(
          v2Space.id,
          {
            kind: "image",
            filename: file.name,
            mimeType: file.type,
            dataBase64: await readFileAsBase64(file),
            title: `${area.name}实拍照片`
          },
          v2ActiveSessionToken
        );
        uploadedAssetId = mediaAsset.id;
      }
      await updateV3FootprintAreaCover(
        v2Space.id,
        area.id,
        { mediaAssetId: uploadedAssetId, confirmShared: area.visibility === "shared" },
        v2ActiveSessionToken
      );
      coverWasUpdated = true;
      if (area.coverMediaAssetId && area.coverMediaAssetId !== uploadedAssetId) {
        await deleteV2MediaAsset(v2Space.id, area.coverMediaAssetId, v2ActiveSessionToken).catch(() => undefined);
      }
      await refreshV2Content(v2Space.id, v2ActiveSessionToken);
    } catch (caught) {
      if (uploadedAssetId && !coverWasUpdated) {
        await deleteV2MediaAsset(v2Space.id, uploadedAssetId, v2ActiveSessionToken).catch(() => undefined);
      }
      setV2ContentError(caught instanceof Error ? caught.message : "保存地点实拍照片失败。");
      throw caught;
    } finally {
      setV2ContentStatus("idle");
    }
  }

  async function handleShareV3PrivateFootprintArea(area: V3FootprintArea) {
    if (!v2Space || !v2ActiveMember || area.visibility !== "private") return;
    if (!window.confirm("转为共享足迹后，TA 也可以看到区域名称、时间和备注。继续吗？")) return;
    setV2ContentStatus("footprint");
    setV2ContentError(null);

    try {
      await shareV3PrivateFootprintArea(v2Space.id, area.id, v2ActiveSessionToken);
      await refreshV2Content(v2Space.id, v2ActiveSessionToken);
      setSummaryNotice(`已把私密足迹「${area.name}」转为双方可见。`);
    } catch (caught) {
      setV2ContentError(caught instanceof Error ? caught.message : "私密足迹转共享失败。");
    } finally {
      setV2ContentStatus("idle");
    }
  }

  async function handleDeleteV3PrivateFootprintArea(area: V3FootprintArea) {
    if (!v2Space || !v2ActiveMember || area.visibility !== "private") return;
    if (!window.confirm("删除私密足迹只会移除当前成员自己的私密标记。继续吗？")) return;
    setV2ContentStatus("footprint");
    setV2ContentError(null);

    try {
      await deleteV3PrivateFootprintArea(v2Space.id, area.id, v2ActiveSessionToken);
      if (area.coverMediaAssetId) {
        await deleteV2MediaAsset(v2Space.id, area.coverMediaAssetId, v2ActiveSessionToken).catch(() => undefined);
      }
      await refreshV2Content(v2Space.id, v2ActiveSessionToken);
      setSummaryNotice(`已删除私密足迹「${area.name}」。`);
    } catch (caught) {
      setV2ContentError(caught instanceof Error ? caught.message : "删除私密足迹失败。");
    } finally {
      setV2ContentStatus("idle");
    }
  }

  async function handleUpdateV3SharedFootprintAreaDeleteRequest(
    area: V3FootprintArea,
    action: ServerFootprintDeleteAction
  ) {
    if (!v2Space || !v2ActiveMember || area.source === "proposal" || area.visibility !== "shared") return;
    if (
      action === "request" &&
      !window.confirm("共享足迹区域需要 TA 同意后才会删除。现在先发起删除确认吗？")
    ) {
      return;
    }
    if (
      action === "approve" &&
      !window.confirm("同意后这个共享足迹区域会从双方视角移除。继续吗？")
    ) {
      return;
    }

    setV2ContentStatus("footprint");
    setV2ContentError(null);

    try {
      const result = await updateV3SharedFootprintAreaDeleteRequest(
        v2Space.id,
        area.id,
        action,
        v2ActiveSessionToken
      );
      if (!result.footprintArea && area.coverMediaAssetId) {
        await deleteV2MediaAsset(v2Space.id, area.coverMediaAssetId, v2ActiveSessionToken).catch(() => undefined);
      }
      await refreshV2Content(v2Space.id, v2ActiveSessionToken);
      setSummaryNotice(
        result.footprintArea
          ? action === "withdraw"
            ? `已撤回足迹「${area.name}」的删除请求。`
            : `已为足迹「${area.name}」发起删除确认。`
          : `已删除共享足迹「${area.name}」。`
      );
    } catch (caught) {
      setV2ContentError(caught instanceof Error ? caught.message : "更新足迹删除确认失败。");
    } finally {
      setV2ContentStatus("idle");
    }
  }

  function openComposer() {
    spaceComposer.reset();
    setViewMode("drafts");
    setIdeasMode("compose");
    setSelectedRecordId(null);
    setRecordCommentDraft("");
    setActiveDraft(null);
    setComposerActor(activeActor);
    setDraftContent("");
    setCandidates([]);
    setSelectedCandidateIds(new Set());
    setConfirmedCandidateIds(new Set());
    setPublishMemoryIds(new Set());
    setError(null);
    setOrganizeStatus("AI 只会在你点击“帮我整理”后出现。");
  }

  function openDraft(draft: Draft) {
    setViewMode("drafts");
    setIdeasMode("compose");
    const draftMemories = spaceData.memories.filter((memory) => memory.sourceDraftId === draft.id && !memory.sourceRecordId);
    setActiveDraft(draft);
    setComposerActor(draft.author);
    setDraftContent(draft.content);
    setCandidates([]);
    setSelectedCandidateIds(new Set());
    setConfirmedCandidateIds(new Set());
    setPublishMemoryIds(new Set(draftMemories.map((memory) => memory.id)));
    setError(null);
    setOrganizeStatus("已从草稿箱取回，可以继续整理或发布。");
  }

  function ensureDraft(): Draft {
    if (activeDraft) {
      const updated = { ...activeDraft, content: draftContent, updatedAt: new Date().toISOString() };
      setActiveDraft(updated);
      setSpaceData((current) => ({
        ...current,
        drafts: current.drafts.map((draft) => (draft.id === updated.id ? updated : draft))
      }));
      return updated;
    }

    const draft = createDraft(composerActor, draftContent);
    setActiveDraft(draft);
    setSpaceData((current) => ({ ...current, drafts: [draft, ...current.drafts] }));
    return draft;
  }

  async function saveAndCloseDraft(returnToFeed = false) {
    if (v2Space && draftContent.trim()) {
      await spaceComposer.run(async () => {
        await spaceComposer.save(draftContent.trim());
        clearComposerState();
        if (returnToFeed) setIdeasMode("feed");
        await refreshV2Content();
      }, setV2ContentError);
      return;
    }
    if (draftContent.trim()) {
      ensureDraft();
    }
    clearComposerState();
    if (returnToFeed) setIdeasMode("feed");
  }

  function discardCurrentDraft() {
    if (v2Space) {
      void spaceComposer.run(async () => {
        await spaceComposer.discard();
        clearComposerState();
        await refreshV2Content();
      }, setV2ContentError);
      return;
    }
    const draftId = activeDraft?.id;
    setSpaceData((current) => ({
      ...current,
      drafts: draftId ? current.drafts.filter((draft) => draft.id !== draftId) : current.drafts
    }));
    clearComposerState();
  }

  function clearComposerState() {
    spaceComposer.reset();
    setActiveDraft(null);
    setDraftContent("");
    setCandidates([]);
    setSelectedCandidateIds(new Set());
    setConfirmedCandidateIds(new Set());
    setPublishMemoryIds(new Set());
    setError(null);
    setOrganizeStatus("AI 只会在你点击“帮我整理”后出现。");
  }

  async function handleOrganize() {
    if (!draftContent.trim()) return;
    setIsOrganizing(true);
    setError(null);
    setOrganizeStatus("正在把草稿整理成候选记忆...");

    try {
      if (!v2Space) ensureDraft();
      const nextCandidates = dedupeCandidates(await organizeMemory(draftContent.trim(), emailUserId));
      setCandidates(nextCandidates);
      setSelectedCandidateIds(new Set(nextCandidates.map((candidate) => candidate.id)));
      setConfirmedCandidateIds(new Set());
      setOrganizeStatus(`已生成 ${nextCandidates.length} 条候选记忆。你可以先改措辞，再决定保存哪些。`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "整理失败。");
      setOrganizeStatus("整理没有完成，草稿仍然只在你这里。可以稍后重试。");
    } finally {
      setIsOrganizing(false);
    }
  }

  function confirmSelectedCandidates() {
    if (!selectedCandidateIds.size) return;
    const selectedCandidates = candidates.filter(
      (candidate) => selectedCandidateIds.has(candidate.id) && !confirmedCandidateIds.has(candidate.id)
    );
    if (!selectedCandidates.length) return;

    if (v2Space) {
      void spaceComposer.run(async () => {
        const source = await spaceComposer.save(draftContent.trim());
        for (const candidate of selectedCandidates) {
          const memory = await spaceComposer.saveCandidate(source, candidate);
          setConfirmedCandidateIds(current => new Set(current).add(candidate.id));
          setV2Content(current => current && { ...current, memories: [memory, ...current.memories] });
        }
        setOrganizeStatus("选中的候选记忆已保存为私密卡片。发布记录时可以选择是否共享它们。");
      }, setV2ContentError);
      return;
    }
    const draft = ensureDraft();
    const memoryCards = selectedCandidates.map((candidate) => createMemoryCard(candidate, draft.id, draft.author));
    setSpaceData((current) => ({
      ...current,
      memories: [...memoryCards, ...current.memories]
    }));
    setConfirmedCandidateIds((current) => new Set([...current, ...selectedCandidates.map((candidate) => candidate.id)]));
    setPublishMemoryIds((current) => new Set([...current, ...memoryCards.map((memory) => memory.id)]));
    setSelectedMemoryId(memoryCards[0]?.id ?? selectedMemoryId);
    setOrganizeStatus("选中的候选记忆已保存为私密卡片。发布记录时可以选择是否共享它们。");
  }

  function toggleCandidate(candidateId: string) {
    setSelectedCandidateIds((current) => {
      const next = new Set(current);
      if (next.has(candidateId)) {
        next.delete(candidateId);
      } else {
        next.add(candidateId);
      }
      return next;
    });
  }

  function togglePublishMemory(memoryId: string) {
    setPublishMemoryIds((current) => {
      const next = new Set(current);
      if (next.has(memoryId)) {
        next.delete(memoryId);
      } else {
        next.add(memoryId);
      }
      return next;
    });
  }

  function updateCandidate(candidateId: string, field: "title" | "content" | "sheetId", value: string) {
    setCandidates((current) =>
      current.map((candidate) => {
        if (candidate.id !== candidateId) return candidate;
        if (field === "sheetId") return { ...candidate, sheetId: (value || undefined) as SheetId | undefined };
        return { ...candidate, [field]: value };
      })
    );
  }

  function updateMemoryCard(memoryId: string, field: "title" | "content" | "sheetId", value: string) {
    setSpaceData((current) => ({
      ...current,
      memories: current.memories.map((memory) => {
        if (memory.id !== memoryId) return memory;
        if (field === "sheetId") {
          return { ...memory, sheetId: (value || undefined) as SheetId | undefined, updatedAt: new Date().toISOString() };
        }
        return { ...memory, [field]: value, updatedAt: new Date().toISOString() };
      })
    }));
  }

  function addManualMemoryCard() {
    if (!memoryFormTitle.trim() || !memoryFormContent.trim()) return;
    if (
      memoryFormVisibility === "shared" &&
      !window.confirm("保存为共享卡片后，TA 也可以看到。继续吗？")
    ) {
      return;
    }

    const sourceInspiration = memoryFormInspirationId
      ? spaceData.inspirations.find((inspiration) => inspiration.id === memoryFormInspirationId)
      : null;
    const memory = sourceInspiration
      ? {
          ...createMemoryCardFromInspiration(sourceInspiration, memoryFormVisibility, activeActor),
          title: memoryFormTitle.trim(),
          content: memoryFormContent.trim(),
          sheetId: memoryFormSheetId || undefined
        }
      : createManualMemoryCard({
          owner: activeActor,
          visibility: memoryFormVisibility,
          title: memoryFormTitle.trim(),
          content: memoryFormContent.trim(),
          sheetId: memoryFormSheetId || undefined
        });

    setSpaceData((current) => ({
      ...current,
      memories: [memory, ...current.memories],
      inspirations: memoryFormInspirationId
        ? current.inspirations.map((inspiration) =>
            inspiration.id === memoryFormInspirationId
              ? { ...inspiration, status: "saved", updatedAt: new Date().toISOString() }
              : inspiration
          )
        : current.inspirations
    }));
    setSelectedMemoryId(memory.id);
    setMemoryFormTitle("");
    setMemoryFormContent("");
    setMemoryFormSheetId("");
    setMemoryFormVisibility("private");
    setMemoryFormInspirationId(null);
    setMemoryFormOpen(false);
  }

  function generateWeeklySuggestions() {
    const seeds = createWeeklySuggestionSeeds(spaceData, activeActor);
    if (!seeds.length) {
      setSummaryNotice("当前共享内容还不多，整理建议箱先保持安静。");
      return;
    }

    const suggestions = seeds.map((seed) => createSuggestion(seed));
    setSpaceData((current) => ({ ...current, suggestions: [...suggestions, ...current.suggestions] }));
    setSuggestionInboxOpen(true);
    setSummaryNotice(`已为${actorLabels[activeActor]}生成 ${suggestions.length} 条整理建议。`);
  }

  async function generateTodayInspirations(options: InspirationGenerationOptions) {
    const context: InspirationSharedContext = {
      sharedRecords: spaceData.records.slice(0, 5).map((record) => ({ content: describeSharedRecordForInspiration(record).slice(0, 160) })),
      sharedMemories: spaceData.memories.filter((item) => item.visibility === "shared").slice(0, 10)
        .map(({ title, content, tags }) => ({ title: title.slice(0, 80), content: content.slice(0, 180), tags: tags.slice(0, 5).map((tag) => tag.slice(0, 30)) })),
      acceptedProposals: spaceData.proposals.filter((item) => item.status !== "abandoned").slice(0, 8)
        .map(({ title, note }) => ({ title: title.slice(0, 80), note: note.slice(0, 150) })),
      sharedFootprintAreas: spaceData.footprintAreas.filter((item) => item.visibility === "shared" && item.source !== "proposal")
        .slice(0, 14).map(({ name, category }) => ({ name: name.slice(0, 80), category: category?.slice(0, 80) }))
    };
    setTodayInspirationStatus("");

    const limit = options.batchMode === "more" ? 5 : 3;
    const localSuggestions: InspirationSeed[] = buildTodayInspirationSeeds({ ...context, city: options.city, preference: options.preference })
      .map((seed) => ({ ...seed, source: "aiFallback" }));
    let seeds: InspirationSeed[];
    try {
      const result = await generateLocalTodayInspirations({
        ...options,
        avoidTitles: spaceData.inspirations.filter((item) => item.owner === activeActor).slice(0, 12)
          .map(({ title }) => title.slice(0, 80))
      }, context);
      seeds = result.seeds;
      setTodayInspirationStatus(result.provider.status === "fallback" ? result.provider.message : "");
    } catch (caught) {
      if (caught instanceof Error && caught.message.includes("稍后再看看")) {
        setTodayInspirationStatus(caught.message);
        return;
      }
      seeds = localSuggestions;
      setTodayInspirationStatus("联网暂不可用，已用内置建议准备周末建议。");
    }

    setSpaceData((current) => {
      const recentTitles = current.inspirations.filter((item) => item.owner === activeActor).slice(0, 12).map((item) => item.title);
      const batch = assembleInspirationBatch({ candidates: seeds, localSuggestions, recentTitles, limit });
      const next = batch.map((seed) => createTodayInspiration({ ...seed, owner: activeActor }));
      return {
        ...current,
        inspirations: [...next, ...current.inspirations.map((item) =>
          item.owner === activeActor && item.status === "candidate"
            ? { ...item, status: "dismissed" as const, updatedAt: new Date().toISOString() }
            : item)]
      };
    });
  }

  function startAcceptInspiration(inspiration: TodayInspiration) {
    setProposalInspirationId(inspiration.id);
    setProposalKind(inspiration.kindHint);
    setProposalTitle(inspiration.title);
    setProposalNote(`${inspiration.content}\n\n出现原因：${inspiration.reason}`);
    setProposalFormOpen(true);
  }

  function startSaveInspirationAsMemory(inspiration: TodayInspiration) {
    setMemoryFormInspirationId(inspiration.id);
    setMemoryFormVisibility("private");
    setMemoryFormTitle(inspiration.title);
    setMemoryFormContent(`${inspiration.content}\n\n出现原因：${inspiration.reason}`);
    setMemoryFormSheetId("plans");
    setMemoryFormOpen(true);
    setViewMode("memories");
  }

  function dismissInspiration(inspirationId: string) {
    setSpaceData((current) => ({
      ...current,
      inspirations: current.inspirations.map((inspiration) =>
        inspiration.id === inspirationId
          ? { ...inspiration, status: "dismissed", updatedAt: new Date().toISOString() }
          : inspiration
      )
    }));
  }

  function lightPlannedFootprintArea(areaId: string) {
    const area = spaceData.footprintAreas.find((item) => item.id === areaId);
    if (!area || area.source !== "proposal") return;

    setSpaceData((current) => ({
      ...current,
      footprintAreas: current.footprintAreas.map((item) =>
        item.id === areaId
          ? {
              ...item,
              source: "manual",
              litAt: new Date().toISOString(),
              note: `${item.note}\n\n已手动点亮为共同区域；这里只保存片区纪念，不保存精确路线。`
            }
          : item
      )
    }));
    setSelectedFootprintAreaId(areaId);
  }

  function shareFootprintArea(areaId: string) {
    const area = spaceData.footprintAreas.find((item) => item.id === areaId);
    if (!area || area.visibility === "shared") return;
    if (area.createdBy !== activeActor) return;
    if (!window.confirm("转为共享足迹后，TA 也可以看到这个区域名称、时间和备注。继续吗？")) return;

    setSpaceData((current) => ({
      ...current,
      footprintAreas: current.footprintAreas.map((item) =>
        item.id === areaId
          ? {
              ...item,
              visibility: "shared",
              note: item.note.replace("这是手动保存的私密位置灵感", "这是手动确认的共同区域纪念"),
              deleteRequestedBy: undefined,
              deleteRequestedAt: undefined
            }
          : item
      )
    }));
  }

  function updateFootprintAreaDeleteRequest(areaId: string) {
    const area = spaceData.footprintAreas.find((item) => item.id === areaId);
    if (!area) return;

    if (area.visibility === "shared") {
      if (!area.deleteRequestedBy) {
        if (!window.confirm("要发起删除这个共享足迹区域吗？需要 TA 也同意后才会真正删除。")) return;
        setSpaceData((current) => ({
          ...current,
          footprintAreas: current.footprintAreas.map((item) =>
            item.id === areaId
              ? { ...item, deleteRequestedBy: activeActor, deleteRequestedAt: new Date().toISOString() }
              : item
          )
        }));
        return;
      }

      if (area.deleteRequestedBy === activeActor) {
        if (!window.confirm("要撤回这次共享足迹删除请求吗？撤回后，这个区域会继续保留。")) return;
        setSpaceData((current) => ({
          ...current,
          footprintAreas: current.footprintAreas.map((item) =>
            item.id === areaId ? { ...item, deleteRequestedBy: undefined, deleteRequestedAt: undefined } : item
          )
        }));
        return;
      }

      const requesterLabel = actorLabels[area.deleteRequestedBy];
      if (!window.confirm(`${requesterLabel} 已发起删除这个共享足迹区域。你同意后，它会从足迹中移除。`)) {
        return;
      }
    } else if (!window.confirm("确认删除这个私密足迹标记吗？这个动作不会通知 TA。")) {
      return;
    }

    if (area.coverMediaId) void deleteLocalFootprintCover(area.coverMediaId).catch(() => undefined);
    setSpaceData((current) => ({
      ...current,
      records: current.records.map((record) => record.visit?.footprintAreaId === areaId
        ? { ...record, visit: { ...record.visit, footprintAreaId: undefined } }
        : record),
      footprintAreas: current.footprintAreas.filter((item) => item.id !== areaId)
    }));
    setSelectedFootprintAreaId((current) => (current === areaId ? null : current));
  }

  function saveFootprintAreaAsMemory(area: FootprintArea) {
    const memory = createManualMemoryCard({
      owner: activeActor,
      visibility: area.visibility,
      title: area.name,
      content: `${area.note}\n\n足迹时间：${new Date(area.litAt).toLocaleString("zh-CN", { hour12: false })}`,
      sheetId: "plans"
    });

    setSpaceData((current) => ({
      ...current,
      memories: [memory, ...current.memories],
      footprintAreas: current.footprintAreas.map((currentArea) =>
        currentArea.id === area.id ? { ...currentArea, relatedMemoryId: memory.id } : currentArea
      )
    }));
    setSelectedMemoryId(memory.id);
    setSelectedV2MemoryId(null);
    setViewMode("memories");
  }

  async function askOrganizationQuestion() {
    if (!aiQuestion.trim()) return;
    setIsAskingAi(true);
    setAiQuestionError(null);
    setAiAnswer(null);
    setAiQuestionContextSummary(null);

    try {
      const context = v2ActiveMember ? [
        ...(v2Content?.memories ?? []).filter(item => item.visibility === "shared").slice(0, 12).map(item => ({
          type: "sharedMemory" as const, title: item.title.slice(0, 80), content: item.content.slice(0, 600),
          tags: item.tags.slice(0, 6).map(tag => tag.slice(0, 20))
        })),
        ...(v2Content?.records ?? []).slice(0, 6).map(item => ({
          type: "sharedRecord" as const, content: describeSharedRecord(item).slice(0, 600)
        }))
      ] : buildAiQuestionContext(spaceData, activeActor);
      const answer = await askAi(aiQuestion.trim(), context, emailUserId);
      setAiAnswer(answer);
      setAiQuestionContextSummary(summarizeAiQuestionContext(context));
    } catch (caught) {
      setAiQuestionError(caught instanceof Error ? caught.message : "AI 暂时没有回答。");
    } finally {
      setIsAskingAi(false);
    }
  }

  async function convertAiAnswerToSuggestion(suggestion: AiAnswerSuggestion) {
    const input = {
      source: "aiQuestion" as const,
      title: suggestion.title,
      content: suggestion.content,
      tags: suggestion.tags.length ? suggestion.tags : ["问 AI"],
      sheetId: suggestion.sheetId
    };
    if (v2Space) {
      setIsAskingAi(true);
      try {
        const saved = await createV2Suggestion(v2Space.id, input, v2ActiveSessionToken);
        setV2Content(current => current && { ...current, suggestions: [saved, ...current.suggestions] });
      } catch {
        setAiQuestionError("建议保存失败，请重试。");
        return;
      } finally {
        setIsAskingAi(false);
      }
    } else {
      const nextSuggestion = createSuggestion({ ...input, owner: activeActor });
      setSpaceData((current) => ({ ...current, suggestions: [nextSuggestion, ...current.suggestions] }));
    }
    setAiAnswer((current) => (current ? { ...current, suggestion: undefined } : current));
  }

  function updateSuggestion(suggestionId: string, field: "title" | "content" | "sheetId", value: string) {
    setSpaceData((current) => ({
      ...current,
      suggestions: current.suggestions.map((suggestion) => {
        if (suggestion.id !== suggestionId) return suggestion;
        if (field === "sheetId") {
          return { ...suggestion, sheetId: (value || undefined) as SheetId | undefined, updatedAt: new Date().toISOString() };
        }
        return { ...suggestion, [field]: value, updatedAt: new Date().toISOString() };
      })
    }));
  }

  function saveSuggestionAsMemory(suggestionId: string, visibility: MemoryVisibility) {
    const suggestion = spaceData.suggestions.find((item) => item.id === suggestionId);
    if (!suggestion) return;
    if (visibility === "shared" && !window.confirm("保存为共享卡片后，TA 也可以看到。继续吗？")) return;

    const memory = createMemoryCardFromSuggestion(suggestion, visibility);
    setSpaceData((current) => ({
      ...current,
      suggestions: current.suggestions.filter((item) => item.id !== suggestionId),
      memories: [memory, ...current.memories]
    }));
    setSelectedMemoryId(memory.id);
  }

  function ignoreSuggestion(suggestionId: string) {
    setSpaceData((current) => ({
      ...current,
      suggestions: current.suggestions.map((suggestion) =>
        suggestion.id === suggestionId
          ? { ...suggestion, status: "ignored", updatedAt: new Date().toISOString() }
          : suggestion
      )
    }));
  }

  function dismissSharedCardNotice(memoryId: string) {
    setSpaceData((current) => ({
      ...current,
      memories: current.memories.map((memory) =>
        memory.id === memoryId ? { ...memory, sharedNoticeDismissed: true } : memory
      )
    }));
  }

  function deleteMemoryCard(memoryId: string) {
    const memory = spaceData.memories.find((item) => item.id === memoryId);
    if (!memory) return;

    if (memory.visibility === "shared") {
      if (!memory.deleteRequestedBy) {
        if (!window.confirm("要发起删除这张共享卡片吗？需要 TA 也同意后才会真正删除。")) return;
        setSpaceData((current) => ({
          ...current,
          memories: current.memories.map((item) =>
            item.id === memoryId
              ? { ...item, deleteRequestedBy: activeActor, deleteRequestedAt: new Date().toISOString() }
              : item
          )
        }));
        return;
      }

      if (memory.deleteRequestedBy === activeActor) {
        if (!window.confirm("要撤回这次共享卡片删除请求吗？撤回后，这张卡片会继续保留。")) return;
        setSpaceData((current) => ({
          ...current,
          memories: current.memories.map((item) =>
            item.id === memoryId ? { ...item, deleteRequestedBy: undefined, deleteRequestedAt: undefined } : item
          )
        }));
        return;
      }

      const requesterLabel = actorLabels[memory.deleteRequestedBy];
      if (!window.confirm(`${requesterLabel} 已发起删除这张共享卡片。你同意后，它会从共享记忆中移除。`)) {
        return;
      }
    } else if (!window.confirm("确认删除这张私密卡片吗？删除后无法恢复。")) {
      return;
    }

    setSpaceData((current) => ({
      ...current,
      memories: current.memories.filter((item) => item.id !== memoryId),
      records: current.records.map((record) => ({
        ...record,
        memoryCardIds: record.memoryCardIds.filter((id) => id !== memoryId)
      }))
    }));
    setPublishMemoryIds((current) => {
      const next = new Set(current);
      next.delete(memoryId);
      return next;
    });
    setSelectedMemoryId((current) => (current === memoryId ? null : current));
  }

  function updateProposalStatus(proposalId: string, status: V2ProposalTerminalStatus) {
    const now = new Date().toISOString();
    setSpaceData((current) => ({
      ...current,
      proposals: current.proposals.map((proposal) =>
        proposal.id === proposalId && proposal.status === "active"
          ? { ...proposal, status, statusChangedBy: activeActor, statusChangedAt: now }
          : proposal
      )
    }));
  }

  function regenerateSummary() {
    setSummaryGeneratedAt(Date.now());
    setSummaryNotice("已根据当前记录、记忆卡片和提案重新生成。");
  }

  async function regenerateHomeSummary() {
    regenerateSummary();
    if (!v2Space || !v2ActiveMember) return;
    await handleGenerateV2Summary();
  }

  function addProposal() {
    if (!proposalTitle.trim()) return;
    const sourceInspiration = proposalInspirationId
      ? spaceData.inspirations.find((inspiration) => inspiration.id === proposalInspirationId)
      : null;
    const proposal = createProposal({
      kind: proposalKind,
      title: proposalTitle.trim(),
      note: proposalNote.trim() || "先把这个想法放进这里，之后再慢慢补细节。",
      createdBy: activeActor
    });
    const plannedFootprintArea =
      sourceInspiration?.place
        ? createFootprintArea({
            name: sourceInspiration.place.name,
            center: { lat: sourceInspiration.place.lat, lng: sourceInspiration.place.lng, coordinateSystem: sourceInspiration.place.coordinateSystem },
            note: describePlannedFootprint(proposal.title),
            visibility: "shared",
            createdBy: activeActor,
            source: "proposal",
            relatedProposalId: proposal.id
          })
        : null;

    setSpaceData((current) => ({
      ...current,
      proposals: [proposal, ...current.proposals],
      footprintAreas: plannedFootprintArea ? [plannedFootprintArea, ...current.footprintAreas] : current.footprintAreas,
      inspirations: proposalInspirationId
        ? current.inspirations.map((inspiration) =>
            inspiration.id === proposalInspirationId
              ? { ...inspiration, status: "accepted", updatedAt: new Date().toISOString() }
              : inspiration
          )
        : current.inspirations
    }));
    setProposalTitle("");
    setProposalNote("");
    setProposalKind("side");
    setProposalInspirationId(null);
    setProposalFormOpen(false);
  }

  async function submitMainProposal() {
    if (!proposalTitle.trim()) return;
    if (v2Space && v2ActiveMember && !proposalInspirationId) {
      await addMainV2Proposal();
      return;
    }
    addProposal();
  }

  function focusSourceRecord(memory: MemoryCard) {
    const sourceRecordId = memory.sourceRecordId;
    if (!sourceRecordId) return;
    setViewMode("drafts");
    setIdeasMode("feed");
    setSelectedRecordId(null);
    setHighlightRecordId(sourceRecordId);
    window.setTimeout(() => setHighlightRecordId(null), 1800);
  }

  function handlePublish() {
    if (!draftContent.trim()) return;
    const selectedMemoryIdList = Array.from(publishMemoryIds);
    if (v2Space) {
      void spaceComposer.run(async () => {
        const draft = await spaceComposer.save(draftContent.trim());
        await handlePublishV2Draft(draft, selectedMemoryIdList);
      }, setV2ContentError);
      return;
    }
    const draft = ensureDraft();
    let firstLinkedMemoryId: string | undefined;
    const privateCardsToShare = spaceData.memories.filter(
      (memory) => selectedMemoryIdList.includes(memory.id) && memory.visibility === "private"
    );

    if (
      privateCardsToShare.length &&
      !window.confirm("发布后，勾选的私密卡片会变为共享卡片，TA 也可以看到。继续吗？")
    ) {
      return;
    }

    setSpaceData((current) => {
      const linkedMemoryCards = current.memories.filter((memory) => selectedMemoryIdList.includes(memory.id));
      firstLinkedMemoryId = linkedMemoryCards[0]?.id;
      const record = publishDraft({ ...draft, content: draftContent.trim() }, linkedMemoryCards);
      const now = new Date().toISOString();

      return {
        ...current,
        drafts: current.drafts.filter((item) => item.id !== draft.id),
        memories: current.memories.map((memory) =>
          selectedMemoryIdList.includes(memory.id)
            ? {
                ...memory,
                sourceRecordId: record.id,
                visibility: "shared",
                sharedNoticedBy: memory.visibility === "private" ? draft.author : memory.sharedNoticedBy,
                sharedNoticedAt: memory.visibility === "private" ? now : memory.sharedNoticedAt,
                sharedNoticeDismissed: memory.visibility === "private" ? false : memory.sharedNoticeDismissed,
                updatedAt: now
              }
            : memory
        ),
        records: [{ ...record, memoryCardIds: selectedMemoryIdList }, ...current.records]
      };
    });

    clearComposerState();
    setViewMode("drafts");
    setIdeasMode("feed");
    setSelectedRecordId(null);
    setRecordCommentDraft("");
    setSummaryGeneratedAt(Date.now());
    if (firstLinkedMemoryId) {
      setSelectedMemoryId(firstLinkedMemoryId);
    }
  }

  async function exportMyVisibleV2Data(withPhotos = false) {
    if (!v2Space || !v2ActiveMember || !v2ActiveSessionToken) {
      setV2StoreMessage("请先进入伴侣空间，再导出我的数据。");
      return;
    }
    setIsV2StoreBusy(true);
    setV2StoreMessage(null);

    try {
      const [exported, { createMemberBackup, downloadDataFile }] = await Promise.all([
        exportMyV2Data(v2Space.id, v2ActiveSessionToken),
        import("./services/spaceBackup")
      ]);
      const basename = `存档点-个人数据-${exported.exportedAt.slice(0, 10)}`;
      if (withPhotos) {
        downloadDataFile(await createMemberBackup(exported, v2ActiveSessionToken), `${basename}.zip`);
        setV2StoreMessage("已导出个人数据和可见的上传照片。");
      } else {
        downloadDataFile(new Blob([JSON.stringify(exported, null, 2)], { type: "application/json" }), `${basename}.json`);
        setV2StoreMessage("已导出当前账号可见的数据。");
      }
    } catch (caught) {
      setV2StoreMessage(caught instanceof Error ? caught.message : "导出我的数据失败。");
    } finally {
      setIsV2StoreBusy(false);
    }
  }

  const draftComposer = (
    <section className={`composer-panel ${draftContent || activeDraft ? "open" : ""}`} aria-label="私密草稿">
      <div className="composer-header">
        <div>
          <p className="eyebrow">{currentDraftActorLabel}的私密草稿</p>
          <h2>{currentDraftActorLabel}先放进自己的背包</h2>
        </div>
        <button className="icon-button" type="button" onClick={() => void saveAndCloseDraft()} aria-label="保存并关闭草稿">
          <Save size={18} />
        </button>
      </div>

      <div className="composer-actor-note">
        这条记录将以 <strong>{currentDraftActorLabel}</strong> 的身份发布。关闭时可以保存到草稿箱，也可以明确丢弃。
      </div>

      <textarea
        value={draftContent}
        onChange={(event) => setDraftContent(event.target.value)}
        aria-label="记录内容"
        placeholder="比如：今天 TA 说最近项目压力有点大，周末也许可以轻轻问问。"
      />

      <div className="composer-actions triple-actions">
        <button className="secondary-button" type="button" onClick={() => void saveAndCloseDraft()} disabled={!draftContent.trim()}>
          <Save size={17} />
          保存草稿
        </button>
        <button className="danger-button" type="button" onClick={discardCurrentDraft} disabled={!draftContent.trim() && !activeDraft}>
          <Trash2 size={17} />
          丢弃草稿
        </button>
        <button
          className="secondary-button"
          type="button"
          onClick={handleOrganize}
          disabled={isOrganizing || !draftContent.trim()}
        >
          <Bot size={17} />
          {isOrganizing ? "整理中" : "帮我整理"}
        </button>
      </div>

      {error ? (
        <div className="error-panel" role="alert">
          <p>{error}</p>
          <button type="button" onClick={handleOrganize} disabled={isOrganizing || !draftContent.trim()}>
            重新整理
          </button>
        </div>
      ) : null}

      {candidates.length > 0 ? (
        <section className="candidate-list">
          <div className="candidate-heading">
            <div>
              <h3>候选记忆</h3>
              <p>{organizeStatus}</p>
            </div>
            <button type="button" onClick={handleOrganize} disabled={isOrganizing || !draftContent.trim()}>
              重新整理
            </button>
          </div>
          {candidates.map((candidate) => (
            <article className="candidate-card" key={candidate.id}>
              <label>
                <input
                  type="checkbox"
                  checked={selectedCandidateIds.has(candidate.id)}
                  onChange={() => toggleCandidate(candidate.id)}
                  disabled={confirmedCandidateIds.has(candidate.id)}
                />
                <span>{confirmedCandidateIds.has(candidate.id) ? "已保存为私密卡片" : "确认保存"}</span>
              </label>
              <input
                value={candidate.title}
                onChange={(event) => updateCandidate(candidate.id, "title", event.target.value)}
                aria-label="记忆标题"
                disabled={confirmedCandidateIds.has(candidate.id)}
              />
              <textarea
                value={candidate.content}
                onChange={(event) => updateCandidate(candidate.id, "content", event.target.value)}
                aria-label="记忆内容"
                disabled={confirmedCandidateIds.has(candidate.id)}
              />
              <SheetCategoryPicker
                label="候选记忆归类"
                value={candidate.sheetId ?? ""}
                onChange={(value) => updateCandidate(candidate.id, "sheetId", value)}
                disabled={confirmedCandidateIds.has(candidate.id)}
              />
              <div className="tag-row">
                {filterVisibleTags(candidate.tags).map((tag) => (
                  <span key={tag}>{tag}</span>
                ))}
              </div>
            </article>
          ))}
          <button className="secondary-button full-width-button" type="button" onClick={confirmSelectedCandidates}>
            <ClipboardList size={17} />
            保存为私密卡片
          </button>
        </section>
      ) : (
        <div className="empty-candidate">
          <Check size={18} />
          {organizeStatus}
        </div>
      )}

      <section className="publish-preview" aria-label="发布前确认">
        <h3>发布前确认</h3>
        <p>将发布为共享记录：</p>
        <blockquote>{draftContent.trim() || "还没有可发布的内容。"}</blockquote>
        <p>将跟随这条记录共享的记忆卡片：</p>
        {activeDraftMemories.length || publishPreviewMemories.length ? (
          <div className="publish-memory-list">
            {[...activeDraftMemories, ...publishPreviewMemories]
              .filter((memory, index, all) => all.findIndex((item) => item.id === memory.id) === index)
              .map((memory) => (
                <label key={memory.id}>
                  <input
                    type="checkbox"
                    checked={publishMemoryIds.has(memory.id)}
                    onChange={() => togglePublishMemory(memory.id)}
                  />
                  <span>{memory.title}</span>
                </label>
              ))}
          </div>
        ) : (
          <small>暂无已确认记忆。可以直接发布记录，也可以先保存为私密卡片。</small>
        )}
        <small>未勾选的私密卡片会继续留在自己的记忆库里。</small>
        <button className="primary-button full-width-button" type="button" onClick={handlePublish} disabled={!draftContent.trim()}>
          <Swords size={17} />
          发布共享记录
        </button>
      </section>
    </section>
  );

  const proposalCards = [
    ...(v2ActiveMember ? [] : spaceData.proposals).map((proposal) => ({
      status: proposal.status,
      isRemoving: removingProposalIds.has(proposal.id),
      card: <ProposalCard
        key={proposal.id} proposal={proposal} isRemoving={removingProposalIds.has(proposal.id)}
        variant={proposal.status === "completed" ? "history" : "card"}
        onOpen={() => { setProposalHistoryOpen(false); setSelectedProposalDetail({ source: "local", proposal }); }}
      />
    })),
    ...v2Proposals.map((proposal) => ({
      status: proposal.status,
      isRemoving: removingV2ProposalIds.has(proposal.id),
      card: <V2MainProposalCard
        key={proposal.id} proposal={proposal} members={v2Members} isRemoving={removingV2ProposalIds.has(proposal.id)}
        variant={proposal.status === "completed" ? "history" : "card"}
        onOpen={() => { setProposalHistoryOpen(false); setSelectedProposalDetail({ source: "v2", proposal }); }}
      />
    }))
  ];
  const activeProposalCards = proposalCards.filter(({ status, isRemoving }) => status === "active" || isRemoving);
  const completedProposalCards = proposalCards.filter(({ status }) => status === "completed");

  const proposalSection = (
    <section className={`proposal-section ideas-proposal-panel ${ideasProposalCollapsed ? "collapsed" : "expanded"}`} aria-label="游戏化提案">
      <div className="section-heading section-heading-between sticky-section-heading">
        <button
          className="fold-heading-button"
          type="button"
          aria-expanded={!ideasProposalCollapsed}
          onClick={() => setIdeasProposalCollapsed((collapsed) => !collapsed)}
        >
          <Swords size={18} />
          <h2>主线 / 支线 / DLC</h2>
          {ideasProposalCollapsed ? <ChevronDown size={17} /> : <ChevronUp size={17} />}
        </button>
        {!ideasProposalCollapsed ? (
          <button
            className="secondary-button compact-action-btn"
            type="button"
            onClick={() => setProposalFormOpen(true)}
          >
            <Plus size={15} />
            创建提案
          </button>
        ) : null}
      </div>

      {!ideasProposalCollapsed ? (
        <>
          {onboardingExamples.proposals ? <OnboardingExample kind="proposal" /> : (
            <div className="proposal-strip pending-proposals">
              {activeProposalCards.length ? activeProposalCards.map(({ card }) => card) : (
                <ProposalEmptyCard
                  title="还没有新的冒险纸条"
                  description="可以先放一个很小的想法：想去的地方、想讲的故事，或者以后再补完的番外。"
                />
              )}
            </div>
          )}
          {completedProposalCards.length ? (
            <button
              type="button"
              className="settings-entry-row proposal-history-entry"
              onClick={() => setProposalHistoryOpen(true)}
            >
              <span className="settings-entry-copy">
                <strong>已完成提案</strong>
                <small>共 {completedProposalCards.length} 条已完成的记录，点击回看</small>
              </span>
              <ChevronRight size={17} aria-hidden="true" />
            </button>
          ) : null}
          {proposalHistoryOpen ? (
            <AppModal
              label="已完成提案弹窗"
              eyebrow="主线 / 支线 / DLC"
              title="已完成提案"
              className="proposal-modal"
              onClose={() => setProposalHistoryOpen(false)}
            >
              {(close) => (
                <div className="proposal-history-modal-body">
                  <div className="proposal-history-list">
                    {completedProposalCards.map(({ card }) => card)}
                  </div>
                  <footer className="modal-footer">
                    <button type="button" className="ghost-button" onClick={close}>返回</button>
                  </footer>
                </div>
              )}
            </AppModal>
          ) : null}
        </>
      ) : null}
    </section>
  );

  const selectedProposalMeta = selectedProposalDetail
    ? selectedProposalDetail.source === "local"
      ? {
          kind: selectedProposalDetail.proposal.kind,
          title: selectedProposalDetail.proposal.title,
          note: selectedProposalDetail.proposal.note,
          status: selectedProposalDetail.proposal.status,
          creator: selectedProposalDetail.proposal.createdBy ? actorLabels[selectedProposalDetail.proposal.createdBy] : "我们",
          operator: selectedProposalDetail.proposal.statusChangedBy
            ? actorLabels[selectedProposalDetail.proposal.statusChangedBy]
            : null
        }
      : {
          kind: selectedProposalDetail.proposal.kind as ProposalKind,
          title: selectedProposalDetail.proposal.title,
          note: selectedProposalDetail.proposal.note || "先把这个想法放进这里，之后再慢慢补细节。",
          status: selectedProposalDetail.proposal.status as ProposalStatus,
          creator: v2Members.find((member) => member.id === selectedProposalDetail.proposal.createdBy)?.displayName ?? "成员",
          operator: selectedProposalDetail.proposal.statusChangedBy
            ? v2Members.find((member) => member.id === selectedProposalDetail.proposal.statusChangedBy)?.displayName ?? "成员"
            : null
        }
    : null;
  function closeProposalDetail() {
    setSelectedProposalDetail(null);
    setProposalDetailTearing(false);
  }

  async function changeSelectedProposalStatus(status: V2ProposalTerminalStatus) {
    if (!selectedProposalDetail || selectedProposalMeta?.status !== "active" || proposalDetailTearing) return;
    const { proposal, source } = selectedProposalDetail;
    const setRemoving = source === "local" ? setRemovingProposalIds : setRemovingV2ProposalIds;
    const isAbandoning = status === "abandoned";

    if (isAbandoning) {
      setProposalDetailTearing(true);
      setRemoving((current) => new Set([...current, proposal.id]));
      await new Promise<void>((resolve) => window.setTimeout(resolve, 620));
    }

    let updated = true;
    if (source === "local") updateProposalStatus(proposal.id, status);
    else updated = await handleUpdateV2ProposalStatus(proposal.id, status);

    if (isAbandoning) {
      setRemoving((current) => {
        const next = new Set(current);
        next.delete(proposal.id);
        return next;
      });
      setProposalDetailTearing(false);
    }
    if (updated) closeProposalDetail();
  }

  function closeProposalCreationDialog() {
    setProposalFormOpen(false);
    setProposalInspirationId(null);
  }

  const proposalCreationDialog = proposalFormOpen ? (
    <AppModal label="创建提案弹窗" className="proposal-modal" onClose={closeProposalCreationDialog}>
      {(closeModal) => (
        <>
        <div className="modal-heading">
          <div>
            <p className="eyebrow">{proposalInspirationId ? "接下今日灵感" : "新的冒险纸条"}</p>
            <h2>{proposalInspirationId ? "确认后转为正式提案" : "创建提案"}</h2>
          </div>
          <button className="icon-button" type="button" onClick={closeModal} aria-label="关闭创建提案">
            <X size={18} />
          </button>
        </div>
        <form
          className="proposal-form modal-proposal-form"
          onSubmit={(event) => {
            event.preventDefault();
            void submitMainProposal();
          }}
        >
          <div className="kind-selector" aria-label="提案类型">
            {(["main", "side", "dlc"] as ProposalKind[]).map((kind) => (
              <button
                className={proposalKind === kind ? "active" : ""}
                key={kind}
                type="button"
                onClick={() => setProposalKind(kind)}
              >
                {proposalLabels[kind]}
              </button>
            ))}
          </div>
          <input
            value={proposalTitle}
            onChange={(event) => setProposalTitle(event.target.value)}
            placeholder="比如：春天看樱花支线"
            aria-label="提案标题"
          />
          <textarea
            value={proposalNote}
            onChange={(event) => setProposalNote(event.target.value)}
            placeholder="写一点轻轻的说明，不需要像任务描述。"
            aria-label="提案说明"
          />
          <div className="composer-actions">
            <button className="proposal-modal-action proposal-cancel-button" type="button" onClick={closeProposalCreationDialog}>
              取消
            </button>
            <button
              className="proposal-modal-action proposal-create-button"
              type="submit"
              disabled={
                !proposalTitle.trim() ||
                Boolean(v2Space && v2ActiveMember && !proposalInspirationId && v2ContentStatus !== "idle")
              }
            >
              <Plus size={16} />
              创建
            </button>
          </div>
        </form>
        </>
      )}
    </AppModal>
  ) : null;

  const proposalDetailDialog = selectedProposalDetail && selectedProposalMeta ? (
    <AppModal
      label="提案详情弹窗"
      className={`proposal-modal proposal-detail-modal ${proposalDetailTearing ? "tearing" : ""}`}
      onClose={closeProposalDetail}
    >
      {(closeModal) => (
        <>
        <div className="modal-heading">
          <div>
            <p className="eyebrow">{proposalLabels[selectedProposalMeta.kind]}</p>
            <h2>{selectedProposalMeta.title}</h2>
          </div>
          <button className="icon-button" type="button" onClick={closeModal} aria-label="关闭提案详情">
            <X size={18} />
          </button>
        </div>
        <div className="proposal-detail-meta">
          <span>由 {selectedProposalMeta.creator} 提议</span>
          <span>{statusLabels[selectedProposalMeta.status]}</span>
          {selectedProposalMeta.operator && selectedProposalMeta.status !== "active" ? (
            <span>由 {selectedProposalMeta.operator} 标记</span>
          ) : null}
        </div>
        <p className="proposal-detail-note">{selectedProposalMeta.note}</p>
        {selectedProposalDetail.source === "v2" && v2ContentError ? <p role="alert">{v2ContentError}</p> : null}
        {selectedProposalMeta.status === "active" ? (
          <div className="proposal-actions proposal-detail-actions">
            <button
              className="secondary-button"
              type="button"
              disabled={proposalDetailTearing || (selectedProposalDetail.source === "v2" && v2ContentStatus !== "idle")}
              onClick={() => void changeSelectedProposalStatus("completed")}
            >
              <Check size={15} />
              完成
            </button>
            <button
              className="crossout-action"
              type="button"
              disabled={proposalDetailTearing || (selectedProposalDetail.source === "v2" && v2ContentStatus !== "idle")}
              onClick={() => void changeSelectedProposalStatus("abandoned")}
            >
              放弃
            </button>
          </div>
        ) : null}
        </>
      )}
    </AppModal>
  ) : null;

  const recordDetailKey = selectedRecordDetail?.recordKey;
  useLayoutEffect(() => {
    const scroller = phoneContentRef.current;
    if (!scroller) return;
    if (recordDetailKey) {
      scroller.scrollTop = 0;
      return;
    }
    const previous = recordFeedScroll.current;
    recordFeedScroll.current = undefined;
    if (previous?.view === viewMode) scroller.scrollTop = previous.top;
  }, [recordDetailKey, viewMode]);

  const recordDetail = selectedRecordDetail ? (
    <RecordDetailView
      record={selectedRecordDetail}
      backLabel={viewMode === "records" ? "返回记录" : "返回想法"}
      comments={selectedRecordDetail.comments ?? recordComments.filter((comment) => comment.recordId === selectedRecordDetail.recordKey)}
      commentDraft={recordCommentDraft}
      activeCommenterLabel={selectedRecordDetail.source === "v2" && v2ActiveMember ? v2ActiveMember.displayName : actorLabels[activeActor]}
      onCommentDraftChange={setRecordCommentDraft}
      onSubmitComment={addRecordComment}
      onBack={() => {
        setSelectedRecordId(null);
        setRecordCommentDraft("");
      }}
    />
  ) : null;
  const diaryProps = {
    records: v2ActiveMember ? [] : spaceData.records,
    v2Records: v2Content?.records ?? [],
    v2Members,
    v2MemberSides,
    v2MediaAssets: v2VisibleMediaAssets,
    highlightRecordId,
    onOpenRecord: (key: string) => {
      recordFeedScroll.current = { view: viewMode, top: phoneContentRef.current?.scrollTop ?? 0 };
      setSelectedRecordId(key);
    }
  };

  return (
    <MapServiceProvider user={emailUserId}>
    <MediaSessionContext.Provider value={v2ActiveSessionToken}>
    <main className="app-shell">
      <section className="phone-frame">
        <div className="phone-content" ref={phoneContentRef}>
        {v2ContentError ? <p className="v2-error" role="alert">{v2ContentError}</p> : null}
        <div key={viewMode} className="view-stage" data-transition={viewTransitionDir}>
        {viewMode === "settings" && <h1 className="page-heading">设置</h1>}
        {viewMode === "settings" ? (
          <PartnerSpaceSettings
            space={v2Space}
            currentMember={v2CurrentMember}
            invitation={v2Invitation}
            creatorName={v2CreatorName}
            spaceName={v2SpaceName}
            inviteCode={v2InviteCode}
            recoveryToken={v2RecoveryToken}
            emailMode={Boolean(emailUserId)}
            localSessionToken={emailUserId ? undefined : v2ActiveSessionToken}
            status={v2Status}
            error={v2Error}
            onCreatorNameChange={setV2CreatorName}
            onSpaceNameChange={setV2SpaceName}
            onInviteCodeChange={setV2InviteCode}
            onRecoveryTokenChange={setV2RecoveryToken}
            onCreateSpace={() => void handleCreateV2Space()}
            onCreateInvitation={() => void handleCreateV2Invitation()}
            onAcceptInvitation={() => void handleAcceptV2Invitation()}
            onRecoverLocalSession={() => void restoreV2Session(v2RecoveryToken.trim())}
            onRename={handleRefreshV2Space}
            onRefreshSpace={() => void handleRefreshV2Space()}
            onLeaveLocalSession={handleLeaveV2LocalSession}
          />
        ) : null}

        {viewMode === "settings" && v2CurrentMember ? (
          <section className="v2-space-panel" aria-label="个人数据">
            <h2>个人数据</h2>
            <button className="secondary-button" type="button" onClick={() => void exportMyVisibleV2Data()} disabled={isV2StoreBusy}>
              <Download size={16} />
              导出我的数据
            </button>
            <button className="ghost-button" type="button" onClick={() => void exportMyVisibleV2Data(true)} disabled={isV2StoreBusy}>
              <Download size={16} />
              导出含照片的个人备份
            </button>
            {v2Space && v2ActiveSessionToken && <Suspense fallback={null}>
              <PersonalImport key={v2CurrentMember.id} spaceId={v2Space.id} memberId={v2CurrentMember.id}
                token={v2ActiveSessionToken} onMerged={refreshV2Content} />
            </Suspense>}
            {v2StoreMessage ? <p role="status">{v2StoreMessage}</p> : null}
          </section>
        ) : null}

        {viewMode === "settings" ? (
          <Suspense fallback={null}>
            {emailUserId && <AiServices user={emailUserId} onChange={refreshApiHealth} />}
            <SettingsDataTools
              emailMode={Boolean(emailUserId)}
              data={spaceData}
              comments={recordComments.filter((comment) => comment.recordId.startsWith("local:"))}
              onChange={(data, localComments) => {
                setSpaceData(data);
                setRecordComments((comments) => [...comments.filter((comment) => !comment.recordId.startsWith("local:")), ...localComments]);
              }}
            />
          </Suspense>
        ) : null}

        {viewMode === "records" && (recordDetail ?? (
          <div className="diary-page">
            <header className="diary-heading">
              <div>
                <h1>记录</h1>
                <p className="diary-subtitle">按周整理动态与安静提醒，完整明细在「想法」里翻看。</p>
              </div>
              <div className="diary-actions">
                <button
                  type="button"
                  className="ghost-button"
                  onClick={() => {
                    setIdeasInspirationCollapsed(true);
                    setIdeasRecordsCollapsed(false);
                    openView("drafts");
                  }}
                >
                  全部记录
                </button>
                <button type="button" className="primary-button" onClick={() => {
                  openView("drafts");
                  openIdeaComposer();
                }}><Plus size={16} />写记录</button>
              </div>
            </header>
            <section className="summary-card rich-summary" ref={recordWeekRef} tabIndex={-1} aria-label="本周值得回看">
              <div className="summary-title-row">
                <h2>本周回顾</h2>
                <button
                  className="ghost-button"
                  type="button"
                  onClick={() => void regenerateHomeSummary()}
                  disabled={v2SummaryStatus === "generating"}
                >
                  {v2SummaryStatus === "generating" ? "生成中" : "生成本周摘要"}
                </button>
              </div>
              <RecordWeekChart records={v2ActiveMember ? (v2Content?.records ?? []) : spaceData.records} />
              <p className="summary-notice" role="status">
                {summaryNotice}
              </p>

              {v2ActiveMember ? (
                <>
                  <HomeV2WeeklySummary
                    summary={v2WeeklySummary}
                    members={v2Members}
                    activeMember={v2ActiveMember}
                    preference={v2SummaryPreference}
                    isGenerating={v2SummaryStatus === "generating"}
                    onUpdatePreference={(options) => void handleUpdateV2SummaryPreference(options)}
                  />
                  <HomeV2ReminderPanel
                    activeMember={v2ActiveMember}
                    reminders={v2Reminders}
                    memories={[...v2VisiblePrivateMemories, ...v2VisibleSharedMemories]}
                    reminderTitle={v2ReminderTitle}
                    reminderDate={v2ReminderDate}
                    reminderNote={v2ReminderNote}
                    reminderSourceMemoryId={v2ReminderSourceMemoryId}
                    disabled={v2ContentStatus !== "idle"}
                    onReminderTitleChange={setV2ReminderTitle}
                    onReminderDateChange={setV2ReminderDate}
                    onReminderNoteChange={setV2ReminderNote}
                    onReminderSourceMemoryChange={setV2ReminderSourceMemoryId}
                    onCreateReminder={() => void handleCreateV2Reminder()}
                    onDismissReminder={(reminderId) => void handleDismissV2Reminder(reminderId)}
                  />
                </>
              ) : (
                <>
                  <SummaryBlock title="新增共享记录" empty="这周还没有新的共享记录。">
                    {weeklySummary.records.map((record) => (
                      <li key={record.id}>
                        <strong>{actorLabels[record.author]}</strong>：{trimText(describeSharedRecord(record), 72)}
                      </li>
                    ))}
                  </SummaryBlock>

                  <SummaryBlock title="新确认的记忆卡片" empty="还没有新的记忆卡片。">
                    {weeklySummary.memories.map((memory) => (
                      <li key={memory.id}>
                        {memory.title}
                        {memory.sheetId ? <span>归入 {sheetLabels[memory.sheetId]}</span> : null}
                      </li>
                    ))}
                  </SummaryBlock>

                  <SummaryBlock title="提案状态变化" empty="主线、支线、DLC 这周都很安静。">
                    {weeklySummary.changedProposals.map((proposal) => (
                      <li key={proposal.id}>
                        {proposalLabels[proposal.kind]}「{proposal.title}」{statusLabels[proposal.status]}
                        {proposal.statusChangedBy ? <span>最近由 {actorLabels[proposal.statusChangedBy]} 操作</span> : null}
                      </li>
                    ))}
                  </SummaryBlock>

                  <SummaryBlock title="TA 最近提到的偏好、压力、计划" empty="还没有捕捉到 TA 的相关线索。">
                    {weeklySummary.partnerSignals.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </SummaryBlock>

                  <SummaryBlock title="可以继续聊的小话题" empty="先保留安静也很好。">
                    {weeklySummary.followUpTopics.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </SummaryBlock>

                  <p className="summary-time">
                    最近生成：{new Date(weeklySummary.generatedAt).toLocaleString("zh-CN", { hour12: false })}
                  </p>
                </>
              )}
            </section>
            <button
              type="button"
              className="settings-entry-row diary-summary-entry"
              onClick={() => {
                setIdeasInspirationCollapsed(true);
                setIdeasRecordsCollapsed(false);
                openView("drafts");
              }}
            >
              <span className="settings-entry-copy">
                <strong>查看最近共享记录</strong>
                <small>
                  共 {(v2ActiveMember ? (v2Content?.records.length ?? 0) : spaceData.records.length)} 条记录，在「想法」里按时间翻看详情
                </small>
              </span>
              <ChevronRight size={17} aria-hidden="true" />
            </button>
          </div>
        ))}

        {viewMode === "drafts" ? (
          ideasMode === "compose" ? (
            <section className="idea-compose-view" aria-label="想法新建">
              <button
                className="back-button"
                type="button"
                disabled={spaceComposer.busy}
                onClick={() => void saveAndCloseDraft(true)}
              >
                <ArrowLeft size={17} />
                返回想法
              </button>
              <fieldset className="compose-fields" disabled={spaceComposer.busy}>{draftComposer}</fieldset>
              <DraftBox
                drafts={v2Space ? [] : spaceData.drafts}
                v2Drafts={v2PrivateDrafts}
                v2Members={v2Members}
                v2MediaAssets={v2VisibleMediaAssets}
                    isV2Busy={v2ContentStatus !== "idle"}
                editingV2DraftId={editingV2DraftId}
                editingV2DraftContent={editingV2DraftContent}
                previewV2DraftId={previewV2DraftId}
                onOpenDraft={openDraft}
                onDiscardDraft={(draftId) =>
                  setSpaceData((current) => ({
                    ...current,
                    drafts: current.drafts.filter((draft) => draft.id !== draftId)
                  }))
                }
                onStartEditV2Draft={handleStartEditV2Draft}
                onEditV2DraftContentChange={setEditingV2DraftContent}
                onCancelEditV2Draft={handleCancelEditV2Draft}
                onSaveV2DraftEdit={(draft) => void handleSaveV2DraftEdit(draft)}
                onDiscardV2Draft={(draft) => void handleDiscardV2Draft(draft)}
                onPreviewV2Draft={handlePreviewV2Draft}
                onPublishV2Draft={(draft) => void handlePublishV2Draft(draft, [])}
              />
            </section>
          ) : selectedRecordDetail ? (
            recordDetail
          ) : (
            <section className="ideas-feed-view" aria-label="想法">
              <h1 className="page-heading">想法</h1>
              <div className={`ideas-sticky-stack ${!ideasInspirationCollapsed ? "flow-stack" : ""}`}>
                {proposalSection}
                {v2Space && v2ActiveMember ? (
                  <ServerInspirationPreview
                    inspirations={v2CandidateInspirations}
                    scope={`${v2Space.id}/${v2ActiveMember.id}`}
                    isBusy={v2ContentStatus === "inspiration"}
                    notice={v3ServerInspirationNotice}
                    collapsed={ideasInspirationCollapsed}
                    onToggleCollapsed={() => setIdeasInspirationCollapsed((collapsed) => !collapsed)}
                    onGenerate={handleGenerateV3TodayInspirations}
                    onRevokeLocation={() => clearInspirationLocation(v2Space.id, v2ActiveSessionToken)}
                    onAccept={(inspiration, draft) =>
                      void handleAcceptV3TodayInspirationCandidate(inspiration, draft, { openFootprintPlan: true })
                    }
                    onDismiss={(inspirationId) => void handleDismissV3TodayInspirationCandidate(inspirationId)}
                    onSaveAsMemory={(inspiration, draft) => void handleSaveV3TodayInspirationCandidateAsMemory(inspiration, draft)}
                  />
                ) : !v2Space && v2Status !== "recovering" ? (
                  <TodayInspirationPanel
                    inspirations={visibleInspirations}
                    providerStatus={todayInspirationStatus}
                    collapsed={ideasInspirationCollapsed}
                    onToggleCollapsed={() => setIdeasInspirationCollapsed((collapsed) => !collapsed)}
                    onGenerate={generateTodayInspirations}
                    onAccept={startAcceptInspiration}
                    onDismiss={dismissInspiration}
                    onSaveAsMemory={startSaveInspirationAsMemory}
                  />
                ) : null}
                <section className={`ideas-records-panel ${ideasRecordsCollapsed ? "collapsed" : "expanded"}`} aria-label="最近共享记录">
                  <div className="section-heading section-heading-between sticky-section-heading ideas-records-heading">
                    <button
                      className="fold-heading-button"
                      type="button"
                      aria-expanded={!ideasRecordsCollapsed}
                      onClick={() => setIdeasRecordsCollapsed((collapsed) => !collapsed)}
                    >
                      <Archive size={18} />
                      <h2>最近共享记录</h2>
                      {ideasRecordsCollapsed ? <ChevronDown size={17} /> : <ChevronUp size={17} />}
                    </button>
                    {!ideasRecordsCollapsed ? (
                      <button className="icon-button new-idea-button" type="button" onClick={openIdeaComposer} aria-label="新建想法">
                        <Plus size={19} />
                      </button>
                    ) : null}
                  </div>
                </section>
              </div>
              <section className={`ideas-records-list ${ideasRecordsCollapsed ? "collapsed" : "expanded"}`} aria-label="共享记录列表">
                {!ideasRecordsCollapsed ? (
                  <FeedSection
                    {...diaryProps}
                    showExample={onboardingExamples.records}
                    hideHeading
                    page={{ limit: visibleDiaryDays, onMore: () => setVisibleDiaryDays((days) => days + 14) }}
                  />
                ) : null}
              </section>
            </section>
          )
        ) : null}

        {viewMode === "memories" ? (
          <>
            <MemorySection
              showExample={onboardingExamples.memories}
              memories={v2ActiveMember ? [] : visibleMemories}
              selectedMemory={v2ActiveMember ? null : selectedMemory}
              v2Memories={v2Content?.memories ?? []}
              selectedV2Memory={selectedV2Memory}
              v2Members={v2Members}
              v2MediaAssets={v2VisibleMediaAssets}
              v2SharedCardNotices={v2Content?.sharedCardNotices ?? []}
              v2ActiveMember={v2ActiveMember}
              v2ContentStatus={v2ContentStatus}
              editingV2MemoryId={editingV2MemoryId}
              editingV2MemoryTitle={editingV2MemoryTitle}
              editingV2MemoryContent={editingV2MemoryContent}
              editingV2MemorySheetId={editingV2MemorySheetId}
              v2MemoryTitle={v2MemoryTitle}
              v2MemoryContent={v2MemoryContent}
              v2MemoryVisibility={v2MemoryVisibility}
              v2MemorySheetId={v2MemorySheetId}
              v2Suggestions={v2PendingSuggestions}
              v2IgnoredSuggestions={v2IgnoredSuggestions}
              v2IgnoredSuggestionsOpen={v2IgnoredSuggestionsOpen}
              v2SuggestionAction={v2SuggestionAction}
              v2OrganizationJobs={v2OrganizationJobs}
              v2WeeklyOrganizationSchedule={v2WeeklyOrganizationSchedule}
              apiHealth={apiHealth}
              apiHealthError={apiHealth ? null : "API 暂时不可用。"}
              v2AuthorizedPrivateMemoryIds={v2AuthorizedPrivateMemoryIdsForCurrentView}
              activeActor={activeActor}
              formOpen={memoryFormOpen}
              formVisibility={memoryFormVisibility}
              formTitle={memoryFormTitle}
              formContent={memoryFormContent}
              formSheetId={memoryFormSheetId}
              onToggleForm={() => {
                setMemoryFormOpen((open) => {
                  if (open) setMemoryFormInspirationId(null);
                  return !open;
                });
              }}
              onFormVisibilityChange={setMemoryFormVisibility}
              onFormTitleChange={setMemoryFormTitle}
              onFormContentChange={setMemoryFormContent}
              onFormSheetChange={setMemoryFormSheetId}
              onCreateMemory={addManualMemoryCard}
              onV2MemoryTitleChange={setV2MemoryTitle}
              onV2MemoryContentChange={setV2MemoryContent}
              onV2MemoryVisibilityChange={setV2MemoryVisibility}
              onV2MemorySheetChange={setV2MemorySheetId}
              onCreateV2Memory={() => void handleCreateV2Memory()}
              suggestionInboxOpen={suggestionInboxOpen}
              onToggleInbox={() => setSuggestionInboxOpen(open => !open)}
              suggestions={visibleSuggestions}
              aiQuestion={aiQuestion}
              aiAnswer={aiAnswer}
              aiQuestionContextSummary={aiQuestionContextSummary}
              aiQuestionError={aiQuestionError}
              aiQuestionHasBoundaryHint={looksLikeRelationshipJudgment(aiQuestion)}
              isAskingAi={isAskingAi}
              onGenerateWeeklySuggestions={generateWeeklySuggestions}
              onAiQuestionChange={setAiQuestion}
              onAskAi={() => void askOrganizationQuestion()}
              onConvertAiAnswerToSuggestion={convertAiAnswerToSuggestion}
              onUpdateSuggestion={updateSuggestion}
              onSaveSuggestion={saveSuggestionAsMemory}
              onIgnoreSuggestion={ignoreSuggestion}
              onRunV2WeeklyOrganizationJob={(batchMode) => void handleRunV2WeeklyOrganizationJob(batchMode)}
              onToggleV2PrivateMemoryAuthorization={handleToggleV2PrivateMemoryAuthorization}
              onUpdateV2Suggestion={(suggestion, field, value) => void handleUpdateV2Suggestion(suggestion, field, value)}
              onSaveV2Suggestion={(suggestionId, visibility) => void handleSaveV2Suggestion(suggestionId, visibility)}
              onIgnoreV2Suggestion={(suggestionId) => void handleIgnoreV2Suggestion(suggestionId)}
              onToggleV2IgnoredSuggestions={() => void handleToggleV2IgnoredSuggestions()}
              onRestoreV2Suggestion={(suggestionId) => void handleRestoreV2Suggestion(suggestionId)}
              onDismissSharedNotice={dismissSharedCardNotice}
              onSelectMemory={(memoryId) => {
                setSelectedMemoryId(memoryId);
                setSelectedV2MemoryId(null);
              }}
              onSelectV2Memory={(memoryId) => {
                setSelectedV2MemoryId(memoryId);
                setSelectedMemoryId(null);
              }}
              onUpdateMemory={updateMemoryCard}
              onDeleteMemory={deleteMemoryCard}
              onStartEditV2Memory={handleStartEditV2Memory}
              onCancelEditV2Memory={handleCancelEditV2Memory}
              onEditV2MemoryTitleChange={setEditingV2MemoryTitle}
              onEditV2MemoryContentChange={setEditingV2MemoryContent}
              onEditV2MemorySheetChange={setEditingV2MemorySheetId}
              onSaveV2MemoryEdit={(memory) => void handleSaveV2MemoryEdit(memory)}
              onDeleteV2PrivateMemory={(memory) => void handleDeleteV2PrivateMemory(memory)}
              onUpdateV2SharedMemoryDeleteRequest={(memory, action) =>
                void handleUpdateV2SharedMemoryDeleteRequest(memory, action)
              }
              onDismissV2SharedCardNotice={(noticeId) => void handleDismissV2SharedCardNotice(noticeId)}
              onFocusSourceRecord={focusSourceRecord}
              onFocusV2SourceRecord={setHighlightRecordId}
            />

            <SheetBoard
              memories={v2ActiveMember ? [] : visibleMemories}
              v2Memories={v2Content?.memories ?? []}
              v2Members={v2Members}
              onSelectMemory={setSelectedMemoryId}
              onSelectV2Memory={(memoryId) => {
                setSelectedV2MemoryId(memoryId);
                setSelectedMemoryId(null);
                setViewMode("memories");
              }}
              onFocusSourceRecord={focusSourceRecord}
            />
          </>
        ) : null}

        {viewMode === "footprints" ? (
          <FootprintView
            areas={v2ActiveMember ? [] : visibleFootprintAreas}
            showExample={onboardingExamples.footprints}
            serverAreas={v2Content?.footprintAreas ?? []}
            serverProposals={v2Content?.proposals ?? []}
            serverRecords={v2Content?.records ?? []}
            serverMemories={v2Content?.memories ?? []}
            serverMediaAssets={v2Content?.mediaAssets ?? []}
            serverFavorites={v2Content?.footprintFavorites ?? []}
            localFavorites={spaceData.footprintFavorites}
            serverMembers={v2Members}
            serverActiveMemberId={v2ActiveMember?.id ?? null}
            mapCenter={footprintMapCenter}
            partnerLocation={
              (v2Content?.footprintLocations ?? []).find((location) => location.memberId !== v2ActiveMember?.id) ?? null
            }
            selfCatVariant={v2ActiveMember ? v2ActiveMember.cat ?? (v2ActiveMember.role === "owner" ? "calico" : "silver") : selfFootprintCatVariant}
            partnerCatVariant={partnerFootprintCatVariant}
            records={spaceData.records}
            memories={visibleMemories}
            proposals={spaceData.proposals}
            selectedArea={v2ActiveMember ? null : selectedFootprintArea}
            activeActor={activeActor}
            isServerFootprintBusy={v2ContentStatus === "footprint" || v2ContentStatus === "inspiration"}
            sharing={sharing}
            onLocate={setFootprintMapCenter}
            onRecordVisit={handleRecordFootprintVisit}
            onUpdateVisit={handleUpdateFootprintVisit}
            onDeleteVisit={handleDeleteFootprintVisit}
            visitPhotoMaxBytes={apiHealth?.v2MediaUpload?.maxBytes ?? V2_MEDIA_UPLOAD_MAX_BYTES}
            onSaveSearchedFootprintPlace={handleSaveSearchedFootprintPlace}
            onUpdateFavorite={handleUpdateFootprintFavorite}
            onRefreshWishlist={() => void refreshV2Content()}
            onUpdateLocalVisitNote={handleUpdateLocalFootprintVisitNote}
            onUpdateServerVisitNote={handleUpdateServerFootprintVisitNote}
            onUpdateLocalCover={handleUpdateLocalFootprintCover}
            onUpdateServerCover={handleUpdateServerFootprintCover}
            onSelectArea={setSelectedFootprintAreaId}
            onLightServerPlannedArea={(area) => void handleLightV3PlannedFootprintArea(area)}
            onSaveServerAreaAsMemory={(area) => void handleSaveV3FootprintAreaAsMemory(area)}
            onGenerateServerAreaInspiration={(area) => void handleGenerateV3FootprintAreaInspiration(area)}
            onShareServerPrivateArea={(area) => void handleShareV3PrivateFootprintArea(area)}
            onDeleteServerPrivateArea={(area) => void handleDeleteV3PrivateFootprintArea(area)}
            onUpdateServerAreaDeleteRequest={(area, action) =>
              void handleUpdateV3SharedFootprintAreaDeleteRequest(area, action)
            }
            catSaving={v2Status === "refreshing"}
            onSelfCatVariantChange={cat => v2ActiveMember ? void handleRefreshV2Space({ cat }) : setSelfFootprintCatVariant(cat)}
            onSaveAreaAsMemory={saveFootprintAreaAsMemory}
            onOpenRelatedRecord={(recordId) => {
              setSelectedRecordId(`local:${recordId}`);
              setRecordCommentDraft("");
              setIdeasMode("feed");
              setViewMode("drafts");
            }}
            onOpenRelatedMemory={(memoryId) => {
              setSelectedMemoryId(memoryId);
              setSelectedV2MemoryId(null);
              setViewMode("memories");
            }}
            onOpenRelatedProposal={(proposalId) => {
              const proposal = spaceData.proposals.find((item) => item.id === proposalId);
              if (proposal) setSelectedProposalDetail({ source: "local", proposal });
            }}
            onOpenServerRelatedRecord={(recordId) => {
              setSelectedRecordId(`v2:${recordId}`);
              setRecordCommentDraft("");
              setIdeasMode("feed");
              setViewMode("drafts");
            }}
            onOpenServerRelatedMemory={(memoryId) => {
              setSelectedV2MemoryId(memoryId);
              setSelectedMemoryId(null);
              setViewMode("memories");
            }}
            onLightPlannedArea={lightPlannedFootprintArea}
            onShareArea={shareFootprintArea}
            onDeleteArea={updateFootprintAreaDeleteRequest}
          />
        ) : null}

        </div>
        </div>

        {proposalCreationDialog}
        {proposalDetailDialog}

        {(!emailUserId || v2CurrentMember) && <nav
          ref={bottomNavPill.containerRef}
          className="view-tabs glass-dock glass-pill-bar"
          aria-label="空间视图"
          {...bottomNavPill.pointerHandlers}
        >
          <GlassActivePill
            style={bottomNavPill.pillStyle}
            ready={bottomNavPill.isReady}
            gliding={bottomNavPill.isGliding}
            dragging={bottomNavPill.isDragging}
            variant="dock"
          />
          <button aria-current={viewMode === "records" ? "page" : undefined} type="button" onClick={() => openView("records")}>
            <Archive size={16} />
            记录
          </button>
          <button aria-current={viewMode === "drafts" ? "page" : undefined} type="button" onClick={() => openView("drafts")}>
            <PenLine size={16} />
            想法
          </button>
          <button aria-current={viewMode === "memories" ? "page" : undefined} type="button" onClick={() => openView("memories")}>
            <ClipboardList size={16} />
            记忆
          </button>
          <button aria-current={viewMode === "footprints" ? "page" : undefined} type="button" onClick={() => openView("footprints")}>
            <MapPin size={16} />
            足迹
          </button>
          <button aria-current={viewMode === "settings" ? "page" : undefined} type="button" onClick={() => openView("settings")}>
            <Settings size={16} />
            设置
          </button>
        </nav>}
      </section>
    </main>
    </MediaSessionContext.Provider>
    </MapServiceProvider>
  );
}
