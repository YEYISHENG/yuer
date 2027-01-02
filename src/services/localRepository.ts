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
  SharedRecord,
  SheetId,
  SuggestionSource,
  SpaceData,
  TodayInspiration
} from "../domain";
import { normalizeProposalStatus, type V3FootprintCoordinateSystem } from "../../shared/partnerSpaceContracts";
import { removeUntouchedLegacyExamples } from "../legacyExamples";

export const STORAGE_KEY = "shared-memory-space:v1";

export function loadSpaceData(protectedRecordIds: readonly string[] = [], userId?: string): SpaceData {
  const raw = window.localStorage.getItem(userId ? `${STORAGE_KEY}:${userId}` : STORAGE_KEY);
  if (!raw) return normalizeSpaceData({});

  try {
    return removeUntouchedLegacyExamples(normalizeSpaceData(JSON.parse(raw) as Partial<SpaceData>), protectedRecordIds);
  } catch {
    return normalizeSpaceData({});
  }
}

export function saveSpaceData(data: SpaceData, userId?: string): void {
  window.localStorage.setItem(userId ? `${STORAGE_KEY}:${userId}` : STORAGE_KEY, JSON.stringify(data));
}

export function replaceSpaceData(data: SpaceData): SpaceData {
  const normalized = normalizeSpaceData(data);
  saveSpaceData(normalized);
  return normalized;
}

export function createDraft(author: Actor, content: string): Draft {
  const now = new Date().toISOString();

  return {
    id: crypto.randomUUID(),
    author,
    content,
    createdAt: now,
    updatedAt: now
  };
}

export function createMemoryCard(candidate: CandidateMemory, sourceDraftId: string, owner: Actor): MemoryCard {
  const now = new Date().toISOString();

  return {
    id: crypto.randomUUID(),
    sourceDraftId,
    owner,
    visibility: "private",
    title: candidate.title,
    content: candidate.content,
    tags: candidate.tags,
    sheetId: candidate.sheetId,
    createdAt: now,
    updatedAt: now
  };
}

export function createManualMemoryCard(options: {
  owner: Actor;
  visibility: MemoryVisibility;
  title: string;
  content: string;
  sheetId?: SheetId;
}): MemoryCard {
  const now = new Date().toISOString();

  return {
    id: crypto.randomUUID(),
    owner: options.owner,
    visibility: options.visibility,
    sharedNoticedBy: options.visibility === "shared" ? options.owner : undefined,
    sharedNoticedAt: options.visibility === "shared" ? now : undefined,
    title: options.title,
    content: options.content,
    tags: [options.visibility === "private" ? "手动私密" : "手动共享"],
    sheetId: options.sheetId,
    createdAt: now,
    updatedAt: now
  };
}

export function createSuggestion(options: {
  owner: Actor;
  source: SuggestionSource;
  title: string;
  content: string;
  tags: string[];
  sheetId?: SheetId;
}): OrganizationSuggestion {
  const now = new Date().toISOString();

  return {
    id: crypto.randomUUID(),
    owner: options.owner,
    source: options.source,
    status: "pending",
    title: options.title,
    content: options.content,
    tags: options.tags,
    sheetId: options.sheetId,
    createdAt: now,
    updatedAt: now
  };
}

export function createMemoryCardFromSuggestion(
  suggestion: OrganizationSuggestion,
  visibility: MemoryVisibility
): MemoryCard {
  const now = new Date().toISOString();

  return {
    id: crypto.randomUUID(),
    owner: suggestion.owner,
    visibility,
    sharedNoticedBy: visibility === "shared" ? suggestion.owner : undefined,
    sharedNoticedAt: visibility === "shared" ? now : undefined,
    title: suggestion.title,
    content: suggestion.content,
    tags: [...suggestion.tags, visibility === "private" ? "建议私密" : "建议共享"],
    sheetId: suggestion.sheetId,
    createdAt: now,
    updatedAt: now
  };
}

export function createMemoryCardFromInspiration(
  inspiration: TodayInspiration,
  visibility: MemoryVisibility,
  owner: Actor
): MemoryCard {
  const now = new Date().toISOString();

  return {
    id: crypto.randomUUID(),
    owner,
    visibility,
    sharedNoticedBy: visibility === "shared" ? owner : undefined,
    sharedNoticedAt: visibility === "shared" ? now : undefined,
    title: inspiration.title,
    content: `${inspiration.content}\n\n出现原因：${inspiration.reason}`,
    tags: ["今日灵感", proposalKindToTag(inspiration.kindHint), ...inspiration.tags.slice(0, 2)],
    sheetId: "plans",
    createdAt: now,
    updatedAt: now
  };
}

export function createTodayInspiration(
  options: Omit<TodayInspiration, "id" | "status" | "generatedAt" | "updatedAt"> & { generatedAt?: string }
): TodayInspiration {
  const now = options.generatedAt ?? new Date().toISOString();
  return { ...options, id: crypto.randomUUID(), status: "candidate", generatedAt: now, updatedAt: now };
}

export function publishDraft(draft: Draft, memoryCards: MemoryCard[]): SharedRecord {
  return {
    id: crypto.randomUUID(),
    sourceDraftId: draft.id,
    author: draft.author,
    content: draft.content,
    createdAt: new Date().toISOString(),
    memoryCardIds: memoryCards.map((memory) => memory.id)
  };
}

export function createProposal(options: {
  kind: ProposalKind;
  title: string;
  note: string;
  createdBy: Actor;
  sourceMemoryId?: string;
  stages?: GameProposal["stages"];
}): GameProposal {
  const now = new Date().toISOString();

  return {
    id: crypto.randomUUID(),
    kind: options.kind,
    title: options.title,
    note: options.note,
    ...(options.sourceMemoryId ? { sourceMemoryId: options.sourceMemoryId } : {}),
    ...(options.stages?.length ? { stages: options.stages } : {}),
    status: "active",
    createdBy: options.createdBy,
    createdAt: now
  };
}

export function createFootprintArea(options: {
  name: string;
  placeId?: string;
  note: string;
  visibility: "private" | "shared";
  createdBy: Actor;
  source: "simulatedMeetup" | "manual" | "proposal";
  address?: string;
  city?: string;
  center?: { lat: number; lng: number; coordinateSystem?: V3FootprintCoordinateSystem };
  description?: string;
  category?: string;
  phoneNumber?: string;
  detailUrl?: string;
  representativeImageUrl?: string;
  relatedProposalId?: string;
  relatedRecordId?: string;
  relatedMemoryId?: string;
}): FootprintArea {
  return {
    id: crypto.randomUUID(),
    name: options.name,
    placeId: options.placeId,
    note: options.note,
    visibility: options.visibility,
    createdBy: options.createdBy,
    litAt: new Date().toISOString(),
    source: options.source,
    address: options.address,
    city: options.city,
    center: options.center ? { ...options.center } : undefined,
    description: options.description,
    category: options.category,
    phoneNumber: options.phoneNumber,
    detailUrl: options.detailUrl,
    representativeImageUrl: options.representativeImageUrl,
    relatedProposalId: options.relatedProposalId,
    relatedRecordId: options.relatedRecordId,
    relatedMemoryId: options.relatedMemoryId
  };
}

export function saveLocalFootprintFavorite(options: Omit<FootprintFavorite, "id" | "createdAt">): FootprintFavorite {
  const now = new Date().toISOString();
  return { ...options, id: crypto.randomUUID(), createdAt: now };
}

function normalizeSpaceData(data: Partial<SpaceData>): SpaceData {
  return {
    drafts: Array.isArray(data.drafts) ? data.drafts : [],
    records: Array.isArray(data.records) ? data.records : [],
    memories: Array.isArray(data.memories) ? data.memories.map(normalizeMemoryCard) : [],
    suggestions: Array.isArray(data.suggestions) ? data.suggestions.map(normalizeSuggestion) : [],
    proposals: Array.isArray(data.proposals)
      ? data.proposals.map((proposal) => ({ ...proposal, status: normalizeProposalStatus(proposal.status) }))
      : [],
    inspirations: Array.isArray(data.inspirations)
      ? data.inspirations.filter((item) => !/^inspiration-[123]$/.test(item.id)).map(normalizeInspiration)
      : [],
    footprintAreas: Array.isArray(data.footprintAreas) ? data.footprintAreas.map(normalizeFootprintArea) : [],
    footprintFavorites: Array.isArray(data.footprintFavorites) ? data.footprintFavorites : []
  };
}

function normalizeMemoryCard(memory: MemoryCard): MemoryCard {
  if (memory.visibility) return memory;

  return {
    ...memory,
    visibility: memory.sourceRecordId ? "shared" : "private",
    owner: memory.sourceRecordId ? memory.owner : (memory.owner ?? "me")
  };
}

function normalizeSuggestion(suggestion: OrganizationSuggestion): OrganizationSuggestion {
  return {
    ...suggestion,
    source: suggestion.source ?? "weekly",
    status: suggestion.status ?? "pending",
    tags: Array.isArray(suggestion.tags) ? suggestion.tags : [],
    createdAt: suggestion.createdAt ?? new Date().toISOString(),
    updatedAt: suggestion.updatedAt ?? suggestion.createdAt ?? new Date().toISOString()
  };
}

function normalizeInspiration(inspiration: TodayInspiration): TodayInspiration {
  return {
    ...inspiration,
    status: inspiration.status ?? "candidate",
    tags: Array.isArray(inspiration.tags) ? inspiration.tags : [],
    generatedAt: inspiration.generatedAt ?? new Date().toISOString(),
    updatedAt: inspiration.updatedAt ?? inspiration.generatedAt ?? new Date().toISOString()
  };
}

function normalizeFootprintArea(area: FootprintArea): FootprintArea {
  return {
    ...area,
    visibility: area.visibility ?? "shared",
    createdBy: area.createdBy ?? "me",
    source: area.source ?? "manual",
    litAt: area.litAt ?? new Date().toISOString()
  };
}

function proposalKindToTag(kind: ProposalKind) {
  if (kind === "main") return "主线倾向";
  if (kind === "side") return "支线倾向";
  return "DLC 倾向";
}
