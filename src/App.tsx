import { MapServiceProvider, MapStyleModal, useMapService } from "./components/MapService";
import { ThemeProvider } from "./components/ThemeService";
import { useSpaceComposer } from "./services/useSpaceComposer";
import { apiFetch, emailAuth } from "./services/emailAuth";
import { type FootprintCatVariant, type MemberSettings, v2SheetIdValues as sheetIds } from "../shared/partnerSpaceContracts";
import { describeSharedRecord, describeSharedRecordForInspiration } from "../shared/footprintVisit";
import type { FootprintFavoritePlace, FootprintWishlistPriority, V3FootprintVisit, V3FootprintVisitDestination } from "../shared/partnerSpaceContracts";
import { FootprintVisitComposer, FootprintVisitList, FootprintVisitPhotos, type FootprintVisitDraft, type FootprintVisitEntry } from "./components/footprint/FootprintVisits";
import { FootprintVisitDetail } from "./components/footprint/FootprintVisitDetail";
import { FootprintWishlist } from "./components/footprint/FootprintWishlist";
import { SheetCategoryPicker, sheetLabels } from "./components/SheetCategoryPicker";
import { OnboardingExample } from "./components/OnboardingExample";
import { useOnboardingExamples } from "./services/useOnboardingExamples";
import { FootprintReview } from "./components/footprint/FootprintReview";
import type { FootprintVisitGrouping, FootprintVisitSorting } from "./services/footprintVisitReview";
import { InspirationSourceDetails, TodayInspirationControls } from "./components/TodayInspirationControls";
import { assembleInspirationBatch, buildTodayInspirationSeeds } from "../shared/todayInspirationRules";
import type { InspirationGenerationOptions, InspirationSeed, InspirationSharedContext, V2ProposalTerminalStatus } from "../shared/partnerSpaceContracts";
import { PartnerSpaceSettings, type PartnerSpaceStatus } from "./components/PartnerSpaceSettings";
import {
  Archive,
  ArrowLeft,
  BookOpen,
  Bookmark,
  BarChart3,
  Bot,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ClipboardList,
  Download,
  Eye,
  Layers,
  Link,
  LocateFixed,
  MapPin,
  PenLine,
  Plus,
  RotateCcw,
  Save,
  Send,
  Settings,
  Sparkles,
  Swords,
  Search,
  Star,
  Trash2,
  Users,
  X
} from "lucide-react";
import L, { type LatLngExpression, type Map as LeafletMap } from "leaflet";
import { Fragment, Suspense, lazy, useCallback, useEffect, useMemo, useState } from "react";
import { useRef } from "react";
import type { FormEvent, ReactNode } from "react";
import type {
  Actor,
  CandidateMemory,
  Draft,
  FootprintArea,
  FootprintFavorite,
  GameProposal,
  MemoryCard,
  MemoryVisibility,
  OrganizationSuggestion,
  ProposalKind,
  ProposalStatus,
  RecordComment,
  SheetId,
  SharedRecord,
  SuggestionSource,
  SpaceData,
  TodayInspiration
} from "./domain";
import { askAi, organizeMemory, type AiAnswer, type AiAnswerSuggestion, type AiQuestionContextItem } from "./services/aiClient";
import {
  buildFootprintMapFitPadding,
  buildFootprintMapParticipants,
  resolveFootprintMapMaxComfortZoom,
  resolveFootprintMapCenter,
  type FootprintCoordinateSystem,
  type FootprintMapCenter
} from "./services/footprintMapProvider";
import { buildDemoFootprintCatMotion } from "./services/footprintMovement";
import { useFootprintSharing } from "./services/useFootprintSharing";
import {
  buildAcceptV3TodayInspirationOptions,
  buildSaveV3TodayInspirationMemoryOptions,
  createV3ServerInspirationDraft,
  describePlannedFootprint,
  type V3ServerInspirationDraft
} from "./services/v3JourneyFlow";
import {
  acceptInvitation,
  acceptV3TodayInspiration,
  createInvitation,
  createPartnerSpace,
  createV3FootprintArea,
  createV2Account,
  createV2Reminder,
  dismissV2SharedCardNotice,
  dismissV2Reminder,
  dismissV3TodayInspiration,
  deleteV2MediaAsset,
  deleteV3PrivateFootprintArea,
  deleteV2PrivateMemoryCard,
  deleteV2Draft,
  createV2MemoryCard,
  createV2Suggestion,
  createV2Proposal,
  getV2Session,
  getPartnerSpace,
  updateMemberSettings, getPresence,
  getSpaceContent,
  getV2WeeklySummary,
  generateV3FootprintAreaInspiration,
  generateV3TodayInspirations,
  generateLocalTodayInspirations,
  clearInspirationLocation,
  ignoreV2Suggestion,
  listV2Suggestions,
  lightV3PlannedFootprintArea,
  publishV2Draft,
  postRecordComment,
  restoreV2Suggestion,
  runV2WeeklyOrganizationJob,
  saveV3FootprintAreaAsMemory,
  saveV3FootprintAreaAsSharedRecord,
  recordV3FootprintVisit,
  deleteV3FootprintVisit,
  updateV3FootprintVisit,
  saveV3TodayInspirationAsMemory,
  saveV2SuggestionAsMemory,
  shareV3PrivateFootprintArea,
  updateV2Draft,
  updateV2MemoryCard,
  updateV2SharedMemoryDeleteRequest,
  updateV2SummaryPreference,
  updateV2Suggestion,
  updateV3FootprintAreaCover,
  updateV3FootprintAreaVisitNote,
  removeV3FootprintFavorite,
  saveV3FootprintFavorite,
  updateV3SharedFootprintAreaDeleteRequest,
  updateV2ProposalStatus,
  uploadV2MediaAsset,
  readFileAsBase64,
  exportMyV2Data,
  type V2Draft,
  type V2ExplicitReminder,
  type V2GameProposal,
  type V2Invitation,
  type V2MediaAsset,
  type V2MediaUploadStatus,
  type V2MediaKind,
  type V2MemoryCard,
  type V2Member,
  type V2MemoryVisibility,
  type V2OrganizationJob,
  type V2OrganizationSuggestion,
  type V2PartnerSpace,
  type V2ProposalKind,
  type V2SheetId,
  type V2SpaceContent,
  type V2SharedRecord,
  type V2SharedCardNotice,
  type V2SummaryCadence,
  type V2SummaryPreference,
  type V2WeeklyOrganizationSchedule,
  type V2WeeklySummary,
  type V3FootprintArea,
  type V3FootprintFavorite,
  type V3FootprintLocationState,
  type V3TodayInspiration
} from "./services/partnerSpaceClient";
import {
  createDraft,
  createFootprintArea,
  createManualMemoryCard,
  createMemoryCardFromInspiration,
  createMemoryCardFromSuggestion,
  createMemoryCard,
  createProposal,
  createSuggestion,
  createTodayInspiration,
  loadSpaceData,
  publishDraft,
  saveLocalFootprintFavorite,
  saveSpaceData
} from "./services/localRepository";
import { generateWeeklySummary } from "./services/weeklySummary";
import {
  convertPointsToBaidu,
  createCustomFootprintPlace,
  loadBaiduMapApi,
  searchBaiduPlacesAtPoint,
  searchBaiduPlaces,
  toBaiduPoint,
  type BaiduMap,
  type BaiduMapEvent,
  type BaiduMapApi,
  type BaiduGeolocationControl,
  type BaiduMapPoint,
  type FootprintPlace
} from "./services/baiduMapSdk";
import { lookupOsmPlaceAtPoint, searchOsmPlaces } from "./services/osmMapService";
import { AppModal } from "./components/AppModal";
import { OptionPicker } from "./components/OptionPicker";
import { deleteLocalFootprintCover, saveLocalFootprintCover, saveLocalFootprintPhotos } from "./services/localFootprintMedia";
import { MediaSessionContext, useV2MediaHref } from "./services/mediaAssetUrl";
import {
  FootprintAreaEditorDialog,
  FootprintCoverImage,
  FootprintPlaceDetailDialog
} from "./components/footprint/FootprintPlaceDetails";

const AiServices = lazy(() => import("./components/AiServices"));
const PersonalImport = lazy(() => import("./components/PersonalImport"));
const SettingsDataTools = lazy(() => import("./components/SettingsDataTools"));

const configuredFootprintMapCenter = resolveFootprintMapCenter({
  lat: import.meta.env.VITE_FOOTPRINT_MAP_CENTER_LAT,
  lng: import.meta.env.VITE_FOOTPRINT_MAP_CENTER_LNG,
  zoom: import.meta.env.VITE_FOOTPRINT_MAP_ZOOM
});
type FootprintMapPlaceMarker = {
  id: string;
  placeId?: string;
  litTargetId?: string;
  favoriteTargetId?: string;
  name: string;
  lat: number;
  lng: number;
  coordinateSystem: FootprintCoordinateSystem;
  representativeImageUrl?: string;
  isLit: boolean;
  isFavorite: boolean;
  isPlanned: boolean;
};

const footprintCatVariantOptions: Array<{ variant: FootprintCatVariant; label: string }> = [
  { variant: "calico", label: "三花" },
  { variant: "silver", label: "银渐层" },
  { variant: "orange", label: "橘猫" },
  { variant: "black", label: "黑猫" },
  { variant: "tuxedo", label: "奶牛" }
];

const proposalLabels: Record<ProposalKind, string> = {
  main: "主线",
  side: "支线",
  dlc: "DLC"
};

const statusLabels: Record<ProposalStatus, string> = {
  active: "进行中",
  completed: "已完成",
  abandoned: "已放弃"
};

const actorLabels: Record<Actor, string> = {
  me: "我",
  partner: "TA"
};

const sheetDescriptions: Record<SheetId, string> = {
  preferences: "口味、雷点、喜欢的小东西",
  plans: "下次见面、旅行、未来想法",
  anniversaries: "重要日期和值得记住的时刻",
  insideJokes: "只有你们懂的小暗号"
};

const V2_MEDIA_UPLOAD_MAX_BYTES = 2 * 1024 * 1024;

const suggestionSourceLabels: Record<SuggestionSource, string> = {
  weekly: "本周自动整理",
  aiQuestion: "问 AI",
  draft: "草稿整理"
};

type ServerFootprintDeleteAction = "request" | "withdraw" | "approve";

type V3ServerInspirationNotice = {
  state: "idle" | "loading" | "ready" | "fallback" | "error";
  message: string;
  detail: string;
};

const defaultV3ServerInspirationNotice: V3ServerInspirationNotice = {
  state: "idle",
  message: "今日灵感还没有生成；它们只会进入候选列表。",
  detail: "缺少真实 AI、地图或活动线索时，会用本地规则准备少量候选，不会自动创建正式提案或记忆。"
};

const mediaKindLabels: Record<V2MediaKind, string> = {
  image: "图片",
  video: "视频",
  audio: "语音",
  link: "链接"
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
type RelationshipSide = "inviter" | "invitee";

type ApiHealth = {
  ok: boolean;
  aiConfigured: boolean;
  model: string;
  v2MediaUpload?: V2MediaUploadStatus;
};

type SuggestionSeed = {
  owner: Actor;
  source: SuggestionSource;
  title: string;
  content: string;
  tags: string[];
  sheetId?: SheetId;
};

type AiQuestionContextSummary = {
  total: number;
  sharedRecords: number;
  sharedMemories: number;
  privateMemories: number;
};



type V2ContentStatus = "idle" | "loading" | "saving" | "publishing" | "proposal" | "media" | "inspiration" | "footprint";
type V2SuggestionAction =
  | "creatingSuggestion"
  | "editingSuggestion"
  | "ignoringSuggestion"
  | "loadingIgnoredSuggestions"
  | "restoringSuggestion"
  | "savingSuggestion"
  | "runningWeeklyJob"
  | "runningWeeklyMore";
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

function formatMemoryTime(value?: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const now = new Date();
  const dateKey = date.toDateString();
  if (dateKey === now.toDateString()) return "今天";

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (dateKey === yesterday.toDateString()) return "昨天";

  return `${date.getMonth() + 1}月${date.getDate()}日`;
}

function formatScheduleTime(value?: string) {
  if (!value) return "还没有安排";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "时间未知";

  return date.toLocaleString("zh-CN", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  });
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

function trimText(value: string, maxLength: number) {
  return value.length > maxLength ? `${value.slice(0, maxLength)}...` : value;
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
  const [summaryNotice, setSummaryNotice] = useState("摘要会基于当前本地内容生成，不会推送给对方。");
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
    setFootprintMapCenter(resolveFootprintMapCenter({ ...snapshot, zoom: 15, source: "foreground" }));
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
        authorLabel: v2MemberNames.get(v2Record.authorId) ?? "V2 成员",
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
      "退出本设备只会清除当前浏览器保存的 V2 会话索引，不会删除本地 API 中的伴侣空间、共享记录、共享卡片或双方私密内容。请确认已经保存当前视角恢复码或 V2 备份。继续吗？"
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
    setV2Error("已退出本设备的 V2 会话。服务端数据仍在，可以用本地恢复码或 V2 备份找回；这不是账号注销或退出伴侣空间。");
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
        setV2ContentError(caught instanceof Error ? caught.message : "读取 V2 内容失败。");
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

  function openView(nextViewMode: ViewMode) {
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
      setV2ContentError(caught instanceof Error ? caught.message : "生成 V2 本周摘要失败。");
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
          ? "已把 V2 摘要先放安静；之后仍可以手动生成。"
          : summaryPreference.cadence === "manual"
            ? "V2 摘要已改为只在你主动点击时生成。"
            : "V2 摘要已回到每周轻回看节奏。"
      );
    } catch (caught) {
      setV2ContentError(caught instanceof Error ? caught.message : "更新 V2 摘要偏好失败。");
    } finally {
      setV2ContentStatus("idle");
    }
  }

  async function handleCreateV2Memory() {
    if (!v2Space || !v2ActiveMember || !v2MemoryTitle.trim() || !v2MemoryContent.trim()) return;
    if (
      v2MemoryVisibility === "shared" &&
      !window.confirm("保存为 V2 共享卡片后，TA 也可以看到。继续吗？")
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
        tags: [v2MemoryVisibility === "private" ? "V2 私密" : "V2 共享"],
        sheetId: v2MemorySheetId || undefined,
      }, v2ActiveSessionToken);
      setV2MemoryTitle("");
      setV2MemoryContent("");
      setV2MemoryVisibility("private");
      setV2MemorySheetId("");
      setMemoryFormOpen(false);
      await refreshV2Content(v2Space.id, v2ActiveSessionToken);
    } catch (caught) {
      setV2ContentError(caught instanceof Error ? caught.message : "保存 V2 记忆卡片失败。");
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
      !window.confirm("发布后，勾选的 V2 私密卡片会变为共享卡片，TA 也可以看到。继续吗？")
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
      setV2ContentError(caught instanceof Error ? caught.message : "发布 V2 共享记录失败。");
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
      setV2ContentError(caught instanceof Error ? caught.message : "保存 V2 草稿修改失败。");
    } finally {
      setV2ContentStatus("idle");
    }
  }

  async function handleDiscardV2Draft(draft: V2Draft) {
    if (!v2Space || !v2ActiveMember) return;
    if (!window.confirm("这条 V2 私密草稿会被丢弃，不会通知 TA。继续吗？")) return;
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
      setV2ContentError(caught instanceof Error ? caught.message : "丢弃 V2 草稿失败。");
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
      setV2ContentError(caught instanceof Error ? caught.message : "保存 V2 记忆卡片失败。");
    } finally {
      setV2ContentStatus("idle");
    }
  }

  async function handleDeleteV2PrivateMemory(memory: V2MemoryCard) {
    if (!v2Space || !v2ActiveMember) return;
    if (!window.confirm("这张 V2 私密卡片会被删除，不会通知 TA。继续吗？")) return;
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
      setV2ContentError(caught instanceof Error ? caught.message : "删除 V2 私密卡片失败。");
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
      setV2ContentError(caught instanceof Error ? caught.message : "更新 V2 共享卡片删除请求失败。");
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
      setV2ContentError(caught instanceof Error ? caught.message : "关闭 V2 共享卡片告知失败。");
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
      setV2ContentError(caught instanceof Error ? caught.message : "运行 V2 每周整理失败。");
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
      setV2ContentError(caught instanceof Error ? caught.message : "创建 V2 安静提醒失败。");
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
      setV2ContentError(caught instanceof Error ? caught.message : "关闭 V2 安静提醒失败。");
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
      setV2ContentError(caught instanceof Error ? caught.message : "更新 V2 整理建议失败。");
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
      setV2ContentError(caught instanceof Error ? caught.message : "忽略 V2 整理建议失败。");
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
      setV2ContentError(caught instanceof Error ? caught.message : "读取已忽略 V2 整理建议失败。");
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
      setV2ContentError(caught instanceof Error ? caught.message : "恢复 V2 整理建议失败。");
    } finally {
      setV2SuggestionAction(null);
    }
  }

  async function handleSaveV2Suggestion(suggestionId: string, visibility: V2MemoryVisibility) {
    if (!v2Space || !v2ActiveMember) return;
    if (visibility === "shared" && !window.confirm("保存为 V2 共享卡片后，TA 也可以看到。继续吗？")) {
      return;
    }

    setV2SuggestionAction("savingSuggestion");
    setV2ContentError(null);

    try {
      await saveV2SuggestionAsMemory(v2Space.id, suggestionId, visibility, v2ActiveSessionToken);
      await refreshV2Content(v2Space.id, v2ActiveSessionToken);
    } catch (caught) {
      setV2ContentError(caught instanceof Error ? caught.message : "保存 V2 整理建议失败。");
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
      setV2ContentError(caught instanceof Error ? caught.message : "创建 V2 提案失败。");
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
          ? `已接下「${acceptOptions.title}」，并在服务端足迹里生成待探索区域。`
          : `已接下「${acceptOptions.title}」，它已进入服务端提案列表。`
      );
    } catch (caught) {
      setV2ContentError(caught instanceof Error ? caught.message : "接下 V3 今日灵感失败。");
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
      setSummaryNotice("已从服务端候选列表轻轻划掉这条今日灵感。");
    } catch (caught) {
      setV2ContentError(caught instanceof Error ? caught.message : "划掉 V3 今日灵感失败。");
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
      !window.confirm("存为服务端共享记忆后，TA 也可以看到标题、内容和归类。继续吗？")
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
        `已把「${memoryOptions.title}」存入服务端${memoryOptions.visibility === "shared" ? "共享" : "私密"}记忆。`
      );
    } catch (caught) {
      setV2ContentError(caught instanceof Error ? caught.message : "存入 V3 今日灵感失败。");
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
      setSummaryNotice(`已把「${area.name}」点亮为服务端共同足迹区域，并自动生成一条共享回看记录。`);
    } catch (caught) {
      setV2ContentError(caught instanceof Error ? caught.message : "点亮服务端足迹区域失败。");
    } finally {
      setV2ContentStatus("idle");
    }
  }

  async function handleSaveV3FootprintAreaAsMemory(area: V3FootprintArea) {
    if (!v2Space || !v2ActiveMember || area.source === "proposal" || area.relatedMemoryCardId) return;
    if (
      area.visibility === "shared" &&
      !window.confirm("沉淀为服务端共享记忆后，TA 也可以看到区域名称、备注和归类。继续吗？")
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
      setSummaryNotice(`已把服务端足迹「${area.name}」沉淀为记忆卡片。`);
    } catch (caught) {
      setV2ContentError(caught instanceof Error ? caught.message : "服务端足迹沉淀为记忆失败。");
    } finally {
      setV2ContentStatus("idle");
    }
  }

  async function handleSaveV3FootprintAreaAsSharedRecord(area: V3FootprintArea) {
    if (!v2Space || !v2ActiveMember || area.source === "proposal" || area.visibility !== "shared" || area.relatedRecordId) return;
    if (!window.confirm("保存为服务端共享记录后，TA 也可以在记录流看到这次足迹纪念。继续吗？")) {
      return;
    }
    setV2ContentStatus("footprint");
    setV2ContentError(null);

    try {
      const result = await saveV3FootprintAreaAsSharedRecord(
        v2Space.id,
        area.id,
        {
          content: `我们点亮了「${area.name}」：${area.note}\n\n足迹只保存共同区域纪念，不保存精确路线或后台连续移动。`,
          confirmShared: true
        },
        v2ActiveSessionToken
      );
      await refreshV2Content(v2Space.id, v2ActiveSessionToken);
      setSelectedRecordId(`v2:${result.record.id}`);
      setRecordCommentDraft("");
      setIdeasMode("feed");
      setViewMode("drafts");
      setSummaryNotice(`已把服务端足迹「${area.name}」保存为共享记录。`);
    } catch (caught) {
      setV2ContentError(caught instanceof Error ? caught.message : "服务端足迹保存为共享记录失败。");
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
      setViewMode("drafts");
      setSummaryNotice(
        result.existing
          ? `「${result.inspiration.title}」已在服务端今日灵感候选列表里。`
          : `已从服务端足迹「${area.name}」生成今日灵感候选。`
      );
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "从服务端足迹生成今日灵感失败。";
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
    if (!window.confirm("转为服务端共享足迹后，TA 也可以看到区域名称、时间和备注。继续吗？")) return;
    setV2ContentStatus("footprint");
    setV2ContentError(null);

    try {
      await shareV3PrivateFootprintArea(v2Space.id, area.id, v2ActiveSessionToken);
      await refreshV2Content(v2Space.id, v2ActiveSessionToken);
      setSummaryNotice(`已把服务端私密足迹「${area.name}」转为双方可见。`);
    } catch (caught) {
      setV2ContentError(caught instanceof Error ? caught.message : "服务端私密足迹转共享失败。");
    } finally {
      setV2ContentStatus("idle");
    }
  }

  async function handleDeleteV3PrivateFootprintArea(area: V3FootprintArea) {
    if (!v2Space || !v2ActiveMember || area.visibility !== "private") return;
    if (!window.confirm("删除服务端私密足迹只会移除当前成员自己的私密标记。继续吗？")) return;
    setV2ContentStatus("footprint");
    setV2ContentError(null);

    try {
      await deleteV3PrivateFootprintArea(v2Space.id, area.id, v2ActiveSessionToken);
      if (area.coverMediaAssetId) {
        await deleteV2MediaAsset(v2Space.id, area.coverMediaAssetId, v2ActiveSessionToken).catch(() => undefined);
      }
      await refreshV2Content(v2Space.id, v2ActiveSessionToken);
      setSummaryNotice(`已删除服务端私密足迹「${area.name}」。`);
    } catch (caught) {
      setV2ContentError(caught instanceof Error ? caught.message : "删除服务端私密足迹失败。");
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
      !window.confirm("同意后这个服务端共享足迹区域会从双方视角移除。继续吗？")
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
            ? `已撤回服务端足迹「${area.name}」的删除请求。`
            : `已为服务端足迹「${area.name}」发起删除确认。`
          : `已删除服务端共享足迹「${area.name}」。`
      );
    } catch (caught) {
      setV2ContentError(caught instanceof Error ? caught.message : "更新服务端足迹删除确认失败。");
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
      setTodayInspirationStatus("联网暂不可用，已用本地规则准备周末建议。");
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

  function saveFootprintAreaAsSharedRecord(area: FootprintArea) {
    if (area.visibility !== "shared") return;

    const recordId = crypto.randomUUID();
    const content = `我们点亮了「${area.name}」：${area.note}\n\n足迹时间：${new Date(area.litAt).toLocaleString("zh-CN", { hour12: false })}`;

    setSpaceData((current) => {
      const linkedMemory = area.relatedMemoryId
        ? current.memories.find((memory) => memory.id === area.relatedMemoryId && memory.visibility === "shared")
        : undefined;
      const record: SharedRecord = {
        id: recordId,
        author: activeActor,
        content,
        createdAt: new Date().toISOString(),
        memoryCardIds: linkedMemory ? [linkedMemory.id] : []
      };

      return {
        ...current,
        records: [record, ...current.records],
        footprintAreas: current.footprintAreas.map((currentArea) =>
          currentArea.id === area.id ? { ...currentArea, relatedRecordId: record.id } : currentArea
        )
      };
    });

    setSelectedRecordId(`local:${recordId}`);
    setRecordCommentDraft("");
    setIdeasMode("feed");
    setViewMode("drafts");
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
    } else if (!window.confirm("确认删除这张私密卡片吗？这个动作只会影响当前本地原型数据。")) {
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
      setV2StoreMessage("请先进入一个 V2 伴侣空间，再导出我的 V2 数据。");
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
      setV2StoreMessage(caught instanceof Error ? caught.message : "导出我的 V2 数据失败。");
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
                {candidate.tags.map((tag) => (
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
        onOpen={() => { setProposalHistoryOpen(false); setSelectedProposalDetail({ source: "local", proposal }); }}
      />
    })),
    ...v2Proposals.map((proposal) => ({
      status: proposal.status,
      isRemoving: removingV2ProposalIds.has(proposal.id),
      card: <V2MainProposalCard
        key={proposal.id} proposal={proposal} members={v2Members} isRemoving={removingV2ProposalIds.has(proposal.id)}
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
          <h1>主线 / 支线 / DLC</h1>
          {ideasProposalCollapsed ? <ChevronDown size={17} /> : <ChevronUp size={17} />}
        </button>
        {!ideasProposalCollapsed ? (
          <button
            className="ghost-button"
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
            <div className="proposal-strip">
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
                  <div className="proposal-strip">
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

  return (
    <ThemeProvider>
    <MapServiceProvider user={emailUserId}>
    <MediaSessionContext.Provider value={v2ActiveSessionToken}>
    <main className="app-shell">
      <section className="phone-frame">
        <div className="phone-content">
        {v2ContentError ? <p className="v2-error" role="alert">{v2ContentError}</p> : null}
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

        {viewMode === "records" ? (
          <>
            <section className="summary-card rich-summary" aria-label="本周值得回看">
              <div className="summary-title-row">
                <div className="summary-icon">
                  <BookOpen size={20} />
                </div>
                <div>
                  <p className="card-kicker">本周值得回看</p>
                  <h1>安静地把重要小事捡回来</h1>
                </div>
                <button
                  className="ghost-button"
                  type="button"
                  onClick={() => void regenerateHomeSummary()}
                  disabled={v2SummaryStatus === "generating"}
                >
                  <Sparkles size={15} />
                  {v2SummaryStatus === "generating" ? "生成中" : "生成本周摘要"}
                </button>
              </div>
              <p className="summary-notice" role="status">
                {summaryNotice}
              </p>

              <SummaryBlock title="新增共享记录" empty="这周还没有新的共享记录。">
                {weeklySummary.records.map((record) => (
                  <li key={record.id}>
                    <strong>{actorLabels[record.author]}</strong>：{describeSharedRecord(record)}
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

              {v2ActiveMember ? (
                <HomeV2WeeklySummary
                  summary={v2WeeklySummary}
                  members={v2Members}
                  activeMember={v2ActiveMember}
                  preference={v2SummaryPreference}
                  isGenerating={v2SummaryStatus === "generating"}
                  onUpdatePreference={(options) => void handleUpdateV2SummaryPreference(options)}
                />
              ) : null}
              {v2ActiveMember ? (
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
              ) : null}
            </section>

            {onboardingExamples.records ? <OnboardingExample kind="record" /> : null}
          </>
        ) : null}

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
            <RecordDetailView
              record={selectedRecordDetail}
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
          ) : (
            <section className="ideas-feed-view" aria-label="想法">
              <div className="ideas-sticky-stack">
                {proposalSection}
                {v2Space && v2ActiveMember ? (
                  <ServerInspirationPreview
                    inspirations={v2CandidateInspirations}
                    scope={`${v2Space.id}/${v2ActiveMember.id}`}
                    isBusy={v2ContentStatus === "inspiration"}
                    notice={v3ServerInspirationNotice}
                    onGenerate={handleGenerateV3TodayInspirations}
                    onRevokeLocation={() => clearInspirationLocation(v2Space.id, v2ActiveSessionToken)}
                    onAccept={(inspiration, draft) =>
                      void handleAcceptV3TodayInspirationCandidate(inspiration, draft, { openFootprintPlan: true })
                    }
                    onDismiss={(inspirationId) => void handleDismissV3TodayInspirationCandidate(inspirationId)}
                    onSaveAsMemory={(inspiration, draft) => void handleSaveV3TodayInspirationCandidateAsMemory(inspiration, draft)}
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
              {!v2Space && v2Status !== "recovering" ? (
                <TodayInspirationPanel
                  inspirations={visibleInspirations}
                  providerStatus={todayInspirationStatus}
                  onGenerate={generateTodayInspirations}
                  onAccept={startAcceptInspiration}
                  onDismiss={dismissInspiration}
                  onSaveAsMemory={startSaveInspirationAsMemory}
                />
              ) : null}
              <section className={`ideas-records-list ${ideasRecordsCollapsed ? "collapsed" : "expanded"}`} aria-label="共享记录列表">
                {!ideasRecordsCollapsed ? (
                  <FeedSection
                    records={v2ActiveMember ? [] : spaceData.records}
                    v2Records={v2Content?.records ?? []}
                    showExample={onboardingExamples.records}
                    v2Members={v2Members}
                    v2MemberSides={v2MemberSides}
                    v2MediaAssets={v2VisibleMediaAssets}
                    highlightRecordId={highlightRecordId}
                    hideHeading
                    onOpenRecord={(recordKey) => setSelectedRecordId(recordKey)}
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
            onSaveServerAreaAsSharedRecord={(area) => void handleSaveV3FootprintAreaAsSharedRecord(area)}
            onGenerateServerAreaInspiration={(area) => void handleGenerateV3FootprintAreaInspiration(area)}
            onShareServerPrivateArea={(area) => void handleShareV3PrivateFootprintArea(area)}
            onDeleteServerPrivateArea={(area) => void handleDeleteV3PrivateFootprintArea(area)}
            onUpdateServerAreaDeleteRequest={(area, action) =>
              void handleUpdateV3SharedFootprintAreaDeleteRequest(area, action)
            }
            catSaving={v2Status === "refreshing"}
            onSelfCatVariantChange={cat => v2ActiveMember ? void handleRefreshV2Space({ cat }) : setSelfFootprintCatVariant(cat)}
            onSaveAreaAsMemory={saveFootprintAreaAsMemory}
            onSaveAreaAsSharedRecord={saveFootprintAreaAsSharedRecord}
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

        {proposalCreationDialog}
        {proposalDetailDialog}

        {(!emailUserId || v2CurrentMember) && <nav className="view-tabs" aria-label="空间视图">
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
    </ThemeProvider>
  );
}

function SummaryBlock({ title, empty, children }: { title: string; empty: string; children: ReactNode }) {
  const list = Array.isArray(children) ? children.filter(Boolean) : children;
  return (
    <div className="summary-block">
      <h3>{title}</h3>
      <ul className="summary-scroll-list">
        {Array.isArray(list) && list.length === 0 ? <li className="muted-line">{empty}</li> : children}
      </ul>
    </div>
  );
}

function HomeV2WeeklySummary({
  summary,
  members,
  activeMember,
  preference,
  isGenerating,
  onUpdatePreference
}: {
  summary: V2WeeklySummary | null;
  members: V2Member[];
  activeMember: V2Member;
  preference: V2SummaryPreference | null;
  isGenerating: boolean;
  onUpdatePreference: (options: { cadence?: V2SummaryCadence; paused?: boolean }) => void;
}) {
  const memberName = (memberId: string) => members.find((member) => member.id === memberId)?.displayName ?? "成员";

  return (
    <div className="home-v2-summary" aria-label="首页 V2 本周回看">
      <div>
        <p className="home-v2-summary-kicker">V2 账号会话 · {activeMember.displayName}</p>
        <h3>真实双人空间的安静回看</h3>
      </div>
      <SummaryPreferenceControls
        preference={preference}
        disabled={isGenerating}
        onUpdate={onUpdatePreference}
      />
      {summary ? (
        <>
          <SummaryBlock title="V2 新增共享记录" empty="账号会话这周还没有新的共享记录。">
            {summary.records.map((record) => (
              <li key={record.id}>
                <strong>{memberName(record.authorId)}</strong>：{trimText(describeSharedRecord(record), 56)}
              </li>
            ))}
          </SummaryBlock>

          <SummaryBlock title="V2 新确认的共享卡片" empty="账号会话还没有新的共享卡片。">
            {summary.memories.map((memory) => (
              <li key={memory.id}>
                {memory.title}
                {memory.sheetId ? <span>归入 {sheetLabels[memory.sheetId as SheetId]}</span> : null}
              </li>
            ))}
          </SummaryBlock>

          <SummaryBlock title="提案状态变化" empty="账号会话里的主线、支线、DLC 还很安静。">
            {summary.changedProposals.map((proposal) => (
              <li key={proposal.id}>
                {proposalLabels[proposal.kind as ProposalKind]}「{proposal.title}」{statusLabels[proposal.status]}
                {proposal.statusChangedBy ? <span>最近由 {memberName(proposal.statusChangedBy)} 操作</span> : null}
              </li>
            ))}
          </SummaryBlock>

          <SummaryBlock title="V2 可以继续聊的小话题" empty="没有新的小话题也没关系。">
            {summary.followUpTopics.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </SummaryBlock>

          {summary.partnerSignals.length ? (
            <SummaryBlock title="V2 TA 最近提到的线索" empty="还没有捕捉到相关线索。">
              {summary.partnerSignals.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </SummaryBlock>
          ) : null}

          <p className="summary-time">
            V2 最近生成：{new Date(summary.generatedAt).toLocaleString("zh-CN", { hour12: false })}
          </p>
        </>
      ) : (
        <p className="home-v2-summary-empty">
          {isGenerating ? "正在轻轻整理账号会话。" : "账号会话摘要不会自动打扰对方，想回看时再生成。"}
        </p>
      )}
    </div>
  );
}

function HomeV2ReminderPanel({
  activeMember,
  reminders,
  memories,
  reminderTitle,
  reminderDate,
  reminderNote,
  reminderSourceMemoryId,
  disabled,
  onReminderTitleChange,
  onReminderDateChange,
  onReminderNoteChange,
  onReminderSourceMemoryChange,
  onCreateReminder,
  onDismissReminder
}: {
  activeMember: V2Member;
  reminders: V2ExplicitReminder[];
  memories: V2MemoryCard[];
  reminderTitle: string;
  reminderDate: string;
  reminderNote: string;
  reminderSourceMemoryId: string;
  disabled: boolean;
  onReminderTitleChange: (title: string) => void;
  onReminderDateChange: (date: string) => void;
  onReminderNoteChange: (note: string) => void;
  onReminderSourceMemoryChange: (memoryId: string) => void;
  onCreateReminder: () => void;
  onDismissReminder: (reminderId: string) => void;
}) {
  const memoryById = new Map(memories.map((memory) => [memory.id, memory]));

  return (
    <div className="home-v2-reminders" aria-label="首页 V2 安静提醒">
      <div>
        <p className="home-v2-summary-kicker">V2 账号会话 · {activeMember.displayName}</p>
        <h3>只提醒自己的小回看</h3>
        <p>不推送给 TA，也不会变成红点或待办。</p>
      </div>

      <div className="home-v2-reminder-form" aria-label="首页 V2 安静提醒表单">
        <input
          value={reminderTitle}
          onChange={(event) => onReminderTitleChange(event.target.value)}
          placeholder="比如：周末看看照片"
          aria-label="首页 V2 安静提醒标题"
        />
        <input
          value={reminderDate}
          onChange={(event) => onReminderDateChange(event.target.value)}
          type="date"
          aria-label="首页 V2 安静提醒日期"
        />
        <textarea
          value={reminderNote}
          onChange={(event) => onReminderNoteChange(event.target.value)}
          placeholder="给自己留一句很短的说明，可选。"
          aria-label="首页 V2 安静提醒说明"
        />
        <div className="select-label">
          <span>关联记忆，可选</span>
          <OptionPicker
            eyebrow="安静提醒"
            title="选择关联记忆"
            ariaLabel="首页 V2 安静提醒关联记忆"
            value={reminderSourceMemoryId}
            searchable={memories.length > 4}
            searchPlaceholder="搜索记忆标题或内容"
            disabled={disabled}
            options={[
              { value: "", label: "不关联卡片", description: "仅保留一条独立的安静提醒" },
              ...memories.map((memory) => ({
                value: memory.id,
                label: memory.title,
                description: trimText(memory.content, 48),
                meta: memory.sheetId ? sheetLabels[memory.sheetId] : undefined
              }))
            ]}
            onChange={(nextValue) => onReminderSourceMemoryChange(nextValue)}
          />
        </div>
        <button
          className="secondary-button full-width-button"
          type="button"
          onClick={onCreateReminder}
          disabled={disabled || !reminderTitle.trim() || !reminderDate}
        >
          <Save size={16} />
          保存安静提醒
        </button>
      </div>

      <div className="home-v2-reminder-list">
        {reminders.length ? (
          reminders.map((reminder) => {
            const sourceMemory = reminder.sourceMemoryId ? memoryById.get(reminder.sourceMemoryId) : null;
            return (
              <article className="home-v2-reminder-item" key={reminder.id}>
                <time>{new Date(reminder.remindAt).toLocaleDateString("zh-CN")}</time>
                <strong>{reminder.title}</strong>
                {reminder.note ? <p>{reminder.note}</p> : null}
                {sourceMemory ? <small>关联：{sourceMemory.title}</small> : null}
                <button className="ghost-button" type="button" onClick={() => onDismissReminder(reminder.id)} disabled={disabled}>
                  <Check size={14} />
                  先收起
                </button>
              </article>
            );
          })
        ) : (
          <p className="home-v2-summary-empty">当前视角没有主动设置的提醒。</p>
        )}
      </div>
    </div>
  );
}

function SummaryPreferenceControls({
  preference,
  disabled,
  onUpdate
}: {
  preference: V2SummaryPreference | null;
  disabled: boolean;
  onUpdate: (options: { cadence?: V2SummaryCadence; paused?: boolean }) => void;
}) {
  const cadence = preference?.cadence ?? "weekly";
  const paused = preference?.paused ?? false;
  const statusText = paused
    ? "已暂停自动节奏，仍可手动生成。"
    : cadence === "manual"
      ? "只在主动点击时生成。"
      : "每周轻回看，不推送、不红点。";

  return (
    <div className="summary-preference-controls" aria-label="低打扰摘要偏好">
      <span>{statusText}</span>
      <div>
        <button
          className={cadence === "weekly" && !paused ? "active" : ""}
          type="button"
          disabled={disabled}
          onClick={() => onUpdate({ cadence: "weekly", paused: false })}
        >
          每周回看
        </button>
        <button
          className={cadence === "manual" && !paused ? "active" : ""}
          type="button"
          disabled={disabled}
          onClick={() => onUpdate({ cadence: "manual", paused: false })}
        >
          只在我点时生成
        </button>
        <button
          className={paused ? "active" : ""}
          type="button"
          disabled={disabled}
          onClick={() => onUpdate({ paused: true })}
        >
          先暂停
        </button>
      </div>
    </div>
  );
}

function V2MediaList({
  mediaAssetIds,
  mediaById
}: {
  mediaAssetIds: string[];
  mediaById: Map<string, V2MediaAsset>;
}) {
  const mediaAssets = mediaAssetIds.map((mediaAssetId) => mediaById.get(mediaAssetId)).filter(Boolean) as V2MediaAsset[];
  if (!mediaAssets.length) return null;

  return (
    <div className="v2-media-list" aria-label="V2 已附加素材">
      {mediaAssets.map((mediaAsset) => (
        <V2MediaLink asset={mediaAsset} key={mediaAsset.id}>
          <span>{mediaKindLabels[mediaAsset.kind]}</span>
          {mediaAsset.title || mediaAsset.filename || mediaAsset.url}
          {mediaAsset.storage === "local" ? <small>本地文件</small> : null}
        </V2MediaLink>
      ))}
    </div>
  );
}

function TodayInspirationPanel({
  inspirations,
  providerStatus,
  onGenerate,
  onAccept,
  onDismiss,
  onSaveAsMemory
}: {
  inspirations: TodayInspiration[];
  providerStatus: string;
  onGenerate: (options: InspirationGenerationOptions) => Promise<void>;
  onAccept: (inspiration: TodayInspiration) => void;
  onDismiss: (inspirationId: string) => void;
  onSaveAsMemory: (inspiration: TodayInspiration) => void;
}) {
  return (
    <section className="today-inspiration-panel" aria-label="今日灵感候选列表">
      <div className="section-heading section-heading-between">
        <div>
          <Sparkles size={18} />
          <h2>今日灵感</h2>
        </div>
      </div>
      <TodayInspirationControls scope="local" hasCandidates={inspirations.length > 0} onGenerate={onGenerate} />
      {providerStatus ? <div className="today-inspiration-status" role="status" aria-label="今日灵感生成状态">{providerStatus}</div> : null}
      <div className="today-inspiration-list">
        {inspirations.length ? (
          inspirations.map((inspiration) => (
            <article className="today-inspiration-card" key={inspiration.id}>
              <div className="proposal-topline">
                <span>{proposalLabels[inspiration.kindHint]}倾向</span>
                <small>候选</small>
              </div>
              <strong>{inspiration.title}</strong>
              <p>{inspiration.content}</p>
              <InspirationSourceDetails inspiration={inspiration} scope="local" />
              <small className="today-inspiration-reason">出现原因：{inspiration.reason}</small>
              <div className="tag-row">
                {inspiration.tags.map((tag) => (
                  <span key={tag}>{tag}</span>
                ))}
              </div>
              <div className="today-inspiration-actions">
                <button type="button" onClick={() => onAccept(inspiration)}>
                  <Check size={14} />
                  接下
                </button>
                <button type="button" onClick={() => onDismiss(inspiration.id)}>
                  <X size={14} />
                  划掉
                </button>
                <button type="button" onClick={() => onSaveAsMemory(inspiration)}>
                  <ClipboardList size={14} />
                  存入记忆
                </button>
              </div>
            </article>
          ))
        ) : (
          <div className="today-inspiration-empty">
            <Sparkles size={17} />
            <span>找一个适合你们的周末点子。</span>
          </div>
        )}
      </div>
    </section>
  );
}

function ProposalEmptyCard({
  title,
  description
}: {
  title: string;
  description: string;
}) {
  return (
    <article className="proposal-card proposal-empty-card" aria-label="提案空状态">
      <div className="proposal-card-content">
        <div className="proposal-topline">
          <span>空白委托栏</span>
          <small>随时可写</small>
        </div>
        <h3>{title}</h3>
        <p>{description}</p>
        <small className="proposal-actor">完成后可以回来翻看这段经历。</small>
      </div>
    </article>
  );
}

function V2MainProposalCard({
  proposal,
  members,
  isRemoving,
  onOpen
}: {
  proposal: V2GameProposal;
  members: V2Member[];
  isRemoving: boolean;
  onOpen: () => void;
}) {
  const creatorName = members.find((member) => member.id === proposal.createdBy)?.displayName ?? "成员";
  return (
    <article
      className={`proposal-card v2-main-proposal-card ${proposal.status} ${isRemoving ? "removing" : ""}`}
      aria-label={`V2 首页提案：${proposal.title}`}
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onOpen();
        }
      }}
    >
      <div className="proposal-card-content">
        <div className="proposal-topline">
          <span>{proposalLabels[proposal.kind as ProposalKind]}</span>
          <div className="proposal-badges">
            <small>由 {creatorName} 提议</small>
            <small>{statusLabels[proposal.status]}</small>
          </div>
        </div>
        <h3>{proposal.title}</h3>
      </div>
    </article>
  );
}

function DraftBox({
  drafts,
  v2Drafts = [],
  v2Members = [],
  v2MediaAssets = [],
  isV2Busy = false,
  editingV2DraftId = null,
  editingV2DraftContent = "",
  previewV2DraftId = null,
  onOpenDraft,
  onDiscardDraft,
  onStartEditV2Draft,
  onEditV2DraftContentChange,
  onCancelEditV2Draft,
  onSaveV2DraftEdit,
  onDiscardV2Draft,
  onPreviewV2Draft,
  onPublishV2Draft
}: {
  drafts: Draft[];
  v2Drafts?: V2Draft[];
  v2Members?: V2Member[];
  v2MediaAssets?: V2MediaAsset[];
  isV2Busy?: boolean;
  editingV2DraftId?: string | null;
  editingV2DraftContent?: string;
  previewV2DraftId?: string | null;
  onOpenDraft: (draft: Draft) => void;
  onDiscardDraft: (draftId: string) => void;
  onStartEditV2Draft?: (draft: V2Draft) => void;
  onEditV2DraftContentChange?: (content: string) => void;
  onCancelEditV2Draft?: () => void;
  onSaveV2DraftEdit?: (draft: V2Draft) => void;
  onDiscardV2Draft?: (draft: V2Draft) => void;
  onPreviewV2Draft?: (draft: V2Draft) => void;
  onPublishV2Draft?: (draft: V2Draft) => void;
}) {
  const v2MemberNames = new Map(v2Members.map((member) => [member.id, member.displayName]));
  const v2MediaById = new Map(v2MediaAssets.map((mediaAsset) => [mediaAsset.id, mediaAsset]));

  if (!drafts.length && !v2Drafts.length) return null;

  return (
    <section className="draft-box" aria-label="草稿箱">
      <div className="section-heading">
        <BookOpen size={18} />
        <h2>草稿箱</h2>
      </div>
      <div className="draft-list">
        {drafts.map((draft) => (
          <article className="draft-item" key={draft.id}>
            <div>
              <strong>{actorLabels[draft.author]}的草稿</strong>
              <p>{draft.content}</p>
            </div>
            <div className="draft-actions">
              <button type="button" onClick={() => onOpenDraft(draft)}>
                继续
              </button>
              <button type="button" onClick={() => onDiscardDraft(draft.id)}>
                丢弃
              </button>
            </div>
          </article>
        ))}
        {v2Drafts.map((draft) => (
          <article className="draft-item v2-draft-item" key={draft.id}>
            <div className="v2-draft-main">
              <strong>V2 账号草稿 · {v2MemberNames.get(draft.authorId) ?? "当前成员"}</strong>
              {editingV2DraftId === draft.id ? (
                <textarea
                  value={editingV2DraftContent}
                  onChange={(event) => onEditV2DraftContentChange?.(event.target.value)}
                  aria-label="主体验 V2 草稿内容"
                />
              ) : (
                <p>{draft.content}</p>
              )}
              <V2MediaList mediaAssetIds={draft.mediaAssetIds} mediaById={v2MediaById} />
              {previewV2DraftId === draft.id ? (
                <div className="v2-draft-publish-preview" aria-label={`V2 草稿发布前预览：${draft.id}`}>
                  <span>将发布为双方共享记录</span>
                  <blockquote>{draft.content}</blockquote>
                  {draft.mediaAssetIds.length ? <small>{draft.mediaAssetIds.length} 个素材会随记录共享。</small> : null}
                  <button type="button" onClick={() => onPublishV2Draft?.(draft)} disabled={isV2Busy || !onPublishV2Draft}>
                    确认发布
                  </button>
                </div>
              ) : null}
            </div>
            {editingV2DraftId === draft.id ? (
              <div className="draft-actions">
                <button type="button" onClick={() => onSaveV2DraftEdit?.(draft)} disabled={isV2Busy || !editingV2DraftContent.trim()}>
                  保存
                </button>
                <button type="button" onClick={onCancelEditV2Draft} disabled={isV2Busy}>
                  取消
                </button>
              </div>
            ) : (
              <div className="draft-actions">
                <button type="button" onClick={() => onStartEditV2Draft?.(draft)} disabled={isV2Busy || !onStartEditV2Draft}>
                  继续
                </button>
                <button type="button" onClick={() => onPreviewV2Draft?.(draft)} disabled={isV2Busy || !onPreviewV2Draft}>
                  发布预览
                </button>
                <button type="button" onClick={() => onDiscardV2Draft?.(draft)} disabled={isV2Busy || !onDiscardV2Draft}>
                  丢弃
                </button>
              </div>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}

function ProposalCard({
  proposal,
  isRemoving,
  onOpen
}: {
  proposal: GameProposal;
  isRemoving: boolean;
  onOpen: () => void;
}) {

  return (
    <article
      className={`proposal-card ${proposal.status} ${isRemoving ? "removing" : ""}`}
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onOpen();
        }
      }}
    >
      <div className="proposal-card-content">
        <div className="proposal-topline">
          <span>{proposalLabels[proposal.kind]}</span>
          <div className="proposal-badges">
            {proposal.createdBy ? <small>由 {actorLabels[proposal.createdBy]} 提议</small> : null}
            <small>{statusLabels[proposal.status]}</small>
          </div>
        </div>
        <h3>{proposal.title}</h3>
      </div>
    </article>
  );
}

function MemorySection({
  showExample,
  memories,
  selectedMemory,
  v2Memories,
  selectedV2Memory,
  v2Members,
  v2MediaAssets,
  v2SharedCardNotices,
  v2ActiveMember,
  v2ContentStatus,
  editingV2MemoryId,
  editingV2MemoryTitle,
  editingV2MemoryContent,
  editingV2MemorySheetId,
  v2MemoryTitle,
  v2MemoryContent,
  v2MemoryVisibility,
  v2MemorySheetId,
  v2Suggestions,
  v2IgnoredSuggestions,
  v2IgnoredSuggestionsOpen,
  v2SuggestionAction,
  v2OrganizationJobs,
  v2WeeklyOrganizationSchedule,
  apiHealth,
  apiHealthError,
  v2AuthorizedPrivateMemoryIds,
  activeActor,
  formOpen,
  formVisibility,
  formTitle,
  formContent,
  formSheetId,
  suggestionInboxOpen,
  onToggleInbox,
  suggestions,
  aiQuestion,
  aiAnswer,
  aiQuestionContextSummary,
  aiQuestionError,
  aiQuestionHasBoundaryHint,
  isAskingAi,
  onToggleForm,
  onFormVisibilityChange,
  onFormTitleChange,
  onFormContentChange,
  onFormSheetChange,
  onCreateMemory,
  onV2MemoryTitleChange,
  onV2MemoryContentChange,
  onV2MemoryVisibilityChange,
  onV2MemorySheetChange,
  onCreateV2Memory,
  onGenerateWeeklySuggestions,
  onAiQuestionChange,
  onAskAi,
  onConvertAiAnswerToSuggestion,
  onUpdateSuggestion,
  onSaveSuggestion,
  onIgnoreSuggestion,
  onRunV2WeeklyOrganizationJob,
  onToggleV2PrivateMemoryAuthorization,
  onUpdateV2Suggestion,
  onSaveV2Suggestion,
  onIgnoreV2Suggestion,
  onToggleV2IgnoredSuggestions,
  onRestoreV2Suggestion,
  onDismissSharedNotice,
  onSelectMemory,
  onSelectV2Memory,
  onUpdateMemory,
  onDeleteMemory,
  onStartEditV2Memory,
  onCancelEditV2Memory,
  onEditV2MemoryTitleChange,
  onEditV2MemoryContentChange,
  onEditV2MemorySheetChange,
  onSaveV2MemoryEdit,
  onDeleteV2PrivateMemory,
  onUpdateV2SharedMemoryDeleteRequest,
  onDismissV2SharedCardNotice,
  onFocusSourceRecord,
  onFocusV2SourceRecord
}: {
  showExample: boolean;
  memories: MemoryCard[];
  selectedMemory: MemoryCard | null;
  v2Memories: V2MemoryCard[];
  selectedV2Memory: V2MemoryCard | null;
  v2Members: V2Member[];
  v2MediaAssets: V2MediaAsset[];
  v2SharedCardNotices: V2SharedCardNotice[];
  v2ActiveMember: V2Member | null;
  v2ContentStatus: V2ContentStatus;
  editingV2MemoryId: string | null;
  editingV2MemoryTitle: string;
  editingV2MemoryContent: string;
  editingV2MemorySheetId: V2SheetId | "";
  v2MemoryTitle: string;
  v2MemoryContent: string;
  v2MemoryVisibility: V2MemoryVisibility;
  v2MemorySheetId: SheetId | "";
  v2Suggestions: V2OrganizationSuggestion[];
  v2IgnoredSuggestions: V2OrganizationSuggestion[];
  v2IgnoredSuggestionsOpen: boolean;
  v2SuggestionAction: V2SuggestionAction | null;
  v2OrganizationJobs: V2OrganizationJob[];
  v2WeeklyOrganizationSchedule: V2WeeklyOrganizationSchedule | null;
  apiHealth: ApiHealth | null;
  apiHealthError: string | null;
  v2AuthorizedPrivateMemoryIds: string[];
  activeActor: Actor;
  formOpen: boolean;
  formVisibility: MemoryVisibility;
  formTitle: string;
  formContent: string;
  formSheetId: SheetId | "";
  suggestionInboxOpen: boolean;
  onToggleInbox: () => void;
  suggestions: OrganizationSuggestion[];
  aiQuestion: string;
  aiAnswer: AiAnswer | null;
  aiQuestionContextSummary: AiQuestionContextSummary | null;
  aiQuestionError: string | null;
  aiQuestionHasBoundaryHint: boolean;
  isAskingAi: boolean;
  onToggleForm: () => void;
  onFormVisibilityChange: (visibility: MemoryVisibility) => void;
  onFormTitleChange: (title: string) => void;
  onFormContentChange: (content: string) => void;
  onFormSheetChange: (sheetId: SheetId | "") => void;
  onCreateMemory: () => void;
  onV2MemoryTitleChange: (title: string) => void;
  onV2MemoryContentChange: (content: string) => void;
  onV2MemoryVisibilityChange: (visibility: V2MemoryVisibility) => void;
  onV2MemorySheetChange: (sheetId: SheetId | "") => void;
  onCreateV2Memory: () => void;
  onGenerateWeeklySuggestions: () => void;
  onAiQuestionChange: (question: string) => void;
  onAskAi: () => void;
  onConvertAiAnswerToSuggestion: (suggestion: AiAnswerSuggestion) => void;
  onUpdateSuggestion: (suggestionId: string, field: "title" | "content" | "sheetId", value: string) => void;
  onSaveSuggestion: (suggestionId: string, visibility: MemoryVisibility) => void;
  onIgnoreSuggestion: (suggestionId: string) => void;
  onRunV2WeeklyOrganizationJob: (batchMode?: "normal" | "more") => void;
  onToggleV2PrivateMemoryAuthorization: (memoryId: string) => void;
  onUpdateV2Suggestion: (
    suggestion: V2OrganizationSuggestion,
    field: "title" | "content" | "sheetId",
    value: string
  ) => void;
  onSaveV2Suggestion: (suggestionId: string, visibility: V2MemoryVisibility) => void;
  onIgnoreV2Suggestion: (suggestionId: string) => void;
  onToggleV2IgnoredSuggestions: () => void;
  onRestoreV2Suggestion: (suggestionId: string) => void;
  onDismissSharedNotice: (memoryId: string) => void;
  onSelectMemory: (memoryId: string) => void;
  onSelectV2Memory: (memoryId: string) => void;
  onUpdateMemory: (memoryId: string, field: "title" | "content" | "sheetId", value: string) => void;
  onDeleteMemory: (memoryId: string) => void;
  onStartEditV2Memory: (memory: V2MemoryCard) => void;
  onCancelEditV2Memory: () => void;
  onEditV2MemoryTitleChange: (title: string) => void;
  onEditV2MemoryContentChange: (content: string) => void;
  onEditV2MemorySheetChange: (sheetId: V2SheetId | "") => void;
  onSaveV2MemoryEdit: (memory: V2MemoryCard) => void;
  onDeleteV2PrivateMemory: (memory: V2MemoryCard) => void;
  onUpdateV2SharedMemoryDeleteRequest: (
    memory: V2MemoryCard,
    action: "request" | "withdraw" | "approve"
  ) => void;
  onDismissV2SharedCardNotice: (noticeId: string) => void;
  onFocusSourceRecord: (memory: MemoryCard) => void;
  onFocusV2SourceRecord: (recordId: string) => void;
}) {
  const privateMemories = memories.filter((memory) => memory.visibility === "private");
  const sharedMemories = memories.filter((memory) => memory.visibility === "shared");
  const v2PrivateMemories = v2Memories.filter((memory) => memory.visibility === "private");
  const v2SharedMemories = v2Memories.filter((memory) => memory.visibility === "shared");
  const v2MemberNames = new Map(v2Members.map((member) => [member.id, member.displayName]));
  const v2MediaById = new Map(v2MediaAssets.map((mediaAsset) => [mediaAsset.id, mediaAsset]));
  const v2SuggestionBusy = Boolean(v2SuggestionAction);
  const v2MemoryBusy = v2ContentStatus !== "idle";
  const [mobileDetailId, setMobileDetailId] = useState<string | null>(null);
  const [aiOrganizeTab, setAiOrganizeTab] = useState<"ask" | "inbox">("ask");
  const pendingSuggestionCount = v2ActiveMember ? v2Suggestions.length : suggestions.length;
  const [editingLocalMemoryId, setEditingLocalMemoryId] = useState<string | null>(null);
  const memoryDetailId = selectedV2Memory?.id ?? selectedMemory?.id;
  const showMobileDetail = mobileDetailId !== null && mobileDetailId === memoryDetailId;
  const isEditingLocalMemory = Boolean(selectedMemory && editingLocalMemoryId === selectedMemory.id);
  const hasV2MemoryContext = Boolean(v2ActiveMember);
  const isEditingSelectedV2Memory = Boolean(selectedV2Memory && editingV2MemoryId === selectedV2Memory.id);
  const latestV2WeeklyJob = v2OrganizationJobs
    .filter((job) => job.source === "weekly")
    .sort((left, right) => new Date(right.completedAt).getTime() - new Date(left.completedAt).getTime())[0];
  const activeSharedNotice = sharedMemories
    .filter((memory) => memory.sharedNoticedBy && !memory.sharedNoticeDismissed)
    .sort((left, right) => {
      const leftTime = new Date(left.sharedNoticedAt ?? left.updatedAt ?? left.createdAt).getTime();
      const rightTime = new Date(right.sharedNoticedAt ?? right.updatedAt ?? right.createdAt).getTime();
      return rightTime - leftTime;
    })[0];
  const activeV2SharedNotice = v2SharedCardNotices
    .slice()
    .sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime())[0];
  const activeV2NoticeMemory = activeV2SharedNotice
    ? v2SharedMemories.find((memory) => memory.id === activeV2SharedNotice.memoryCardId)
    : undefined;
  const deleteRequesterLabel = selectedMemory?.deleteRequestedBy ? actorLabels[selectedMemory.deleteRequestedBy] : "";
  const deleteActionLabel =
    selectedMemory?.visibility === "shared"
      ? selectedMemory.deleteRequestedBy
        ? selectedMemory.deleteRequestedBy === activeActor
          ? "撤回删除请求"
          : "同意删除"
        : "发起删除请求"
      : "删除卡片";

  function getMemoryListMeta(memory: MemoryCard) {
    if (memory.deleteRequestedBy) return `待 ${memory.deleteRequestedBy === "me" ? "TA" : "我"} 同意删除`;
    if (memory.visibility === "shared" && memory.owner) {
      const savedTime = formatMemoryTime(memory.sharedNoticedAt ?? memory.updatedAt ?? memory.createdAt);
      return `${actorLabels[memory.owner]} ${savedTime ? `${savedTime}保存` : "保存"}`;
    }
    if (memory.sheetId) return sheetLabels[memory.sheetId];
    return memory.tags.slice(0, 2).join(" / ") || "未标记";
  }

  function getV2MemoryListMeta(memory: V2MemoryCard) {
    const ownerName = v2MemberNames.get(memory.ownerId) ?? "V2 成员";
    if (memory.deleteRequestedBy) {
      const requesterName = v2MemberNames.get(memory.deleteRequestedBy) ?? "成员";
      return `待删除确认 · ${requesterName} 发起`;
    }
    if (memory.visibility === "private") return `${ownerName}可见`;
    if (memory.sheetId) return `${sheetLabels[memory.sheetId]} · 共享`;
    return `${ownerName}保存 · 共享`;
  }

  function renderMemoryGroup(title: string, groupMemories: MemoryCard[], emptyText: string) {
    return (
      <div className="memory-group">
        <div className="memory-group-heading">
          <h3>{title}</h3>
          <span>{groupMemories.length}</span>
        </div>
        {groupMemories.length ? (
          groupMemories.map((memory) => (
            <button
              className={`memory-list-item ${memory.visibility} ${selectedMemory?.id === memory.id ? "active" : ""}`}
              key={memory.id}
              type="button"
              onClick={() => {
                setMobileDetailId(memory.id);
                onSelectMemory(memory.id);
              }}
            >
              <span>{memory.title}</span>
              <small>{getMemoryListMeta(memory)}</small>
              <span className="memory-list-preview">{memory.content}</span>
            </button>
          ))
        ) : (
          <div className="memory-group-empty">{emptyText}</div>
        )}
      </div>
    );
  }

  function renderV2MemoryGroup(title: string, groupMemories: V2MemoryCard[], emptyText: string) {
    return (
      <div className="memory-group v2-memory-group">
        <div className="memory-group-heading">
          <h3>{title}</h3>
          <span>{groupMemories.length}</span>
        </div>
        {groupMemories.length ? (
          groupMemories.map((memory) => (
            <button
              className={`memory-list-item ${memory.visibility} v2-memory-list-item ${
                selectedV2Memory?.id === memory.id ? "active" : ""
              }`}
              key={memory.id}
              type="button"
              onClick={() => {
                setMobileDetailId(memory.id);
                onSelectV2Memory(memory.id);
              }}
            >
              <span>{memory.title}</span>
              <small>{getV2MemoryListMeta(memory)}</small>
              <span className="memory-list-preview">{memory.content}</span>
            </button>
          ))
        ) : (
          <div className="memory-group-empty">{emptyText}</div>
        )}
      </div>
    );
  }

  return (
    <section className="memory-section" aria-label="记忆卡片库">
      <div className="section-heading section-heading-between">
        <div>
          <ClipboardList size={18} />
          <h1>记忆卡片库</h1>
        </div>
        <div className="section-actions">
          <button
            className="ghost-button"
            type="button"
            aria-haspopup="dialog"
            aria-expanded={suggestionInboxOpen}
            onClick={onToggleInbox}
          >
            <Sparkles size={15} />
            AI 整理
            {pendingSuggestionCount > 0 ? <span className="pill-badge">{pendingSuggestionCount}</span> : null}
          </button>
          <button className="ghost-button" type="button" onClick={onToggleForm}>
            {formOpen ? <X size={15} /> : <Plus size={15} />}
            新建卡片
          </button>
        </div>
      </div>

      {suggestionInboxOpen ? (
        <AppModal
          label="整理建议箱"
          eyebrow={v2ActiveMember ? `${v2ActiveMember.displayName}的卡片库` : `${actorLabels[activeActor]}的卡片库`}
          title="AI 整理"
          className="ai-organize-modal"
          onClose={onToggleInbox}
        >
          {(close) => (
            <div className="ai-organize-modal-body">
              <div className="kind-selector ai-organize-tabs" role="tablist" aria-label="AI 整理模式">
                <button
                  type="button"
                  role="tab"
                  aria-selected={aiOrganizeTab === "ask"}
                  className={aiOrganizeTab === "ask" ? "active" : ""}
                  onClick={() => setAiOrganizeTab("ask")}
                >
                  问 AI 回看
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={aiOrganizeTab === "inbox"}
                  className={aiOrganizeTab === "inbox" ? "active" : ""}
                  onClick={() => setAiOrganizeTab("inbox")}
                >
                  整理建议箱{pendingSuggestionCount > 0 ? ` (${pendingSuggestionCount})` : ""}
                </button>
              </div>

              {aiOrganizeTab === "ask" ? (
                <div className="ai-question-box" aria-label="问 AI 整理">
                  {hasV2MemoryContext ? <small>仅发送问题、近期共享卡片和共享记录给你选择的服务商。</small> : null}
                  <textarea
                    value={aiQuestion}
                    onChange={(event) => onAiQuestionChange(event.target.value)}
                    placeholder="比如：最近 TA 提到过哪些计划？"
                    aria-label="AI 整理问题"
                  />
                  {aiQuestionHasBoundaryHint ? (
                    <p className="ai-boundary-hint">
                      这个问题可能带有关系判断。AI 会尽量改成记录回看，不判断谁对谁错。
                    </p>
                  ) : null}
                  <button className="secondary-button full-width-button" type="button" onClick={onAskAi} disabled={!aiQuestion.trim() || isAskingAi}>
                    <Search size={16} />
                    {isAskingAi ? "整理中" : "问 AI 整理一下"}
                  </button>
                  {aiQuestionError ? <p className="ai-question-error">{aiQuestionError}</p> : null}
                  {aiAnswer ? (
                    <article className="ai-answer-card">
                      <p>{aiAnswer.answer}</p>
                      {aiQuestionContextSummary ? (
                        <small className="ai-context-summary">
                          {aiQuestionContextSummary.total
                            ? `本次只参考：共享记录 ${aiQuestionContextSummary.sharedRecords} 条、共享卡片 ${aiQuestionContextSummary.sharedMemories} 张、我的私密卡片 ${aiQuestionContextSummary.privateMemories} 张。`
                            : "本次没有可引用材料，AI 只会按整理边界给出温和回应。"}
                        </small>
                      ) : null}
                      {aiAnswer.suggestion ? (
                        <button
                          type="button"
                          disabled={isAskingAi}
                          onClick={() => {
                            onConvertAiAnswerToSuggestion(aiAnswer.suggestion!);
                            setAiOrganizeTab("inbox");
                          }}
                        >
                          <Sparkles size={15} />
                          转为整理建议
                        </button>
                      ) : null}
                    </article>
                  ) : null}
                </div>
              ) : (
                <div className="ai-organize-inbox-pane">
                  {!hasV2MemoryContext ? (
                    <div className="suggestion-inbox-head">
                      <div>
                        <p className="card-kicker">个人建议箱</p>
                        <h3>{actorLabels[activeActor]}的整理建议</h3>
                      </div>
                      <button className="ghost-button" type="button" onClick={onGenerateWeeklySuggestions}>
                        <Sparkles size={15} />
                        生成整理建议
                      </button>
                    </div>
                  ) : null}

                  {v2ActiveMember ? (
                    <div className="v2-main-suggestion-panel" aria-label="主体验 V2 账号整理建议">
                      <div className="suggestion-group-heading">
                        <div>
                          <p className="card-kicker">{v2ActiveMember.displayName}的周回顾</p>
                          <h4>低打扰整理</h4>
                        </div>
                        <span>{v2Suggestions.length} 条待处理</span>
                      </div>
                      <div className="v2-weekly-job main-v2-weekly-job" aria-label="主体验 V2 每周整理">
                        <div>
                          <strong>本周整理</strong>
                          <p>默认只整理共享记录和共享卡片；勾选私密卡片时，只授权本次整理。</p>
                          {latestV2WeeklyJob ? (
                            <small>
                              最近生成 {latestV2WeeklyJob.generatedSuggestionIds.length} 条建议，范围：
                              {latestV2WeeklyJob.inputScope === "sharedOnly" ? "共享内容" : "共享内容 + 本次授权私密卡片"}
                            </small>
                          ) : null}
                          {v2WeeklyOrganizationSchedule ? (
                            <small className="v2-schedule-note" aria-label="主体验 V2 每周整理节奏">
                              下次建议整理时间 {formatScheduleTime(v2WeeklyOrganizationSchedule.nextRunAfter)}
                              {v2WeeklyOrganizationSchedule.canRunNow ? " · 可手动运行" : " · 安静等待"}
                            </small>
                          ) : null}
                          <AiAvailabilityHint apiHealth={apiHealth} apiHealthError={apiHealthError} />
                          {v2PrivateMemories.length ? (
                            <div className="v2-private-authorization compact" aria-label="主体验 V2 一次性私密整理授权">
                              <span>可选授权</span>
                              {v2PrivateMemories.map((memory) => (
                                <label key={memory.id}>
                                  <input
                                    type="checkbox"
                                    checked={v2AuthorizedPrivateMemoryIds.includes(memory.id)}
                                    onChange={() => onToggleV2PrivateMemoryAuthorization(memory.id)}
                                    disabled={v2SuggestionBusy}
                                  />
                                  <span>{memory.title}</span>
                                </label>
                              ))}
                            </div>
                          ) : null}
                        </div>
                        <div className="v2-weekly-actions">
                          <button type="button" onClick={() => onRunV2WeeklyOrganizationJob("normal")} disabled={v2SuggestionBusy}>
                            <Sparkles size={15} />
                            {v2SuggestionAction === "runningWeeklyJob" ? "整理中" : "整理本周记录"}
                          </button>
                          <button className="ghost-button" type="button" onClick={() => onRunV2WeeklyOrganizationJob("more")} disabled={v2SuggestionBusy}>
                            <Sparkles size={15} />
                            {v2SuggestionAction === "runningWeeklyMore" ? "再看看中" : "再看看"}
                          </button>
                        </div>
                      </div>
                      {v2Suggestions.length ? (
                        <div className="suggestion-list">
                          {v2Suggestions.map((suggestion) => (
                            <article className="suggestion-card v2-main-suggestion-card" key={suggestion.id} aria-label={`V2 整理建议：${suggestion.title}`}>
                              <span className="source-pill">{suggestionSourceLabels[suggestion.source as SuggestionSource]}</span>
                              <input
                                defaultValue={suggestion.title}
                                onBlur={(event) => {
                                  const nextValue = event.currentTarget.value.trim();
                                  if (nextValue && nextValue !== suggestion.title) {
                                    onUpdateV2Suggestion(suggestion, "title", nextValue);
                                  }
                                }}
                                aria-label="主体验 V2 待处理建议标题"
                                disabled={v2SuggestionBusy}
                              />
                              <textarea
                                defaultValue={suggestion.content}
                                onBlur={(event) => {
                                  const nextValue = event.currentTarget.value.trim();
                                  if (nextValue && nextValue !== suggestion.content) {
                                    onUpdateV2Suggestion(suggestion, "content", nextValue);
                                  }
                                }}
                                aria-label="主体验 V2 待处理建议内容"
                                disabled={v2SuggestionBusy}
                              />
                              <SheetCategoryPicker
                                label="主体验 V2 待处理建议归类"
                                value={suggestion.sheetId ?? ""}
                                onChange={(value) => onUpdateV2Suggestion(suggestion, "sheetId", value)}
                                disabled={v2SuggestionBusy}
                              />
                              <div className="tag-row">
                                {suggestion.tags.map((tag) => (
                                  <span key={tag}>{tag}</span>
                                ))}
                              </div>
                              <div className="suggestion-actions">
                                <button type="button" onClick={() => onSaveV2Suggestion(suggestion.id, "private")} disabled={v2SuggestionBusy}>
                                  <Archive size={15} />
                                  存私密
                                </button>
                                <button type="button" onClick={() => onSaveV2Suggestion(suggestion.id, "shared")} disabled={v2SuggestionBusy}>
                                  <Swords size={15} />
                                  存共享
                                </button>
                                <button type="button" onClick={() => onIgnoreV2Suggestion(suggestion.id)} disabled={v2SuggestionBusy}>
                                  <X size={15} />
                                  忽略
                                </button>
                              </div>
                            </article>
                          ))}
                        </div>
                      ) : null}
                      <div className="ignored-suggestion-pocket" aria-label="主体验 V2 已忽略建议弱入口">
                        <button
                          className="ghost-button"
                          type="button"
                          onClick={onToggleV2IgnoredSuggestions}
                          disabled={v2SuggestionBusy}
                        >
                          <Archive size={15} />
                          {v2SuggestionAction === "loadingIgnoredSuggestions"
                            ? "读取中"
                            : v2IgnoredSuggestionsOpen
                              ? "收起已忽略建议"
                              : "查看已忽略建议"}
                        </button>
                        {v2IgnoredSuggestionsOpen ? (
                          <div className="ignored-suggestion-list">
                            {v2IgnoredSuggestions.length ? (
                              v2IgnoredSuggestions.map((suggestion) => (
                                <article
                                  className="suggestion-card ignored-suggestion-card"
                                  key={suggestion.id}
                                  aria-label={`V2 已忽略建议：${suggestion.title}`}
                                >
                                  <span className="source-pill">{suggestionSourceLabels[suggestion.source as SuggestionSource]}</span>
                                  <strong>{suggestion.title}</strong>
                                  <p>{suggestion.content}</p>
                                  <button
                                    className="ghost-button"
                                    type="button"
                                    onClick={() => onRestoreV2Suggestion(suggestion.id)}
                                    disabled={v2SuggestionBusy}
                                  >
                                    <RotateCcw size={14} />
                                    放回建议箱
                                  </button>
                                </article>
                              ))
                            ) : (
                              <div className="empty-suggestion compact">没有已忽略建议。</div>
                            )}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  ) : null}

                  {!hasV2MemoryContext && suggestions.length ? (
                    <div className="suggestion-list">
                      {suggestions.map((suggestion) => (
                        <article className="suggestion-card" key={suggestion.id}>
                          <span className="source-pill">{suggestionSourceLabels[suggestion.source]}</span>
                          <input
                            value={suggestion.title}
                            onChange={(event) => onUpdateSuggestion(suggestion.id, "title", event.target.value)}
                            aria-label="建议标题"
                          />
                          <textarea
                            value={suggestion.content}
                            onChange={(event) => onUpdateSuggestion(suggestion.id, "content", event.target.value)}
                            aria-label="建议内容"
                          />
                          <SheetCategoryPicker
                            label="建议归类"
                            value={suggestion.sheetId ?? ""}
                            onChange={(value) => onUpdateSuggestion(suggestion.id, "sheetId", value)}
                          />
                          <div className="tag-row">
                            {suggestion.tags.map((tag) => (
                              <span key={tag}>{tag}</span>
                            ))}
                          </div>
                          <div className="suggestion-actions">
                            <button type="button" onClick={() => onSaveSuggestion(suggestion.id, "private")}>
                              <Archive size={15} />
                              存私密
                            </button>
                            <button type="button" onClick={() => onSaveSuggestion(suggestion.id, "shared")}>
                              <Swords size={15} />
                              存共享
                            </button>
                            <button type="button" onClick={() => onIgnoreSuggestion(suggestion.id)}>
                              <X size={15} />
                              忽略
                            </button>
                          </div>
                        </article>
                      ))}
                    </div>
                  ) : null}

                  {hasV2MemoryContext ? (
                    !v2Suggestions.length ? (
                      <div className="empty-suggestion">
                        <Sparkles size={17} />
                        <span>暂无待处理建议。</span>
                      </div>
                    ) : null
                  ) : !suggestions.length ? (
                    <div className="empty-suggestion">
                      <Sparkles size={17} />
                      <span>这里先保持安静。可以手动生成一次整理。</span>
                    </div>
                  ) : null}
                </div>
              )}

              <footer className="modal-footer">
                <button type="button" className="ghost-button" onClick={close}>返回</button>
              </footer>
            </div>
          )}
        </AppModal>
      ) : null}

      {formOpen ? (
        <AppModal label="新建卡片弹窗" className="memory-modal" onClose={onToggleForm}>
          {(closeModal) => (
            <>
              <div className="modal-heading">
                <div>
                  <p className="eyebrow">{hasV2MemoryContext ? "V2 账号会话" : `${actorLabels[activeActor]}的记忆库`}</p>
                  <h2>新建卡片</h2>
                </div>
                <button className="icon-button" type="button" onClick={closeModal} aria-label="关闭新建卡片">
                  <X size={18} />
                </button>
              </div>
              {hasV2MemoryContext ? (
                <div className="memory-form v2-memory-form modal-memory-form" aria-label="新建 V2 记忆卡片">
                  <div className="kind-selector" aria-label="V2 卡片可见性">
                    {(["private", "shared"] as V2MemoryVisibility[]).map((visibility) => (
                      <button
                        className={v2MemoryVisibility === visibility ? "active" : ""}
                        key={visibility}
                        type="button"
                        onClick={() => onV2MemoryVisibilityChange(visibility)}
                      >
                        {visibility === "private" ? "私密卡片" : "共享卡片"}
                      </button>
                    ))}
                  </div>
                  <input
                    value={v2MemoryTitle}
                    onChange={(event) => onV2MemoryTitleChange(event.target.value)}
                    placeholder="比如：TA 的咖啡偏好"
                    aria-label="新建 V2 卡片标题"
                  />
                  <textarea
                    value={v2MemoryContent}
                    onChange={(event) => onV2MemoryContentChange(event.target.value)}
                    placeholder="写下这张卡片想保存的内容。"
                    aria-label="新建 V2 卡片内容"
                  />
                  <SheetCategoryPicker
                    label="新建 V2 卡片归类"
                    value={v2MemorySheetId}
                    onChange={onV2MemorySheetChange}
                    disabled={v2MemoryBusy}
                  />
                  <button
                    className="secondary-button full-width-button"
                    type="button"
                    onClick={onCreateV2Memory}
                    disabled={v2MemoryBusy || !v2MemoryTitle.trim() || !v2MemoryContent.trim()}
                  >
                    <Archive size={17} />
                    {v2MemoryBusy ? "保存中" : "保存 V2 卡片"}
                  </button>
                </div>
              ) : (
                <div className="memory-form modal-memory-form" aria-label="新建记忆卡片">
                  <div className="kind-selector" aria-label="卡片可见性">
                    {(["private", "shared"] as MemoryVisibility[]).map((visibility) => (
                      <button
                        className={formVisibility === visibility ? "active" : ""}
                        key={visibility}
                        type="button"
                        onClick={() => onFormVisibilityChange(visibility)}
                      >
                        {visibility === "private" ? "私密卡片" : "共享卡片"}
                      </button>
                    ))}
                  </div>
                  <input
                    value={formTitle}
                    onChange={(event) => onFormTitleChange(event.target.value)}
                    placeholder="比如：TA 的咖啡偏好"
                    aria-label="新卡片标题"
                  />
                  <textarea
                    value={formContent}
                    onChange={(event) => onFormContentChange(event.target.value)}
                    placeholder="写下这张卡片想保存的内容。"
                    aria-label="新卡片内容"
                  />
                  <SheetCategoryPicker
                    label="新卡片归类"
                    value={formSheetId}
                    onChange={onFormSheetChange}
                  />
                  <button
                    className="secondary-button full-width-button"
                    type="button"
                    onClick={onCreateMemory}
                    disabled={!formTitle.trim() || !formContent.trim()}
                  >
                    <Archive size={17} />
                    保存卡片
                  </button>
                </div>
              )}
            </>
          )}
        </AppModal>
      ) : null}

      <div className={showMobileDetail ? "memory-grid memory-detail-open" : "memory-grid"}>
        <div className="memory-list" aria-label="记忆卡片列表">
          {v2ActiveMember ? (
            <>
              {renderV2MemoryGroup(
                `我的私密卡片 · ${v2ActiveMember.displayName}`,
                v2PrivateMemories,
                "当前身份还没有私密卡片。"
              )}
              {activeV2SharedNotice ? (
                <div className="shared-card-notice v2-shared-card-notice" role="status">
                  <span>
                    {v2MemberNames.get(activeV2SharedNotice.createdBy) ?? "TA"}{" "}
                    {formatMemoryTime(activeV2SharedNotice.createdAt)}保存了 V2 共享卡片
                    {activeV2NoticeMemory ? `「${activeV2NoticeMemory.title}」` : ""}
                  </span>
                  <button type="button" onClick={() => onDismissV2SharedCardNotice(activeV2SharedNotice.id)}>
                    <X size={14} />
                    知道了
                  </button>
                </div>
              ) : null}
              {renderV2MemoryGroup("共享卡片", v2SharedMemories, "共享卡片会在双方账号会话中出现。")}
            </>
          ) : (
            <>
              {renderMemoryGroup("私密卡片", privateMemories, "候选记忆确认后，会先放在这里。")}
              {activeSharedNotice ? (
                <div className="shared-card-notice" role="status">
                  <span>
                    {actorLabels[activeSharedNotice.sharedNoticedBy ?? "me"]}{" "}
                    {formatMemoryTime(activeSharedNotice.sharedNoticedAt)}保存了共享卡片
                  </span>
                  <button type="button" onClick={() => onDismissSharedNotice(activeSharedNotice.id)}>
                    <X size={14} />
                    知道了
                  </button>
                </div>
              ) : null}
              {renderMemoryGroup("共享卡片", sharedMemories, "发布共享记录时勾选的卡片，会出现在这里。")}
            </>
          )}
          {showExample ? <OnboardingExample kind="memory" /> : null}
        </div>

        {selectedV2Memory ? (
          <article className="memory-editor v2-memory-viewer" aria-label="V2 记忆卡片详情">
            <button className="memory-detail-back ghost-button" type="button" onClick={() => setMobileDetailId(null)}><ArrowLeft size={15} />返回卡片列表</button>
            <div className="v2-memory-viewer-head">
              <span className={selectedV2Memory.visibility === "private" ? "private-tag" : "shared-tag"}>
                {selectedV2Memory.visibility === "private" ? "私密卡片" : "共享卡片"}
              </span>
            </div>
            {isEditingSelectedV2Memory ? (
              <>
                <input
                  value={editingV2MemoryTitle}
                  onChange={(event) => onEditV2MemoryTitleChange(event.target.value)}
                  aria-label="V2 记忆卡片标题"
                />
                <textarea
                  value={editingV2MemoryContent}
                  onChange={(event) => onEditV2MemoryContentChange(event.target.value)}
                  aria-label="V2 记忆卡片内容"
                />
                <SheetCategoryPicker
                  label="V2 记忆卡片归类"
                  value={editingV2MemorySheetId}
                  onChange={onEditV2MemorySheetChange}
                  disabled={v2MemoryBusy}
                />
              </>
            ) : (
              <>
                <h3>{selectedV2Memory.title}</h3>
                <p>{selectedV2Memory.content}</p>
              </>
            )}
            <div className="tag-row">
              <span>{v2MemberNames.get(selectedV2Memory.ownerId) ?? "V2 成员"} 保存</span>
              {selectedV2Memory.sheetId ? <span>{sheetLabels[selectedV2Memory.sheetId]}</span> : null}
              {selectedV2Memory.tags.map((tag) => (
                <span key={tag}>{tag}</span>
              ))}
            </div>
            {selectedV2Memory.mediaAssetIds.length ? (
              <div className="v2-memory-media-list" aria-label="V2 记忆卡片素材">
                {selectedV2Memory.mediaAssetIds
                  .map((mediaAssetId) => v2MediaById.get(mediaAssetId))
                  .filter((mediaAsset): mediaAsset is V2MediaAsset => Boolean(mediaAsset))
                  .map((mediaAsset) => (
                    <V2MediaLink asset={mediaAsset} key={mediaAsset.id}>
                      <Link size={13} />
                      <span>{mediaKindLabels[mediaAsset.kind]}</span>
                      {mediaAsset.title ?? mediaAsset.filename ?? mediaAsset.url}
                    </V2MediaLink>
                  ))}
              </div>
            ) : null}
            {selectedV2Memory.deleteRequestedBy ? (
              <p className="memory-delete-notice">
                {v2MemberNames.get(selectedV2Memory.deleteRequestedBy) ?? "TA"} 已发起删除请求，需要另一方同意后才会移除。
              </p>
            ) : null}
            <div className="memory-editor-actions">
              <button
                className="ghost-button"
                type="button"
                onClick={() => {
                  if (selectedV2Memory.sourceRecordId) onFocusV2SourceRecord(selectedV2Memory.sourceRecordId);
                }}
                disabled={!selectedV2Memory.sourceRecordId}
              >
                <Eye size={16} />
                回到原始记录
              </button>
              {isEditingSelectedV2Memory ? (
                <>
                  <button
                    className="secondary-button"
                    type="button"
                    onClick={() => onSaveV2MemoryEdit(selectedV2Memory)}
                    disabled={v2MemoryBusy || !editingV2MemoryTitle.trim() || !editingV2MemoryContent.trim()}
                  >
                    <Save size={16} />
                    保存
                  </button>
                  <button className="ghost-button" type="button" onClick={onCancelEditV2Memory} disabled={v2MemoryBusy}>
                    <X size={16} />
                    取消
                  </button>
                </>
              ) : (
                <button className="ghost-button" type="button" onClick={() => onStartEditV2Memory(selectedV2Memory)} disabled={v2MemoryBusy}>
                  <PenLine size={16} />
                  编辑
                </button>
              )}
              {selectedV2Memory.visibility === "private" ? (
                <button
                  className="danger-button"
                  type="button"
                  onClick={() => onDeleteV2PrivateMemory(selectedV2Memory)}
                  disabled={v2MemoryBusy || selectedV2Memory.ownerId !== v2ActiveMember?.id}
                >
                  <Trash2 size={16} />
                  删除私密
                </button>
              ) : selectedV2Memory.deleteRequestedBy === v2ActiveMember?.id ? (
                <button
                  className="ghost-button"
                  type="button"
                  onClick={() => onUpdateV2SharedMemoryDeleteRequest(selectedV2Memory, "withdraw")}
                  disabled={v2MemoryBusy}
                >
                  <RotateCcw size={16} />
                  撤回删除
                </button>
              ) : selectedV2Memory.deleteRequestedBy ? (
                <button
                  className="danger-button"
                  type="button"
                  onClick={() => onUpdateV2SharedMemoryDeleteRequest(selectedV2Memory, "approve")}
                  disabled={v2MemoryBusy}
                >
                  <Check size={16} />
                  同意删除
                </button>
              ) : (
                <button
                  className="danger-button"
                  type="button"
                  onClick={() => onUpdateV2SharedMemoryDeleteRequest(selectedV2Memory, "request")}
                  disabled={v2MemoryBusy}
                >
                  <Trash2 size={16} />
                  请求删除
                </button>
              )}
            </div>
          </article>
        ) : selectedMemory ? (
          <article className="memory-editor v2-memory-viewer" aria-label="记忆卡片详情">
            <button className="memory-detail-back ghost-button" type="button" onClick={() => setMobileDetailId(null)}><ArrowLeft size={15} />返回卡片列表</button>
            {isEditingLocalMemory ? (
              <>
            <input
              value={selectedMemory.title}
              onChange={(event) => onUpdateMemory(selectedMemory.id, "title", event.target.value)}
              aria-label="记忆卡片标题"
            />
            <textarea
              value={selectedMemory.content}
              onChange={(event) => onUpdateMemory(selectedMemory.id, "content", event.target.value)}
              aria-label="记忆卡片内容"
            />
            <SheetCategoryPicker
              label="记忆卡片归类"
              value={selectedMemory.sheetId ?? ""}
              onChange={(sheetId) => onUpdateMemory(selectedMemory.id, "sheetId", sheetId)}
            />
              </>
            ) : (
              <>
                <h3>{selectedMemory.title}</h3>
                <p>{selectedMemory.content}</p>
              </>
            )}
            <button className="ghost-button" type="button" onClick={() => setEditingLocalMemoryId(isEditingLocalMemory ? null : selectedMemory.id)}>
              {isEditingLocalMemory ? "完成编辑" : "编辑"}
            </button>
            <div className="tag-row">
              <span className={selectedMemory.visibility === "private" ? "private-tag" : "shared-tag"}>
                {selectedMemory.visibility === "private" ? "私密卡片" : "共享卡片"}
              </span>
              {selectedMemory.visibility === "shared" && selectedMemory.owner ? (
                <span>
                  {actorLabels[selectedMemory.owner]}{" "}
                  {formatMemoryTime(selectedMemory.sharedNoticedAt ?? selectedMemory.updatedAt ?? selectedMemory.createdAt)}
                  保存
                </span>
              ) : null}
              {selectedMemory.tags.map((tag) => (
                <span key={tag}>{tag}</span>
              ))}
            </div>
            {selectedMemory.deleteRequestedBy ? (
              <p className="memory-delete-notice">
                {deleteRequesterLabel} 已发起删除请求，需要另一方同意后，这张共享卡片才会从共享记忆中移除。
              </p>
            ) : null}
            <div className="memory-editor-actions">
              <button
                className="ghost-button"
                type="button"
                onClick={() => onFocusSourceRecord(selectedMemory)}
                disabled={!selectedMemory.sourceRecordId}
              >
                <Eye size={16} />
                回到原始记录
              </button>
              <button
                className="danger-button"
                type="button"
                onClick={() => onDeleteMemory(selectedMemory.id)}
              >
                {selectedMemory.deleteRequestedBy && selectedMemory.deleteRequestedBy !== activeActor ? (
                  <Check size={16} />
                ) : (
                  <Trash2 size={16} />
                )}
                {deleteActionLabel}
              </button>
            </div>
          </article>
        ) : (
          <div className="empty-memory">新建卡片或确认一条候选记忆后，这里会出现可编辑卡片。</div>
        )}
      </div>
    </section>
  );
}

function AiAvailabilityHint({
  apiHealth,
  apiHealthError
}: {
  apiHealth: ApiHealth | null;
  apiHealthError: string | null;
}) {
  if (apiHealth?.aiConfigured) {
    return (
      <small className="v2-ai-availability" aria-label="V2 AI 可用性">
        本周使用 {apiHealth.model}，模型不可用时使用本地规则。
      </small>
    );
  }

  if (apiHealth) {
    return (
      <small className="v2-ai-availability" aria-label="V2 AI 可用性">
        尚未配置模型，本周整理将使用本地规则。
      </small>
    );
  }

  return (
    <small className="v2-ai-availability" aria-label="V2 AI 可用性">
      AI 状态：{apiHealthError ? "暂时无法确认，本地 API 不可用时整理也无法运行。" : "正在确认配置。"}
    </small>
  );
}

type FeedItem = {
  comments?: RecordComment[];
  source: "local" | "v2";
  id: string;
  recordKey: string;
  authorId: string;
  authorLabel: string;
  authorSide: RelationshipSide;
  content: string;
  createdAt: string;
  memoryCount: number;
  mediaAssets: V2MediaAsset[];
  visit?: V3FootprintVisit;
  localPhotoIds?: string[];
};

function FeedSection({
  records,
  v2Records,
  v2Members,
  v2MemberSides,
  v2MediaAssets,
  highlightRecordId,
  hideHeading = false,
  showExample = false,
  onOpenRecord
}: {
  records: SpaceData["records"];
  v2Records: V2SharedRecord[];
  v2Members: V2Member[];
  v2MemberSides?: Map<string, RelationshipSide>;
  v2MediaAssets: V2MediaAsset[];
  highlightRecordId: string | null;
  hideHeading?: boolean;
  showExample?: boolean;
  onOpenRecord: (recordKey: string) => void;
}) {
  const v2MemberNames = new Map(v2Members.map((member) => [member.id, member.displayName]));
  const memberSides = v2MemberSides ?? new Map(v2Members.map((member) => [member.id, member.role === "owner" ? "inviter" : "invitee"] as const));
  const v2MediaById = new Map(v2MediaAssets.map((mediaAsset) => [mediaAsset.id, mediaAsset]));
  const feedItems: FeedItem[] = [
    ...v2Records.map((record) => ({
      source: "v2" as const,
      id: record.id,
      recordKey: `v2:${record.id}`,
      authorId: record.authorId,
      authorLabel: v2MemberNames.get(record.authorId) ?? "V2 成员",
      authorSide: memberSides.get(record.authorId) ?? "invitee",
      content: describeSharedRecord(record),
      createdAt: record.createdAt,
      memoryCount: record.memoryCardIds.length,
      mediaAssets: record.mediaAssetIds
        .map((mediaAssetId) => v2MediaById.get(mediaAssetId))
        .filter((mediaAsset): mediaAsset is V2MediaAsset => Boolean(mediaAsset))
    })),
    ...records.map((record) => ({
      source: "local" as const,
      id: record.id,
      recordKey: `local:${record.id}`,
      authorId: record.author,
      authorLabel: actorLabels[record.author],
      authorSide: (record.author === "me" ? "inviter" : "invitee") as RelationshipSide,
      content: describeSharedRecord(record),
      createdAt: record.createdAt,
      memoryCount: record.memoryCardIds.length,
      mediaAssets: []
    }))
  ].sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime());

  return (
    <section className="feed-section" aria-label="共享记录流">
      {hideHeading ? null : (
        <div className="section-heading">
          <Archive size={18} />
          <h2>最近共享记录</h2>
        </div>
      )}

      {showExample ? <OnboardingExample kind="record" /> : null}
      {feedItems.length ? feedItems.map((record) => (
        <article
          className={`record-card ${record.authorSide}-record-card ${record.source === "v2" ? "v2-record-card" : ""} ${
            highlightRecordId === record.id ? "highlight" : ""
          }`}
          key={record.id}
          data-record-id={record.id}
          aria-label={`共享记录详情入口：${record.content}`}
          role="button"
          tabIndex={0}
          onClick={() => onOpenRecord(record.recordKey)}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              onOpenRecord(record.recordKey);
            }
          }}
        >
          <div className="record-meta">
            <span>
              {record.authorLabel}
              {record.source === "v2" ? <em className="record-source-pill">V2 账号会话</em> : null}
            </span>
            <time>{new Date(record.createdAt).toLocaleDateString("zh-CN")}</time>
          </div>
          <p>{record.content}</p>
          <div className="record-footer">
            {record.memoryCount > 0 ? (
              <div className="memory-links">
                <ClipboardList size={15} />
                {record.memoryCount} 张记忆卡片
              </div>
            ) : null}
            {record.mediaAssets.length ? (
              <div className="record-media-list" aria-label="V2 记录素材">
                {record.mediaAssets.map((mediaAsset) => (
                  <V2MediaLink asset={mediaAsset} key={mediaAsset.id} stopPropagation>
                    <Link size={13} />
                    <span>{mediaKindLabels[mediaAsset.kind]}</span>
                    {mediaAsset.title ?? mediaAsset.url}
                  </V2MediaLink>
                ))}
              </div>
            ) : null}
          </div>
        </article>
      )) : (
        showExample ? null : <p className="feed-empty">还没有共享记录。可以先写一条私密草稿，再决定什么时候发布。</p>
      )}
    </section>
  );
}

function RecordDetailView({
  record,
  comments,
  commentDraft,
  activeCommenterLabel,
  onCommentDraftChange,
  onSubmitComment,
  onBack
}: {
  record: FeedItem;
  comments: RecordComment[];
  commentDraft: string;
  activeCommenterLabel: string;
  onCommentDraftChange: (value: string) => void;
  onSubmitComment: () => void;
  onBack: () => void;
}) {
  return (
    <section className="record-detail-view" aria-label="共享记录详情">
      <button className="back-button" type="button" onClick={onBack}>
        <ArrowLeft size={17} />
        返回想法
      </button>

      <article className={`record-detail-card ${record.authorSide}-record-card ${record.source === "v2" ? "v2-record-card" : ""}`}>
        <div className="record-meta">
          <span>
            {record.authorLabel}
            {record.source === "v2" ? <em className="record-source-pill">V2 账号会话</em> : null}
          </span>
          {record.visit ? <time dateTime={record.visit.visitedOn}>到访 {record.visit.visitedOn}</time> :
            <time>{new Date(record.createdAt).toLocaleString("zh-CN", { hour12: false })}</time>}
        </div>
        <p className="record-detail-content">{record.content}</p>

        {record.visit && record.localPhotoIds?.length ? (
          <FootprintVisitPhotos photoIds={record.localPhotoIds} placeName={record.visit.placeName} mediaAssets={[]} local />
        ) : <RecordDetailMedia mediaAssets={record.mediaAssets} />}

        <div className="record-footer">
          {record.memoryCount > 0 ? (
            <div className="memory-links">
              <ClipboardList size={15} />
              {record.memoryCount} 张记忆卡片
            </div>
          ) : null}
        </div>
      </article>

      <section className="record-comments" aria-label="共享记录留言">
        <div className="section-heading section-heading-between">
          <div>
            <BookOpen size={17} />
            <h2>留言</h2>
          </div>
          <span>{comments.length ? `${comments.length} 条` : "安静"}</span>
        </div>

        {comments.length ? (
          <div className="comment-list">
            {comments.map((comment) => (
              <article className="comment-item" key={comment.id}>
                <div>
                  <strong>{comment.authorLabel}</strong>
                  <time>{new Date(comment.createdAt).toLocaleString("zh-CN", { hour12: false })}</time>
                </div>
                <p>{comment.content}</p>
              </article>
            ))}
          </div>
        ) : (
          <p className="comment-empty">还没有留言。可以像朋友圈那样轻轻接一句，不会变成新的任务。</p>
        )}

        <div className="comment-composer">
          <label>
            {activeCommenterLabel} 留言
            <textarea
              value={commentDraft}
              onChange={(event) => onCommentDraftChange(event.target.value)}
              placeholder="写一句回应、补充，或者只留一个小小的回声。"
              aria-label="记录回复输入"
            />
          </label>
          <button className="primary-button" type="button" onClick={onSubmitComment} disabled={!commentDraft.trim()}>
            <Send size={16} />
            发布留言
          </button>
        </div>
      </section>
    </section>
  );
}

function V2MediaLink({ asset, children, stopPropagation }: { asset: V2MediaAsset; children: ReactNode; stopPropagation?: boolean }) {
  const href = useV2MediaHref(asset);
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      aria-disabled={href ? undefined : true}
      onClick={stopPropagation ? (event) => event.stopPropagation() : undefined}
    >
      {children}
    </a>
  );
}

function RecordDetailMedia({ mediaAssets }: { mediaAssets: V2MediaAsset[] }) {
  if (!mediaAssets.length) {
    return <p className="record-detail-media-empty">这条记录暂时没有附加图片、音视频或链接。</p>;
  }

  return (
    <div className="record-detail-media" aria-label="共享记录详细素材">
      {mediaAssets.map((asset) => <RecordDetailMediaItem key={asset.id} asset={asset} />)}
    </div>
  );
}

function RecordDetailMediaItem({ asset }: { asset: V2MediaAsset }) {
  const href = useV2MediaHref(asset);
  const title = asset.title || asset.filename || asset.url;
  if (!href) return <span>{title}</span>;

  switch (asset.kind) {
    case "image":
      return (
        <a className="record-detail-image" href={href} target="_blank" rel="noreferrer">
          <img src={href} alt={title} />
          <span>{title}</span>
        </a>
      );
    case "video":
    case "audio":
      return (
        <figure className="record-detail-media-frame">
          {asset.kind === "video" ? <video src={href} controls /> : <audio src={href} controls />}
          <figcaption>{title}</figcaption>
        </figure>
      );
    case "link":
      return (
        <a className="record-detail-link" href={href} target="_blank" rel="noreferrer">
          <Link size={15} />
          <span>{mediaKindLabels[asset.kind]}</span>
          {title}
        </a>
      );
  }
}

function ServerInspirationPreview({
  inspirations,
  scope,
  isBusy,
  notice,
  onGenerate,
  onRevokeLocation,
  onAccept,
  onDismiss,
  onSaveAsMemory
}: {
  inspirations: V3TodayInspiration[];
  scope: string;
  isBusy: boolean;
  notice: V3ServerInspirationNotice;
  onGenerate: (options: InspirationGenerationOptions) => Promise<void>;
  onRevokeLocation: () => Promise<unknown>;
  onAccept: (inspiration: V3TodayInspiration, draft: V3ServerInspirationDraft) => void;
  onDismiss: (inspirationId: string) => void;
  onSaveAsMemory: (inspiration: V3TodayInspiration, draft: V3ServerInspirationDraft) => void;
}) {
  const [drafts, setDrafts] = useState<Record<string, V3ServerInspirationDraft>>({});
  const [activeDialog, setActiveDialog] = useState<{ mode: "proposal" | "memory"; inspirationId: string } | null>(null);
  function getDraft(inspiration: V3TodayInspiration) {
    return drafts[inspiration.id] ?? createV3ServerInspirationDraft(inspiration);
  }

  function updateDraft(inspiration: V3TodayInspiration, updater: (draft: V3ServerInspirationDraft) => V3ServerInspirationDraft) {
    setDrafts((current) => ({
      ...current,
      [inspiration.id]: updater(current[inspiration.id] ?? createV3ServerInspirationDraft(inspiration))
    }));
  }

  const dialogInspiration = activeDialog
    ? inspirations.find((item) => item.id === activeDialog.inspirationId) ?? null
    : null;
  const dialogDraft = dialogInspiration ? getDraft(dialogInspiration) : null;

  return (
    <section className="server-inspiration-preview" aria-label="服务端今日灵感候选入口">
      <h2>今日灵感</h2>
      <TodayInspirationControls
        key={scope} scope={scope} hasCandidates={inspirations.length > 0} isBusy={isBusy}
        onGenerate={onGenerate} onRevokeLocation={onRevokeLocation}
      />
      {notice.state === "fallback" || notice.state === "error" ? (
        <div className="today-inspiration-status" role="status" aria-label="想法页服务端今日灵感生成状态">
          <span>{notice.message}</span>
          {notice.detail ? <small>{notice.detail}</small> : null}
        </div>
      ) : null}
      <div className="server-inspiration-preview-list">
        {inspirations.map((inspiration) => (
          <article key={inspiration.id}>
            <span>{proposalLabels[inspiration.kindHint as ProposalKind]}倾向</span>
            <strong>{inspiration.title}</strong>
            <p>{inspiration.content}</p>
            <small>出现原因：{inspiration.reason}</small>
            <InspirationSourceDetails inspiration={inspiration} scope={scope} />

            <div className="v2-suggestion-actions">
              <button
                type="button"
                onClick={() => setActiveDialog({ mode: "proposal", inspirationId: inspiration.id })}
                disabled={isBusy}
              >
                接下
              </button>
              <button type="button" onClick={() => onDismiss(inspiration.id)} disabled={isBusy}>
                划掉
              </button>
              <button
                type="button"
                onClick={() => setActiveDialog({ mode: "memory", inspirationId: inspiration.id })}
                disabled={isBusy}
              >
                存入记忆
              </button>
            </div>
          </article>
        ))}
      </div>

      {activeDialog?.mode === "proposal" && dialogInspiration && dialogDraft ? (
        <AppModal
          label={`想法页服务端候选确认：${dialogInspiration.title}`}
          eyebrow="接下今日灵感"
          title="确认后转为正式提案"
          className="proposal-modal"
          onClose={() => setActiveDialog(null)}
        >
          {(close) => (
            <div className="proposal-form modal-proposal-form">
              <div className="kind-selector" role="group" aria-label="想法页服务端提案分类">
                {(["main", "side", "dlc"] as V2ProposalKind[]).map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    className={dialogDraft.proposalKind === kind ? "active" : ""}
                    onClick={() => updateDraft(dialogInspiration, (current) => ({ ...current, proposalKind: kind }))}
                    disabled={isBusy}
                  >
                    {proposalLabels[kind as ProposalKind]}
                  </button>
                ))}
              </div>
              <input
                value={dialogDraft.proposalTitle}
                onChange={(event) => {
                  const value = event.currentTarget.value;
                  updateDraft(dialogInspiration, (current) => ({ ...current, proposalTitle: value }));
                }}
                aria-label="想法页服务端提案标题"
                disabled={isBusy}
              />
              <textarea
                value={dialogDraft.proposalNote}
                onChange={(event) => {
                  const value = event.currentTarget.value;
                  updateDraft(dialogInspiration, (current) => ({ ...current, proposalNote: value }));
                }}
                aria-label="想法页服务端提案说明"
                disabled={isBusy}
              />
              <footer className="modal-footer">
                <button type="button" className="ghost-button" onClick={close}>取消</button>
                <button
                  type="button"
                  className="primary-button"
                  disabled={isBusy || !dialogDraft.proposalTitle.trim() || !dialogDraft.proposalNote.trim()}
                  onClick={() => {
                    onAccept(dialogInspiration, dialogDraft);
                    setActiveDialog(null);
                  }}
                >
                  确认接下
                </button>
              </footer>
            </div>
          )}
        </AppModal>
      ) : null}

      {activeDialog?.mode === "memory" && dialogInspiration && dialogDraft ? (
        <AppModal
          label={`想法页服务端记忆确认：${dialogInspiration.title}`}
          eyebrow="今日灵感"
          title="存入记忆卡片"
          className="memory-modal"
          onClose={() => setActiveDialog(null)}
        >
          {(close) => (
            <div className="proposal-form modal-proposal-form">
              <input
                value={dialogDraft.memoryTitle}
                onChange={(event) => {
                  const value = event.currentTarget.value;
                  updateDraft(dialogInspiration, (current) => ({ ...current, memoryTitle: value }));
                }}
                aria-label="想法页服务端记忆标题"
                disabled={isBusy}
              />
              <textarea
                value={dialogDraft.memoryContent}
                onChange={(event) => {
                  const value = event.currentTarget.value;
                  updateDraft(dialogInspiration, (current) => ({ ...current, memoryContent: value }));
                }}
                aria-label="想法页服务端记忆内容"
                disabled={isBusy}
              />
              <div className="kind-selector compact-kind-selector" aria-label="想法页服务端记忆可见性">
                {(["private", "shared"] as V2MemoryVisibility[]).map((visibility) => (
                  <button
                    className={dialogDraft.memoryVisibility === visibility ? "active" : ""}
                    key={visibility}
                    type="button"
                    onClick={() => updateDraft(dialogInspiration, (current) => ({ ...current, memoryVisibility: visibility }))}
                    disabled={isBusy}
                  >
                    {visibility === "private" ? "私密" : "共享"}
                  </button>
                ))}
              </div>
              <SheetCategoryPicker
                label="想法页服务端记忆归类"
                value={dialogDraft.memorySheetId}
                onChange={(value) => updateDraft(dialogInspiration, (current) => ({ ...current, memorySheetId: value }))}
                disabled={isBusy}
              />
              <footer className="modal-footer">
                <button type="button" className="ghost-button" onClick={close}>取消</button>
                <button
                  type="button"
                  className="primary-button"
                  disabled={isBusy || !dialogDraft.memoryTitle.trim() || !dialogDraft.memoryContent.trim()}
                  onClick={() => {
                    onSaveAsMemory(dialogInspiration, dialogDraft);
                    setActiveDialog(null);
                  }}
                >
                  确认存入
                </button>
              </footer>
            </div>
          )}
        </AppModal>
      ) : null}
    </section>
  );
}

function IllustratedFootprintCat({ variant }: { variant: FootprintCatVariant }) {
  const isCalico = variant === "calico";
  const isStriped = variant === "silver" || variant === "orange";
  const isTuxedo = variant === "tuxedo";

  return (
    <svg className={`cat-illustration ${variant}`} viewBox="0 0 148 108" role="img" aria-hidden="true">
      <ellipse className="cat-illustration-shadow" cx="73" cy="96" rx="52" ry="9" />
      <path className="cat-tail-base" d="M104 57 C124 32 139 35 134 52 C130 67 116 68 110 83" />
      <path className="cat-tail-tip" d="M128 38 C139 41 139 55 129 59" />
      <path
        className="cat-body-base"
        d="M36 50 C47 32 78 31 101 43 C119 52 124 73 111 87 C95 103 52 100 33 87 C22 79 24 61 36 50 Z"
      />
      {isCalico ? (
        <>
          <path className="cat-patch orange" d="M39 48 C51 31 70 35 76 50 C66 58 51 58 39 48 Z" />
          <path className="cat-patch black" d="M79 37 C97 39 110 47 116 61 C99 62 86 55 79 37 Z" />
          <path className="cat-patch orange" d="M82 74 C96 70 109 74 113 86 C101 96 88 93 82 74 Z" />
          <path className="cat-patch black" d="M111 58 C122 43 136 42 135 53 C134 63 121 66 111 58 Z" />
        </>
      ) : isStriped ? (
        <>
          <path className="cat-stripe" d="M54 40 C58 49 58 56 51 64" />
          <path className="cat-stripe" d="M71 37 C75 49 74 59 66 70" />
          <path className="cat-stripe" d="M90 41 C91 54 87 64 78 73" />
          <path className="cat-stripe" d="M111 44 C119 50 121 58 116 67" />
        </>
      ) : isTuxedo ? (
        <>
          <path className="cat-patch black tuxedo-back" d="M35 50 C48 34 82 31 105 44 C99 62 81 72 56 70 C45 68 37 61 35 50 Z" />
          <path className="cat-patch white tuxedo-belly" d="M50 63 C62 58 83 61 94 76 C86 90 61 91 47 79 C43 73 44 67 50 63 Z" />
        </>
      ) : (
        <path className="cat-patch black black-cat-shine" d="M42 43 C55 34 84 35 104 49 C97 56 73 57 42 43 Z" />
      )}
      <path className="cat-leg back" d="M86 80 C92 82 95 89 93 99 C90 105 81 103 80 96 C79 89 81 84 86 80 Z" />
      <path className="cat-leg front" d="M48 78 C55 80 57 88 54 99 C50 105 41 102 42 94 C42 86 44 81 48 78 Z" />
      <path className="cat-head-base" d="M23 37 C21 19 36 8 53 13 C70 17 79 34 72 51 C65 70 37 74 26 58 C22 52 21 45 23 37 Z" />
      <path className="cat-ear left-ear" d="M27 30 L31 8 L45 24 Z" />
      <path className="cat-ear right-ear" d="M58 21 L75 7 L71 34 Z" />
      {isCalico ? (
        <>
          <path className="cat-face-patch orange" d="M25 35 C28 19 43 14 52 24 C45 33 35 37 25 35 Z" />
          <path className="cat-face-patch black" d="M52 22 C62 18 72 24 73 36 C61 37 54 32 52 22 Z" />
        </>
      ) : isStriped ? (
        <>
          <path className="cat-face-stripe" d="M34 23 C37 29 37 34 32 39" />
          <path className="cat-face-stripe" d="M47 20 C50 28 49 35 43 42" />
          <path className="cat-face-stripe" d="M60 23 C61 31 58 37 52 43" />
        </>
      ) : isTuxedo ? (
        <>
          <path className="cat-face-patch black" d="M24 36 C26 20 43 12 58 17 C73 23 77 39 68 52 C57 43 42 43 29 53 C25 48 23 42 24 36 Z" />
          <path className="cat-face-patch white tuxedo-face" d="M36 36 C43 28 57 29 64 38 C61 50 45 56 36 45 Z" />
        </>
      ) : (
        <path className="cat-face-patch black" d="M24 36 C25 19 42 10 58 16 C73 22 78 39 70 52 C60 67 38 69 27 57 C23 51 22 43 24 36 Z" />
      )}
      <ellipse className="cat-eye" cx="38" cy="42" rx="4.4" ry="5.4" />
      <ellipse className="cat-eye" cx="58" cy="41" rx="4.4" ry="5.4" />
      <path className="cat-nose" d="M47 50 C49 47 54 47 56 50 C54 54 50 55 47 50 Z" />
      <path className="cat-mouth" d="M51 53 C48 57 45 58 42 55 M52 53 C55 57 59 57 62 54" />
      <path className="cat-whisker" d="M33 51 L14 47 M34 56 L15 59 M62 50 L82 45 M63 55 L83 57" />
      <path className="cat-blush" d="M27 54 C31 58 35 58 39 54" />
      <path className="cat-blush right" d="M62 53 C66 56 70 56 74 52" />
    </svg>
  );
}

const footprintScaleBarMaxWidth = 64;

type FootprintScaleBarState = {
  label: string;
  width: number;
};

function resolveFootprintNiceScaleDistance(maxMeters: number) {
  if (!Number.isFinite(maxMeters) || maxMeters <= 0) return 0;

  const exponent = Math.floor(Math.log10(maxMeters));
  const factors = [1, 2, 5];
  let bestDistance = 0;

  for (let candidateExponent = exponent - 1; candidateExponent <= exponent + 1; candidateExponent += 1) {
    const magnitude = 10 ** candidateExponent;
    for (const factor of factors) {
      const candidate = factor * magnitude;
      if (candidate <= maxMeters && candidate > bestDistance) {
        bestDistance = candidate;
      }
    }
  }

  return bestDistance;
}

function formatFootprintScaleDistance(meters: number) {
  if (!Number.isFinite(meters) || meters <= 0) return "比例尺";

  if (meters >= 1000) {
    const kilometers = meters / 1000;
    return `${kilometers >= 10 ? Math.round(kilometers) : Number(kilometers.toFixed(1))}公里`;
  }

  if (meters >= 1) return `${Math.round(meters)}米`;
  return `${Number(meters.toFixed(1))}米`;
}

function resolveFootprintScaleBarState(maxMeters: number): FootprintScaleBarState {
  const distance = resolveFootprintNiceScaleDistance(maxMeters);
  if (!distance) return { label: "比例尺", width: footprintScaleBarMaxWidth };

  return {
    label: formatFootprintScaleDistance(distance),
    width: Math.max(32, Math.min(footprintScaleBarMaxWidth, (distance / maxMeters) * footprintScaleBarMaxWidth))
  };
}

type FootprintInteractiveMapProps = {
  mapCenter: FootprintMapCenter;
  partnerLocation: V3FootprintLocationState | null;
  savedPlaces: FootprintMapPlaceMarker[];
  onOpenPlace: (place: FootprintPlace) => void;
  onLocate: (center: FootprintMapCenter) => void;
  selfCatVariant: FootprintCatVariant;
  partnerCatVariant: FootprintCatVariant;
  selfCatClass: string;
  partnerCatClass: string;
  selfCatLabel: string;
  partnerCatLabel: string;
  onSelectSavedPlace: (placeId: string) => void;
};

function FootprintInteractiveMap(props: FootprintInteractiveMapProps) {
  const { provider: footprintMapProvider, apiKey: footprintMapApiKey } = useMapService();
  if (footprintMapProvider === "baidu") {
    return <FootprintBaiduMap {...props} apiKey={footprintMapApiKey} />;
  }

  return <FootprintLeafletMap {...props} />;
}

function FootprintBaiduMap({
  apiKey,
  mapCenter,
  partnerLocation,
  savedPlaces,
  onOpenPlace,
  onLocate,
  selfCatVariant,
  partnerCatVariant,
  selfCatClass,
  partnerCatClass,
  selfCatLabel,
  partnerCatLabel,
  onSelectSavedPlace
}: FootprintInteractiveMapProps & { apiKey: string }) {
  const { mapStyleConfig } = useMapService();
  const mapElementRef = useRef<HTMLDivElement | null>(null);
  const placeSearchPanelRef = useRef<HTMLDivElement | null>(null);
  const scaleBarRef = useRef<HTMLSpanElement | null>(null);
  const mapRef = useRef<BaiduMap | null>(null);
  const geolocationControlRef = useRef<BaiduGeolocationControl | null>(null);
  const userHasMovedMapRef = useRef(false);
  const accuracyCircleRef = useRef<unknown>(null);
  const savedPlaceOverlaysRef = useRef<unknown[]>([]);
  const savedPlaceSelectionRef = useRef(onSelectSavedPlace);
  savedPlaceSelectionRef.current = onSelectSavedPlace;
  const [api, setApi] = useState<BaiduMapApi | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [placeQuery, setPlaceQuery] = useState("");
  const [placeResults, setPlaceResults] = useState<FootprintPlace[]>([]);
  const [isPlaceResultsOpen, setIsPlaceResultsOpen] = useState(false);
  const [selectedPlace, setSelectedPlace] = useState<FootprintPlace | null>(null);
  const [placeSearchError, setPlaceSearchError] = useState<string | null>(null);
  const [isPlaceSearchBusy, setIsPlaceSearchBusy] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const locationTimeoutRef = useRef<number | null>(null);
  const searchSequenceRef = useRef(0);
  const placeSearchTimerRef = useRef<number | null>(null);
  const participants = useMemo(
    () =>
      buildFootprintMapParticipants(mapCenter, partnerLocation ?? undefined, {
        includeDemoPartner: mapCenter.source !== "foreground"
      }),
    [mapCenter, partnerLocation]
  );
  const maxComfortZoom = resolveFootprintMapMaxComfortZoom(mapCenter.lat);
  const [baiduParticipants, setBaiduParticipants] = useState<Partial<Record<"self" | "partner", BaiduMapPoint>>>({});
  const currentSelfBaiduPointRef = useRef<BaiduMapPoint | undefined>(undefined);
  currentSelfBaiduPointRef.current = baiduParticipants.self;
  const [scaleBar, setScaleBar] = useState<FootprintScaleBarState>({
    label: "比例尺",
    width: footprintScaleBarMaxWidth
  });
  const [markerPositions, setMarkerPositions] = useState<Partial<Record<"self" | "partner", { x: number; y: number }>>>({
    self: { x: 0, y: 0 },
    partner: { x: 0, y: 0 }
  });

  useEffect(() => {
    let isCancelled = false;

    loadBaiduMapApi(apiKey)
      .then((nextApi) => {
        if (!isCancelled) {
          setApi(nextApi);
          setLoadError(null);
        }
      })
      .catch(() => {
        if (!isCancelled) setLoadError("百度地图加载失败，请检查 AK、Referer 白名单或网络访问。");
      });

    return () => {
      isCancelled = true;
    };
  }, [apiKey]);

  useEffect(() => {
    if (!api || !mapElementRef.current || mapRef.current) return;

    const map = new api.Map(mapElementRef.current, { enableMapClick: false });
    map.enableScrollWheelZoom(true);
    map.centerAndZoom(new api.Point(mapCenter.lng, mapCenter.lat), Math.min(mapCenter.zoom, maxComfortZoom));
    map.addControl(new api.NavigationControl());
    const geolocationControl = new api.GeolocationControl({
      anchor: api.ANCHOR_BOTTOM_RIGHT ?? window.BMAP_ANCHOR_BOTTOM_RIGHT ?? 3,
      offset: new api.Size(10, 56),
      showAddressBar: false,
      enableAutoLocation: false
    });
    geolocationControl.addEventListener("locationSuccess", (event) => {
      if (locationTimeoutRef.current !== null) window.clearTimeout(locationTimeoutRef.current);
      locationTimeoutRef.current = null;
      userHasMovedMapRef.current = true;
      map.panTo(event.point);
      onLocate({
        lat: event.point.lat,
        lng: event.point.lng,
        zoom: map.getZoom(),
        source: "foreground",
        coordinateSystem: "bd09"
      });
      setIsLocating(false);
      setLocationError(null);
    });
    geolocationControl.addEventListener("locationError", () => {
      if (locationTimeoutRef.current !== null) window.clearTimeout(locationTimeoutRef.current);
      locationTimeoutRef.current = null;
      setIsLocating(false);
      setLocationError("定位失败，请检查浏览器定位权限后重试。");
    });
    map.addControl(geolocationControl);
    const nativeLocationButton = geolocationControl.getContainer?.();
    if (nativeLocationButton) nativeLocationButton.style.display = "none";
    geolocationControlRef.current = geolocationControl;
    mapRef.current = map;

    return () => {
      map.clearOverlays();
      mapElementRef.current?.replaceChildren();
      mapRef.current = null;
      geolocationControlRef.current = null;
      if (locationTimeoutRef.current !== null) window.clearTimeout(locationTimeoutRef.current);
      accuracyCircleRef.current = null;
      savedPlaceOverlaysRef.current = [];
    };
  }, [api]);

  useEffect(() => {
    const map = mapRef.current;
    if (!api || !map) return;
    map.setMapStyle?.({ style: mapStyleConfig.baiduStyle });
  }, [api, mapStyleConfig.baiduStyle]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const markUserMapMovement = () => {
      userHasMovedMapRef.current = true;
    };
    map.addEventListener("dragstart", markUserMapMovement);
    map.addEventListener("zoomstart", markUserMapMovement);
    return () => {
      map.removeEventListener("dragstart", markUserMapMovement);
      map.removeEventListener("zoomstart", markUserMapMovement);
    };
  }, [api]);

  useEffect(() => {
    const closeResultsOnOutsidePointer = (event: PointerEvent) => {
      if (event.target instanceof Node && !placeSearchPanelRef.current?.contains(event.target)) {
        setIsPlaceResultsOpen(false);
      }
    };
    document.addEventListener("pointerdown", closeResultsOnOutsidePointer);
    return () => document.removeEventListener("pointerdown", closeResultsOnOutsidePointer);
  }, []);

  useEffect(() => {
    if (!api) return;
    let isCancelled = false;

    void convertPointsToBaidu(api, participants)
      .then((converted) => {
        if (isCancelled || converted.length === 0) return;
        setBaiduParticipants(
          Object.fromEntries(participants.map((participant, index) => [participant.id, converted[index]])) as Partial<
            Record<"self" | "partner", BaiduMapPoint>
          >
        );
      })
      .catch(() => {
        if (!isCancelled) setLoadError("百度地图坐标转换失败，暂时无法显示当前位置。");
      });

    return () => {
      isCancelled = true;
    };
  }, [api, participants]);

  useEffect(() => {
    const map = mapRef.current;
    const selfPoint = baiduParticipants.self;
    if (!api || !map || !selfPoint) return;

    if (accuracyCircleRef.current) {
      map.removeOverlay(accuracyCircleRef.current);
      accuracyCircleRef.current = null;
    }

    if (mapCenter.source !== "foreground" || typeof mapCenter.accuracyMeters !== "number") return;

    const circle = new api.Circle(toBaiduPoint(api, selfPoint), mapCenter.accuracyMeters, {
      strokeColor: "#4f8f92",
      fillColor: "#8fc9c4",
      fillOpacity: 0.14,
      strokeOpacity: 0.35,
      strokeWeight: 1
    });
    map.addOverlay(circle);
    accuracyCircleRef.current = circle;
  }, [api, baiduParticipants, mapCenter.accuracyMeters, mapCenter.source]);

  useEffect(() => {
    const map = mapRef.current;
    if (!api || !map || savedPlaces.length === 0) return;
    let isCancelled = false;
    const points = savedPlaces.map((place) => ({
      lat: place.lat,
      lng: place.lng,
      coordinateSystem: place.coordinateSystem
    }));

    void convertPointsToBaidu(api, points)
      .then((converted) => {
        if (isCancelled) return;
        converted.forEach((point, index) => {
          const place = savedPlaces[index];
          const markerStates = [
            ...(place.isLit ? [{ glyph: "👣", favorite: false, targetId: place.litTargetId ?? place.id, offset: -15 }] : []),
            ...(place.isFavorite ? [{ glyph: "★", favorite: true, targetId: place.favoriteTargetId ?? place.id, offset: place.isLit ? 15 : -15 }] : [])
          ];
          markerStates.forEach((state) => {
            const marker = new api.Label(state.glyph, toBaiduPoint(api, point), {
              offset: new api.Size(state.offset, -16)
            });
            marker.__footprintPlaceId = state.targetId;
            marker.addEventListener("click", () => {
              if (marker.__footprintPlaceId) savedPlaceSelectionRef.current(marker.__footprintPlaceId);
            });
            marker.setStyle({
              width: "30px",
              height: "30px",
              lineHeight: "30px",
              border: `1px solid ${state.favorite ? "#c08d16" : "#315f67"}`,
              borderRadius: "50%",
              background: state.favorite ? "#ffe59a" : "#fffdf8",
              color: state.favorite ? "#a97800" : "#315f67",
              fontSize: state.favorite ? "20px" : "18px",
              fontWeight: "700",
              textAlign: "center",
              boxShadow: "0 2px 7px rgba(31, 53, 49, .3)",
              cursor: "pointer"
            });
            map.addOverlay(marker);
            savedPlaceOverlaysRef.current.push(marker);
          });
        });
      })
      .catch(() => {
        if (!isCancelled) setLoadError("已保存足迹的坐标转换失败，暂时无法显示地点标记。");
      });

    return () => {
      isCancelled = true;
      savedPlaceOverlaysRef.current.forEach((overlay) => map.removeOverlay(overlay));
      savedPlaceOverlaysRef.current = [];
    };
  }, [api, savedPlaces]);

  useEffect(() => {
    const map = mapRef.current;
    if (!api || !map) return;

    const handleMapClick = (event: BaiduMapEvent) => {
      const savedPlaceId = event.overlay?.__footprintPlaceId;
      if (savedPlaceId) {
        savedPlaceSelectionRef.current(savedPlaceId);
        return;
      }

      const sequence = ++searchSequenceRef.current;
      setPlaceQuery("");
      setPlaceResults([]);
      setIsPlaceResultsOpen(false);
      setSelectedPlace(null);
      setPlaceSearchError(null);
      setIsPlaceSearchBusy(true);
      void searchBaiduPlacesAtPoint(api, map, event.point)
        .then((places) => {
          if (sequence !== searchSequenceRef.current) return;
          setPlaceResults(places);
          if (places.length) selectPlace(places[0]);
          else selectPlace(createCustomFootprintPlace(event.point.lat, event.point.lng, "bd09"));
        })
        .catch(() => {
          if (sequence === searchSequenceRef.current) {
            selectPlace(createCustomFootprintPlace(event.point.lat, event.point.lng, "bd09"));
          }
        })
        .finally(() => {
          if (sequence === searchSequenceRef.current) setIsPlaceSearchBusy(false);
        });
    };

    map.addEventListener("click", handleMapClick);
    return () => map.removeEventListener("click", handleMapClick);
  }, [api]);

  useEffect(() => {
    const map = mapRef.current;
    if (!api || !map) return;

    const updateScaleLabel = () => {
      const mapElement = mapElementRef.current;
      const scaleBar = scaleBarRef.current;
      if (!mapElement || !scaleBar) return;

      const bounds = map.getBounds();
      const southWest = bounds.getSouthWest();
      const northEast = bounds.getNorthEast();
      const mapRect = mapElement.getBoundingClientRect();
      const scaleRect = scaleBar.getBoundingClientRect();
      const centerLat = (southWest.lat + northEast.lat) / 2;
      const start = new api.Point(southWest.lng, centerLat);
      const end = new api.Point(northEast.lng, centerLat);
      const metersPerPixel = map.getDistance(start, end) / Math.max(1, mapRect.width);
      setScaleBar(resolveFootprintScaleBarState(metersPerPixel * Math.min(footprintScaleBarMaxWidth, scaleRect.width || footprintScaleBarMaxWidth)));
    };

    const frame = window.requestAnimationFrame(updateScaleLabel);
    const timer = window.setTimeout(updateScaleLabel, 160);
    map.addEventListener("moveend", updateScaleLabel);
    map.addEventListener("zoomend", updateScaleLabel);

    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      map.removeEventListener("moveend", updateScaleLabel);
      map.removeEventListener("zoomend", updateScaleLabel);
    };
  }, [api]);

  useEffect(() => {
    const map = mapRef.current;
    if (!api || !map) return;

    const participantEntries = participants.flatMap((participant) => {
      const point = baiduParticipants[participant.id];
      return point ? [{ id: participant.id, point: toBaiduPoint(api, point) }] : [];
    });
    if (participantEntries.length === 0) return;

    const updateMarkerPositions = () => {
      setMarkerPositions(
        Object.fromEntries(participantEntries.map((entry) => [entry.id, map.pointToPixel(entry.point)]))
      );
    };

    const fitToParticipants = () => {
      if (userHasMovedMapRef.current) {
        updateMarkerPositions();
        return;
      }
      const mapElement = mapElementRef.current;
      const width = mapElement?.clientWidth ?? 400;
      const height = mapElement?.clientHeight ?? 300;
      const padding = buildFootprintMapFitPadding({ width, height });
      if (participantEntries.length === 1) {
        map.centerAndZoom(participantEntries[0].point, Math.min(mapCenter.zoom, maxComfortZoom));
        updateMarkerPositions();
        return;
      }
      map.setViewport(participantEntries.map((entry) => entry.point), {
        enableAnimation: false,
        margins: [padding.y, padding.x, padding.y, padding.x],
        zoomFactor: 0
      });
      if (map.getZoom() > maxComfortZoom) map.setZoom(maxComfortZoom);
      updateMarkerPositions();
    };

    const frame = window.requestAnimationFrame(fitToParticipants);
    const timer = window.setTimeout(fitToParticipants, 180);
    map.addEventListener("moveend", updateMarkerPositions);
    map.addEventListener("zoomend", updateMarkerPositions);

    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      map.removeEventListener("moveend", updateMarkerPositions);
      map.removeEventListener("zoomend", updateMarkerPositions);
    };
  }, [api, baiduParticipants, maxComfortZoom, participants]);

  const executePlaceSearch = useCallback(async (query: string, sequence: number) => {
    if (!api || !mapRef.current || !query) return;
    setIsPlaceSearchBusy(true);
    setPlaceSearchError(null);
    try {
      const results = await searchBaiduPlaces(api, mapRef.current, query, currentSelfBaiduPointRef.current);
      if (sequence !== searchSequenceRef.current) return;
      setPlaceResults(results);
      setIsPlaceResultsOpen(results.length > 0);
      if (results.length === 0) setPlaceSearchError("没有找到地点，请换个关键词试试。");
    } catch {
      if (sequence !== searchSequenceRef.current) return;
      setPlaceSearchError("地点搜索失败，请检查百度地图应用是否启用了 JS 地点检索服务。");
    } finally {
      if (sequence === searchSequenceRef.current) setIsPlaceSearchBusy(false);
    }
  }, [api]);

  useEffect(() => {
    const query = placeQuery.trim();
    if (!query || !api || !mapRef.current) return;
    const sequence = ++searchSequenceRef.current;
    placeSearchTimerRef.current = window.setTimeout(() => {
      placeSearchTimerRef.current = null;
      void executePlaceSearch(query, sequence);
    }, 320);
    return () => {
      if (placeSearchTimerRef.current !== null) {
        window.clearTimeout(placeSearchTimerRef.current);
        placeSearchTimerRef.current = null;
      }
    };
  }, [api, executePlaceSearch, placeQuery]);

  function handlePlaceQueryChange(query: string) {
    searchSequenceRef.current += 1;
    setPlaceQuery(query);
    setPlaceResults([]);
    setIsPlaceResultsOpen(false);
    setPlaceSearchError(null);
    setSelectedPlace(null);
    setIsPlaceSearchBusy(false);
  }

  function handleSearchPlaces(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (placeSearchTimerRef.current !== null) {
      window.clearTimeout(placeSearchTimerRef.current);
      placeSearchTimerRef.current = null;
    }
    const sequence = ++searchSequenceRef.current;
    setPlaceResults([]);
    setIsPlaceResultsOpen(false);
    void executePlaceSearch(placeQuery.trim(), sequence);
  }

  function selectPlace(place: FootprintPlace) {
    const map = mapRef.current;
    const activeApi = api;
    if (!map || !activeApi) return;
    const point = new activeApi.Point(place.lng, place.lat);
    userHasMovedMapRef.current = true;
    map.centerAndZoom(point, Math.min(Math.max(map.getZoom(), 16), maxComfortZoom));
    setSelectedPlace(place);
    setIsPlaceResultsOpen(false);
    onOpenPlace(place);
  }

  function returnToMyLocation() {
    const control = geolocationControlRef.current;
    if (!control || isLocating) return;
    userHasMovedMapRef.current = false;
    setIsLocating(true);
    setLocationError(null);
    locationTimeoutRef.current = window.setTimeout(() => {
      locationTimeoutRef.current = null;
      setIsLocating(false);
      setLocationError("定位超时，请检查浏览器定位权限后重试。");
    }, 20000);
    try {
      control.location();
    } catch {
      if (locationTimeoutRef.current !== null) window.clearTimeout(locationTimeoutRef.current);
      locationTimeoutRef.current = null;
      setIsLocating(false);
      setLocationError("定位失败，请检查浏览器定位权限后重试。");
    }
  }

  return (
    <>
      <div className="footprint-baidu-map" ref={mapElementRef} aria-hidden="true" />
      {loadError ? <div className="footprint-map-error">{loadError}</div> : null}
      <div className="footprint-place-search" aria-label="足迹地点搜索" ref={placeSearchPanelRef}>
        <form onSubmit={handleSearchPlaces} onKeyDown={(event) => {
          if (event.key === "Escape") setIsPlaceResultsOpen(false);
        }}>
          <input
            type="search"
            maxLength={80}
            value={placeQuery}
            onChange={(event) => handlePlaceQueryChange(event.currentTarget.value)}
            onFocus={() => {
              if (placeResults.length) setIsPlaceResultsOpen(true);
            }}
            placeholder="搜索小店或地点"
            aria-label="搜索地图位置"
          />
          <button type="submit" aria-label="搜索地点" title="搜索地点" disabled={!api || isPlaceSearchBusy || !placeQuery.trim()}>
            <Search size={16} />
          </button>
        </form>
        {isPlaceSearchBusy ? <p className="footprint-place-search-status">正在搜索…</p> : null}
        {placeSearchError ? <p className="footprint-place-search-status error">{placeSearchError}</p> : null}
        {locationError ? <p className="footprint-place-search-status error">{locationError}</p> : null}
        {isPlaceResultsOpen && placeResults.length ? (
          <div className="footprint-place-results" aria-label="地图位置搜索结果">
            {placeResults.map((place) => (
              <button
                type="button"
                className={selectedPlace?.id === place.id ? "selected" : ""}
                key={place.id}
                onClick={() => selectPlace(place)}
              >
                <strong>{place.name}</strong>
                <small>{place.address || place.city || "百度地图地点"}</small>
              </button>
            ))}
          </div>
        ) : null}
        <div className="footprint-map-places-accessible" aria-label="足迹地图地点标记">
          {savedPlaces.map((place) => (
            <Fragment key={place.id}>
              {place.isPlanned ? (
              <button
                type="button"
                aria-label={place.id.startsWith("server:") ? "服务端待探索地图标记" : "待探索地图标记"}
                onClick={() => onSelectSavedPlace(place.litTargetId ?? place.id)}
              >
                {place.id.startsWith("server:") ? "服务端待探索" : "待探索"}：{place.name}
              </button>
            ) : null}
            {place.isLit ? (
              <button
                type="button"
                aria-label={place.id.startsWith("server:") ? "服务端已点亮地图标记" : "已点亮地图标记"}
                onClick={() => onSelectSavedPlace(place.litTargetId ?? place.id)}
              >
                {place.id.startsWith("server:") ? "服务端已点亮" : "已点亮"}：{place.name}
              </button>
            ) : null}
            {place.isFavorite ? (
              <button
                type="button"
                aria-label="收藏地图标记"
                onClick={() => onSelectSavedPlace(place.favoriteTargetId ?? place.id)}
              >
                收藏地点：{place.name}
              </button>
            ) : null}
            </Fragment>
          ))}
        </div>
      </div>
      <button
        className="footprint-map-recenter"
        type="button"
        aria-label="定位到我的位置"
        title="定位到我的位置"
        onClick={returnToMyLocation}
        disabled={!api || isLocating}
      >
        <LocateFixed size={18} />
      </button>
      <div className="footprint-map-scale" aria-label={`地图比例尺：${scaleBar.label}`}>
        <span className="footprint-map-scale-label">{scaleBar.label}</span>
        <span className="footprint-map-scale-line" ref={scaleBarRef} style={{ width: scaleBar.width }} />
      </div>
      <div className="footprint-cat-layer">
        <div
          className={`cat-marker leaflet-cat self ${selfCatClass}`}
            style={{ left: markerPositions.self?.x ?? 0, top: markerPositions.self?.y ?? 0 }}
          aria-label={selfCatLabel}
        >
          <IllustratedFootprintCat variant={selfCatVariant} />
          <span className="cat-label">我</span>
        </div>
        {participants.some((participant) => participant.id === "partner") ? (
          <div
            className={`cat-marker leaflet-cat partner ${partnerCatClass}`}
            style={{ left: markerPositions.partner?.x ?? 0, top: markerPositions.partner?.y ?? 0 }}
            aria-label={partnerCatLabel}
          >
            <IllustratedFootprintCat variant={partnerCatVariant} />
            <span className="cat-label">TA</span>
          </div>
        ) : null}
      </div>
    </>
  );
}

function FootprintLeafletMap({
  mapCenter,
  partnerLocation,
  savedPlaces,
  onOpenPlace,
  onLocate,
  selfCatVariant,
  partnerCatVariant,
  selfCatClass,
  partnerCatClass,
  selfCatLabel,
  partnerCatLabel,
  onSelectSavedPlace
}: FootprintInteractiveMapProps) {
  const { mapStyleConfig } = useMapService();
  const mapElementRef = useRef<HTMLDivElement | null>(null);
  const placeSearchPanelRef = useRef<HTMLDivElement | null>(null);
  const scaleBarRef = useRef<HTMLSpanElement | null>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const accuracyCircleRef = useRef<L.Circle | null>(null);
  const pickedPinRef = useRef<L.Marker | null>(null);
  const userHasMovedMapRef = useRef(false);
  const savedPlaceMarkersRef = useRef<L.Marker[]>([]);
  const onOpenPlaceRef = useRef(onOpenPlace);
  onOpenPlaceRef.current = onOpenPlace;
  const searchSequenceRef = useRef(0);
  const placeSearchTimerRef = useRef<number | null>(null);
  const [placeQuery, setPlaceQuery] = useState("");
  const [placeResults, setPlaceResults] = useState<FootprintPlace[]>([]);
  const [isPlaceResultsOpen, setIsPlaceResultsOpen] = useState(false);
  const [selectedPlace, setSelectedPlace] = useState<FootprintPlace | null>(null);
  const [placeSearchError, setPlaceSearchError] = useState<string | null>(null);
  const [isPlaceSearchBusy, setIsPlaceSearchBusy] = useState(false);
  const participants = useMemo(
    () =>
      buildFootprintMapParticipants(mapCenter, partnerLocation ?? undefined, {
        includeDemoPartner: mapCenter.source !== "foreground"
      }),
    [mapCenter, partnerLocation]
  );
  const maxComfortZoom = resolveFootprintMapMaxComfortZoom(mapCenter.lat);
  const [scaleBar, setScaleBar] = useState<FootprintScaleBarState>({
    label: "比例尺",
    width: footprintScaleBarMaxWidth
  });
  const [markerPositions, setMarkerPositions] = useState<Record<"self" | "partner", { x: number; y: number }>>({
    self: { x: 0, y: 0 },
    partner: { x: 0, y: 0 }
  });

  function showPickedPin(map: LeafletMap, lat: number, lng: number) {
    if (pickedPinRef.current) pickedPinRef.current.remove();
    pickedPinRef.current = L.marker([lat, lng], {
      icon: L.divIcon({
        className: "footprint-leaflet-picked-marker",
        html: "📍",
        iconSize: [28, 28],
        iconAnchor: [14, 24]
      })
    }).addTo(map);
  }

  function selectPlace(place: FootprintPlace) {
    const map = mapRef.current;
    if (map) {
      userHasMovedMapRef.current = true;
      map.setView([place.lat, place.lng], Math.min(Math.max(map.getZoom(), 16), maxComfortZoom), { animate: true });
      showPickedPin(map, place.lat, place.lng);
    }
    setSelectedPlace(place);
    setIsPlaceResultsOpen(false);
    onOpenPlaceRef.current(place);
  }

  const executePlaceSearch = useCallback(async (query: string, sequence: number) => {
    if (!query) return;
    setIsPlaceSearchBusy(true);
    setPlaceSearchError(null);
    try {
      const center = mapRef.current?.getCenter();
      const results = await searchOsmPlaces(query, center ? { lat: center.lat, lng: center.lng } : { lat: mapCenter.lat, lng: mapCenter.lng });
      if (sequence !== searchSequenceRef.current) return;
      setPlaceResults(results);
      setIsPlaceResultsOpen(results.length > 0);
      if (results.length === 0) setPlaceSearchError("没有找到地点，也可以直接点击地图任意位置标记。");
    } catch {
      if (sequence !== searchSequenceRef.current) return;
      setPlaceSearchError("搜索服务暂时不可用，你可以直接点击地图任意位置标记。");
    } finally {
      if (sequence === searchSequenceRef.current) setIsPlaceSearchBusy(false);
    }
  }, [mapCenter.lat, mapCenter.lng]);

  useEffect(() => {
    const query = placeQuery.trim();
    if (!query) return;
    const sequence = ++searchSequenceRef.current;
    placeSearchTimerRef.current = window.setTimeout(() => {
      placeSearchTimerRef.current = null;
      void executePlaceSearch(query, sequence);
    }, 380);
    return () => {
      if (placeSearchTimerRef.current !== null) {
        window.clearTimeout(placeSearchTimerRef.current);
        placeSearchTimerRef.current = null;
      }
    };
  }, [executePlaceSearch, placeQuery]);

  useEffect(() => {
    const closeResultsOnOutsidePointer = (event: PointerEvent) => {
      if (event.target instanceof Node && !placeSearchPanelRef.current?.contains(event.target)) {
        setIsPlaceResultsOpen(false);
      }
    };
    document.addEventListener("pointerdown", closeResultsOnOutsidePointer);
    return () => document.removeEventListener("pointerdown", closeResultsOnOutsidePointer);
  }, []);

  useEffect(() => {
    if (!mapElementRef.current || mapRef.current) return;

    const map = L.map(mapElementRef.current, {
      attributionControl: false,
      center: [mapCenter.lat, mapCenter.lng] satisfies LatLngExpression,
      maxZoom: maxComfortZoom,
      minZoom: 2,
      scrollWheelZoom: true,
      zoom: Math.min(mapCenter.zoom, maxComfortZoom),
      zoomControl: true
    });
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      accuracyCircleRef.current = null;
      pickedPinRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const handleMapClick = (event: L.LeafletMouseEvent) => {
      const { lat, lng } = event.latlng;
      const sequence = ++searchSequenceRef.current;
      userHasMovedMapRef.current = true;
      showPickedPin(map, lat, lng);
      setIsPlaceResultsOpen(false);
      setPlaceSearchError(null);
      setIsPlaceSearchBusy(true);
      void lookupOsmPlaceAtPoint(lat, lng)
        .then((place) => {
          if (sequence !== searchSequenceRef.current) return;
          setSelectedPlace(place);
          onOpenPlaceRef.current(place);
        })
        .finally(() => {
          if (sequence === searchSequenceRef.current) setIsPlaceSearchBusy(false);
        });
    };
    map.on("click", handleMapClick);
    return () => {
      map.off("click", handleMapClick);
    };
  }, []);

  useEffect(() => {
    mapRef.current?.setMaxZoom(maxComfortZoom);
  }, [maxComfortZoom]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const markUserMapMovement = () => {
      userHasMovedMapRef.current = true;
    };
    map.on("dragstart zoomstart", markUserMapMovement);
    return () => {
      map.off("dragstart zoomstart", markUserMapMovement);
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      tileLayerRef.current.remove();
      tileLayerRef.current = null;
    }
    tileLayerRef.current = L.tileLayer(mapStyleConfig.tileUrl, {
      maxZoom: maxComfortZoom,
      ...(mapStyleConfig.maxNativeZoom ? { maxNativeZoom: mapStyleConfig.maxNativeZoom } : {}),
      ...(mapStyleConfig.subdomains ? { subdomains: mapStyleConfig.subdomains } : {})
    }).addTo(map);
  }, [mapStyleConfig.maxNativeZoom, mapStyleConfig.subdomains, mapStyleConfig.tileUrl, maxComfortZoom]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    savedPlaceMarkersRef.current.forEach((marker) => marker.remove());
    savedPlaceMarkersRef.current = savedPlaces
      .filter((place) => place.coordinateSystem === "wgs84")
      .flatMap((place) => {
        const markers: L.Marker[] = [];
        const icons = [
          ...(place.isLit ? [{ glyph: "👣", favorite: false, targetId: place.litTargetId ?? place.id }] : []),
          ...(place.isFavorite ? [{ glyph: "★", favorite: true, targetId: place.favoriteTargetId ?? place.id }] : [])
        ];
        icons.forEach((icon, index) => {
          const marker = L.marker([place.lat, place.lng], {
            icon: L.divIcon({
              className: icon.favorite ? "footprint-leaflet-favorite-marker" : "footprint-leaflet-marker",
              html: icon.glyph,
              iconSize: [30, 30],
              iconAnchor: [15 + (icons.length > 1 ? (index ? 14 : -14) : 0), 15]
            })
          })
            .bindTooltip(`${place.name}${icon.favorite ? " · 收藏地点" : " · 已点亮"}`)
            .on("click", () => onSelectSavedPlace(icon.targetId))
            .addTo(map);
          markers.push(marker);
        });
        return markers;
      });
    return () => {
      savedPlaceMarkersRef.current.forEach((marker) => marker.remove());
      savedPlaceMarkersRef.current = [];
    };
  }, [onSelectSavedPlace, savedPlaces]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (accuracyCircleRef.current) {
      accuracyCircleRef.current.remove();
      accuracyCircleRef.current = null;
    }

    if (mapCenter.source !== "foreground" || typeof mapCenter.accuracyMeters !== "number") {
      return;
    }

    accuracyCircleRef.current = L.circle([mapCenter.lat, mapCenter.lng], {
      radius: mapCenter.accuracyMeters,
      color: "#4f8f92",
      fillColor: "#8fc9c4",
      fillOpacity: 0.14,
      opacity: 0.35,
      weight: 1
    }).addTo(map);
  }, [mapCenter]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const updateScaleLabel = () => {
      const mapElement = mapElementRef.current;
      const scaleBar = scaleBarRef.current;
      if (!mapElement || !scaleBar) return;

      const mapRect = mapElement.getBoundingClientRect();
      const scaleRect = scaleBar.getBoundingClientRect();
      const baselineY = scaleRect.top + scaleRect.height / 2 - mapRect.top;
      const start = map.containerPointToLatLng(L.point(scaleRect.left - mapRect.left, baselineY));
      const end = map.containerPointToLatLng(L.point(scaleRect.left - mapRect.left + footprintScaleBarMaxWidth, baselineY));
      setScaleBar(resolveFootprintScaleBarState(map.distance(start, end)));
    };

    const frame = window.requestAnimationFrame(updateScaleLabel);
    const timer = window.setTimeout(updateScaleLabel, 160);
    map.on("move zoom resize", updateScaleLabel);

    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      map.off("move zoom resize", updateScaleLabel);
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const updateMarkerPositions = () => {
      const nextPositions = participants.reduce<Record<"self" | "partner", { x: number; y: number }>>(
        (positions, participant) => {
          const point = map.latLngToContainerPoint([participant.lat, participant.lng]);
          positions[participant.id] = { x: point.x, y: point.y };
          return positions;
        },
        { self: { x: 0, y: 0 }, partner: { x: 0, y: 0 } }
      );
      setMarkerPositions(nextPositions);
    };

    const fitToParticipants = () => {
      if (userHasMovedMapRef.current) {
        updateMarkerPositions();
        return;
      }
      const size = map.getSize();
      const padding = buildFootprintMapFitPadding({ width: size.x, height: size.y });
      if (participants.length === 1) {
        map.setView([participants[0].lat, participants[0].lng], Math.min(mapCenter.zoom, maxComfortZoom), {
          animate: false
        });
        updateMarkerPositions();
        return;
      }
      const bounds = L.latLngBounds(participants.map((participant) => [participant.lat, participant.lng] as LatLngExpression));
      map.fitBounds(bounds, {
        animate: false,
        maxZoom: maxComfortZoom,
        paddingBottomRight: [padding.x, padding.y],
        paddingTopLeft: [padding.x, padding.y]
      });
      updateMarkerPositions();
    };

    const frame = window.requestAnimationFrame(() => {
      map.invalidateSize();
      fitToParticipants();
    });
    const timer = window.setTimeout(() => {
      map.invalidateSize();
      fitToParticipants();
    }, 160);
    map.on("move zoom resize", updateMarkerPositions);

    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      map.off("move zoom resize", updateMarkerPositions);
    };
  }, [participants, maxComfortZoom]);

  const [isLocating, setIsLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  function returnToMyLocation() {
    const map = mapRef.current;
    if (!map || isLocating) return;
    if (!navigator.geolocation) {
      setLocationError("此浏览器不支持定位。");
      return;
    }
    setIsLocating(true);
    setLocationError(null);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        userHasMovedMapRef.current = true;
        map.setView([position.coords.latitude, position.coords.longitude], Math.min(map.getZoom(), maxComfortZoom), { animate: true });
        onLocate({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          accuracyMeters: position.coords.accuracy,
          zoom: map.getZoom(),
          source: "foreground",
          coordinateSystem: "wgs84"
        });
        setIsLocating(false);
      },
      () => {
        setLocationError("定位失败，请检查浏览器定位权限后重试。");
        setIsLocating(false);
      },
      { enableHighAccuracy: true, maximumAge: 15000, timeout: 15000 }
    );
  }

  function handlePlaceQueryChange(query: string) {
    searchSequenceRef.current += 1;
    setPlaceQuery(query);
    setPlaceResults([]);
    setIsPlaceResultsOpen(false);
    setPlaceSearchError(null);
    setIsPlaceSearchBusy(false);
  }

  function handleSearchPlaces(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (placeSearchTimerRef.current !== null) {
      window.clearTimeout(placeSearchTimerRef.current);
      placeSearchTimerRef.current = null;
    }
    const sequence = ++searchSequenceRef.current;
    setPlaceResults([]);
    setIsPlaceResultsOpen(false);
    void executePlaceSearch(placeQuery.trim(), sequence);
  }

  return (
    <>
      <div className="footprint-leaflet-map" ref={mapElementRef} aria-hidden="true" />
      <div className="footprint-place-search" aria-label="足迹地点搜索" ref={placeSearchPanelRef}>
        <form onSubmit={handleSearchPlaces} onKeyDown={(event) => {
          if (event.key === "Escape") setIsPlaceResultsOpen(false);
        }}>
          <input
            type="search"
            maxLength={80}
            value={placeQuery}
            onChange={(event) => handlePlaceQueryChange(event.currentTarget.value)}
            onFocus={() => {
              if (placeResults.length) setIsPlaceResultsOpen(true);
            }}
            placeholder="搜索小店或点击地图选点"
            aria-label="搜索地图位置"
          />
          <button type="submit" aria-label="搜索地点" title="搜索地点" disabled={isPlaceSearchBusy || !placeQuery.trim()}>
            <Search size={16} />
          </button>
        </form>
        {isPlaceSearchBusy ? <p className="footprint-place-search-status">正在查询地点…</p> : null}
        {placeSearchError ? <p className="footprint-place-search-status error">{placeSearchError}</p> : null}
        {isPlaceResultsOpen && placeResults.length ? (
          <div className="footprint-place-results" aria-label="地图位置搜索结果">
            {placeResults.map((place) => (
              <button
                type="button"
                className={selectedPlace?.id === place.id ? "selected" : ""}
                key={place.id}
                onClick={() => selectPlace(place)}
              >
                <strong>{place.name}</strong>
                <small>{place.address || place.city || "OpenStreetMap 地点"}</small>
              </button>
            ))}
          </div>
        ) : null}
        <div className="footprint-map-places-accessible" aria-label="足迹地图地点标记">
          {savedPlaces.map((place) => (
            <Fragment key={place.id}>
              {place.isLit ? (
                <button
                  type="button"
                  aria-label={place.id.startsWith("server:") ? "服务端已点亮地图标记" : "已点亮地图标记"}
                  onClick={() => onSelectSavedPlace(place.litTargetId ?? place.id)}
                >
                  {place.id.startsWith("server:") ? "服务端已点亮" : "已点亮"}：{place.name}
                </button>
              ) : null}
              {place.isFavorite ? (
                <button
                  type="button"
                  aria-label="收藏地图标记"
                  onClick={() => onSelectSavedPlace(place.favoriteTargetId ?? place.id)}
                >
                  收藏地点：{place.name}
                </button>
              ) : null}
            </Fragment>
          ))}
        </div>
      </div>
      <button
        className="footprint-map-recenter"
        type="button"
        aria-label="定位到我的位置"
        title="定位到我的位置"
        disabled={isLocating}
        onClick={returnToMyLocation}
      >
        <LocateFixed size={18} />
      </button>
      {locationError ? <div className="footprint-map-error footprint-location-error">{locationError}</div> : null}
      <div className="footprint-map-scale" aria-label={`地图比例尺：${scaleBar.label}`}>
        <span className="footprint-map-scale-label">{scaleBar.label}</span>
        <span className="footprint-map-scale-line" ref={scaleBarRef} style={{ width: scaleBar.width }} />
      </div>
      <div className="footprint-cat-layer">
        <div
          className={`cat-marker leaflet-cat self ${selfCatClass}`}
          style={{ left: markerPositions.self.x, top: markerPositions.self.y }}
          aria-label={selfCatLabel}
        >
          <IllustratedFootprintCat variant={selfCatVariant} />
          <span className="cat-label">我</span>
        </div>
        {participants.some((participant) => participant.id === "partner") ? (
          <div
            className={`cat-marker leaflet-cat partner ${partnerCatClass}`}
            style={{ left: markerPositions.partner.x, top: markerPositions.partner.y }}
            aria-label={partnerCatLabel}
          >
            <IllustratedFootprintCat variant={partnerCatVariant} />
            <span className="cat-label">TA</span>
          </div>
        ) : null}
      </div>
    </>
  );
}

function FootprintView({
  areas,
  showExample,
  serverAreas,
  serverProposals,
  serverRecords,
  serverMemories,
  serverMediaAssets,
  serverFavorites,
  localFavorites,
  serverMembers,
  serverActiveMemberId,
  mapCenter,
  partnerLocation,
  selfCatVariant,
  partnerCatVariant,
  records,
  memories,
  proposals,
  selectedArea,
  activeActor,
  isServerFootprintBusy,
  sharing,
  onSaveSearchedFootprintPlace,
  onRecordVisit,
  onUpdateVisit,
  onDeleteVisit,
  visitPhotoMaxBytes,
  onUpdateFavorite,
  onRefreshWishlist,
  onUpdateLocalVisitNote,
  onUpdateServerVisitNote,
  onUpdateLocalCover,
  onUpdateServerCover,
  onLocate,
  onSelectArea,
  onLightServerPlannedArea,
  onSaveServerAreaAsMemory,
  onSaveServerAreaAsSharedRecord,
  onGenerateServerAreaInspiration,
  onShareServerPrivateArea,
  onDeleteServerPrivateArea,
  onUpdateServerAreaDeleteRequest,
  onSelfCatVariantChange,
  catSaving,
  onSaveAreaAsMemory,
  onSaveAreaAsSharedRecord,
  onOpenRelatedRecord,
  onOpenRelatedMemory,
  onOpenRelatedProposal,
  onOpenServerRelatedRecord,
  onOpenServerRelatedMemory,
  onLightPlannedArea,
  onShareArea,
  onDeleteArea
}: {
  showExample: boolean;
  areas: FootprintArea[];
  serverAreas: V3FootprintArea[];
  serverProposals: V2GameProposal[];
  serverRecords: V2SharedRecord[];
  serverMemories: V2MemoryCard[];
  serverMediaAssets: V2MediaAsset[];
  serverFavorites: V3FootprintFavorite[];
  localFavorites: FootprintFavorite[];
  serverMembers: V2Member[];
  serverActiveMemberId: string | null;
  mapCenter: FootprintMapCenter;
  partnerLocation: V3FootprintLocationState | null;
  selfCatVariant: FootprintCatVariant;
  partnerCatVariant: FootprintCatVariant;
  records: SharedRecord[];
  memories: MemoryCard[];
  proposals: GameProposal[];
  selectedArea: FootprintArea | null;
  activeActor: Actor;
  isServerFootprintBusy: boolean;
  sharing: ReturnType<typeof useFootprintSharing>;
  onSaveSearchedFootprintPlace: (place: FootprintPlace) => Promise<void>;
  onRecordVisit: (destination: V3FootprintVisitDestination, draft: FootprintVisitDraft, photos: File[]) => Promise<string | undefined>;
  onUpdateVisit: (draft: FootprintVisitDraft, photos: File[], retainedPhotoIds: string[]) => Promise<void>;
  onDeleteVisit: (recordId: string) => Promise<void>;
  visitPhotoMaxBytes: number;
  onUpdateFavorite: (place: FootprintFavoritePlace, action: FootprintWishlistPriority | "remove" | "togglePrivate") => Promise<void>;
  onRefreshWishlist: () => void;
  onUpdateLocalVisitNote: (areaId: string, content: string) => Promise<void>;
  onUpdateServerVisitNote: (areaId: string, content: string) => Promise<void>;
  onUpdateLocalCover: (areaId: string, file: File | null) => Promise<void>;
  onUpdateServerCover: (area: V3FootprintArea, file: File | null) => Promise<void>;
  onLocate: (center: FootprintMapCenter) => void;
  onSelectArea: (areaId: string) => void;
  onLightServerPlannedArea: (area: V3FootprintArea) => void;
  onSaveServerAreaAsMemory: (area: V3FootprintArea) => void;
  onSaveServerAreaAsSharedRecord: (area: V3FootprintArea) => void;
  onGenerateServerAreaInspiration: (area: V3FootprintArea) => void;
  onShareServerPrivateArea: (area: V3FootprintArea) => void;
  onDeleteServerPrivateArea: (area: V3FootprintArea) => void;
  onUpdateServerAreaDeleteRequest: (area: V3FootprintArea, action: ServerFootprintDeleteAction) => void;
  onSelfCatVariantChange: (variant: FootprintCatVariant) => void;
  catSaving: boolean;
  onSaveAreaAsMemory: (area: FootprintArea) => void;
  onSaveAreaAsSharedRecord: (area: FootprintArea) => void;
  onOpenRelatedRecord: (recordId: string) => void;
  onOpenRelatedMemory: (memoryId: string) => void;
  onOpenRelatedProposal: (proposalId: string) => void;
  onOpenServerRelatedRecord: (recordId: string) => void;
  onOpenServerRelatedMemory: (memoryId: string) => void;
  onLightPlannedArea: (areaId: string) => void;
  onShareArea: (areaId: string) => void;
  onDeleteArea: (areaId: string) => void;
}) {
  const litAreas = areas.filter((area) => area.source !== "proposal");
  const plannedAreas = areas.filter((area) => area.source === "proposal");
  const serverLitAreas = serverAreas.filter((area) => area.source !== "proposal");
  const serverPlannedAreas = serverAreas.filter((area) => area.source === "proposal");
  const activeFavorites = useMemo(
    () => (serverActiveMemberId ? serverFavorites : localFavorites.filter((favorite) => favorite.createdBy === activeActor))
      .filter((favorite) => !favorite.wishlistPriority),
    [activeActor, localFavorites, serverActiveMemberId, serverFavorites]
  );
  const wishlistPlaces = (serverActiveMemberId ? serverFavorites : localFavorites).filter((favorite) => favorite.wishlistPriority);

  function placeForFavorite(place: FootprintPlace): FootprintFavoritePlace {
    const { id, name, address, city, category, phoneNumber, detailUrl, representativeImageUrl, lat, lng, coordinateSystem } = place;
    return { placeId: id, name, address, city, category, phoneNumber, detailUrl, representativeImageUrl, center: { lat, lng, coordinateSystem } };
  }

  function onToggleFavorite(place: FootprintPlace) {
    return onUpdateFavorite(placeForFavorite(place), "togglePrivate");
  }

  const mapPlaceMarkers = useMemo<FootprintMapPlaceMarker[]>(() => {
    const markersByPoi = new Map<string, FootprintMapPlaceMarker>();
    const addMarker = (key: string, marker: FootprintMapPlaceMarker) => {
      const existing = markersByPoi.get(key);
      if (!existing) {
        markersByPoi.set(key, marker);
        return;
      }
      existing.isLit ||= marker.isLit;
      existing.isFavorite ||= marker.isFavorite;
      existing.isPlanned ||= marker.isPlanned;
      existing.litTargetId ??= marker.litTargetId;
      existing.favoriteTargetId ??= marker.favoriteTargetId;
      existing.representativeImageUrl ??= marker.representativeImageUrl;
      if (marker.isLit) existing.id = marker.id;
    };

    areas.forEach((area) => {
      if (!area.center) return;
      addMarker(area.placeId ? `poi:${area.placeId}` : `area:local:${area.id}`, {
        id: `local:${area.id}`,
        placeId: area.placeId,
        litTargetId: `local:${area.id}`,
        name: area.name,
        lat: area.center.lat,
        lng: area.center.lng,
        coordinateSystem: area.center.coordinateSystem ?? "wgs84",
        representativeImageUrl: area.representativeImageUrl,
        isLit: area.source !== "proposal",
        isFavorite: false,
        isPlanned: area.source === "proposal"
      });
    });
    serverAreas.forEach((area) => {
      addMarker(area.placeId ? `poi:${area.placeId}` : `area:server:${area.id}`, {
        id: `server:${area.id}`,
        placeId: area.placeId,
        litTargetId: `server:${area.id}`,
        name: area.name,
        lat: area.center.lat,
        lng: area.center.lng,
        coordinateSystem: area.center.coordinateSystem ?? "wgs84",
        representativeImageUrl: area.representativeImageUrl,
        isLit: area.source !== "proposal",
        isFavorite: false,
        isPlanned: area.source === "proposal"
      });
    });
    activeFavorites.forEach((favorite) => {
      const favoriteTargetId = `${"memberId" in favorite ? "server-favorite" : "local-favorite"}:${favorite.id}`;
      addMarker(`poi:${favorite.placeId}`, {
        id: favoriteTargetId,
        placeId: favorite.placeId,
        favoriteTargetId,
        name: favorite.name,
        lat: favorite.center.lat,
        lng: favorite.center.lng,
        coordinateSystem: "bd09",
        representativeImageUrl: favorite.representativeImageUrl,
        isLit: false,
        isFavorite: true,
        isPlanned: false
      });
    });
    return Array.from(markersByPoi.values());
  }, [activeFavorites, areas, serverAreas]);
  const serverProposalsById = new Map(serverProposals.map((proposal) => [proposal.id, proposal]));
  const serverRecordsById = new Map(serverRecords.map((record) => [record.id, record]));
  const serverMemoriesById = new Map(serverMemories.map((memory) => [memory.id, memory]));
  const serverMemberNames = new Map(serverMembers.map((member) => [member.id, member.displayName]));
  const [selectedServerMapAreaId, setSelectedServerMapAreaId] = useState<string | null>("");
  const [footprintTab, setFootprintTab] = useState<"map" | "visits" | "wishlist" | "review">("map");
  const [visitGrouping, setVisitGrouping] = useState<FootprintVisitGrouping>("month");
  const [visitSorting, setVisitSorting] = useState<FootprintVisitSorting>("recent");
  const [selectedVisitId, setSelectedVisitId] = useState<string | null>(null);
  const [editingVisitId, setEditingVisitId] = useState<string | null>(null);
  const [visitTarget, setVisitTarget] = useState<{ destination: V3FootprintVisitDestination; name: string; category?: string } | null>(null);
  const savedVisitArea = useRef<string | undefined>(undefined);
  const useLocalVisits = !serverActiveMemberId;
  const visitEntries: FootprintVisitEntry[] = useLocalVisits
    ? records.flatMap((record) => record.visit ? [{
        id: record.id, visit: record.visit, author: actorLabels[record.author], canDelete: record.author === activeActor,
        content: record.content, photoIds: record.mediaAssetIds ?? [], createdAt: record.createdAt
      }] : [])
    : serverRecords.flatMap((record) => record.visit ? [{
        id: record.id, visit: record.visit, author: serverMemberNames.get(record.authorId) ?? "成员",
        canDelete: record.authorId === serverActiveMemberId,
        content: record.content, photoIds: record.mediaAssetIds, createdAt: record.createdAt
      }] : []);
  const outings = [...new Set(visitEntries.flatMap(({ visit }) => visit.outingName ? [visit.outingName] : []))].sort(
    (a, b) => a.localeCompare(b, "zh-CN")
  );
  const visitAreas = useLocalVisits ? areas : serverAreas;
  const selectedVisit = visitEntries.find((entry) => entry.id === selectedVisitId);
  const selectedVisitPlace = selectedVisit?.visit.footprintAreaId
    ? visitAreas.find((area) => area.id === selectedVisit.visit.footprintAreaId)
    : undefined;
  const [selectedPlace, setSelectedPlace] = useState<FootprintPlace | null>(null);
  const [mapPickHint, setMapPickHint] = useState(false);
  const [mapStyleOpen, setMapStyleOpen] = useState(false);
  const [editingLocalAreaId, setEditingLocalAreaId] = useState<string | null>(null);
  const [editingServerAreaId, setEditingServerAreaId] = useState<string | null>(null);
  function openVisitArea(areaId: string) {
    if (useLocalVisits) setEditingLocalAreaId(areaId);
    else setEditingServerAreaId(areaId);
  }

  function openVisitComposer(destination: V3FootprintVisitDestination, name: string, category?: string) {
    savedVisitArea.current = undefined;
    setSelectedPlace(null);
    setEditingLocalAreaId(null);
    setEditingServerAreaId(null);
    setVisitTarget({ destination, name, category });
  }

  function renderAreaVisitHistory(area: FootprintArea | V3FootprintArea) {
    if ((useLocalVisits === ("spaceId" in area)) || area.visibility !== "shared") return null;
    return (
      <>
        <button className="footprint-visit-primary" type="button" onClick={() => openVisitComposer({ areaId: area.id }, area.name, area.category)}>
          <Plus size={16} />记一次到访
        </button>
        <FootprintVisitList
          entries={visitEntries.filter((entry) => entry.visit.footprintAreaId === area.id)}
          onOpenVisit={setSelectedVisitId}
          mediaAssets={serverMediaAssets}
          local={useLocalVisits}
        />
      </>
    );
  }

  const sharedSelectedPlace = selectedPlace && visitAreas.find((area) => area.placeId === selectedPlace.id && area.visibility === "shared");

  function recordPlace(place: FootprintFavoritePlace) {
    const sharedArea = visitAreas.find((area) => area.placeId === place.placeId && area.visibility === "shared");
    const { placeId, name, address, city, category, center } = place;
    openVisitComposer(sharedArea ? { areaId: sharedArea.id } : {
      place: { placeId, name, address, city, category, center }
    }, name, category);
  }

  const selectedServerMapArea = selectedServerMapAreaId
    ? serverAreas.find((area) => area.id === selectedServerMapAreaId) ?? null
    : null;
  const selectedServerMapProposal = selectedServerMapArea?.relatedProposalId
    ? serverProposalsById.get(selectedServerMapArea.relatedProposalId)
    : undefined;
  const selectedServerMapRecord = selectedServerMapArea?.relatedRecordId
    ? serverRecordsById.get(selectedServerMapArea.relatedRecordId)
    : undefined;
  const selectedServerMapMemory = selectedServerMapArea?.relatedMemoryCardId
    ? serverMemoriesById.get(selectedServerMapArea.relatedMemoryCardId)
    : undefined;
  const selectedServerMapCreatorName = selectedServerMapArea
    ? serverMemberNames.get(selectedServerMapArea.creatorId) ?? "成员"
    : "成员";
  const selectedServerMapAreaBadge = "服务端待探索";
  const editingLocalArea = editingLocalAreaId
    ? areas.find((area) => area.id === editingLocalAreaId && area.source !== "proposal") ?? null
    : null;
  const editingServerArea = editingServerAreaId
    ? serverAreas.find((area) => area.id === editingServerAreaId && area.source !== "proposal") ?? null
    : null;
  const isSharingLocation = sharing.status === "sharing";
  const catMotion = buildDemoFootprintCatMotion(isSharingLocation ? "realtime" : "realtimeOff");
  const selfCatClass = catMotion.self;
  const partnerCatClass = catMotion.partner === "moving" ? "meeting" : "sleeping";
  const selfCatLabel = catMotion.self === "moving" ? "我的小猫咪：移动中" : "我的小猫咪：打瞌睡";
  const partnerCatLabel = catMotion.partner === "moving" ? "TA 的小猫咪：移动中" : "TA 的小猫咪：打瞌睡";
  const { provider: footprintMapProvider, mapStyle } = useMapService();
  const sharingStatusText = sharing.status === "starting" ? "正在定位和同步"
    : sharing.status === "stopping" ? "正在关闭位置共享"
    : isSharingLocation ? "正在与 TA 共享位置" : "位置共享已关闭";
  const deleteRequesterLabel = selectedArea?.deleteRequestedBy ? actorLabels[selectedArea.deleteRequestedBy] : "";
  const selectedAreaDeleteActionLabel =
    selectedArea?.visibility === "shared"
      ? selectedArea.deleteRequestedBy
        ? selectedArea.deleteRequestedBy === activeActor
          ? "撤回删除"
          : "同意删除"
        : "请求删除"
      : "删除私密";
  const selectedAreaBadge =
    selectedArea?.source === "proposal"
      ? "待探索区域"
      : selectedArea?.visibility === "shared"
        ? "共同区域"
        : "私密标记";
  const selectedAreaRelatedMemory = selectedArea?.relatedMemoryId
    ? memories.find((memory) => memory.id === selectedArea.relatedMemoryId) ?? null
    : null;
  const selectedAreaRelatedRecord = selectedArea?.relatedRecordId
    ? records.find((record) => record.id === selectedArea.relatedRecordId) ?? null
    : null;
  const selectedAreaRelatedProposal = selectedArea?.relatedProposalId
    ? proposals.find((proposal) => proposal.id === selectedArea.relatedProposalId) ?? null
    : null;
  function placeFromArea(area: FootprintArea | V3FootprintArea): FootprintPlace | null {
    if (!area.placeId || !area.center) return null;
    return {
      id: area.placeId,
      name: area.name,
      address: area.address ?? "",
      city: area.city ?? "",
      category: area.category,
      phoneNumber: area.phoneNumber,
      detailUrl: area.detailUrl,
      representativeImageUrl: area.representativeImageUrl,
      lat: area.center.lat,
      lng: area.center.lng,
      coordinateSystem: area.center.coordinateSystem ?? "wgs84"
    };
  }

  function openSavedPlace(targetId: string) {
    const separator = targetId.indexOf(":");
    const source = targetId.slice(0, separator);
    const id = targetId.slice(separator + 1);
    setSelectedServerMapAreaId("");
    setEditingLocalAreaId(null);
    setEditingServerAreaId(null);

    if (source === "local") {
      const area = areas.find((item) => item.id === id);
      if (!area) return;
      const place = placeFromArea(area);
      if (place) setSelectedPlace(place);
      else setEditingLocalAreaId(area.id);
      return;
    }
    if (source === "server") {
      const area = serverAreas.find((item) => item.id === id);
      if (!area) return;
      const place = placeFromArea(area);
      if (place) setSelectedPlace(place);
      else if (area.source === "proposal") setSelectedServerMapAreaId(area.id);
      else setEditingServerAreaId(area.id);
      return;
    }

    const favorite = activeFavorites.find((item) => item.id === id);
    if (!favorite) return;
    setSelectedPlace({
      id: favorite.placeId,
      name: favorite.name,
      address: favorite.address,
      city: favorite.city,
      category: favorite.category,
      phoneNumber: favorite.phoneNumber,
      detailUrl: favorite.detailUrl,
      representativeImageUrl: favorite.representativeImageUrl,
      lat: favorite.center.lat,
      lng: favorite.center.lng,
      coordinateSystem: favorite.center.coordinateSystem
    });
  }

  async function togglePlaceLight(place: FootprintPlace) {
    const localArea = areas.find((area) => area.placeId === place.id && area.source !== "proposal");
    if (localArea) {
      onDeleteArea(localArea.id);
      return;
    }

    const serverArea = serverAreas.find((area) => area.placeId === place.id && area.source !== "proposal");
    if (serverArea) {
      if (serverArea.visibility === "private") {
        onDeleteServerPrivateArea(serverArea);
      } else {
        const action: ServerFootprintDeleteAction = serverArea.deleteRequestedBy
          ? serverArea.deleteRequestedBy === serverActiveMemberId ? "withdraw" : "approve"
          : "request";
        onUpdateServerAreaDeleteRequest(serverArea, action);
      }
      return;
    }

    await onSaveSearchedFootprintPlace(place);
  }

  async function saveLocalAreaEditor(area: FootprintArea, note: string, file: File | null, removeCover: boolean) {
    await onUpdateLocalVisitNote(area.id, note);
    if (file || removeCover) await onUpdateLocalCover(area.id, removeCover ? null : file);
  }

  async function saveServerAreaEditor(area: V3FootprintArea, note: string, file: File | null, removeCover: boolean) {
    await onUpdateServerVisitNote(area.id, note);
    if (file || removeCover) await onUpdateServerCover(area, removeCover ? null : file);
  }

  function placeLightState(placeId: string) {
    const localArea = areas.find((area) => area.placeId === placeId && area.source !== "proposal");
    const serverArea = serverAreas.find((area) => area.placeId === placeId && area.source !== "proposal");
    return { localArea, serverArea, isLit: Boolean(localArea || serverArea) };
  }

  function placeLightLabel(placeId: string): string | undefined {
    const { localArea, serverArea } = placeLightState(placeId);
    if (localArea?.visibility === "shared") {
      if (!localArea.deleteRequestedBy) return "请求取消点亮";
      return localArea.deleteRequestedBy === activeActor ? "撤回取消点亮" : "同意取消点亮";
    }
    if (serverArea?.visibility === "shared") {
      if (!serverArea.deleteRequestedBy) return "请求取消点亮";
      return serverArea.deleteRequestedBy === serverActiveMemberId ? "撤回取消点亮" : "同意取消点亮";
    }
    return undefined;
  }

  const renderAreaButton = (area: FootprintArea) => (
    <button
      className={selectedArea?.id === area.id ? "active" : ""}
      key={area.id}
      type="button"
      onClick={() => {
        setSelectedServerMapAreaId("");
        onSelectArea(area.id);
        if (area.source !== "proposal") setEditingLocalAreaId(area.id);
      }}
    >
      <FootprintCoverImage
        localMediaId={area.coverMediaId}
        representativeImageUrl={area.representativeImageUrl}
        mediaAssets={[]}
        alt={`${area.name}代表图片`}
      />
      <span>{area.source === "proposal" ? "待探索" : area.visibility === "shared" ? "共同点亮" : "已点亮"}</span>
      <strong>{area.name}</strong>
      <small>{new Date(area.litAt).toLocaleDateString("zh-CN")} · {actorLabels[area.createdBy]}{area.source === "proposal" ? "提议" : "点亮"}</small>
      {area.deleteRequestedBy ? <small>待删除确认 · {actorLabels[area.deleteRequestedBy]}发起</small> : null}
    </button>
  );

  function changeFootprintTab(tab: typeof footprintTab) {
    setSelectedPlace(null);
    setEditingLocalAreaId(null);
    setEditingServerAreaId(null);
    setFootprintTab(tab);
    if (tab === "wishlist" && serverActiveMemberId) onRefreshWishlist();
  }

  if (selectedVisit) {
    return (
      <section className="footprint-view" aria-label="足迹页面">
        <FootprintVisitDetail
          key={selectedVisit.id}
          entry={selectedVisit}
          address={selectedVisitPlace?.address}
          category={selectedVisitPlace?.category}
          placeUrl={selectedVisitPlace?.detailUrl}
          mediaAssets={serverMediaAssets}
          local={useLocalVisits}
          backLabel={footprintTab === "review" ? "返回回顾" : undefined}
          onBack={() => setSelectedVisitId(null)}
          onOpenPlace={selectedVisitPlace ? () => {
            setSelectedVisitId(null);
            setFootprintTab("map");
            if (selectedVisitPlace.center) onLocate(resolveFootprintMapCenter(selectedVisitPlace.center));
            openVisitArea(selectedVisitPlace.id);
          } : undefined}
          onEdit={() => setEditingVisitId(selectedVisit.id)}
          onDelete={() => onDeleteVisit(selectedVisit.id)}
        />
        {editingVisitId === selectedVisit.id && selectedVisit.canDelete ? (
          <FootprintVisitComposer
            key={selectedVisit.id}
            placeName={selectedVisit.visit.placeName}
            category={selectedVisitPlace?.category}
            shared={!useLocalVisits}
            maxPhotoBytes={visitPhotoMaxBytes}
            existing={selectedVisit}
            outings={outings}
            mediaAssets={serverMediaAssets}
            onSave={onUpdateVisit}
            onClose={() => setEditingVisitId(null)}
          />
        ) : null}
      </section>
    );
  }

  return (
    <section className="footprint-view" aria-label="足迹页面">
      <div className="footprint-head">
        <div>
          <h1>足迹</h1>
          <p>在地图上选个地点，记下那天的照片和感受。</p>
        </div>
      </div>

      <div className="footprint-view-tabs" role="tablist" aria-label="足迹视图">
        <button type="button" role="tab" aria-selected={footprintTab === "map"} onClick={() => changeFootprintTab("map")}><MapPin size={15} />地图</button>
        <button type="button" role="tab" aria-selected={footprintTab === "visits"} onClick={() => changeFootprintTab("visits")}><BookOpen size={15} />到访记录</button>
        <button type="button" role="tab" aria-selected={footprintTab === "wishlist"} onClick={() => changeFootprintTab("wishlist")}><Bookmark size={15} />想去清单</button>
        <button type="button" role="tab" aria-selected={footprintTab === "review"} onClick={() => changeFootprintTab("review")}><BarChart3 size={15} />回顾</button>
      </div>
      {footprintTab === "wishlist" ? (
        <FootprintWishlist
          places={wishlistPlaces}
          visitedPlaceIds={new Set(visitAreas.flatMap((area) => area.placeId && visitEntries.some(({ visit }) => visit.footprintAreaId === area.id) ? [area.placeId] : []))}
          shared={!useLocalVisits}
          onSelectOnMap={() => {
            changeFootprintTab("map");
            setMapPickHint(true);
          }}
          onUpdate={onUpdateFavorite}
          onRecordVisit={recordPlace}
        />
      ) : footprintTab === "review" ? (
        <FootprintReview entries={visitEntries} places={visitAreas} onOpenVisit={setSelectedVisitId} />
      ) : footprintTab === "visits" ? (
        <div className="footprint-visit-panel" role="tabpanel" aria-label="到访回看">
          <FootprintVisitList
            entries={visitEntries}
            onOpenVisit={setSelectedVisitId}
            places={visitAreas}
            mediaAssets={serverMediaAssets}
            local={useLocalVisits}
            showPlace
            controls={{
              grouping: visitGrouping, sorting: visitSorting,
              onGroupingChange: setVisitGrouping, onSortingChange: setVisitSorting
            }}
          />
          {showExample ? <OnboardingExample kind="visit" /> : null}
          {!visitEntries.length ? <button className="footprint-visit-primary" type="button" onClick={() => {
            changeFootprintTab("map");
            setMapPickHint(true);
          }}>
            <MapPin size={16} /> 去地图选地点
          </button> : null}
        </div>
      ) : (
        <>
      {mapPickHint ? (
        <div className="footprint-pick-hint" role="status">
          <span>在地图上点击任意位置，或输入关键词搜索地点，即可加入想去、收藏或点亮。</span>
          <button type="button" className="icon-button" aria-label="关闭选点提示" onClick={() => setMapPickHint(false)}>
            <X size={15} />
          </button>
        </div>
      ) : null}
      <div
        className={`footprint-map ${footprintMapProvider === "baidu" ? "baidu-map" : "openStreetMap"} map-style-${mapStyle} real-map`}
        data-map-provider={footprintMapProvider}
        data-map-style={mapStyle}
        aria-label="足迹纪念地图"
      >
        <FootprintInteractiveMap
          mapCenter={mapCenter}
          partnerLocation={partnerLocation}
          savedPlaces={mapPlaceMarkers}
          onOpenPlace={(place) => {
            setMapPickHint(false);
            setSelectedPlace(place);
          }}
          onLocate={onLocate}
          selfCatVariant={selfCatVariant}
          partnerCatVariant={partnerCatVariant}
          selfCatClass={selfCatClass}
          partnerCatClass={partnerCatClass}
          selfCatLabel={selfCatLabel}
          partnerCatLabel={partnerCatLabel}
          onSelectSavedPlace={openSavedPlace}
        />
        <button
          className="footprint-map-style-button"
          type="button"
          aria-label="切换地图风格"
          title="切换地图风格"
          onClick={() => setMapStyleOpen(true)}
        >
          <Layers size={18} />
        </button>
      </div>
      {mapStyleOpen ? <MapStyleModal onClose={() => setMapStyleOpen(false)} /> : null}

      {serverActiveMemberId ? (
        <section className="footprint-sharing" aria-label="位置共享">
          <button
            className="location-switch"
            type="button"
            role="switch"
            aria-checked={isSharingLocation}
            disabled={sharing.status === "starting" || sharing.status === "stopping"}
            onClick={sharing.toggle}
          >
            <LocateFixed size={15} aria-hidden="true" />
            <span>共享我的位置</span>
            <span className="location-switch-track" aria-hidden="true" />
          </button>
          <small role="status">{sharingStatusText}</small>
          {sharing.error ? <p role="alert">{sharing.error}</p> : null}
        </section>
      ) : null}

      <section className="footprint-cat-picker" aria-label="足迹猫咪头像选择">
        <strong>我的小猫咪</strong>
        <div className="footprint-cat-options">
          {footprintCatVariantOptions.map((option) => (
            <button
              type="button"
              className={selfCatVariant === option.variant ? "active" : ""}
              key={`self-${option.variant}`}
              disabled={catSaving}
              aria-pressed={selfCatVariant === option.variant}
              onClick={() => onSelfCatVariantChange(option.variant)}
              aria-label={`我的头像：${option.label}`}
            >
              <IllustratedFootprintCat variant={option.variant} />
              <span>{option.label}</span>
            </button>
          ))}
        </div>
      </section>

      {selectedServerMapArea?.source === "proposal" ? (
        <article className="server-map-detail" aria-label="服务端地图区域详情">
          <span>{selectedServerMapAreaBadge}</span>
          <h3>{selectedServerMapArea.name}</h3>
          <FootprintCoverImage
            serverMediaAssetId={selectedServerMapArea.coverMediaAssetId}
            representativeImageUrl={selectedServerMapArea.representativeImageUrl}
            mediaAssets={serverMediaAssets}
            alt={`${selectedServerMapArea.name}实拍照片`}
          />
          {selectedServerMapArea.description ? <p>{selectedServerMapArea.description}</p> : null}
          {selectedServerMapArea.category ? <small>类别：{selectedServerMapArea.category}</small> : null}
          {selectedServerMapArea.address || selectedServerMapArea.city ? (
            <p>{[selectedServerMapArea.city, selectedServerMapArea.address].filter(Boolean).join(" ")}</p>
          ) : null}
          <p>{selectedServerMapArea.note}</p>
          {selectedServerMapArea.phoneNumber ? <small>电话：{selectedServerMapArea.phoneNumber}</small> : null}
          {selectedServerMapArea.detailUrl ? (
            <a href={selectedServerMapArea.detailUrl} target="_blank" rel="noreferrer">查看百度地图地点详情</a>
          ) : null}
          {selectedServerMapArea.placeId && selectedServerMapArea.center ? (
            <button
              className="ghost-button"
              type="button"
              aria-pressed={activeFavorites.some((favorite) => favorite.placeId === selectedServerMapArea.placeId)}
              onClick={() => void onToggleFavorite({
                id: selectedServerMapArea.placeId!,
                name: selectedServerMapArea.name,
                address: selectedServerMapArea.address ?? selectedServerMapArea.note,
                city: selectedServerMapArea.city ?? "",
                category: selectedServerMapArea.category,
                phoneNumber: selectedServerMapArea.phoneNumber,
                detailUrl: selectedServerMapArea.detailUrl,
                representativeImageUrl: selectedServerMapArea.representativeImageUrl,
                lat: selectedServerMapArea.center.lat,
                lng: selectedServerMapArea.center.lng,
                coordinateSystem: selectedServerMapArea.center.coordinateSystem ?? "wgs84"
              })}
            >
              <Star size={15} fill={activeFavorites.some((favorite) => favorite.placeId === selectedServerMapArea.placeId) ? "currentColor" : "none"} />
              {activeFavorites.some((favorite) => favorite.placeId === selectedServerMapArea.placeId) ? "取消收藏" : "收藏地点"}
            </button>
          ) : null}
          <small>
            {selectedServerMapArea.visibility === "shared" ? "双方可见" : "仅创建者可见"} ·{" "}
            {selectedServerMapArea.source === "proposal" ? "点亮前不算共同足迹" : "已点亮区域"} · 半径约{" "}
            {selectedServerMapArea.radiusMeters}m
          </small>
          <small>
            由 {selectedServerMapCreatorName} 创建 · 创建于{" "}
            {new Date(selectedServerMapArea.createdAt).toLocaleString("zh-CN", { hour12: false })} · 更新于{" "}
            {new Date(selectedServerMapArea.updatedAt).toLocaleString("zh-CN", { hour12: false })}
          </small>
          {selectedServerMapProposal ? (
            <small>
              关联提案：{selectedServerMapProposal.title} · {statusLabels[selectedServerMapProposal.status as ProposalStatus]}
            </small>
          ) : null}
          {selectedServerMapRecord ? (
            <div className="footprint-linked-item" aria-label="服务端足迹关联记录">
              <small>已关联服务端共享记录</small>
              <p>{selectedServerMapRecord.content}</p>
              <button
                className="ghost-button"
                type="button"
                onClick={() => onOpenServerRelatedRecord(selectedServerMapRecord.id)}
              >
                <BookOpen size={15} />
                查看服务端关联记录
              </button>
            </div>
          ) : selectedServerMapArea.relatedRecordId ? (
            <small>已关联服务端记录（当前视角不可见）</small>
          ) : null}
          {selectedServerMapMemory ? (
            <div className="footprint-linked-item" aria-label="服务端足迹关联记忆">
              <small>已关联服务端记忆卡片</small>
              <strong>{selectedServerMapMemory.title}</strong>
              <button
                className="ghost-button"
                type="button"
                onClick={() => onOpenServerRelatedMemory(selectedServerMapMemory.id)}
              >
                <Eye size={15} />
                查看服务端关联记忆
              </button>
            </div>
          ) : selectedServerMapArea.relatedMemoryCardId ? (
            <small>已关联服务端记忆（当前视角不可见）</small>
          ) : null}
        </article>
      ) : null}



      <section className="footprint-area-group" aria-label="共同足迹">
        <div className="footprint-area-group-head">
          <h3>共同足迹</h3>
          <span>{serverAreas.length}</span>
        </div>
        <div className="footprint-area-list">
          {serverAreas.length ? (
            serverAreas.slice(0, 4).map((area) => {
              const relatedProposal = area.relatedProposalId ? serverProposalsById.get(area.relatedProposalId) : undefined;
              const canLightServerArea =
                area.source === "proposal" && area.visibility === "shared" && relatedProposal && relatedProposal.status !== "abandoned";
              const canSettleServerArea = area.source !== "proposal";
              const canSaveServerMemory = canSettleServerArea && !area.relatedMemoryCardId;
              const canSaveServerRecord = canSettleServerArea && area.visibility === "shared" && !area.relatedRecordId;
              const canGenerateServerInspiration = canSettleServerArea && area.visibility === "shared";
              const canManageServerPrivateArea =
                canSettleServerArea && area.visibility === "private" && area.creatorId === serverActiveMemberId;
              const canUpdateServerDeleteRequest =
                canSettleServerArea && area.visibility === "shared" && Boolean(serverActiveMemberId);
              const serverDeleteAction: ServerFootprintDeleteAction = area.deleteRequestedBy
                ? area.deleteRequestedBy === serverActiveMemberId
                  ? "withdraw"
                  : "approve"
                : "request";
              const serverDeleteLabel =
                serverDeleteAction === "withdraw"
                  ? "撤回服务端删除"
                  : serverDeleteAction === "approve"
                    ? "同意删除服务端区域"
                    : "请求删除服务端区域";

              return (
                <article className="v2-suggestion-item" key={area.id}>
                  <button
                    className="footprint-area-select"
                    type="button"
                    aria-label={`查看服务端足迹详情：${area.name}`}
                    onClick={() => {
                      if (area.source === "proposal") {
                        setSelectedServerMapAreaId(area.id);
                      } else {
                        setSelectedServerMapAreaId("");
                        setEditingServerAreaId(area.id);
                      }
                    }}
                  >
                    <FootprintCoverImage
                      serverMediaAssetId={area.coverMediaAssetId}
                      representativeImageUrl={area.representativeImageUrl}
                      mediaAssets={serverMediaAssets}
                      alt={`${area.name}实拍照片`}
                    />
                    <span>{area.source === "proposal" ? "待探索区域" : area.visibility === "shared" ? "共同区域" : "已点亮地点"}</span>
                    <strong>{area.name}</strong>
                  </button>
                  <p>{area.note}</p>
                  <small>
                    {area.visibility === "shared" ? "双方可见" : "仅创建者可见"} ·{" "}
                    {area.source === "proposal" ? "点亮前不计入共同足迹输入" : "已点亮区域"}
                  </small>
                  {area.source === "proposal" && !canLightServerArea ? (
                    <small>到访后可以点亮为共同区域。</small>
                  ) : null}
                  {area.deleteRequestedBy ? <small>服务端删除待确认，需要另一方同意后才会移除。</small> : null}
                  {area.relatedMemoryCardId ? <small>已关联服务端记忆</small> : null}
                  {area.relatedRecordId ? <small>已关联服务端记录</small> : null}
                  {canLightServerArea ||
                  canSaveServerMemory ||
                  canSaveServerRecord ||
                  canGenerateServerInspiration ||
                  canManageServerPrivateArea ||
                  canUpdateServerDeleteRequest ? (
                    <div className="v2-suggestion-actions">
                      {canLightServerArea ? (
                        <button
                          type="button"
                          onClick={() => onLightServerPlannedArea(area)}
                          disabled={isServerFootprintBusy}
                        >
                          {isServerFootprintBusy ? "点亮中" : "点亮待探索区域"}
                        </button>
                      ) : null}
                      {canSaveServerMemory ? (
                        <button
                          type="button"
                          onClick={() => onSaveServerAreaAsMemory(area)}
                          disabled={isServerFootprintBusy}
                        >
                          {isServerFootprintBusy ? "沉淀中" : "沉淀为服务端记忆"}
                        </button>
                      ) : null}
                      {canSaveServerRecord ? (
                        <button
                          type="button"
                          onClick={() => onSaveServerAreaAsSharedRecord(area)}
                          disabled={isServerFootprintBusy}
                        >
                          {isServerFootprintBusy ? "保存中" : "保存为服务端记录"}
                        </button>
                      ) : null}
                      {canGenerateServerInspiration ? (
                        <button
                          type="button"
                          onClick={() => onGenerateServerAreaInspiration(area)}
                          disabled={isServerFootprintBusy}
                        >
                          {isServerFootprintBusy ? "生成中" : "生成附近支线灵感"}
                        </button>
                      ) : null}
                      {canManageServerPrivateArea ? (
                        <>
                          <button
                            type="button"
                            onClick={() => onShareServerPrivateArea(area)}
                            disabled={isServerFootprintBusy}
                          >
                            {isServerFootprintBusy ? "共享中" : "转为服务端共享"}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteServerPrivateArea(area)}
                            disabled={isServerFootprintBusy}
                          >
                            {isServerFootprintBusy ? "删除中" : "删除服务端私密标记"}
                          </button>
                        </>
                      ) : null}
                      {canUpdateServerDeleteRequest ? (
                        <button
                          type="button"
                          onClick={() => onUpdateServerAreaDeleteRequest(area, serverDeleteAction)}
                          disabled={isServerFootprintBusy}
                        >
                          {isServerFootprintBusy ? "处理中" : serverDeleteLabel}
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </article>
              );
            })
          ) : (
            <p className="footprint-empty">还没有共同足迹，在地图上点选地点或接下探索灵感后就会同步到这里。</p>
          )}
        </div>
        {serverAreas.length ? (
          <p className="footprint-empty">
            当前共有 {serverLitAreas.length} 个已点亮区域、{serverPlannedAreas.length} 个待探索区域；待探索区域点亮后才会纳入今日灵感的共同足迹。
          </p>
        ) : null}
      </section>

      <div className="footprint-area-sections">
        <section className="footprint-area-group" aria-label="已点亮区域">
          <div className="footprint-area-group-head">
            <h3>已点亮区域</h3>
            <span>{litAreas.length}</span>
          </div>
          <div className="footprint-area-list">
            {litAreas.length ? (
              litAreas.map(renderAreaButton)
            ) : (
              showExample ? <OnboardingExample kind="place" /> :
              <p className="footprint-empty">还没有共同区域。到访后可以手动点亮一个片区。</p>
            )}
          </div>
        </section>

        <section className="footprint-area-group" aria-label="待探索区域">
          <div className="footprint-area-group-head">
            <h3>待探索区域</h3>
            <span>{plannedAreas.length}</span>
          </div>
          <div className="footprint-area-list">
            {plannedAreas.length ? (
              plannedAreas.map(renderAreaButton)
            ) : (
              <p className="footprint-empty">接下附近探索灵感后，会先出现在这里；真正点亮前不算共同足迹。</p>
            )}
          </div>
        </section>
      </div>

      {selectedArea?.source === "proposal" ? (
        <article className="footprint-detail" aria-label="足迹区域详情">
          <span>{selectedAreaBadge}</span>
          <h3>{selectedArea.name}</h3>
          <FootprintCoverImage
            localMediaId={selectedArea.coverMediaId}
            representativeImageUrl={selectedArea.representativeImageUrl}
            mediaAssets={[]}
            alt={`${selectedArea.name}代表图片`}
          />
          {selectedArea.description ? <p>{selectedArea.description}</p> : null}
          {selectedArea.category ? <small>类别：{selectedArea.category}</small> : null}
          {selectedArea.address || selectedArea.city ? <p>{[selectedArea.city, selectedArea.address].filter(Boolean).join(" ")}</p> : null}
          <p>{selectedArea.note}</p>
          {selectedArea.phoneNumber ? <small>电话：{selectedArea.phoneNumber}</small> : null}
          {selectedArea.detailUrl ? <a href={selectedArea.detailUrl} target="_blank" rel="noreferrer">查看百度地图地点详情</a> : null}
          {selectedArea.placeId && selectedArea.center ? (
            <button
              className="ghost-button"
              type="button"
              aria-pressed={activeFavorites.some((favorite) => favorite.placeId === selectedArea.placeId)}
              onClick={() => void onToggleFavorite({
                id: selectedArea.placeId!,
                name: selectedArea.name,
                address: selectedArea.address ?? selectedArea.note,
                city: selectedArea.city ?? "",
                category: selectedArea.category,
                phoneNumber: selectedArea.phoneNumber,
                detailUrl: selectedArea.detailUrl,
                representativeImageUrl: selectedArea.representativeImageUrl,
                lat: selectedArea.center!.lat,
                lng: selectedArea.center!.lng,
                coordinateSystem: selectedArea.center!.coordinateSystem ?? "wgs84"
              })}
            >
              <Star size={15} fill={activeFavorites.some((favorite) => favorite.placeId === selectedArea.placeId) ? "currentColor" : "none"} />
              {activeFavorites.some((favorite) => favorite.placeId === selectedArea.placeId) ? "取消收藏" : "收藏地点"}
            </button>
          ) : null}
          <small>待探索区域 · 由提案生成</small>
          {selectedArea.relatedProposalId ? (
            <div className="footprint-linked-item" aria-label="足迹关联提案">
              <small>
                已关联提案
                {selectedAreaRelatedProposal ? "" : "（当前视角不可见）"}
              </small>
              {selectedAreaRelatedProposal ? (
                <>
                  <strong>{selectedAreaRelatedProposal.title}</strong>
                  <small>
                    {proposalLabels[selectedAreaRelatedProposal.kind]} · {statusLabels[selectedAreaRelatedProposal.status]}
                  </small>
                  <button
                    className="ghost-button"
                    type="button"
                    onClick={() => onOpenRelatedProposal(selectedAreaRelatedProposal.id)}
                  >
                    <Swords size={15} />
                    查看关联提案
                  </button>
                </>
              ) : null}
            </div>
          ) : null}
          {selectedArea.source === "proposal" ? (
            <button className="ghost-button" type="button" onClick={() => onLightPlannedArea(selectedArea.id)}>
              <MapPin size={15} />
              点亮此支线
            </button>
          ) : (
            <>
              {selectedArea.relatedMemoryId ? (
                <div className="footprint-linked-item" aria-label="足迹关联记忆">
                  <small>
                    已关联记忆卡片
                    {selectedAreaRelatedMemory ? "" : "（当前视角不可见）"}
                  </small>
                  {selectedAreaRelatedMemory ? (
                    <>
                      <strong>{selectedAreaRelatedMemory.title}</strong>
                      <button
                        className="ghost-button"
                        type="button"
                        onClick={() => onOpenRelatedMemory(selectedAreaRelatedMemory.id)}
                      >
                        <Eye size={15} />
                        查看关联记忆
                      </button>
                    </>
                  ) : null}
                </div>
              ) : (
                <button className="ghost-button" type="button" onClick={() => onSaveAreaAsMemory(selectedArea)}>
                  <ClipboardList size={15} />
                  保存为记忆卡片
                </button>
              )}
              {selectedArea.relatedRecordId ? (
                <div className="footprint-linked-item" aria-label="足迹关联记录">
                  <small>
                    已关联共享记录
                    {selectedAreaRelatedRecord ? "" : "（当前视角不可见）"}
                  </small>
                  {selectedAreaRelatedRecord ? (
                    <>
                      <p>{selectedAreaRelatedRecord.content}</p>
                      <button
                        className="ghost-button"
                        type="button"
                        onClick={() => onOpenRelatedRecord(selectedAreaRelatedRecord.id)}
                      >
                        <BookOpen size={15} />
                        查看关联记录
                      </button>
                    </>
                  ) : null}
                </div>
              ) : selectedArea.visibility === "shared" ? (
                <button
                  className="ghost-button"
                  type="button"
                  onClick={() => onSaveAreaAsSharedRecord(selectedArea)}
                >
                  <BookOpen size={15} />
                  保存为共享记录
                </button>
              ) : null}
            </>
          )}
          {selectedArea.deleteRequestedBy ? (
            <p className="footprint-delete-note">
              {deleteRequesterLabel} 已发起删除请求，需要另一方同意后，这个共享足迹区域才会移除。
            </p>
          ) : null}
          <div className="footprint-detail-actions">
            {selectedArea.visibility === "private" && selectedArea.createdBy === activeActor ? (
              <button className="secondary-button" type="button" onClick={() => onShareArea(selectedArea.id)}>
                <Users size={15} />
                转为共享
              </button>
            ) : null}
            <button className="ghost-button danger" type="button" onClick={() => onDeleteArea(selectedArea.id)}>
              {selectedAreaDeleteActionLabel}
            </button>
          </div>
        </article>
      ) : null}

        </>
      )}

      {selectedPlace ? (
        <FootprintPlaceDetailDialog
          place={selectedPlace}
          isFavorite={activeFavorites.some((favorite) => favorite.placeId === selectedPlace.id)}
          isLit={placeLightState(selectedPlace.id).isLit}
          litLabel={placeLightLabel(selectedPlace.id)}
          busy={isServerFootprintBusy}
          onRenamePlace={(name) => setSelectedPlace((current) => (current ? { ...current, name } : null))}
          onToggleFavorite={() => onToggleFavorite(selectedPlace)}
          onToggleLit={() => togglePlaceLight(selectedPlace)}
          onRecordVisit={() => recordPlace(placeForFavorite(selectedPlace))}
          inWishlist={wishlistPlaces.some((favorite) => favorite.placeId === selectedPlace.id)}
          onAddToWishlist={() => onUpdateFavorite(placeForFavorite(selectedPlace), "want")}
          onClose={() => setSelectedPlace(null)}
        >
          {sharedSelectedPlace ? <FootprintVisitList
            entries={visitEntries.filter((entry) => entry.visit.footprintAreaId === sharedSelectedPlace.id)}
            onOpenVisit={setSelectedVisitId}
            mediaAssets={serverMediaAssets}
            local={useLocalVisits}
          /> : null}
        </FootprintPlaceDetailDialog>
      ) : null}

      {editingLocalArea ? (
        <FootprintAreaEditorDialog
          title={editingLocalArea.name}
          initialNote={editingLocalArea.visitNotes?.find((note) => note.memberId === activeActor)?.content ?? ""}
          localMediaId={editingLocalArea.coverMediaId}
          representativeImageUrl={editingLocalArea.representativeImageUrl}
          mediaAssets={[]}
          canEditCover={editingLocalArea.createdBy === activeActor}
          currentMemberId={activeActor}
          memberNotes={(editingLocalArea.visitNotes ?? []).map((note) => ({
            ...note,
            displayName: actorLabels[note.memberId as Actor] ?? "成员"
          }))}
          onSave={(note, file, removeCover) => saveLocalAreaEditor(editingLocalArea, note, file, removeCover)}
          onClose={() => setEditingLocalAreaId(null)}
          visitHistory={renderAreaVisitHistory(editingLocalArea)}
        >
          {editingLocalArea.relatedMemoryId || editingLocalArea.relatedRecordId ? (
            <div className="footprint-linked-item" aria-label="足迹关联内容">
              {editingLocalArea.relatedMemoryId ? <strong>{selectedAreaRelatedMemory?.title ?? "已关联记忆卡片"}</strong> : null}
              {editingLocalArea.relatedRecordId ? <p>{selectedAreaRelatedRecord?.content ?? "已关联共享记录"}</p> : null}
              {editingLocalArea.relatedMemoryId ? <button className="ghost-button" type="button" onClick={() => onOpenRelatedMemory(editingLocalArea.relatedMemoryId!)}>查看关联记忆</button> : null}
              {editingLocalArea.relatedRecordId ? <button className="ghost-button" type="button" onClick={() => onOpenRelatedRecord(editingLocalArea.relatedRecordId!)}>查看关联记录</button> : null}
            </div>
          ) : null}
          {editingLocalArea.relatedProposalId && selectedAreaRelatedProposal ? (
            <div className="footprint-linked-item" aria-label="足迹关联提案">
              <strong>{selectedAreaRelatedProposal.title}</strong>
              <small>{proposalLabels[selectedAreaRelatedProposal.kind]} · {statusLabels[selectedAreaRelatedProposal.status]}</small>
              <button className="ghost-button" type="button" onClick={() => onOpenRelatedProposal(selectedAreaRelatedProposal.id)}>
                <Swords size={15} />查看关联提案
              </button>
            </div>
          ) : null}
          {editingLocalArea.deleteRequestedBy ? (
            <p className="footprint-delete-note">{actorLabels[editingLocalArea.deleteRequestedBy]} 已发起删除请求，需要另一方同意后才会移除。</p>
          ) : null}
          <div className="footprint-dialog-extra-actions">
            <small>{editingLocalArea.visibility === "shared" ? "双方可见" : "仅自己可见"}</small>
            {!editingLocalArea.relatedMemoryId ? <button className="ghost-button" type="button" onClick={() => onSaveAreaAsMemory(editingLocalArea)}><ClipboardList size={15} />保存为记忆卡片</button> : null}
            {editingLocalArea.visibility === "shared" && !editingLocalArea.relatedRecordId ? <button className="ghost-button" type="button" onClick={() => onSaveAreaAsSharedRecord(editingLocalArea)}><BookOpen size={15} />保存为共享记录</button> : null}
            {editingLocalArea.visibility === "private" && editingLocalArea.createdBy === activeActor ? <button className="ghost-button" type="button" onClick={() => onShareArea(editingLocalArea.id)}><Users size={15} />转为共享</button> : null}
            <button className="ghost-button danger" type="button" onClick={() => onDeleteArea(editingLocalArea.id)}>{selectedAreaDeleteActionLabel}</button>
          </div>
        </FootprintAreaEditorDialog>
      ) : null}

      {editingServerArea ? (
        <FootprintAreaEditorDialog
          title={editingServerArea.name}
          initialNote={editingServerArea.visitNotes?.find((note) => note.memberId === serverActiveMemberId)?.content ?? ""}
          serverMediaAssetId={editingServerArea.coverMediaAssetId}
          representativeImageUrl={editingServerArea.representativeImageUrl}
          mediaAssets={serverMediaAssets}
          canEditCover={editingServerArea.creatorId === serverActiveMemberId}
          currentMemberId={serverActiveMemberId ?? undefined}
          memberNotes={(editingServerArea.visitNotes ?? []).map((note) => ({
            ...note,
            displayName: serverMemberNames.get(note.memberId) ?? "成员"
          }))}
          onSave={(note, file, removeCover) => saveServerAreaEditor(editingServerArea, note, file, removeCover)}
          onClose={() => setEditingServerAreaId(null)}
          visitHistory={renderAreaVisitHistory(editingServerArea)}
        >
          {editingServerArea.relatedMemoryCardId || editingServerArea.relatedRecordId ? (
            <div className="footprint-linked-item" aria-label="服务端足迹关联内容">
              {editingServerArea.relatedMemoryCardId ? <strong>{serverMemoriesById.get(editingServerArea.relatedMemoryCardId)?.title ?? "已关联服务端记忆卡片"}</strong> : null}
              {editingServerArea.relatedRecordId ? <p>{serverRecordsById.get(editingServerArea.relatedRecordId)?.content ?? "已关联服务端共享记录"}</p> : null}
              {editingServerArea.relatedMemoryCardId ? <button className="ghost-button" type="button" onClick={() => onOpenServerRelatedMemory(editingServerArea.relatedMemoryCardId!)}>查看关联记忆</button> : null}
              {editingServerArea.relatedRecordId ? <button className="ghost-button" type="button" onClick={() => onOpenServerRelatedRecord(editingServerArea.relatedRecordId!)}>查看关联记录</button> : null}
            </div>
          ) : null}
          <small>
            {editingServerArea.visibility === "shared" ? "双方可见" : "仅自己可见"}（半径约 {editingServerArea.radiusMeters}m），更新于 {new Date(editingServerArea.updatedAt).toLocaleString("zh-CN", { hour12: false })}
          </small>
          {editingServerArea.deleteRequestedBy ? (
            <p className="footprint-delete-note">
              {serverMemberNames.get(editingServerArea.deleteRequestedBy) ?? "成员"} 已发起删除请求，需要另一方同意后才会移除。
            </p>
          ) : null}
        </FootprintAreaEditorDialog>
      ) : null}
      {visitTarget ? (
        <FootprintVisitComposer
          placeName={visitTarget.name}
          category={visitTarget.category}
          outings={outings}
          mediaAssets={serverMediaAssets}
          shared={!useLocalVisits}
          maxPhotoBytes={visitPhotoMaxBytes}
          onSave={async (draft, photos) => {
            savedVisitArea.current = await onRecordVisit(visitTarget.destination, draft, photos);
          }}
          onClose={() => {
            setVisitTarget(null);
            if (savedVisitArea.current) openVisitArea(savedVisitArea.current);
            savedVisitArea.current = undefined;
          }}
        />
      ) : null}
    </section>
  );
}

function SheetBoard({
  memories,
  v2Memories,
  v2Members,
  onSelectMemory,
  onSelectV2Memory,
  onFocusSourceRecord
}: {
  memories: MemoryCard[];
  v2Memories: V2MemoryCard[];
  v2Members: V2Member[];
  onSelectMemory: (memoryId: string) => void;
  onSelectV2Memory: (memoryId: string) => void;
  onFocusSourceRecord: (memory: MemoryCard) => void;
}) {
  const [query, setQuery] = useState("");
  const [sheetFilter, setSheetFilter] = useState<SheetId | "all">("all");
  const v2MemberNames = new Map(v2Members.map((member) => [member.id, member.displayName]));
  const normalizedQuery = query.trim().toLowerCase();
  const matchesQuery = (parts: string[]) => {
    if (!normalizedQuery) return true;
    return parts.some((part) => part.toLowerCase().includes(normalizedQuery));
  };
  const visibleLocalMemories = memories.filter((memory) => {
    if (sheetFilter !== "all" && memory.sheetId !== sheetFilter) return false;
    return matchesQuery([memory.title, memory.content, memory.tags.join(" "), memory.sheetId ? sheetLabels[memory.sheetId] : ""]);
  });
  const visibleV2Memories = v2Memories.filter((memory) => {
    if (sheetFilter !== "all" && memory.sheetId !== sheetFilter) return false;
    return matchesQuery([
      memory.title,
      memory.content,
      memory.tags.join(" "),
      memory.sheetId ? sheetLabels[memory.sheetId] : "",
      v2MemberNames.get(memory.ownerId) ?? "",
      memory.visibility === "private" ? "私密" : "共享"
    ]);
  });
  const hasAnyResult = visibleLocalMemories.length || visibleV2Memories.length;

  return (
    <section className="sheet-board" aria-label="关系 Sheet">
      <div className="section-heading">
        <Layers size={18} />
        <h2>记录整理</h2>
      </div>

      <div className="sheet-filter-bar" aria-label="整理页轻量筛选">
        <label className="sheet-search">
          <Search size={16} />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜索标题、内容、标签"
            aria-label="搜索整理页"
          />
        </label>
        <SheetCategoryPicker
          mode="filter"
          value={sheetFilter}
          onChange={setSheetFilter}
          label="整理页归类筛选"
        />
      </div>

      {hasAnyResult ? null : (
        <p className="sheet-filter-empty" role="status">
          没有找到匹配的记忆。换个词或放宽筛选看看。
        </p>
      )}

      <div className="sheet-grid">
        {sheetIds.map((sheetId) => {
          const sheetMemories = visibleLocalMemories.filter((memory) => memory.sheetId === sheetId);
          const sheetV2Memories = visibleV2Memories.filter((memory) => memory.sheetId === sheetId);
          const hasAnyMemory = sheetMemories.length || sheetV2Memories.length;
          return (
            <article className="sheet-panel" key={sheetId}>
              <div className="sheet-panel-head">
                <h3>{sheetLabels[sheetId]}</h3>
                <small>{sheetDescriptions[sheetId]}</small>
              </div>
              {hasAnyMemory ? (
                <div className="sheet-memory-list">
                  {sheetMemories.map((memory) => (
                    <button
                      type="button"
                      key={memory.id}
                      onClick={() => {
                        onSelectMemory(memory.id);
                        onFocusSourceRecord(memory);
                      }}
                    >
                      <strong>{memory.title}</strong>
                      <span>{memory.content}</span>
                    </button>
                  ))}
                  {sheetV2Memories.map((memory) => (
                    <button
                      className="v2-sheet-memory"
                      type="button"
                      key={memory.id}
                      onClick={() => onSelectV2Memory(memory.id)}
                    >
                      <strong>{memory.title}</strong>
                      <span>{memory.content}</span>
                      <small>
                        {memory.visibility === "private" ? "私密卡片" : "共享卡片"} ·{" "}
                        {v2MemberNames.get(memory.ownerId) ?? "成员"} 保存
                      </small>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="empty-sheet">还没有归入这里的记忆。</p>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
