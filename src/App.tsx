import { rateVisit, visitRatings } from "../shared/footprintVisit";
import { flyToRecords } from "./ui/flight";
import { IdeasRail, type IdeasTool } from "./features/ideas/IdeasRail";
import { FilterRow } from "./ui/Collection";
import { captureExpandOrigin, type SharedExpandOrigin } from "./ui/sharedExpand";
import {feedback} from "./ui/feedback";
import {prepareSand} from "./ui/effects";
import { ArchiveWheels } from "./features/records/ArchiveWheels";
import { localDateKey } from "./services/calendar";
import { useRecordArchive } from "./services/useRecordArchive";
import { recordPageSize } from "../shared/recordBrowsing";
import { useCommentUnread } from "./services/useCommentUnread";
import { useDailyInspirations } from "./services/useDailyInspirations";
import { saveSchedule,takePlan } from "./services/partnerSpaceClient";
import { useSpaceSignals } from "./services/useSpaceSignals";
import { usePresence } from "./services/usePresence";
import { useReminderActions } from "./features/records/useReminderActions";
import { useSpaceSync } from "./services/useSpaceSync";
import { Suspense, lazy, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { GlassActivePill, useGlidingPill } from "./ui/GlassPillBar";
import { resolveFootprintMapCenter, type FootprintMapCenter } from "./services/footprintMapProvider";
import {
  actorLabels,
  filterVisibleTags,
  proposalLabels,
  statusLabels,
  type ApiHealth,
  type V2ContentStatus,
  type V3ServerInspirationNotice,
} from "./features/shared/presentation";
import {
  type Actor,
  type CandidateMemory,
  type Draft,
  type FootprintArea,
  type PrivatePlace,
  type GameProposal,
  type MemoryCard,
  type MemoryVisibility,
  type ProposalKind,
  type ProposalStatus,
  type RecordComment,
  type SharedRecord,
  type SheetId,
  type SpaceData,
  type TodayInspiration,
} from "./domain";
import {
  acceptInvitation,
  acceptV3TodayInspiration,
  breakdownV2Proposal,
  clearInspirationLocation,
  createInvitation,
  createPartnerSpace,
  createV2Account,
  createV2MemoryCard,
  createV2Reminder,
  deleteV2Draft,
  deleteV2MediaAsset,
  deleteV2PrivateMemoryCard,
  deleteV3FootprintVisit,
  dismissV2SharedCardNotice,
  dismissV3TodayInspiration,
  generateLocalTodayInspirations,
  generateV3FootprintAreaInspiration,
  generateV3TodayInspirations,
  getPartnerSpace,
  getSpaceContent,
  getV2Session,
  getV2WeeklySummary,
  postRecordComment,
  publishV2Draft,
  saveV3FootprintAreaAsMemory,
  saveV3TodayInspirationAsMemory,
  shareV3PrivateFootprintArea,
  type ProposalStageDraft,
  type V2Draft,
  type V2GameProposal,
  type V2Member,
  type V2MemoryCard,
  type V2MemoryVisibility,
  type V2PartnerSpace,
  type V2ProposalKind,
  type V2SharedRecord,
  type V2SpaceContent,
  type V2SummaryCadence,
  type V2WeeklySummary,
  type V3FootprintArea,
  type V3TodayInspiration,
  updateMemberSettings,
  updateV2Draft,
  updateV2ProposalStatus,
  updateV2SharedMemoryDeleteRequest,
  updateV2SummaryPreference,
  updateV3FootprintAreaCover,
  updateV3SharedFootprintAreaDeleteRequest,
  uploadV2MediaAsset,
  uploadSpacePhoto,
} from "./services/partnerSpaceClient";
import {
  breakdownProposalWithAi,
  organizeMemory,
} from "./services/aiClient";
import {
  createDraft,
  createFootprintArea,
  createManualMemoryCard,
  createMemoryCard,
  createMemoryCardFromInspiration,
  createProposal,
  createTodayInspiration,
  loadSpaceData,
  publishDraft,
  saveLocalFootprintFavorite,
  saveSpaceData,
} from "./services/localRepository";
import {
  proposalStepLimits,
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
import type { PartnerSpaceStatus } from "./components/PartnerSpaceSettings";
import { SettingsView } from "./features/settings/SettingsView";
import { generateWeeklySummary } from "./services/weeklySummary";
import { preparePhotoFile } from "./services/photoUpload";
import { deletePublished } from "./services/partnerSpaceClient";
import { useSpaceComposer } from "./services/useSpaceComposer";
import { useOnboardingExamples } from "./services/useOnboardingExamples";
import { useFootprintSharing } from "./services/useFootprintSharing";
import { prepareAvatarUpload } from "./services/avatarUpload";
import { buildRecordFeed } from "./features/records/recordFeedModel";
import { FeedSection, RecordDetailView } from "./features/records/RecordFeed";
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
import { type ServerFootprintDeleteAction } from "./components/footprint/AreaCard";
import { assembleInspirationBatch, buildTodayInspirationSeeds } from "../shared/todayInspirationRules";
import {
  Bot,
  Check,
  ClipboardList,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import { NavTabIcon } from "./ui/NavTabIcon";
import { SheetCategoryPicker } from "./components/SheetCategoryPicker";
import { ProposalSection, type MainProposalDetail } from "./features/ideas/ProposalSection";
import { buildStagesFromPlanChecklist, pickNextQuestGuide, toStageDrafts, toggleProposalStep } from "./features/ideas/proposalStages";
import { questFlight } from "./features/ideas/questFlight";
import { IdeaComposer } from "./features/ideas/IdeaComposer";
import { AppModal } from "./components/AppModal";
import { confirmAction } from "./components/confirmDialog";
import { MapServiceProvider } from "./components/MapService";
import { MediaSessionContext, useMediaSession } from "./services/mediaAssetUrl";
import { HomeV2ReminderPanel, QuestGuideBanner, summaryPreferenceLabel, SummaryPreferenceControls, WeeklyReview } from "./features/records/WeeklyReview";
import { DraftBox } from "./features/ideas/DraftBox";
import { ServerInspirationPreview, TodayInspirationPanel } from "./features/ideas/InspirationPanel";
import { SheetBoard } from "./features/memories/SheetBoard";
import { useOutbox, cachedSession } from "./services/useOutbox";
import { localStages } from "./services/outboxProjection";
import { type JournalWrite } from "./features/memories/journalWrite";

const loadMemorySection = () => import("./features/memories/MemorySection");
const loadSuggestionInbox = () => import("./features/memories/SuggestionInbox");
const loadFootprintView = () => import("./features/footprints/FootprintView");
const loadProposalDetailModal = () => import("./features/ideas/ProposalDetailModal");

const MemorySection = lazy(() => loadMemorySection().then((m) => ({ default: m.MemorySection })));
const SuggestionInbox = lazy(() => loadSuggestionInbox().then((m) => ({ default: m.SuggestionInbox })));
const FootprintView = lazy(() => loadFootprintView().then((m) => ({ default: m.FootprintView })));
const ProposalDetailModal = lazy(() => loadProposalDetailModal().then((m) => ({ default: m.ProposalDetailModal })));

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

function prepareDetailRemoval() {
  const target = document.activeElement?.closest(".app-modal,article") ?? document.querySelector(".journal-modal, .footprint-dialog");
  return prepareSand(target ?? null, "sand", "danger");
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
  const [archiveQuery, setArchiveQuery] = useState<string | null>(null);
  const [ideasMode, setIdeasMode] = useState<IdeasMode>("feed");
  const [tool, setTool] = useState<IdeasTool>(null);
  const [composerActor, setComposerActor] = useState<Actor>("me");
  const [activeDraft, setActiveDraft] = useState<Draft | null>(null);
  const [attachments, setAttachments] = useState<File[]>([]);
  const [draftContent, setDraftContent] = useState("");
  const [candidates, setCandidates] = useState<CandidateMemory[]>([]);
  const [selectedCandidateIds, setSelectedCandidateIds] = useState<Set<string>>(new Set());
  const [confirmedCandidateIds, setConfirmedCandidateIds] = useState<Set<string>>(new Set());
  const [publishMemoryIds, setPublishMemoryIds] = useState<Set<string>>(new Set());
  const [isOrganizing, setIsOrganizing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [organizeStatus, setOrganizeStatus] = useState<string>("");
  const [selectedMemoryId, setSelectedMemoryId] = useState<string | null>(null);
  const [journalFootprintId, setJournalFootprintId] = useState<string | null>(null);
  const [selectedV2MemoryId, setSelectedV2MemoryId] = useState<string | null>(null);
  const [memoryFormOpen, setMemoryFormOpen] = useState(false);
  const [memoryFormVisibility, setMemoryFormVisibility] = useState<MemoryVisibility>("private");
  const [memoryFormTitle, setMemoryFormTitle] = useState("");
  const [memoryFormContent, setMemoryFormContent] = useState("");
  const [memoryFormSheetId, setMemoryFormSheetId] = useState<SheetId | "">("");
  const [memoryFormInspirationId, setMemoryFormInspirationId] = useState<string | null>(null);
  const [todayInspirationStatus, setTodayInspirationStatus] = useState("");
  const [footprintMapCenter, setFootprintMapCenter] = useState<FootprintMapCenter>(configuredFootprintMapCenter);
  const [selfFootprintCatVariant, setSelfFootprintCatVariant] = useState<FootprintCatVariant>("calico");

  const [highlightRecordId, setHighlightRecordId] = useState<string | null>(null);
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null);
  const [recordCommentDraft, setRecordCommentDraft] = useState("");
  const [summaryGeneratedAt, setSummaryGeneratedAt] = useState(() => Date.now());
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [summaryNotice, setSummaryNotice] = useState("");
  useEffect(() => {
    if (!summaryNotice) return;
    const timer = window.setTimeout(() => setSummaryNotice(""), 3000);
    return () => window.clearTimeout(timer);
  }, [summaryNotice]);
  const [proposalFormOpen, setProposalFormOpen] = useState(false);
  const [proposalKind, setProposalKind] = useState<ProposalKind>("side");
  const [proposalTitle, setProposalTitle] = useState("");
  const [proposalNote, setProposalNote] = useState("");
  const [proposalInspirationId, setProposalInspirationId] = useState<string | null>(null);
  const [proposalSourceMemoryId, setProposalSourceMemoryId] = useState<string | null>(null);
  const [proposalChecklist, setProposalChecklist] = useState("");
  const proposalInitialStages = buildStagesFromPlanChecklist(proposalChecklist);
  const checklistInvalid = proposalInitialStages?.some(({ steps }) =>
    steps.length > proposalStepLimits.count || steps.some(({ title }) => title.length > proposalStepLimits.title)
  );
  const [selectedProposalDetail, setSelectedProposalDetailState] = useState<MainProposalDetail | null>(null);
  const proposalExpandOriginRef = useRef<SharedExpandOrigin | undefined>(undefined);
  function setSelectedProposalDetail(
    next: MainProposalDetail | null | ((current: MainProposalDetail | null) => MainProposalDetail | null)
  ) {
    if (next !== null && typeof document !== "undefined") {
      const activeEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      const cardEl = activeEl?.closest<HTMLElement>(".proposal-card, .quest-guide-card, button") ?? activeEl;
      proposalExpandOriginRef.current = captureExpandOrigin(cardEl);
    } else if (next === null) {
      proposalExpandOriginRef.current = undefined;
    }
    setSelectedProposalDetailState(next);
  }
  const [apiHealth, setApiHealth] = useState<ApiHealth | null>(null);
  const [v2Space, setV2Space] = useState<V2PartnerSpace | null>(null);
  const [v2CurrentMember, setV2CurrentMember] = useState<V2Member | null>(null);
  const [v2InviteCode, setV2InviteCode] = useState("");
  const [v2Status, setV2Status] = useState<PartnerSpaceStatus>("idle");
  const [v2Error, setV2Error] = useState<string | null>(null);
  const [serverContent, setV2Content] = useState<V2SpaceContent | null>(null);
  const [v2ActiveSessionToken, setV2ActiveSessionToken] = useState<string>();
  const v2SessionTokenRef = useRef<string | undefined>(undefined);
  const outbox = useOutbox(v2Space, v2CurrentMember, v2ActiveSessionToken, serverContent, setV2Content);
  const v2Content = outbox.visible;
  const phoneContentRef = useRef<HTMLDivElement>(null);
  const recordFeedScroll = useRef<{ view: ViewMode; top: number } | undefined>(undefined);
  const [visibleRecordCount, setVisibleRecordCount] = useState(recordPageSize);
  const [archiveMonth, setArchiveMonth] = useState("");
  const [v2ContentStatus, setV2ContentStatus] = useState<V2ContentStatus>("idle");
  const [spaceReadFailed, setSpaceReadFailed] = useState(false);
  const [v2ContentError, setV2ContentError] = useState<string | null>(null);
  const [v3ServerInspirationNotice, setV3ServerInspirationNotice] =
    useState<V3ServerInspirationNotice>(defaultV3ServerInspirationNotice);
  const [editingV2DraftId, setEditingV2DraftId] = useState<string | null>(null);
  const [editingV2DraftContent, setEditingV2DraftContent] = useState("");
  const [previewV2DraftId, setPreviewV2DraftId] = useState<string | null>(null);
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
    writeStoredV2Session({ spaceId: v2Space.id, token: v2ActiveSessionToken, inviteCode: v2CurrentMember.role === "owner" ? v2InviteCode || undefined : undefined });
  }, [v2Space, v2CurrentMember, v2ActiveSessionToken, v2InviteCode]);

  useEffect(() => {
    if (!selectedV2MemoryId) return;
    const memoryStillVisible = (v2Content?.memories ?? []).some((memory) => memory.id === selectedV2MemoryId);
    if (memoryStillVisible) return;
    setSelectedV2MemoryId(null);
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
  const planRevision = useMemo(
    () =>
      JSON.stringify([
        v2Content?.schedule,
        v2Content?.memories.filter((m) => m.sheetId === "plans").map((m) => m.updatedAt),
        v2Content?.proposals
      ]),
    [v2Content?.schedule, v2Content?.memories, v2Content?.proposals]
  );
  useDailyInspirations(
    activeSpaceId,
    v2ActiveMember?.id,
    v2ActiveSessionToken,
    !!v2Content &&
      v2Content.schedule?.automatic !== false &&
      (Boolean(v2Content.schedule) ||
        v2Content.memories.some((m) => m.sheetId === "plans") ||
        v2Content.proposals.some((p) => p.stages?.length)),
    planRevision,
    refreshV2Content
  );

  const { unread, total, acknowledge } = useCommentUnread(activeSpaceId, v2ActiveMember?.id, v2ActiveSessionToken, v2Content, setV2Content);
  const beforeUnread = useRef(0);
  const [unreadOnly, setUnreadOnly] = useState(false);
  useEffect(() => { setUnreadOnly(false); }, [activeSpaceId, viewMode]);
  const reminderActions = useReminderActions(activeSpaceId, v2ActiveMember?.id, outbox);
  const syncReady = !outbox.busy && v2Status === "idle" && v2ContentStatus === "idle" && ideasMode === "feed";
  const readingFeed = viewMode === "records" || viewMode === "drafts";
  const signals = useSpaceSignals(activeSpaceId, emailUserId);
  useSpaceSync(
    !syncReady ? null : spaceReadFailed ? "recover" : v2Content ? readingFeed ? viewMode : "background" : null,
    activeSpaceId, v2ActiveSessionToken, setV2Content, v2Content?.records, setSpaceReadFailed, signals
  );
  usePresence(
    viewMode === "footprints" && v2Status === "idle" ? activeSpaceId : undefined,
    v2ActiveSessionToken, signals.connected, signals.presence + signals.content,
    ({ space, footprintLocations }) => {
      setV2Space(space);
      setV2CurrentMember(current => space.members.find(member => member.id === current?.id) ?? current);
      setV2Content(current => current ? { ...current, footprintLocations } : current);
    }
  );
  const v2PrivateDrafts = useMemo(() => v2Content?.drafts ?? [], [v2Content]);
  const v2VisiblePrivateMemories = useMemo(
    () => (v2Content?.memories ?? []).filter((memory) => memory.visibility === "private"),
    [v2Content]
  );
  const v2VisibleSharedMemories = useMemo(
    () => (v2Content?.memories ?? []).filter((memory) => memory.visibility === "shared"),
    [v2Content]
  );
  const v2SummaryPreference = v2Content?.summaryPreference ?? null;
  const [pendingProposal, setPendingProposal] = useState<string>();
  const [arrivedTask, setArrivedTask] = useState<{session: string | undefined; title:string}>();
  const syncingTitle = arrivedTask && arrivedTask.session === v2ActiveSessionToken ? arrivedTask.title : undefined;
  const [pendingInspiration, setPendingInspiration] = useState<string>();
  const v2Proposals = useMemo(() => (reminderActions.visible?.proposals ?? [])
    .filter(item => item.id !== pendingProposal), [reminderActions.visible?.proposals, pendingProposal]);
  const v2CandidateInspirations = useMemo(
    () => (v2Content?.todayInspirations ?? []).filter(item =>
      item.status === "candidate" && item.id !== pendingInspiration).slice(0, 5),
    [v2Content, pendingInspiration]
  );
  const v2Reminders = (reminderActions.visible?.reminders ?? []).filter(item =>
    !pendingProposal || item.sourceProposalId !== pendingProposal);
  const v2VisibleMediaAssets = useMemo(() => v2Content?.mediaAssets ?? [], [v2Content?.mediaAssets]);
  const mediaSession = useMediaSession(activeSpaceId, v2ActiveSessionToken, v2VisibleMediaAssets);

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

  const [deletingRecord, setDeletingRecord] = useState<string>();
  const diaryRecords = useMemo(() => v2ActiveMember ? v2Content?.records.filter(r=>r.id!==deletingRecord) ?? [] : spaceData.records,
    [v2ActiveMember, v2Content?.records, deletingRecord, spaceData.records]);
  const feed = useMemo(() => buildRecordFeed(diaryRecords, v2Members, v2VisibleMediaAssets, recordComments),
    [diaryRecords, v2Members, v2VisibleMediaAssets, recordComments]);
  const selectedRecordDetail = selectedRecordId ? feed.byKey.get(selectedRecordId) : undefined;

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
    if (v2SessionTokenRef.current !== token) {
      setV2Content(null);
      setSpaceReadFailed(false);
    }
    v2SessionTokenRef.current = token;
    setV2ActiveSessionToken(token);
  }

  async function handleCreateV2Space(displayName: string, spaceName: string) {
    if (!displayName.trim()) return false;
    setV2Status("creating");
    setV2Error(null);

    try {
      const { session } = await createV2Account(displayName.trim());
      const token = emailUserId ?? session.token;
      const response = await createPartnerSpace({
        spaceName: spaceName.trim() || undefined,
        sessionToken: token
      });
      setV2Space(response.space);
      setV2CurrentMember(response.currentMember);
      setActiveActor("me");
      setV2SessionToken(token);
      setV2Content(null);
      setV2WeeklySummary(null);
      setV2InviteCode("");
      await refreshV2Content(response.space.id, token);
      return true;
    } catch (caught) {
      setV2Error(caught instanceof Error ? caught.message : "创建真实双人空间失败。");
      return false;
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
      setV2InviteCode(invitation.code);
    } catch (caught) {
      setV2Error(caught instanceof Error ? caught.message : "生成邀请失败。");
    } finally {
      setV2Status("idle");
    }
  }

  async function handleAcceptV2Invitation(displayName: string, code: string) {
    if (v2CurrentMember || !code.trim() || !displayName.trim()) return false;
    setV2Status("accepting");
    setV2Error(null);

    try {
      const { session } = await createV2Account(displayName.trim());
      const token = emailUserId ?? session.token;
      const { space, member } = await acceptInvitation(code.trim(), token);
      setV2Space(space);
      setV2CurrentMember(member);
      setV2SessionToken(token);
      setActiveActor("partner");
      setV2InviteCode("");
      await refreshV2Content(space.id, token);
      return true;
    } catch (caught) {
      setV2Error(caught instanceof Error ? caught.message : "加入邀请失败。");
      return false;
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
        return false;
      }
      if (!space || !member) throw new Error("这个会话没有加入该伴侣空间。");

      setV2Space(space);
      setV2CurrentMember(member);
      setV2SessionToken(token);
      setActiveActor(member.role === "owner" ? "me" : "partner");
      if (emailUserId) setViewMode("records");
      setV2InviteCode(inviteCode ?? "");
      await refreshV2Content(space.id, token);
      return true;
    } catch (caught) {
      if (caught instanceof TypeError) {
        const cache = await cachedSession(token).catch(() => undefined);
        if (cache && (!spaceId || cache.space.id === spaceId)) {
          setV2Space(cache.space);
          setV2CurrentMember(cache.member);
          setV2SessionToken(token);
          setV2Content(cache.content);
          setActiveActor(cache.member.role === "owner" ? "me" : "partner");
          setSpaceReadFailed(true);
          if (emailUserId) setViewMode("records");
          return true;
        }
      }
      if (emailUserId) setViewMode("settings");
      setV2Error(caught instanceof Error ? `会话恢复失败：${caught.message}` : "会话恢复失败。");
      return false;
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
      if (!names || names.avatarMediaId !== undefined) await refreshV2Content();
      return true;
    } catch (caught) {
      setV2Error(caught instanceof Error ? caught.message : "更新空间失败。");
      return false;
    } finally {
      setV2Status("idle");
    }
  }

  async function handleUploadV2Avatar(file: File) {
    if (!v2Space || !v2CurrentMember) return false;
    setV2Error(null);
    let uploadedAssetId: string | undefined;
    try {
      const prepared = await prepareAvatarUpload(file);
      const asset = await uploadV2MediaAsset(
        v2Space.id,
        {
          kind: "image",
          filename: prepared.filename,
          mimeType: prepared.mimeType,
          dataBase64: prepared.dataBase64,
          title: `${v2CurrentMember.displayName}的头像`
        },
        v2ActiveSessionToken
      );
      uploadedAssetId = asset.id;
      const updated = await updateMemberSettings(v2Space.id, { avatarMediaId: asset.id }, v2ActiveSessionToken);
      uploadedAssetId = undefined;
      setV2Space(updated);
      setV2CurrentMember(updated.members.find(member => member.id === v2CurrentMember.id) ?? null);
      await refreshV2Content();
      return true;
    } catch (caught) {
      if (uploadedAssetId) {
        await deleteV2MediaAsset(v2Space.id, uploadedAssetId, v2ActiveSessionToken).catch(() => undefined);
      }
      setV2Error(caught instanceof Error ? caught.message : "上传头像失败。");
      return false;
    }
  }

  async function handleRemoveV2Avatar() {
    return handleRefreshV2Space({ avatarMediaId: null });
  }

  async function handleLeaveV2LocalSession() {
    if (emailAuth) {
      if (!await confirmAction("退出当前账号？下次可用邮箱和密码登录。")) return false;
      await sharing.stop();
      await outbox.forget();
      const { error } = await emailAuth.signOut({ scope: "local" });
      if (error) setV2Error("暂时无法退出，请稍后重试。");
      return !error;
    }
    if (!v2Space) return false;
    const confirmed = await confirmAction(
      "退出后只会清除这台设备上的登录状态，不会删除伴侣空间、共享记录、共享卡片或双方私密内容。请确认已经保存恢复码或个人备份。继续吗？"
    );
    if (!confirmed) return false;
    void sharing.stop();
    await outbox.forget();
    clearStoredV2Session();
    setV2Space(null);
    setV2CurrentMember(null);
    setV2SessionToken(undefined);
    setActiveActor("me");
    setV2Content(null);
    setV2ContentStatus("idle");
    setV2WeeklySummary(null);
    setV2InviteCode("");
    setV2Error(null);
    setV2ContentError(null);
    return true;
  }

  async function refreshV2Content(
    spaceId = v2Space?.id,
    sessionToken = v2ActiveSessionToken
  ) {
    if (!spaceId || !sessionToken || sessionToken !== v2SessionTokenRef.current) return;
    setV2ContentStatus("loading");
    setSpaceReadFailed(false);

    try {
      const content = await getSpaceContent(spaceId, sessionToken);
      if (sessionToken !== v2SessionTokenRef.current) return;
      setV2Content(content);
      setV2WeeklySummary(null);
    } catch {
      if (sessionToken === v2SessionTokenRef.current) setSpaceReadFailed(true);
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
        feedback("confirm","action");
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
    feedback("confirm","action");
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

  const [navIconPulse, setNavIconPulse] = useState<{ tab: ViewMode; nonce: number } | null>(null);

  function openView(nextViewMode: ViewMode) {
    if (phoneContentRef.current) phoneContentRef.current.scrollTop = 0;
    setVisibleRecordCount(recordPageSize);
    recordFeedScroll.current = undefined;
    setArchiveQuery(null);
    setTool(null);
    setViewMode(nextViewMode);
    setNavIconPulse((current) => ({ tab: nextViewMode, nonce: (current?.nonce ?? 0) + 1 }));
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

  async function regenerateHomeSummary() {
    setSummaryError(null);
    if (!v2Space || !v2ActiveMember) {
      setSummaryGeneratedAt(Date.now());

      return;
    }
    setSummaryNotice("");
    setV2SummaryStatus("generating");
    setV2ContentError(null);

    try {
      setV2WeeklySummary(await getV2WeeklySummary(v2Space.id, v2ActiveSessionToken));

    } catch (caught) {
      setSummaryError(caught instanceof Error ? caught.message : "生成本周摘要失败。");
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

  async function handleSaveJournal(data: JournalWrite, original?: V2MemoryCard) {
    if (!v2Space || !v2ActiveMember) throw new Error("请重新进入伴侣空间。");
    const { files, review, ...fields } = data;
    const now = new Date().toISOString();
    const reviews = { ...original?.reviews };
    if (review) reviews[v2ActiveMember.id] = review;
    if (review === null) delete reviews[v2ActiveMember.id];
    const card: V2MemoryCard = {
      id: crypto.randomUUID(), spaceId: v2Space.id, ownerId: v2ActiveMember.id, createdAt: now,
      tags: [], ...original, ...fields, reviews, updatedAt: now,
      mediaAssetIds: [...fields.mediaAssetIds, ...(files ?? []).map(() => crypto.randomUUID())]
    };
    await outbox.enqueue({ type: "memory", value: card, expected: original?.updatedAt, review,
      oldPoster: original?.journal?.posterId }, files);
    feedback("confirm", "action");
    return card;
  }

  async function handleToggleJournalPlan(card: V2MemoryCard) {
    const journal = { ...card.journal, done: !card.journal?.done };
    await outbox.enqueue({ type: "memory", expected: card.updatedAt, toggle: true,
      value: { ...card, journal, updatedAt: new Date().toISOString() } });
    feedback(journal.done ? "achievement" : "selection", "task");
  }

  async function handlePublishV2Draft(draft: V2Draft, memoryCardIds: string[] = []) {
    if (!v2Space || !v2ActiveMember) return;
    const selectedPrivateMemories = (v2Content?.memories ?? []).filter(
      (memory) => memoryCardIds.includes(memory.id) && memory.visibility === "private"
    );

    if (
      selectedPrivateMemories.length &&
      !await confirmAction("发布后，勾选的私密卡片会变为共享卡片，TA 也可以看到。继续吗？")
    ) {
      return;
    }

    setV2ContentStatus("publishing");
    setV2ContentError(null);

    try {
      await publishV2Draft(v2Space.id, draft.id, memoryCardIds, v2ActiveSessionToken);
      feedback("success","action");
      clearComposerState();
      await refreshV2Content(v2Space.id, v2ActiveSessionToken);
      setIdeasMode("feed");
      setArchiveQuery(null);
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

  async function handleDiscardV2Draft(draft: V2Draft, row: Element | null) {
    if (!v2Space || !v2ActiveMember) return;
    const finish = prepareSand(row, "sand", "danger");
    if (!await confirmAction("这条私密草稿会被丢弃，不会通知 TA。继续吗？")) return;
    setV2ContentStatus("saving");
    setV2ContentError(null);

    try {
      await deleteV2Draft(v2Space.id, draft.id, v2ActiveSessionToken);
      finish();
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

  async function handleDeleteV2PrivateMemory(memory: V2MemoryCard) {
    const finish = prepareDetailRemoval();
    if (!v2Space || !v2ActiveMember) return;
    if (!await confirmAction("这张私密卡片会被删除，不会通知 TA。继续吗？")) return;
    setV2ContentStatus("saving");
    setV2ContentError(null);

    try {
      await deleteV2PrivateMemoryCard(v2Space.id, memory.id, v2ActiveSessionToken);
      finish();
      if (selectedV2MemoryId === memory.id) setSelectedV2MemoryId(null);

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
    const finish = prepareDetailRemoval();
    const confirmMessage =
      action === "request"
        ? "这会向 TA 发起共享卡片删除确认。TA 同意前，卡片仍会保留。继续吗？"
        : action === "withdraw"
          ? "撤回这次共享卡片删除请求？"
          : "同意后，这张共享卡片会从双方记忆中移除。继续吗？";
    if (!await confirmAction(confirmMessage)) return;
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
        finish();
        if (selectedV2MemoryId === memory.id) setSelectedV2MemoryId(null);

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

  async function handleUpdateV2ProposalStatus(proposalId: string, status: V2ProposalTerminalStatus) {
    if (!v2Space || !v2ActiveMember) return false;
    setV2ContentStatus("proposal");
    setV2ContentError(null);

    try {
      const saved = await updateV2ProposalStatus(v2Space.id, proposalId, status, v2ActiveSessionToken);
      if (v2ActiveSessionToken !== v2SessionTokenRef.current) return false;
      setV2Content(c => c && ({ ...c, proposals: c.proposals.map(p => p.id === saved.id ? saved : p),
        reminders: c.reminders.filter(r => r.sourceProposalId !== proposalId) }));
      return true;
    } catch (caught) {
      if (v2ActiveSessionToken === v2SessionTokenRef.current)
        setV2ContentError(caught instanceof Error ? caught.message : "暂时无法更新提案。");
      return false;
    } finally {
      setV2ContentStatus("idle");
    }
  }

  async function handleUpdateV2ProposalStages(proposalId: string, stages: ProposalStageDraft[]) {
    if (!v2Space || !v2ActiveMember) return false;
    setV2ContentStatus("proposal");
    setV2ContentError(null);

    try {
      const proposal = v2Content?.proposals.find(item => item.id === proposalId);
      if (!proposal) return false;
      await outbox.enqueue({ type: "proposal", expectedStages: toStageDrafts(proposal.stages ?? []),
        value: { ...proposal, stages: localStages(stages) } });
      return true;
    } catch (caught) {
      setV2ContentError(caught instanceof Error ? caught.message : "保存阶段步骤失败。");
      return false;
    } finally {
      setV2ContentStatus("idle");
    }
  }

  async function handleAddQuestStepReminder(
    proposal: V2GameProposal,
    stageTitle: string,
    stepId: string,
    stepTitle: string
  ) {
    if (!v2Space || !v2ActiveMember) return false;
    setV2ContentStatus("saving");
    setV2ContentError(null);

    try {
      await createV2Reminder(
        v2Space.id,
        {
          title: stepTitle,
          note: `${proposalLabels[proposal.kind as ProposalKind]}「${proposal.title}」· ${stageTitle}`,
          remindAt: localDateKey(new Date()),
          sourceProposalId: proposal.id,
          sourceStepId: stepId
        },
        v2ActiveSessionToken
      );
      await refreshV2Content(v2Space.id, v2ActiveSessionToken);
      return true;
    } catch (caught) {
      setV2ContentError(caught instanceof Error ? caught.message : "加入安静提醒失败。");
      return false;
    } finally {
      setV2ContentStatus("idle");
    }
  }

  async function handleArchiveV2ProposalAsMemory(proposal: V2GameProposal) {
    if (!v2Space || !v2ActiveMember) return false;
    setV2ContentStatus("saving");
    setV2ContentError(null);
    const stageLines = (proposal.stages ?? [])
      .map((stage) => {
        const items = stage.steps.map((step) => `${step.done ? "✓" : "○"} ${step.title}`).join("；");
        return items ? `${stage.title}：${items}` : stage.title;
      })
      .filter(Boolean);
    const content = [proposal.note, stageLines.length ? `阶段回顾：\n${stageLines.join("\n")}` : ""]
      .filter(Boolean)
      .join("\n\n");

    try {
      await createV2MemoryCard(
        v2Space.id,
        {
          visibility: "shared",
          title: proposal.title,
          content: content.slice(0, 1200),
          tags: [proposalLabels[proposal.kind as ProposalKind], "已完成副本"],
          sheetId: "plans",
          journal: { done: true }
        },
        v2ActiveSessionToken
      );
      await refreshV2Content(v2Space.id, v2ActiveSessionToken);
      return true;
    } catch (caught) {
      setV2ContentError(caught instanceof Error ? caught.message : "沉淀为共享记忆失败。");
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
      await outbox.enqueue({ type: "proposal", value: {
        id: crypto.randomUUID(), spaceId: v2Space.id, createdBy: v2ActiveMember.id,
        createdAt: new Date().toISOString(), status: "active", kind: proposalKind as V2ProposalKind,
        title: proposalTitle.trim(), note: proposalNote.trim(), sourceMemoryId: proposalSourceMemoryId || undefined,
        stages: proposalInitialStages?.length ? localStages(proposalInitialStages) : undefined
      } });
      feedback("success","action");
      closeProposalCreationDialog();
    } catch (caught) {
      setV2ContentError(caught instanceof Error ? caught.message : "发布任务失败。");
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

    const flight = new AbortController();
    try {
      const acceptOptions = buildAcceptV3TodayInspirationOptions(inspiration, draft);
      const arrival = questFlight(inspiration.id, flight.signal).then(() => {
        if (!flight.signal.aborted && v2ActiveSessionToken === v2SessionTokenRef.current) setArrivedTask({session:v2ActiveSessionToken,title:acceptOptions.title});
      });
      setPendingInspiration(inspiration.id);
      const result = await acceptV3TodayInspiration(
        v2Space.id,
        inspiration.id,
        acceptOptions,
        v2ActiveSessionToken
      );
      await arrival;
      if (v2ActiveSessionToken !== v2SessionTokenRef.current) return;
      setV2Content(current => current && ({
        ...current,
        todayInspirations: current.todayInspirations.map(item => item.id === inspiration.id ? result.inspiration : item),
        proposals: [result.proposal, ...current.proposals.filter(item => item.id !== result.proposal.id)],
        footprintAreas: result.footprintArea
          ? [result.footprintArea, ...current.footprintAreas.filter(item => item.id !== result.footprintArea?.id)]
          : current.footprintAreas
      }));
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
      flight.abort();
      if (v2ActiveSessionToken === v2SessionTokenRef.current)
        setV2ContentError(caught instanceof Error ? caught.message : "接下今日灵感失败。");
    } finally {
      setArrivedTask(undefined);
      setPendingInspiration(undefined);
      setV2ContentStatus("idle");
    }
  }

  async function handleDismissV3TodayInspirationCandidate(inspirationId: string, element:HTMLElement) {
    if (!v2Space || !v2ActiveMember) return;
    setV2ContentStatus("inspiration");
    setV2ContentError(null);

    try {
      prepareSand(element.closest("article"))();
      setPendingInspiration(inspirationId);
      await dismissV3TodayInspiration(v2Space.id, inspirationId, v2ActiveSessionToken);
      if (v2ActiveSessionToken !== v2SessionTokenRef.current) return;
      setV2Content(current => current && ({ ...current,
        todayInspirations: current.todayInspirations.filter(item => item.id !== inspirationId)
      }));
    } catch (caught) {
      if (v2ActiveSessionToken === v2SessionTokenRef.current)
        setV2ContentError(caught instanceof Error ? caught.message : "划掉今日灵感失败。");
    } finally {
      setPendingInspiration(undefined);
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
      !await confirmAction("存为共享记忆后，TA 也可以看到标题、内容和归类。继续吗？")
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
      await outbox.enqueue({ type: "area", action: "light", value: { ...area, source: "manual" } });
      feedback("achievement","task");
      setSummaryNotice(`已把「${area.name}」点亮为共同足迹区域，同步后将生成共享回看记录。`);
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
      !await confirmAction("存入共享记忆后，TA 也可以看到区域名称、备注和归类。继续吗？")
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
      setTool("inspiration");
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



  async function handleRecordFootprintVisit(
    destination: V3FootprintVisitDestination, draft: FootprintVisitDraft, photos: File[]
  ): Promise<string | undefined> {
    if (v2Space && v2ActiveMember) {
      const now = new Date().toISOString();
      let area = v2Content?.footprintAreas.find(a => a.visibility === "shared" &&
        ("areaId" in destination ? a.id === destination.areaId : a.placeId === destination.place.placeId));
      if (!area && "place" in destination) {
        const existingPrivate = v2Content?.footprintAreas.find(a =>
          a.visibility === "private" &&
          a.creatorId === v2ActiveMember.id &&
          a.placeId === destination.place.placeId &&
          (!a.note.trim() || a.note.trim() === "通过地图地点选择添加的足迹纪念。") &&
          !a.visitNotes?.length &&
          !a.relatedMemoryCardId &&
          !a.relatedRecordId &&
          !a.relatedProposalId
        );
        area = existingPrivate
          ? { ...existingPrivate, visibility: "shared", note: "", updatedAt: now }
          : { ...destination.place, id: crypto.randomUUID(), spaceId: v2Space.id, creatorId: v2ActiveMember.id,
              visibility: "shared", source: "manual", radiusMeters: 120, note: "", createdAt: now, updatedAt: now };
      }
      if (!area) throw new Error("请先选择共享地点。");
      const { id, content, ...fields } = draft;
      await outbox.enqueue({ type: "visit", destination: "place" in destination ? { ...destination, clientId: area.id } : destination,
        area: { ...area, source: area.source === "proposal" ? "manual" : area.source },
        value: { id, content, spaceId: v2Space.id, authorId: v2ActiveMember.id, createdAt: now,
          mediaAssetIds: photos.map(() => crypto.randomUUID()), memoryCardIds: [],
          visit: { ...fields, footprintAreaId: area.id, placeName: area.name } }
      }, photos);
      feedback("confirm", "action");
      return area.id;
    }

    const recorded = spaceData.records.find((record) => record.id === draft.id);
    if (recorded) return recorded.visit?.footprintAreaId;
    let area = "areaId" in destination
      ? spaceData.footprintAreas.find((item) => item.id === destination.areaId && item.visibility === "shared")
      : spaceData.footprintAreas.find((item) => item.visibility === "shared" && item.placeId === destination.place.placeId);
    if (!area && "place" in destination) {
      const existingPrivate = spaceData.footprintAreas.find((item) =>
        item.visibility === "private" &&
        item.createdBy === activeActor &&
        item.placeId === destination.place.placeId &&
        (!item.note.trim() || item.note.trim() === "通过地图地点选择添加的足迹纪念。") &&
        !item.visitNotes?.length &&
        !item.relatedMemoryId &&
        !item.relatedRecordId &&
        !item.relatedProposalId
      );
      area = existingPrivate
        ? { ...existingPrivate, visibility: "shared", note: "" }
        : createFootprintArea({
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
    feedback("success","action");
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
    { id, content, ...details }: FootprintVisitDraft, photos: File[], retainedPhotoIds: string[], expectedRevision: number
  ): Promise<void> {
    if (v2Space && v2ActiveSessionToken) {
      const record = v2Content?.records.find(item => item.id === id);
      if (!record?.visit || !v2ActiveMember) throw new Error("找不到这次到访。");
      await outbox.enqueue({ type: "visit", expectedRevision, editorId: v2ActiveMember.id, value: {
        ...record, content, mediaAssetIds: [...retainedPhotoIds, ...photos.map(() => crypto.randomUUID())],
        visit: { ...details, ...rateVisit(visitRatings(record.visit, record.authorId), v2ActiveMember.id, details.rating), revision: expectedRevision + 1, footprintAreaId: record.visit.footprintAreaId,
          placeName: record.visit.placeName }
      } }, photos);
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

  async function handleSaveFootprintPlace(place: PrivatePlace, visibility: "shared" | "private") {
    const { center } = place;
    const note = visibility === "shared" ? "一起点亮的共同足迹。" : "通过地图地点选择添加的足迹纪念。";

    if (v2Space && v2ActiveMember) {
      if (!center) throw new Error("请先在地图上选择地点。");
      setV2ContentStatus("footprint");
      setV2ContentError(null);
      try {
        const now = new Date().toISOString();
        await outbox.enqueue({ type: "area", action: "add", value: {
            id: crypto.randomUUID(), spaceId: v2Space.id, creatorId: v2ActiveMember.id,
            createdAt: now, updatedAt: now, visibility,
            name: place.name,
            placeId: place.placeId,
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
        } });
        setSummaryNotice(
          visibility === "shared"
            ? `已点亮共同足迹「${place.name}」。`
            : `已把「${place.name}」添加到你的私密足迹纪念。`
        );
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
      visibility,
      createdBy: activeActor,
      source: "manual",
      center,
      placeId: place.placeId,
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
    setSummaryNotice(
      visibility === "shared"
        ? `已点亮共同足迹「${place.name}」。`
        : `已把「${place.name}」添加到你的私密足迹纪念。`
    );
  }

  function handleSavePrivatePlace(place: PrivatePlace) {
    return handleSaveFootprintPlace(place, "private");
  }

  function handleLightSharedPlace(place: PrivatePlace) {
    return handleSaveFootprintPlace(place, "shared");
  }

  async function handleUpdateFootprintFavorite(
    place: FootprintFavoritePlace, action: FootprintWishlistPriority | "remove" | "togglePrivate"
  ) {
    const isWishlist = action !== "togglePrivate";
    const wishlistPriority = action === "want" || action === "must" ? action : undefined;
    const matchesPlace = (favorite: FootprintFavoritePlace) =>
      favorite.placeId === place.placeId && Boolean(favorite.wishlistPriority) === isWishlist;

    if (v2Space && v2ActiveMember) {
      const favorite = v2Content?.footprintFavorites.find(matchesPlace);
      const remove = action === "remove" || (action === "togglePrivate" && !!favorite);
      if (remove && !favorite) return;
      const now = new Date().toISOString();
      await outbox.enqueue({ type: "favorite", remove, value: {
        ...place, id: favorite?.id ?? crypto.randomUUID(), spaceId: v2Space.id, memberId: v2ActiveMember.id,
        createdAt: favorite?.createdAt ?? now, updatedAt: now,
        wishlistPriority: remove ? favorite?.wishlistPriority : wishlistPriority
      } });
      feedback(action === "must" ? "snap" : "confirm", "action");
      return;
    }

    feedback(action==="must"?"snap":"confirm","action");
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
      const area = v2Content?.footprintAreas.find(a => a.id === areaId);
      if (!area) throw new Error("地点已移除。");
      const visitNotes = (area.visitNotes ?? []).filter(note => note.memberId !== v2ActiveMember.id);
      if (content) visitNotes.push({ memberId: v2ActiveMember.id, content, updatedAt: new Date().toISOString() });
      await outbox.enqueue({ type: "area", action: "note", value: { ...area, visitNotes }, note: content });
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
    if (area.visibility === "shared" && !await confirmAction("这张地点实拍照片会对 TA 可见，继续吗？")) return;
    const maxBytes = apiHealth?.v2MediaUpload?.maxBytes ?? V2_MEDIA_UPLOAD_MAX_BYTES;
    if (file && file.size > maxBytes) throw new Error(`照片请控制在 ${formatBytes(maxBytes)} 以内。`);

    setV2ContentStatus("footprint");
    setV2ContentError(null);
    let uploadedAssetId: string | null = null;
    let coverWasUpdated = false;
    try {
      if (file) {
        const mediaAsset = await uploadSpacePhoto(v2Space.id, file, v2ActiveSessionToken, `${area.name}实拍照片`);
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
    if (!await confirmAction("转为共享足迹后，TA 也可以看到区域名称、时间和备注。继续吗？")) return;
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
    const finish = prepareDetailRemoval();
    if (!await confirmAction("删除私密足迹只会移除当前成员自己的私密标记。继续吗？")) return;
    setV2ContentStatus("footprint");
    setV2ContentError(null);

    try {
      await outbox.enqueue({ type: "area", action: "remove", value: area });
      finish();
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
    const finish = action === "approve" ? prepareDetailRemoval() : undefined;
    if (
      action === "request" &&
      !await confirmAction("共享足迹区域需要 TA 同意后才会删除。现在先发起删除确认吗？")
    ) {
      return;
    }
    if (
      action === "approve" &&
      !await confirmAction("同意后这个共享足迹区域会从双方视角移除。继续吗？")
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
      if (!result.footprintArea) finish?.();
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
    clearComposerState();
    setIdeasMode("compose");
    setSelectedRecordId(null);
    setRecordCommentDraft("");
    setComposerActor(activeActor);
  }

  function openDraft(draft: Draft) {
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

  function discardCurrentDraft(event: React.MouseEvent<HTMLButtonElement>) {
    const finish = prepareSand(event.currentTarget.closest(".app-modal") ?? event.currentTarget.parentElement, "sand", "danger");
    if (v2Space) {
      void spaceComposer.run(async () => {
        await spaceComposer.discard();
        finish();
        clearComposerState();
        await refreshV2Content();
      }, setV2ContentError);
      return;
    }
    const draftId = activeDraft?.id;
    finish();
    setSpaceData((current) => ({
      ...current,
      drafts: draftId ? current.drafts.filter((draft) => draft.id !== draftId) : current.drafts
    }));
    clearComposerState();
  }

  function clearComposerState() {
    spaceComposer.reset();
    setAttachments([]);
    setActiveDraft(null);
    setDraftContent("");
    setCandidates([]);
    setSelectedCandidateIds(new Set());
    setConfirmedCandidateIds(new Set());
    setPublishMemoryIds(new Set());
    setError(null);
    setOrganizeStatus("");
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

  async function addManualMemoryCard() {
    if (!memoryFormTitle.trim() || !memoryFormContent.trim()) return;
    if (
      memoryFormVisibility === "shared" &&
      !await confirmAction("保存为共享卡片后，TA 也可以看到。继续吗？")
    ) {
      return;
    }

    const sourceInspiration = memoryFormInspirationId
      ? spaceData.inspirations.find((inspiration) => inspiration.id === memoryFormInspirationId)
      : null;
    feedback("success","action");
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
      const generatedAt = new Date().toISOString();
      const next = batch.map((seed) => createTodayInspiration({ ...seed, owner: activeActor, generatedAt }));
      return {
        ...current,
        inspirations: [...next, ...current.inspirations.map((item) =>
          item.owner === activeActor && item.status === "candidate"
            ? { ...item, status: "dismissed" as const, updatedAt: new Date().toISOString() }
            : item)]
      };
    });
  }

  function startAcceptInspiration(inspiration: TodayInspiration, direct = false) {
    if (direct && !inspiration.place) return addProposal(inspiration);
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

  function dismissInspiration(inspirationId: string,element:HTMLElement) {
    prepareSand(element.closest("article"))();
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
    feedback("achievement","task");
    setSelectedFootprintAreaId(areaId);
  }

  async function shareFootprintArea(areaId: string) {
    const area = spaceData.footprintAreas.find((item) => item.id === areaId);
    if (!area || area.visibility === "shared") return;
    if (area.createdBy !== activeActor) return;
    if (!await confirmAction("转为共享足迹后，TA 也可以看到这个区域名称、时间和备注。继续吗？")) return;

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

  async function updateFootprintAreaDeleteRequest(areaId: string) {
    const area = spaceData.footprintAreas.find((item) => item.id === areaId);
    if (!area) return;
    const finish = prepareDetailRemoval();

    if (area.visibility === "shared") {
      if (!area.deleteRequestedBy) {
        if (!await confirmAction("要发起删除这个共享足迹区域吗？需要 TA 也同意后才会真正删除。")) return;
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
        if (!await confirmAction("要撤回这次共享足迹删除请求吗？撤回后，这个区域会继续保留。")) return;
        setSpaceData((current) => ({
          ...current,
          footprintAreas: current.footprintAreas.map((item) =>
            item.id === areaId ? { ...item, deleteRequestedBy: undefined, deleteRequestedAt: undefined } : item
          )
        }));
        return;
      }

      const requesterLabel = actorLabels[area.deleteRequestedBy];
      if (!await confirmAction(`${requesterLabel} 已发起删除这个共享足迹区域。你同意后，它会从足迹中移除。`)) {
        return;
      }
    } else if (!await confirmAction("确认删除这个私密足迹标记吗？这个动作不会通知 TA。")) {
      return;
    }

    finish();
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

  function dismissSharedCardNotice(memoryId: string) {
    setSpaceData((current) => ({
      ...current,
      memories: current.memories.map((memory) =>
        memory.id === memoryId ? { ...memory, sharedNoticeDismissed: true } : memory
      )
    }));
  }

  async function deleteMemoryCard(memoryId: string) {
    const finish = prepareDetailRemoval();
    const memory = spaceData.memories.find((item) => item.id === memoryId);
    if (!memory) return;

    if (memory.visibility === "shared") {
      if (!memory.deleteRequestedBy) {
        if (!await confirmAction("要发起删除这张共享卡片吗？需要 TA 也同意后才会真正删除。")) return;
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
        if (!await confirmAction("要撤回这次共享卡片删除请求吗？撤回后，这张卡片会继续保留。")) return;
        setSpaceData((current) => ({
          ...current,
          memories: current.memories.map((item) =>
            item.id === memoryId ? { ...item, deleteRequestedBy: undefined, deleteRequestedAt: undefined } : item
          )
        }));
        return;
      }

      const requesterLabel = actorLabels[memory.deleteRequestedBy];
      if (!await confirmAction(`${requesterLabel} 已发起删除这张共享卡片。你同意后，它会从共享记忆中移除。`)) {
        return;
      }
    } else if (!await confirmAction("确认删除这张私密卡片吗？删除后无法恢复。")) {
      return;
    }

    finish();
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

  function addProposal(quick?: TodayInspiration) {
    const chosenProposalTitle = quick?.title ?? proposalTitle;
    const chosenProposalKind = quick?.kindHint ?? proposalKind;
    const chosenProposalNote = quick ? quick.content + "\n\n出现原因：" + quick.reason : proposalNote;
    const chosenProposalInspirationId = quick?.id ?? proposalInspirationId;
    if (!chosenProposalTitle.trim()) return;
    const sourceInspiration = chosenProposalInspirationId
      ? spaceData.inspirations.find((inspiration) => inspiration.id === chosenProposalInspirationId)
      : null;
    const proposal = createProposal({
      kind: chosenProposalKind,
      title: chosenProposalTitle.trim(),
      note: chosenProposalNote.trim() || "先把这个想法放进这里，之后再慢慢补细节。",
      createdBy: activeActor,
      ...(!quick && proposalSourceMemoryId ? { sourceMemoryId: proposalSourceMemoryId } : {}),
      ...(!quick && proposalInitialStages?.length
        ? {
            stages: proposalInitialStages.map((stage) => ({
              id: stage.id || crypto.randomUUID(),
              title: stage.title,
              steps: stage.steps.map((step) => ({
                id: step.id || crypto.randomUUID(),
                title: step.title,
                done: Boolean(step.done)
              }))
            }))
          }
        : {})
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
      inspirations: chosenProposalInspirationId
        ? current.inspirations.map((inspiration) =>
            inspiration.id === chosenProposalInspirationId
              ? { ...inspiration, status: "accepted", updatedAt: new Date().toISOString() }
              : inspiration
          )
        : current.inspirations
    }));
    if (sourceInspiration) void questFlight(sourceInspiration.id);
    else feedback("success","action");
    closeProposalCreationDialog();
  }

  function updateLocalProposalStages(proposalId: string, stages: ProposalStageDraft[]) {
    const now = new Date().toISOString();
    setSpaceData((current) => ({
      ...current,
      proposals: current.proposals.map((item) => {
        if (item.id !== proposalId) return item;
        const prevSteps = new Map(
          (item.stages ?? []).flatMap((stage) => stage.steps.map((step) => [step.id, step] as const))
        );
        const normalized = stages.map((stage) => ({
          id: stage.id || crypto.randomUUID(),
          title: stage.title.trim(),
          steps: stage.steps.map((step) => {
            const id = step.id || crypto.randomUUID();
            const existing = prevSteps.get(id);
            if (!step.done) return { id, title: step.title.trim(), done: false };
            return {
              id,
              title: step.title.trim(),
              done: true,
              doneBy: existing?.done ? existing.doneBy ?? activeActor : activeActor,
              doneAt: existing?.done ? existing.doneAt ?? now : now
            };
          })
        }));
        return { ...item, stages: normalized.length ? normalized : undefined };
      })
    }));
  }

  function archiveLocalProposalAsMemory(proposal: GameProposal) {
    const stageLines = (proposal.stages ?? [])
      .map((stage) => {
        const items = stage.steps.map((step) => `${step.done ? "✓" : "○"} ${step.title}`).join("；");
        return items ? `${stage.title}：${items}` : stage.title;
      })
      .filter(Boolean);
    const content = [proposal.note, stageLines.length ? `阶段回顾：\n${stageLines.join("\n")}` : ""]
      .filter(Boolean)
      .join("\n\n");
    const card = createManualMemoryCard({
      title: proposal.title,
      content,
      sheetId: "plans",
      visibility: "shared",
      owner: activeActor
    });
    card.tags = [proposalLabels[proposal.kind], "已完成副本"];
    setSpaceData((current) => ({
      ...current,
      memories: [card, ...current.memories]
    }));
    return true;
  }

  async function startPublishPlanAsProposal(options: {
    id: string;
    title: string;
    content: string;
    visibility: "private" | "shared";
    stepsText?: string;
  }) {
    if (
      options.visibility === "private" &&
      !(await confirmAction(
        "这是一张私密计划卡片，发布为主线 / 支线 / DLC 后双方都能看到你确认的标题、说明和准备清单，可在下一步删改（原私密卡片仍保留在你的私密记忆中）。确定继续吗？"
      ))
    ) {
      return;
    }
    setProposalKind("main");
    setProposalTitle(options.title.slice(0, 80));
    setProposalNote(options.content.slice(0, 600));
    setProposalInspirationId(null);
    setProposalSourceMemoryId(options.id);
    setProposalChecklist(options.stepsText ?? "");
    setProposalFormOpen(true);
  }

  async function submitMainProposal() {
    if (checklistInvalid || !proposalTitle.trim()) return;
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

  async function handlePublish() {
    if (!draftContent.trim() && !attachments.length) return;
    const selectedMemoryIdList = Array.from(publishMemoryIds);
    if (v2Space) {
      void spaceComposer.run(async () => {
        if (!spaceComposer.draft && !selectedMemoryIdList.length && v2ActiveMember) {
          await outbox.enqueue({ type: "record", value: {
            id: crypto.randomUUID(), spaceId: v2Space.id, authorId: v2ActiveMember.id,
            sourceDraftId: crypto.randomUUID(), content: draftContent.trim(), createdAt: new Date().toISOString(),
            memoryCardIds: [], mediaAssetIds: attachments.map(() => crypto.randomUUID())
          } }, attachments);
          clearComposerState();
          setIdeasMode("feed");
          setArchiveQuery(null);
          feedback("confirm", "action");
          return;
        }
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
      !await confirmAction("发布后，勾选的私密卡片会变为共享卡片，TA 也可以看到。继续吗？")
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

    feedback("success","action");
    clearComposerState();
    setArchiveQuery(null);
    setIdeasMode("feed");
    setSelectedRecordId(null);
    setRecordCommentDraft("");
    setSummaryGeneratedAt(Date.now());
    if (firstLinkedMemoryId) {
      setSelectedMemoryId(firstLinkedMemoryId);
    }
  }

  const draftComposer = ideasMode === "compose" && (
    <IdeaComposer actor={currentDraftActorLabel} busy={spaceComposer.busy}
      back="返回想法"
      onBack={async () => {
        if (attachments.length && !await confirmAction("返回会移除未发布的附件，继续吗？")) return;
        setAttachments([]);
        void saveAndCloseDraft(true);
      }}
      content={draftContent} onChange={setDraftContent} onPublish={handlePublish}
      files={attachments} onRemove={index => setAttachments(items => items.filter((_, i) => i !== index))}
      onAdd={v2ActiveMember && !spaceComposer.draft ? selected => {
        const limit = apiHealth?.v2MediaUpload?.maxBytes ?? V2_MEDIA_UPLOAD_MAX_BYTES;
        void spaceComposer.run(async () => {
          if (selected.length + attachments.length > 8) throw new Error("每次最多添加 8 个附件。");
          const files = [...attachments];
          for (const file of selected) {
            if (!file.size || !/^(image|audio|video)\//.test(file.type)) throw new Error("请选择有效的图片、音频或视频。");
            if (file.type.startsWith("image/")) files.push(await preparePhotoFile(file, limit));
            else if (file.size > limit) throw new Error(file.name + " 超过 " + formatBytes(limit) + "，请选取较短的片段。");
            else files.push(file);
          }
          setAttachments(files);
        }, setV2ContentError);
      } : undefined}
      more={<>
        <div className="idea-actions">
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
          onDiscardV2Draft={handleDiscardV2Draft}
          onPreviewV2Draft={handlePreviewV2Draft}
          onPublishV2Draft={(draft) => void handlePublishV2Draft(draft, [])}
        />
      </>}>
      {v2ContentError && <p className="v2-error" role="alert">{v2ContentError}</p>}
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
        organizeStatus && <div className="empty-candidate">
          <Check size={18} />
          {organizeStatus}
        </div>
      )}

      {activeDraftMemories.length || publishPreviewMemories.length ? (
        <section className="publish-preview" aria-label="发布前确认">
          <h3>一起分享的记忆</h3>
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
          <small>未勾选的私密卡片仍然仅自己可见。</small>
        </section>
      ) : null}

    </IdeaComposer>
  );

  const liveSelectedProposal = selectedProposalDetail
    ? selectedProposalDetail.source === "local"
      ? {
          source: "local" as const,
          proposal:
            spaceData.proposals.find((item) => item.id === selectedProposalDetail.proposal.id) ??
            selectedProposalDetail.proposal
        }
      : {
          source: "v2" as const,
          proposal:
            v2Proposals.find((item) => item.id === selectedProposalDetail.proposal.id) ??
            selectedProposalDetail.proposal
        }
    : null;

  const selectedProposalMeta = liveSelectedProposal
    ? liveSelectedProposal.source === "local"
      ? {
          kind: liveSelectedProposal.proposal.kind,
          title: liveSelectedProposal.proposal.title,
          note: liveSelectedProposal.proposal.note,
          status: liveSelectedProposal.proposal.status,
          creator: liveSelectedProposal.proposal.createdBy ? actorLabels[liveSelectedProposal.proposal.createdBy] : "我们",
          operator: liveSelectedProposal.proposal.statusChangedBy
            ? actorLabels[liveSelectedProposal.proposal.statusChangedBy]
            : null,
          sourceMemoryTitle: liveSelectedProposal.proposal.sourceMemoryId
            ? spaceData.memories.find((item) => item.id === liveSelectedProposal.proposal.sourceMemoryId)?.title ?? null
            : null
        }
      : {
          kind: liveSelectedProposal.proposal.kind as ProposalKind,
          title: liveSelectedProposal.proposal.title,
          note: liveSelectedProposal.proposal.note || "先把这个想法放进这里，之后再慢慢补细节。",
          status: liveSelectedProposal.proposal.status as ProposalStatus,
          creator: v2Members.find((member) => member.id === liveSelectedProposal.proposal.createdBy)?.displayName ?? "成员",
          operator: liveSelectedProposal.proposal.statusChangedBy
            ? v2Members.find((member) => member.id === liveSelectedProposal.proposal.statusChangedBy)?.displayName ?? "成员"
            : null,
          sourceMemoryTitle: liveSelectedProposal.proposal.sourceMemoryId
            ? (v2Content?.memories ?? []).find((item) => item.id === liveSelectedProposal.proposal.sourceMemoryId)?.title ?? null
            : null
        }
    : null;
  const nextV2QuestGuide = v2ActiveMember ? pickNextQuestGuide(v2Proposals) : null;
  const nextLocalQuestGuide = !v2ActiveMember ? pickNextQuestGuide(spaceData.proposals) : null;

  function openV2ProposalById(proposalId: string) {
    const found = v2Proposals.find((item) => item.id === proposalId);
    if (!found) return;
    setSelectedProposalDetail({ source: "v2", proposal: found });
  }

  function openLocalProposalById(proposalId: string) {
    const found = spaceData.proposals.find((item) => item.id === proposalId);
    if (!found) return;
    setSelectedProposalDetail({ source: "local", proposal: found });
  }

  async function removePublished(collection: "records" | "proposals", target: HTMLElement) {
    const task = collection === "proposals";
    const entry = task ? liveSelectedProposal : selectedRecordDetail;
    if (!entry) return;
    const id = "proposal" in entry ? entry.proposal.id : entry.id;
    if (!await confirmAction(task ? "删除已完成的任务？双方的任务档案都会移除它，已保存的记忆会保留。" :
      "删除这条想法及其留言和附件？双方都将无法再查看。")) return;
    prepareSand(target.closest(task ? ".app-modal" : ".record-detail-card"))();
    if (task) closeProposalDetail();
    else setSelectedRecordId(null);
    if (entry.source === "local") {
      if (task) setSpaceData(current=>({...current, proposals:current.proposals.filter(p=>p.id!==id)}));
      else {
        setSpaceData(current=>({...current, records:current.records.filter(r=>r.id!==id),
          memories:current.memories.map(m=>m.sourceRecordId===id ? {...m,sourceRecordId:undefined} : m)}));
        setRecordComments(items=>items.filter(item=>item.recordId!=="local:"+id));
      }
      return;
    }
    if (!v2Space) return;
    const pending = task ? setPendingProposal : setDeletingRecord;
    pending(id);
    try {
      await deletePublished(v2Space.id,collection,id,v2ActiveSessionToken);
      if (v2SessionTokenRef.current !== v2ActiveSessionToken) return;
      setV2Content(current => current && (task
        ? {...current, proposals: current.proposals.filter(p=>p.id!==id)}
        : {...current, records: current.records.filter(r=>r.id!==id)}));
      void refreshV2Content();
    } catch (error) {
      if (v2SessionTokenRef.current !== v2ActiveSessionToken) return;
      setV2ContentError(error instanceof Error ? error.message : "删除失败，已恢复。");
      if (task) setSelectedProposalDetail(current=>current ?? liveSelectedProposal);
      else setSelectedRecordId(current=>current ?? selectedRecordDetail?.recordKey ?? null);
    } finally {
      pending(undefined);
    }
  }

  function closeProposalDetail() {
    setSelectedProposalDetail(null);
  }

  async function changeSelectedProposalStatus(status: V2ProposalTerminalStatus, target: HTMLElement) {
    if (!liveSelectedProposal || selectedProposalMeta?.status !== "active") return;
    const { proposal, source } = liveSelectedProposal;
    const complete = status === "completed";
    const panel = target.closest<HTMLElement>(".app-modal");
    const cancel = complete ? flyToRecords(panel, () =>
      setNavIconPulse(current => ({ tab: "records", nonce: (current?.nonce ?? 0) + 1 }))) : undefined;
    if (!complete) prepareSand(panel, "sand", "danger")();
    closeProposalDetail();
    if (source === "local") return updateProposalStatus(proposal.id, status);
    setPendingProposal(proposal.id);
    const saved = await handleUpdateV2ProposalStatus(proposal.id, status);
    setPendingProposal(undefined);
    if (!saved) cancel?.();
    if (!saved && v2ActiveSessionToken === v2SessionTokenRef.current)
      setSelectedProposalDetail(current => current ?? liveSelectedProposal);
  }

  function closeProposalCreationDialog() {
    setProposalTitle("");
    setProposalNote("");
    setProposalKind("side");
    setProposalFormOpen(false);
    setProposalInspirationId(null);
    setProposalSourceMemoryId(null);
    setProposalChecklist("");
  }

  const proposalCreationDialog = proposalFormOpen ? (
    <AppModal
      label="发布任务弹窗"
      eyebrow={
        proposalInspirationId
          ? "接下今日灵感"
          : proposalSourceMemoryId
            ? "从记忆计划发布副本"
            : "新的冒险纸条"
      }
      title={
        proposalInspirationId
          ? "确认后转为正式提案"
          : proposalSourceMemoryId
            ? "发布为主线 / 支线 / DLC"
            : "发布任务"
      }
      closeLabel="关闭发布任务"
      className="proposal-modal"
      onClose={closeProposalCreationDialog}
    >
      {(closeModal) => (
        <form
          className="proposal-form modal-proposal-form"
          onSubmit={(event) => {
            event.preventDefault();
            void submitMainProposal();
          }}
        >
          <FilterRow label="提案类型" options={proposalLabels} value={proposalKind} change={setProposalKind} />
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
          {proposalSourceMemoryId && (
            <label>
              共享准备清单
              <textarea
                value={proposalChecklist}
                onChange={(event) => setProposalChecklist(event.target.value)}
                placeholder="每行一步，留空不共享清单"
                aria-invalid={checklistInvalid}
              />
              {checklistInvalid && <span role="alert">最多 {proposalStepLimits.count} 步，每步最多 {proposalStepLimits.title} 字。</span>}
            </label>
          )}
          <footer className="modal-footer">
            <button className="ghost-button proposal-cancel-button" type="button" onClick={closeModal}>
              取消
            </button>
            <button
              className="primary-button proposal-create-button"
              type="submit"
              disabled={
                !proposalTitle.trim() || checklistInvalid ||
                Boolean(v2Space && v2ActiveMember && !proposalInspirationId && v2ContentStatus !== "idle")
              }
            >
              <Plus size={16} />
              发布
            </button>
          </footer>
        </form>
      )}
    </AppModal>
  ) : null;

  const proposalDetailDialog = liveSelectedProposal && selectedProposalMeta ? (
    <ProposalDetailModal
      expandOrigin={proposalExpandOriginRef.current}
      proposalId={liveSelectedProposal.proposal.id}
      kind={selectedProposalMeta.kind}
      title={selectedProposalMeta.title}
      note={selectedProposalMeta.note}
      status={selectedProposalMeta.status}
      creator={selectedProposalMeta.creator}
      operator={selectedProposalMeta.operator}
      sourceMemoryTitle={selectedProposalMeta.sourceMemoryTitle}
      stages={liveSelectedProposal.proposal.stages ?? []}
      busy={liveSelectedProposal.source === "v2" && v2ContentStatus !== "idle"}
      error={liveSelectedProposal.source === "v2" ? v2ContentError : null}
      reminders={liveSelectedProposal.source === "v2" ? v2Reminders : []}
      canCreateReminder={liveSelectedProposal.source === "v2"}
      memberNameOf={(id) => {
        if (!id) return null;
        if (liveSelectedProposal.source === "local") {
          return id === "me" || id === "partner" ? actorLabels[id] : id;
        }
        return v2Members.find((member) => member.id === id)?.displayName ?? "成员";
      }}
      onClose={closeProposalDetail}
      onDelete={target=>void removePublished("proposals",target)}
      onChangeStatus={changeSelectedProposalStatus}
      onSaveStages={async (nextStages) => {
        if (liveSelectedProposal.source === "local") {
          updateLocalProposalStages(liveSelectedProposal.proposal.id, nextStages);
          return true;
        }
        return handleUpdateV2ProposalStages(liveSelectedProposal.proposal.id, nextStages);
      }}
      onRequestAiBreakdown={async () => {
        if (liveSelectedProposal.source === "v2" && v2Space) {
          return breakdownV2Proposal(v2Space.id, liveSelectedProposal.proposal.id, v2ActiveSessionToken);
        }
        return breakdownProposalWithAi(
          {
            kind: selectedProposalMeta.kind,
            title: selectedProposalMeta.title,
            note: selectedProposalMeta.note
          },
          emailUserId
        );
      }}
      onOpenAiSettings={() => setViewMode("settings")}
      onAddStepReminder={
        liveSelectedProposal.source === "v2"
          ? (stageTitle, stepId, stepTitle) =>
              handleAddQuestStepReminder(liveSelectedProposal.proposal, stageTitle, stepId, stepTitle)
          : undefined
      }
      onSaveAsSharedMemory={async () => {
        if (liveSelectedProposal.source === "local") {
          return archiveLocalProposalAsMemory(liveSelectedProposal.proposal);
        }
        return handleArchiveV2ProposalAsMemory(liveSelectedProposal.proposal);
      }}
    />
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
      key={selectedRecordDetail.recordKey}
      unread={unread.get(selectedRecordDetail.id) ?? []}
      onRead={ids => acknowledge(selectedRecordDetail.id, ids)}
      onDelete={selectedRecordDetail.authorId === (v2ActiveMember?.id ?? activeActor) &&
        !outbox.rows.some(row=>row.op.type==="record" && row.op.value.id===selectedRecordDetail.id)
        ? target=>void removePublished("records",target) : undefined}
      record={selectedRecordDetail}
      feed={feed}
      backLabel={viewMode === "records" ? "返回记录" : "返回想法"}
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
  const archive = useRecordArchive(activeSpaceId, v2ActiveSessionToken, v2Content?.records, archiveMonth ? null : archiveQuery);
  const diaryProps = {
    unread,
    feed,
    highlightRecordId,
    onOpenRecord: (key: string) => {
      recordFeedScroll.current = { view: viewMode, top: phoneContentRef.current?.scrollTop ?? 0 };
      setSelectedRecordId(key);
    }
  };

  return (
    <MapServiceProvider user={emailUserId}>
    <MediaSessionContext.Provider value={mediaSession}>
    <main className="app-shell">
      <section className="phone-frame">
        <div className="phone-content" ref={phoneContentRef}>
        {spaceReadFailed && v2ActiveMember && (
          <div className="space-read-notice" role="alert">
            <span>{v2Content ? "暂时无法同步，正在显示上次的内容。" : "暂时无法加载空间，请检查网络后重试。"}</span>
            <button className="ghost-button" type="button" onClick={() => void refreshV2Content()}
              disabled={v2ContentStatus !== "idle"}>重新加载</button>
          </div>
        )}
        {outbox.status}
        {summaryNotice && <p className="summary-notice" role="status">{summaryNotice}</p>}
        {ideasMode !== "compose" && v2ContentError ? <p className="v2-error" role="alert">{v2ContentError}</p> : null}
        {viewMode !== "settings" && !v2Content && (v2CurrentMember || v2Status === "recovering") ? (
          <section className="space-loading" aria-busy={!spaceReadFailed}>
            {!spaceReadFailed && <p role="status">正在加载我们的空间…</p>}
            <div aria-hidden="true" />
            <div aria-hidden="true" />
          </section>
        ) : (
        <div key={viewMode} className="view-stage" data-transition={viewTransitionDir}>
        {viewMode === "settings" && (
          <SettingsView
            summaryLabel={summaryPreferenceLabel(v2SummaryPreference)}
            summaryControls={v2ActiveMember && <SummaryPreferenceControls preference={v2SummaryPreference}
              disabled={v2SummaryStatus === "generating" || v2ContentStatus !== "idle"} onUpdate={handleUpdateV2SummaryPreference} />}
            schedule={v2Content?.schedule}
            saveSchedule={activeSpaceId&&v2ActiveSessionToken?async schedule=>{
              await saveSchedule(activeSpaceId,v2ActiveSessionToken,schedule);
              feedback("confirm","action");
              await refreshV2Content();
            }:undefined}
            user={emailUserId}
            spaceSettings={{
              space: v2Space,
              currentMember: v2CurrentMember,
              mediaAssets: v2VisibleMediaAssets,
              inviteCode: v2InviteCode,
              status: v2Status,
              error: v2Error,
              onClearError: () => setV2Error(null),
              onCreateSpace: handleCreateV2Space,
              onCreateInvitation: handleCreateV2Invitation,
              onAcceptInvitation: handleAcceptV2Invitation,
              onRename: handleRefreshV2Space,
              onUploadAvatar: handleUploadV2Avatar,
              onRemoveAvatar: handleRemoveV2Avatar,
              onRefreshSpace: handleRefreshV2Space
            }}
            recoveryCode={emailUserId ? undefined : v2ActiveSessionToken}
            onRecover={restoreV2Session}
            onSignOut={handleLeaveV2LocalSession}
            onServiceChange={refreshApiHealth}
            backup={{
              personal: v2Space && v2CurrentMember && v2ActiveSessionToken
                ? { spaceId: v2Space.id, memberId: v2CurrentMember.id, token: v2ActiveSessionToken, onMerged: refreshV2Content }
                : undefined,
              local: emailUserId ? undefined : {
                data: spaceData,
                comments: recordComments.filter(comment => comment.recordId.startsWith("local:")),
                onChange: (data, localComments) => {
                  setSpaceData(data);
                  setRecordComments(comments => [...comments.filter(comment => !comment.recordId.startsWith("local:")), ...localComments]);
                }
              }
            }}
          />
        )}

        {viewMode === "records" && (recordDetail ?? (
          <div className="diary-page">
            <header className="diary-heading">
              <h1 className="page-heading">记录</h1>
              {archiveQuery !== null && <button type="button" className="ghost-button" onClick={() => setArchiveQuery(null)}>返回首页</button>}
              <p className="page-intro">回看走过的日子，也别忘了接下来的约定。</p>
            </header>
            {archiveQuery !== null && (
              <div className="archive-tools">
                <input type="search" aria-label="搜索共享记录" placeholder="搜索正文或作者" value={archiveQuery}
                  onChange={event => { setVisibleRecordCount(recordPageSize); setArchiveQuery(event.target.value); }} />
                <ArchiveWheels records={diaryRecords} value={archiveMonth}
                  onChange={value => { setArchiveMonth(value); setVisibleRecordCount(recordPageSize); }} />
              </div>
            )}
            <FeedSection {...diaryProps} archiveIds={archive?.ids}
              hideHeading journal={{ archive: archiveQuery !== null, query: archiveQuery ?? "", month: archiveMonth,
                review: <WeeklyReview onArchive={(day) => {
                  setArchiveMonth(day ?? "");
                  setVisibleRecordCount(recordPageSize);
                  setArchiveQuery("");
                }} records={diaryRecords} summary={v2ActiveMember ? v2WeeklySummary : weeklySummary}
                  members={v2ActiveMember ? v2Members : undefined} isGenerating={v2SummaryStatus === "generating"}
                  onGenerate={regenerateHomeSummary} error={summaryError} /> }}
              page={archive ? undefined : { limit: visibleRecordCount, onMore: () => setVisibleRecordCount(count => count + recordPageSize) }}
              loading={archive?.busy} />
            {archive?.next && <button className="ghost-button collection-more" disabled={archive.busy} onClick={archive.more}>
              查看更多记录 · 共 {archive.total} 条</button>}
            {archiveQuery === null && <>
              {v2ActiveMember ? (
                <HomeV2ReminderPanel
                  reminders={v2Reminders}
                  memories={[...v2VisiblePrivateMemories, ...v2VisibleSharedMemories]}
                  proposals={v2Proposals}
                  nextQuestGuide={nextV2QuestGuide}
                  actions={reminderActions}
                  disabled={v2ContentStatus !== "idle" || !v2Content}
                  onOpenProposal={openV2ProposalById}
                  onCompleteQuestStep={async (proposalId, stageId, stepId, element) => {
                    const target = v2Proposals.find((item) => item.id === proposalId);
                    if (!target?.stages || !v2ActiveMember) return;
                    const updated = toggleProposalStep(target.stages, stageId, stepId, v2ActiveMember.id);
                    const finish=prepareSand(element,"success","task",true);
                    if(await handleUpdateV2ProposalStages(proposalId, toStageDrafts(updated)))finish();
                  }}
                />
              ) : nextLocalQuestGuide ? (
                <section className="reminder-card home-v2-reminders" aria-label="副本引导">
                  <div className="reminder-card-head">
                    <div>
                      <h2 className="section-title">当前副本引导</h2>
                      <p>主线优先，随手完成一步自动顺延。</p>
                    </div>
                  </div>
                  <div className="home-v2-reminder-list">
                    <QuestGuideBanner
                      guide={nextLocalQuestGuide}
                      onOpenProposal={openLocalProposalById}
                      onCompleteStep={(proposalId, stageId, stepId, element) => {
                        const target = spaceData.proposals.find((item) => item.id === proposalId);
                        if (!target?.stages) return;
                        const updated = toggleProposalStep(target.stages, stageId, stepId, activeActor);
                        updateLocalProposalStages(proposalId, toStageDrafts(updated));
                        prepareSand(element,"success","task",true)();
                      }}
                    />
                  </div>
                </section>
              ) : null}
            </>}
          </div>
        ))}

        {draftComposer}
        {viewMode === "drafts" ? (
          selectedRecordDetail ? (
            recordDetail
          ) : (
            <section className="ideas-feed-view" aria-label="想法">
              <header className="diary-heading">
                <h1 className="page-heading">想法</h1>
                    {(total > 0 || unreadOnly) && <button type="button" className="unread-filter" aria-pressed={unreadOnly}
                      onClick={() => {
                        const scroller = phoneContentRef.current;
                        if (scroller && !unreadOnly) beforeUnread.current = scroller.scrollTop;
                        setUnreadOnly(!unreadOnly);
                        requestAnimationFrame(() => { if (scroller) scroller.scrollTop = unreadOnly ? beforeUnread.current : 0; });
                      }}>
                      {unreadOnly ? "全部记录" : total + " 条未读留言"}
                    </button>}

                <div className="action-row">
                  <button className="primary-button" type="button" onClick={openComposer}><Plus size={16} />发布想法</button>
                </div>
                <p className="page-intro">分享此刻的心情，一起解锁下一段故事。</p>
              </header>
              <IdeasRail tasks={(v2ActiveMember ? v2Proposals : spaceData.proposals).filter(item => item.status === "active").length + Number(!!syncingTitle)}
                tool={tool} change={setTool} count={v2ActiveMember ? v2CandidateInspirations.length : visibleInspirations.length}>
                {tool === "tasks" ? <ProposalSection syncingTitle={syncingTitle}
                  localProposals={v2ActiveMember ? [] : spaceData.proposals}
                  v2Proposals={v2Proposals}
                  v2Members={v2Members}
                  showExample={onboardingExamples.proposals}
                  onCreate={() => setProposalFormOpen(true)}
                  setSelectedProposalDetail={setSelectedProposalDetail}
                /> : v2Space && v2ActiveMember ? (
                  <ServerInspirationPreview
                    inspirations={v2CandidateInspirations}
                    scope={`${v2Space.id}/${v2ActiveMember.id}`}
                    isBusy={v2ContentStatus === "inspiration"}
                    notice={v3ServerInspirationNotice}
                    onGenerate={handleGenerateV3TodayInspirations}
                    onTakePlan={async (id,input)=>{
                      if(!v2ActiveSessionToken) throw new Error("请重新登录");
                      feedback("confirm", "action");
                      const saved = await takePlan(v2Space.id,v2ActiveSessionToken,id,input);
                      if (v2ActiveSessionToken !== v2SessionTokenRef.current) return;
                      setV2Content(current => current && ({ ...current,
                        todayInspirations: current.todayInspirations.map(item => item.id === id ? saved : item)
                      }));
                      await refreshV2Content();
                    }}
                    onRevokeLocation={() => clearInspirationLocation(v2Space.id, v2ActiveSessionToken)}
                    onAccept={(inspiration, draft) =>
                      void handleAcceptV3TodayInspirationCandidate(inspiration, draft, { openFootprintPlan: true })
                    }
                    onDismiss={handleDismissV3TodayInspirationCandidate}
                    onSaveAsMemory={(inspiration, draft) => void handleSaveV3TodayInspirationCandidateAsMemory(inspiration, draft)}
                  />
                ) : !v2Space && v2Status !== "recovering" ? (
                  <TodayInspirationPanel
                    inspirations={visibleInspirations}
                    providerStatus={todayInspirationStatus}
                    onGenerate={generateTodayInspirations}
                    onAccept={startAcceptInspiration}
                    onDismiss={dismissInspiration}
                    onSaveAsMemory={startSaveInspirationAsMemory}
                  />
                ) : null}
              </IdeasRail>
              <section inert={!!tool} className="ideas-records-list" aria-label="共享记录列表">
                  <FeedSection
                    {...diaryProps}
                    unreadOnly={unreadOnly}
                    showExample={onboardingExamples.records}
                    hideHeading
                    page={{ limit: visibleRecordCount, onMore: () => setVisibleRecordCount(count => count + recordPageSize) }}
                  />
              </section>
            </section>
          )
        ) : null}

        {viewMode === "memories" ? (
          <Suspense fallback={null}>
            <MemorySection
              showExample={onboardingExamples.memories}
              organize={v2ActiveMember ? (
                v2Space && v2ActiveSessionToken && v2Content && <SuggestionInbox
                  key={v2ActiveMember.id}
                  emailUserId={emailUserId}
                  workspace={{
                    kind: "space", id: v2Space.id, token: v2ActiveSessionToken, member: v2ActiveMember,
                    content: v2Content, health: apiHealth, refresh: () => refreshV2Content(v2Space.id, v2ActiveSessionToken)
                  }}
                />
              ) : (
                <SuggestionInbox
                  key={activeActor}
                  emailUserId={emailUserId}
                  workspace={{
                    kind: "local", actor: activeActor, data: spaceData, update: setSpaceData,
                    select: setSelectedMemoryId, notify: setSummaryNotice
                  }}
                />
              )}
              memories={v2ActiveMember ? [] : visibleMemories}
              localProposals={v2ActiveMember ? [] : spaceData.proposals}
              selectedMemory={v2ActiveMember ? null : selectedMemory}
              v2Memories={v2Content?.memories ?? []}
              v2Proposals={v2Proposals}
              selectedV2MemoryId={selectedV2MemoryId}
              journalWorkspace={v2Space && v2ActiveSessionToken && v2ActiveMember ? {
                spaceId: v2Space.id,
                token: v2ActiveSessionToken,
                areas: v2Content?.footprintAreas ?? [],
                error: v2ContentError,
                save: handleSaveJournal,
                togglePlan: handleToggleJournalPlan,
                onOpenArea: (id) => {
                  setJournalFootprintId(id);
                  setSelectedV2MemoryId(null);
                  setViewMode("footprints");
                }
              } : undefined}
              v2Members={v2Members}
              v2MediaAssets={v2VisibleMediaAssets}
              v2SharedCardNotices={v2Content?.sharedCardNotices ?? []}
              v2ActiveMember={v2ActiveMember}
              v2ContentStatus={v2ContentStatus}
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
              onDeleteV2PrivateMemory={(memory) => void handleDeleteV2PrivateMemory(memory)}
              onUpdateV2SharedMemoryDeleteRequest={(memory, action) =>
                void handleUpdateV2SharedMemoryDeleteRequest(memory, action)
              }
              onDismissV2SharedCardNotice={(noticeId) => void handleDismissV2SharedCardNotice(noticeId)}
              onFocusSourceRecord={focusSourceRecord}
              onFocusV2SourceRecord={(id) => {
                setSelectedV2MemoryId(null);
                setSelectedRecordId(`v2:${id}`);
                setRecordCommentDraft("");
                setIdeasMode("feed");
                setViewMode("drafts");
              }}
              onPublishLocalPlan={(memory) =>
                void startPublishPlanAsProposal({
                  id: memory.id,
                  title: memory.title,
                  content: memory.content,
                  visibility: memory.visibility
                })
              }
              onPublishV2Plan={(card) =>
                void startPublishPlanAsProposal({
                  id: card.id,
                  title: card.title,
                  content: card.content,
                  visibility: card.visibility,
                  stepsText: card.journal?.steps
                })
              }
              onOpenLocalProposal={openLocalProposalById}
              onOpenV2Proposal={openV2ProposalById}
            />

            {!v2ActiveMember && <SheetBoard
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
            />}
          </Suspense>
        ) : null}

        {viewMode === "footprints" ? (
          <Suspense fallback={null}>
          <FootprintView
            areas={v2ActiveMember ? [] : visibleFootprintAreas}
            showExample={onboardingExamples.footprints}
            serverAreas={v2Content?.footprintAreas ?? []}
            focusServerAreaId={journalFootprintId}
            onConsumeServerAreaFocus={() => setJournalFootprintId(null)}
            serverProposals={v2Proposals}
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
            onSavePrivatePlace={handleSavePrivatePlace}
            onLightSharedPlace={handleLightSharedPlace}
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
          </Suspense>
        ) : null}

        </div>
        )}
        </div>

        {proposalCreationDialog}
        <Suspense fallback={null}>{proposalDetailDialog}</Suspense>

        {(!emailUserId || v2CurrentMember) && <nav
          ref={bottomNavPill.containerRef}
          className="view-tabs glass-dock glass-pill-bar"
          aria-label="空间视图"
          {...bottomNavPill.pointerHandlers}
        >
          <GlassActivePill
            pillRef={bottomNavPill.pillRef}
            style={bottomNavPill.pillStyle}
            ready={bottomNavPill.isReady}
            gliding={bottomNavPill.isGliding}
            dragging={bottomNavPill.isDragging}
            variant="dock"
          />
          <button aria-current={viewMode === "records" ? "page" : undefined} type="button" onClick={() => openView("records")}>
            <NavTabIcon tab="records" pulseNonce={navIconPulse?.tab === "records" ? navIconPulse.nonce : 0} />
            记录
          </button>
          <button aria-description={total ? `${total} 条未读留言` : undefined} aria-current={viewMode === "drafts" ? "page" : undefined} type="button" onClick={() => openView("drafts")}>
            <NavTabIcon tab="drafts" pulseNonce={navIconPulse?.tab === "drafts" ? navIconPulse.nonce : 0} />
            {total > 0 && <span className="nav-unread" aria-hidden="true">{total > 99 ? "99+" : total}</span>}
            想法
          </button>
          <button
            aria-current={viewMode === "memories" ? "page" : undefined}
            type="button"
            onPointerEnter={() => { void loadMemorySection(); void loadSuggestionInbox(); }}
            onPointerDown={() => { void loadMemorySection(); void loadSuggestionInbox(); }}
            onFocus={() => { void loadMemorySection(); void loadSuggestionInbox(); }}
            onClick={() => openView("memories")}
          >
            <NavTabIcon tab="memories" pulseNonce={navIconPulse?.tab === "memories" ? navIconPulse.nonce : 0} />
            记忆
          </button>
          <button
            aria-current={viewMode === "footprints" ? "page" : undefined}
            type="button"
            onPointerEnter={() => void loadFootprintView()}
            onPointerDown={() => void loadFootprintView()}
            onFocus={() => void loadFootprintView()}
            onClick={() => openView("footprints")}
          >
            <NavTabIcon tab="footprints" pulseNonce={navIconPulse?.tab === "footprints" ? navIconPulse.nonce : 0} />
            足迹
          </button>
          <button aria-current={viewMode === "settings" ? "page" : undefined} type="button" onClick={() => openView("settings")}>
            <NavTabIcon tab="settings" pulseNonce={navIconPulse?.tab === "settings" ? navIconPulse.nonce : 0} />
            设置
          </button>
        </nav>}
      </section>
    </main>
    </MediaSessionContext.Provider>
    </MapServiceProvider>
  );
}
