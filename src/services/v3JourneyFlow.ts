import type {
  V2MemoryVisibility,
  V2ProposalKind,
  V2SheetId,
  V3TodayInspiration
} from "./partnerSpaceClient";

export type V3ServerInspirationDraft = {
  proposalKind: V2ProposalKind;
  proposalTitle: string;
  proposalNote: string;
  memoryTitle: string;
  memoryContent: string;
  memorySheetId: V2SheetId | "";
  memoryVisibility: V2MemoryVisibility;
};

export type AcceptV3TodayInspirationOptions = {
  kind: V2ProposalKind;
  title: string;
  note?: string;
  footprintPlan?: {
    name: string;
    note?: string;
    center: {
      lat: number;
      lng: number;
      coordinateSystem?: "wgs84" | "bd09";
    };
    radiusMeters?: number;
    confirmShared: true;
  };
};

export type SaveV3TodayInspirationMemoryOptions = {
  visibility: V2MemoryVisibility;
  title: string;
  content: string;
  tags?: string[];
  sheetId?: V2SheetId;
  confirmShared?: boolean;
};

export function shouldCreateFootprintPlanFromInspiration(
  inspiration: Pick<V3TodayInspiration, "title" | "content" | "tags">
) {
  const text = [inspiration.title, inspiration.content, ...inspiration.tags].join(" ");
  return /足迹|附近|新地图|探索|散步|咖啡|小店|公园|河边|活动|市集|甜品|美食/.test(text);
}

export function createFootprintPlanName(inspiration: Pick<V3TodayInspiration, "title">) {
  return `${inspiration.title.replace(/(主线|支线|DLC|番外)$/i, "").trim()}附近`;
}

export function createV3ServerInspirationDraft(inspiration: V3TodayInspiration): V3ServerInspirationDraft {
  const contentWithReason = `${inspiration.content}\n\n出现原因：${inspiration.reason}`;
  return {
    proposalKind: inspiration.kindHint,
    proposalTitle: inspiration.title,
    proposalNote: contentWithReason,
    memoryTitle: inspiration.title,
    memoryContent: contentWithReason,
    memorySheetId: "plans",
    memoryVisibility: "private"
  };
}

export function describePlannedFootprint(title: string) {
  return `从今日灵感「${title}」生成的待探索区域。一起到访后可以点亮为共同足迹。`;
}

export function buildAcceptV3TodayInspirationOptions(
  inspiration: V3TodayInspiration,
  draft = createV3ServerInspirationDraft(inspiration)
): AcceptV3TodayInspirationOptions {
  const fallbackDraft = createV3ServerInspirationDraft(inspiration);
  const title = draft.proposalTitle.trim() || fallbackDraft.proposalTitle;
  const note = (draft.proposalNote.trim() || fallbackDraft.proposalNote).slice(0, 600);
  const kind = draft.proposalKind || fallbackDraft.proposalKind;
  const place = inspiration.place;
  const demoPlan = inspiration.source === "localRule" && shouldCreateFootprintPlanFromInspiration(inspiration);

  return {
    kind,
    title,
    note,
    footprintPlan: place || demoPlan
      ? {
          name: place?.name ?? createFootprintPlanName({ title }),
          note: describePlannedFootprint(title),
          center: place ? { lat: place.lat, lng: place.lng, coordinateSystem: place.coordinateSystem } : { lat: 30.27, lng: 120.18 },
          radiusMeters: 260,
          confirmShared: true
        }
      : undefined
  };
}

export function buildSaveV3TodayInspirationMemoryOptions(
  inspiration: V3TodayInspiration,
  draft = createV3ServerInspirationDraft(inspiration),
  kindLabel: string
): SaveV3TodayInspirationMemoryOptions {
  const fallbackDraft = createV3ServerInspirationDraft(inspiration);
  const title = draft.memoryTitle.trim() || fallbackDraft.memoryTitle;
  const content = draft.memoryContent.trim() || fallbackDraft.memoryContent;

  return {
    visibility: draft.memoryVisibility,
    title,
    content,
    tags: ["今日灵感", kindLabel, ...inspiration.tags.slice(0, 2)],
    sheetId: draft.memorySheetId || undefined,
    confirmShared: draft.memoryVisibility === "shared"
  };
}
