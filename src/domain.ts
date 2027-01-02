import type {
  InspirationEvidence,
  V2ProposalStage,
  V2ProposalStatus,
  V2ProposalStep,
  V2SheetId,
  V3FootprintVisit
} from "../shared/partnerSpaceContracts";
import type { FootprintFavoritePlace, V3FootprintCoordinateSystem, V3FootprintVisitNote } from "../shared/partnerSpaceContracts";

export type Actor = "me" | "partner";

export type ProposalKind = "main" | "side" | "dlc";

export type ProposalStatus = V2ProposalStatus;

export type SheetId = V2SheetId;

export type MemoryVisibility = "private" | "shared";

export type SuggestionSource = "weekly" | "aiQuestion" | "draft";

export type SuggestionStatus = "pending" | "ignored";

export type TodayInspirationStatus = "candidate" | "accepted" | "dismissed" | "saved";

export type TodayInspiration = InspirationEvidence & {
  source?: "localRule" | "ai" | "aiFallback";
  id: string;
  owner: Actor;
  title: string;
  content: string;
  reason: string;
  kindHint: ProposalKind;
  status: TodayInspirationStatus;
  tags: string[];
  generatedAt: string;
  updatedAt: string;
};

export type FootprintAreaVisibility = "private" | "shared";

export type PrivatePlace = Pick<FootprintArea,
  "name" | "center" | "address" | "city" | "category" | "phoneNumber" | "detailUrl" | "representativeImageUrl"
> & { placeId: string };

export type FootprintArea = {
  id: string;
  name: string;
  placeId?: string;
  note: string;
  visibility: FootprintAreaVisibility;
  createdBy: Actor;
  deleteRequestedBy?: Actor;
  deleteRequestedAt?: string;
  litAt: string;
  source: "seed" | "simulatedMeetup" | "manual" | "proposal";
  address?: string;
  city?: string;
  center?: { lat: number; lng: number; coordinateSystem?: V3FootprintCoordinateSystem };
  description?: string;
  category?: string;
  phoneNumber?: string;
  detailUrl?: string;
  representativeImageUrl?: string;
  coverMediaId?: string;
  visitNotes?: V3FootprintVisitNote[];
  relatedProposalId?: string;
  relatedRecordId?: string;
  relatedMemoryId?: string;
};

export type FootprintFavorite = FootprintFavoritePlace & {
  id: string;
  createdBy: Actor;
  createdAt: string;
};

export type Draft = {
  id: string;
  author: Actor;
  content: string;
  createdAt: string;
  updatedAt: string;
};

export type { RecordComment } from "../shared/partnerSpaceContracts";

export type SharedRecord = {
  id: string;
  sourceDraftId?: string;
  author: Actor;
  content: string;
  visit?: V3FootprintVisit;
  mediaAssetIds?: string[];
  createdAt: string;
  memoryCardIds: string[];
};

export type MemoryCard = {
  id: string;
  sourceRecordId?: string;
  sourceDraftId?: string;
  owner?: Actor;
  visibility: MemoryVisibility;
  deleteRequestedBy?: Actor;
  deleteRequestedAt?: string;
  sharedNoticedBy?: Actor;
  sharedNoticedAt?: string;
  sharedNoticeDismissed?: boolean;
  title: string;
  content: string;
  tags: string[];
  sheetId?: SheetId;
  createdAt: string;
  updatedAt: string;
};

export type CandidateMemory = {
  id: string;
  title: string;
  content: string;
  tags: string[];
  sheetId?: SheetId;
};

export type OrganizationSuggestion = {
  id: string;
  owner: Actor;
  source: SuggestionSource;
  status: SuggestionStatus;
  title: string;
  content: string;
  tags: string[];
  sheetId?: SheetId;
  createdAt: string;
  updatedAt: string;
};

export type ProposalStep = V2ProposalStep;
export type ProposalStage = V2ProposalStage;

export type GameProposal = {
  id: string;
  kind: ProposalKind;
  title: string;
  status: ProposalStatus;
  note: string;
  sourceMemoryId?: string;
  stages?: ProposalStage[];
  createdBy?: Actor;
  createdAt?: string;
  statusChangedBy?: Actor;
  statusChangedAt?: string;
};

export type SpaceData = {
  drafts: Draft[];
  records: SharedRecord[];
  memories: MemoryCard[];
  suggestions: OrganizationSuggestion[];
  proposals: GameProposal[];
  inspirations: TodayInspiration[];
  footprintAreas: FootprintArea[];
  footprintFavorites: FootprintFavorite[];
};
