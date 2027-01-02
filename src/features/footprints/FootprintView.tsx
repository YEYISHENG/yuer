import { visitRatings } from "../../../shared/footprintVisit";
import "leaflet/dist/leaflet.css";
import {
  type Actor,
  type FootprintArea,
  type PrivatePlace,
  type FootprintFavorite,
  type GameProposal,
  type MemoryCard,
  type ProposalStatus,
  type SharedRecord,
} from "../../domain";
import {
  type V2GameProposal,
  type V2MediaAsset,
  type V2Member,
  type V2MemoryCard,
  type V2SharedRecord,
  type V3FootprintArea,
  type V3FootprintFavorite,
  type V3FootprintLocationState,
} from "../../services/partnerSpaceClient";
import { type FootprintMapCenter } from "../../services/footprintMapProvider";
import {
  type FootprintCatVariant,
  type FootprintFavoritePlace,
  type FootprintWishlistPriority,
  type V3FootprintVisitDestination,
} from "../../../shared/partnerSpaceContracts";
import { useFootprintSharing } from "../../services/useFootprintSharing";
import { type FootprintPlace } from "../../services/baiduMapSdk";
import {
  FootprintVisitComposer,
  FootprintVisitList,
  type FootprintVisitDraft,
  type FootprintVisitEntry,
} from "../../components/footprint/FootprintVisits";
import {
  AreaActions,
  type ServerFootprintDeleteAction,
} from "../../components/footprint/AreaCard";
import {
  FootprintAllAreasModal,
  FootprintAreaSection,
} from "../../components/footprint/FootprintAreaSection";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { GlassActivePill, useGlidingPill } from "../../ui/GlassPillBar";
import { captureExpandOrigin, type SharedExpandOrigin } from "../../ui/sharedExpand";
import {
  FootprintInteractiveMap,
  IllustratedFootprintCat,
  type FootprintMapPlaceMarker,
} from "../../components/footprint/MapCanvas";
import {
  type FootprintVisitGrouping,
  type FootprintVisitSorting,
  parseVisitRegion
} from "../../services/footprintVisitReview";
import {
  enrichFootprintPlaceRegion,
  useEnrichedFootprintPlaces
} from "../../services/footprintRegionEnrich";
import {
  expandMoreVisitsInGroup,
  toggleVisitGroup,
  type VisitDisclosureByGrouping,
} from "../../services/footprintListModel";
import {
  actorLabels,
  footprintCatVariantOptions,
  proposalLabels,
  statusLabels,
} from "../shared/presentation";
import {
  ClipboardList,
  Eye,
  Layers,
  LocateFixed,
  MapPin,
  Plus,
  Star,
  Swords,
  Users,
  X,
  BookOpen,
} from "lucide-react";
import { FootprintTabIcon, type FootprintTabId } from "../../components/footprint/FootprintTabIcon";
import { buildDemoFootprintCatMotion } from "../../services/footprintMovement";
import { MapStyleModal, useMapService } from "../../components/MapService";
import { MapViewport, useMapExpansion } from "../../components/footprint/MapViewport";
import { FootprintVisitDetail } from "../../components/footprint/FootprintVisitDetail";
import { FootprintWishlist } from "../../components/footprint/FootprintWishlist";
import { FootprintReview } from "../../components/footprint/FootprintReview";
import { OnboardingExample } from "../../components/OnboardingExample";
import { AppModal } from "../../components/AppModal";
import {
  FootprintAreaEditorDialog,
  FootprintCoverImage,
  FootprintPlaceDetailDialog,
} from "../../components/footprint/FootprintPlaceDetails";

export function FootprintView({
  areas,
  showExample,
  serverAreas,
  focusServerAreaId,
  onConsumeServerAreaFocus,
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
  onSavePrivatePlace,
  onLightSharedPlace,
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
  onGenerateServerAreaInspiration,
  onShareServerPrivateArea,
  onDeleteServerPrivateArea,
  onUpdateServerAreaDeleteRequest,
  onSelfCatVariantChange,
  catSaving,
  onSaveAreaAsMemory,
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
  focusServerAreaId?: string | null;
  onConsumeServerAreaFocus?: () => void;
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
  onSavePrivatePlace: (place: PrivatePlace) => Promise<void>;
  onLightSharedPlace: (place: PrivatePlace) => Promise<void>;
  onRecordVisit: (destination: V3FootprintVisitDestination, draft: FootprintVisitDraft, photos: File[]) => Promise<string | undefined>;
  onUpdateVisit: (draft: FootprintVisitDraft, photos: File[], retainedPhotoIds: string[], expectedRevision: number) => Promise<void>;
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
  onGenerateServerAreaInspiration: (area: V3FootprintArea) => void;
  onShareServerPrivateArea: (area: V3FootprintArea) => void;
  onDeleteServerPrivateArea: (area: V3FootprintArea) => void;
  onUpdateServerAreaDeleteRequest: (area: V3FootprintArea, action: ServerFootprintDeleteAction) => void;
  onSelfCatVariantChange: (variant: FootprintCatVariant) => void;
  catSaving: boolean;
  onSaveAreaAsMemory: (area: FootprintArea) => void;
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

  async function onToggleFavorite(place: FootprintPlace) {
    const resolved = await ensurePlaceRegion(place);
    return onUpdateFavorite(placeForFavorite(resolved), "togglePrivate");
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
        coordinateSystem: favorite.center.coordinateSystem,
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
  const footprintTabs = ["map", "visits", "wishlist", "review"] as const;
  const [footprintTab, setFootprintTab] = useState<(typeof footprintTabs)[number]>("map");
  const prevFootprintTabRef = useRef(footprintTab);
  const subTabTransitionDir = useMemo<"none" | "forward" | "backward">(() => {
    const prevIndex = footprintTabs.indexOf(prevFootprintTabRef.current);
    const nextIndex = footprintTabs.indexOf(footprintTab);
    if (prevIndex === nextIndex) return "none";
    return nextIndex > prevIndex ? "forward" : "backward";
  }, [footprintTab]);
  useEffect(() => {
    prevFootprintTabRef.current = footprintTab;
  }, [footprintTab]);
  const [reviewDay, setReviewDay] = useState<string>();
  const [visitGrouping, setVisitGrouping] = useState<FootprintVisitGrouping>("month");
  const [visitSorting, setVisitSorting] = useState<FootprintVisitSorting>("recent");
  const [visitDisclosureByGrouping, setVisitDisclosureByGrouping] = useState<VisitDisclosureByGrouping>({});
  const [allAreasScope, setAllAreasScope] = useState<"server-shared" | "server-private" | "local-lit" | "local-planned" | null>(null);
  const [selectedVisitId, setSelectedVisitId] = useState<string | null>(null);
  const [editingVisitId, setEditingVisitId] = useState<string | null>(null);
  const [visitTarget, setVisitTarget] = useState<{ destination: V3FootprintVisitDestination; name: string; category?: string } | null>(null);
  const savedVisitArea = useRef<string | undefined>(undefined);
  const viewRef = useRef<HTMLElement | null>(null);
  const visitExpandOriginRef = useRef<SharedExpandOrigin | undefined>(undefined);
  const areaExpandOriginRef = useRef<SharedExpandOrigin | undefined>(undefined);
  const savedVisitScrollTopRef = useRef(0);
  const shouldRestoreVisitScrollRef = useRef(false);

  function getScrollContainer(): HTMLElement | null {
    const scroller = viewRef.current?.closest(".phone-content");
    return scroller instanceof HTMLElement ? scroller : (document.scrollingElement as HTMLElement | null);
  }

  function openVisitDetail(recordId: string, triggerNode?: HTMLElement) {
    visitExpandOriginRef.current = captureExpandOrigin(triggerNode, ".footprint-cover-image");
    if (footprintTab === "visits" || footprintTab === "review") {
      savedVisitScrollTopRef.current = getScrollContainer()?.scrollTop ?? window.scrollY;
      shouldRestoreVisitScrollRef.current = true;
    } else {
      shouldRestoreVisitScrollRef.current = false;
    }
    setSelectedVisitId(recordId);
  }

  useLayoutEffect(() => {
    const scroller = getScrollContainer();
    if (selectedVisitId) {
      if (scroller) scroller.scrollTop = 0;
      return;
    }
    if (shouldRestoreVisitScrollRef.current) {
      shouldRestoreVisitScrollRef.current = false;
      const targetTop = savedVisitScrollTopRef.current;
      if (scroller) scroller.scrollTop = targetTop;
      const frame = requestAnimationFrame(() => {
        const latestScroller = getScrollContainer();
        if (latestScroller) latestScroller.scrollTop = targetTop;
      });
      return () => cancelAnimationFrame(frame);
    }
  }, [selectedVisitId, footprintTab]);
  const useLocalVisits = !serverActiveMemberId;
  const visitAreas = useLocalVisits ? areas : serverAreas;
  const visitPlaces = new Map(visitAreas.map(area => [area.id, area] as const));
  const visitEntries: FootprintVisitEntry[] = useLocalVisits
    ? records.flatMap((record) => record.visit ? [{
        id: record.id, visit: record.visit, place: visitPlaces.get(record.visit.footprintAreaId ?? ""), author: actorLabels[record.author], canDelete: record.author === activeActor,
        content: record.content, photoIds: record.mediaAssetIds ?? [], createdAt: record.createdAt
      }] : [])
    : serverRecords.flatMap((record) => record.visit ? [{
        id: record.id, visit: record.visit,
        scores: serverMembers.map(member => ({
          name: member.id === serverActiveMemberId ? "我" : member.displayName,
          rating: visitRatings(record.visit!, record.authorId)[member.id]
        })),
        place: visitPlaces.get(record.visit.footprintAreaId ?? ""), author: serverMemberNames.get(record.authorId) ?? "成员",
        canDelete: record.authorId === serverActiveMemberId,
        content: record.content, photoIds: record.mediaAssetIds, createdAt: record.createdAt
      }] : []);
  const outings = [...new Set(visitEntries.flatMap(({ visit }) => visit.outingName ? [visit.outingName] : []))].sort(
    (a, b) => a.localeCompare(b, "zh-CN")
  );
  const selectedVisit = visitEntries.find((entry) => entry.id === selectedVisitId);
  const canEditVisit = !useLocalVisits || selectedVisit?.canDelete;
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
          places={visitAreas}
          entries={visitEntries.filter((entry) => entry.visit.footprintAreaId === area.id)}
          onOpenVisit={setSelectedVisitId}
          mediaAssets={serverMediaAssets}
          local={useLocalVisits}
        />
      </>
    );
  }

  const target = visitTarget?.destination;
  const savedArea = target && "areaId" in target ? visitAreas.find(area => area.id === target.areaId) : undefined;
  const privatePlace = target && "place" in target ? target.place : savedArea && {
    ...savedArea, placeId: savedArea.placeId ?? "area:" + savedArea.id
  };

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
  const { provider: footprintMapProvider, apiKey: footprintMapApiKey, amapUser, searchPending } = useMapService();
  const regionLookupOptions = useMemo(
    () => ({ provider: footprintMapProvider, apiKey: footprintMapApiKey, amapUser }),
    [footprintMapProvider, footprintMapApiKey, amapUser]
  );
  const needsRegionSummary = !searchPending && (footprintTab === "review" || footprintTab === "visits" || Boolean(allAreasScope));
  const enrichedVisitAreas = useEnrichedFootprintPlaces<FootprintArea | V3FootprintArea>(
    visitAreas,
    needsRegionSummary,
    regionLookupOptions
  );
  const enrichedAreaById = useMemo(
    () => new Map(enrichedVisitAreas.map((area) => [area.id, area] as const)),
    [enrichedVisitAreas]
  );
  const enrichAreaList = <Area extends FootprintArea | V3FootprintArea>(items: readonly Area[]): Area[] =>
    items.map((item) => (enrichedAreaById.get(item.id) as Area | undefined) ?? item);

  async function ensurePlaceRegion(place: FootprintPlace): Promise<FootprintPlace> {
    if (parseVisitRegion(place).district) return place;
    const enriched = await enrichFootprintPlaceRegion(place, { ...regionLookupOptions, timeoutMs: 1800 });
    if (enriched !== place) {
      setSelectedPlace((current) =>
        current && current.id === place.id
          ? { ...current, city: enriched.city, address: enriched.address }
          : current
      );
    }
    return enriched;
  }

  function openMapPlace(place: FootprintPlace) {
    setMapPickHint(false);
    setSelectedPlace(place);
    if (!parseVisitRegion(place).district) {
      void ensurePlaceRegion(place);
    }
  }
  const mapView = useMapExpansion(mapPlaceMarkers);
  const sharingStatusText = sharing.status === "starting" ? "正在定位和同步"
    : sharing.status === "stopping" ? "正在关闭位置共享"
    : isSharingLocation ? "正在与 TA 共享位置" : "位置共享已关闭";
  const deleteRequesterLabel = selectedArea?.deleteRequestedBy ? actorLabels[selectedArea.deleteRequestedBy] : "";
  function deleteLabel(area: FootprintArea) {
    if (area.visibility === "private") return "删除私密";
    if (!area.deleteRequestedBy) return "请求删除";
    return area.deleteRequestedBy === activeActor ? "撤回删除" : "同意删除";
  }

  const editingProposal = editingLocalArea?.relatedProposalId
    ? proposals.find(proposal => proposal.id === editingLocalArea.relatedProposalId)
    : undefined;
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
    const { localArea, serverArea } = placeLightState(place.id);
    if (localArea) {
      onDeleteArea(localArea.id);
      return;
    }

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

    const resolved = await ensurePlaceRegion(place);
    await onLightSharedPlace(placeForFavorite(resolved));
  }

  async function saveAreaEditor(area: FootprintArea | V3FootprintArea, note: string, file: File | null, removeCover: boolean) {
    const sharedSpace = "spaceId" in area;
    const saveNote = sharedSpace ? onUpdateServerVisitNote : onUpdateLocalVisitNote;
    await saveNote(area.id, note);
    if (!file && !removeCover) return;
    const cover = removeCover ? null : file;
    if (sharedSpace) await onUpdateServerCover(area, cover);
    else await onUpdateLocalCover(area.id, cover);
  }

  useEffect(() => {
    if (!focusServerAreaId) return;
    const targetId = `server:${focusServerAreaId}`;
    if (mapPlaceMarkers.some(marker => marker.id === targetId)) mapView.expand(targetId);
    else openSavedPlace(targetId);
    onConsumeServerAreaFocus?.();
  }, [focusServerAreaId, mapPlaceMarkers, mapView, onConsumeServerAreaFocus]);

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

  function openLocalArea(area: FootprintArea, triggerNode?: HTMLElement) {
    areaExpandOriginRef.current = captureExpandOrigin(triggerNode, ".footprint-cover-image");
    onSelectArea(area.id);
    if (area.source !== "proposal") setEditingLocalAreaId(area.id);
    else setAllAreasScope(null);
  }

  function openServerArea(area: V3FootprintArea, triggerNode?: HTMLElement) {
    areaExpandOriginRef.current = captureExpandOrigin(triggerNode, ".footprint-cover-image");
    if (area.source === "proposal") setSelectedServerMapAreaId(area.id);
    else setEditingServerAreaId(area.id);
  }

  const [tabPulseNonce, setTabPulseNonce] = useState<Record<FootprintTabId, number>>({
    map: 0,
    visits: 0,
    wishlist: 0,
    review: 0,
  });

  function changeFootprintTab(tab: typeof footprintTab) {
    shouldRestoreVisitScrollRef.current = false;
    setSelectedPlace(null);
    setEditingLocalAreaId(null);
    setEditingServerAreaId(null);
    setAllAreasScope(null);
    setFootprintTab(tab);
    setTabPulseNonce((current) => ({ ...current, [tab]: current[tab] + 1 }));
    if (tab === "wishlist" && serverActiveMemberId) onRefreshWishlist();
  }

  const subNavPill = useGlidingPill<HTMLDivElement>({
    activeIndex: Math.max(0, footprintTabs.indexOf(footprintTab)),
    itemCount: footprintTabs.length,
    onSelectIndex: (index) => {
      const target = footprintTabs[index];
      if (target && target !== footprintTab) changeFootprintTab(target);
    },
  });

  const allAreasModal = allAreasScope ? (
    serverActiveMemberId ? (
      allAreasScope === "server-shared" ? {
        title: "全部共同足迹",
        areas: enrichAreaList(serverAreas.filter((area) => area.visibility === "shared")),
        mediaAssets: serverMediaAssets,
        onOpenArea: (area: FootprintArea | V3FootprintArea, triggerNode?: HTMLElement) =>
          openServerArea(area as V3FootprintArea, triggerNode)
      } : allAreasScope === "server-private" ? {
        title: "全部私密地点",
        areas: enrichAreaList(serverAreas.filter((area) => area.visibility === "private")),
        mediaAssets: serverMediaAssets,
        onOpenArea: (area: FootprintArea | V3FootprintArea, triggerNode?: HTMLElement) =>
          openServerArea(area as V3FootprintArea, triggerNode)
      } : null
    ) : (
      allAreasScope === "local-lit" ? {
        title: "全部已点亮区域",
        areas: enrichAreaList(litAreas),
        mediaAssets: [] as V2MediaAsset[],
        onOpenArea: (area: FootprintArea | V3FootprintArea, triggerNode?: HTMLElement) =>
          openLocalArea(area as FootprintArea, triggerNode)
      } : allAreasScope === "local-planned" ? {
        title: "全部待探索区域",
        areas: enrichAreaList(plannedAreas),
        mediaAssets: [] as V2MediaAsset[],
        onOpenArea: (area: FootprintArea | V3FootprintArea, triggerNode?: HTMLElement) =>
          openLocalArea(area as FootprintArea, triggerNode)
      } : null
    )
  ) : null;

  if (selectedVisit) {
    return (
      <section className="footprint-view" aria-label="足迹页面" ref={viewRef}>
        <FootprintVisitDetail
          key={selectedVisit.id}
          entry={selectedVisit}
          address={selectedVisitPlace?.address}
          category={selectedVisitPlace?.category}
          placeUrl={selectedVisitPlace?.detailUrl}
          mediaAssets={serverMediaAssets}
          local={useLocalVisits}
          backLabel={footprintTab === "review" ? "返回回顾" : undefined}
          expandOrigin={visitExpandOriginRef.current}
          onBack={() => {
            visitExpandOriginRef.current = undefined;
            setSelectedVisitId(null);
          }}
          onOpenPlace={selectedVisitPlace?.center ? () => {
            setSelectedVisitId(null);
            changeFootprintTab("map");
            mapView.expand((useLocalVisits ? "local:" : "server:") + selectedVisitPlace.id);
          } : undefined}
          onEdit={canEditVisit ? () => setEditingVisitId(selectedVisit.id) : undefined}
          onDelete={() => onDeleteVisit(selectedVisit.id)}
        />
        {editingVisitId === selectedVisit.id && canEditVisit ? (
          <FootprintVisitComposer
            key={selectedVisit.id}
            placeName={selectedVisit.visit.placeName}
            category={selectedVisitPlace?.category}
            shared={!useLocalVisits}
            maxPhotoBytes={visitPhotoMaxBytes}
            existing={selectedVisit}
            memberId={serverActiveMemberId}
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
    <section className="footprint-view" aria-label="足迹页面" ref={viewRef}>
      <div className="footprint-head">
        <div>
          <h1>足迹</h1>
        </div>
      </div>

      <div
        ref={subNavPill.containerRef}
        className="footprint-view-tabs glass-segment-track glass-pill-bar"
        role="tablist"
        aria-label="足迹视图"
        {...subNavPill.pointerHandlers}
      >
        <GlassActivePill
          pillRef={subNavPill.pillRef}
          style={subNavPill.pillStyle}
          ready={subNavPill.isReady}
          gliding={subNavPill.isGliding}
          dragging={subNavPill.isDragging}
          variant="segment"
        />
        <button type="button" role="tab" aria-selected={footprintTab === "map"} onClick={() => changeFootprintTab("map")}><FootprintTabIcon tab="map" pulseNonce={tabPulseNonce.map} />地图</button>
        <button type="button" role="tab" aria-selected={footprintTab === "visits"} onClick={() => changeFootprintTab("visits")}><FootprintTabIcon tab="visits" pulseNonce={tabPulseNonce.visits} />到访记录</button>
        <button type="button" role="tab" aria-selected={footprintTab === "wishlist"} onClick={() => changeFootprintTab("wishlist")}><FootprintTabIcon tab="wishlist" pulseNonce={tabPulseNonce.wishlist} />想去清单</button>
        <button type="button" role="tab" aria-selected={footprintTab === "review"} onClick={() => changeFootprintTab("review")}><FootprintTabIcon tab="review" pulseNonce={tabPulseNonce.review} />回顾</button>
      </div>
      <div key={footprintTab} className="subview-stage" data-transition={subTabTransitionDir}>
      {footprintTab === "wishlist" ? (
        <FootprintWishlist
          places={wishlistPlaces}
          visitedPlaceIds={new Set(visitAreas.flatMap((area) => area.placeId && visitEntries.some(({ visit }) => visit.footprintAreaId === area.id) ? [area.placeId] : []))}
          onSelectOnMap={() => {
            changeFootprintTab("map");
            setMapPickHint(true);
          }}
          onUpdate={onUpdateFavorite}
          onRecordVisit={recordPlace}
        />
      ) : footprintTab === "review" ? (
        <FootprintReview
          local={useLocalVisits}
          mediaAssets={serverMediaAssets}
          entries={visitEntries}
          places={enrichedVisitAreas}
          selectedDay={reviewDay}
          onSelectDay={setReviewDay}
          onOpenVisit={openVisitDetail}
        />
      ) : footprintTab === "visits" ? (
        <div className="footprint-visit-panel" role="tabpanel" aria-label="到访回看">
          <FootprintVisitList
            entries={visitEntries}
            onOpenVisit={openVisitDetail}
            places={enrichedVisitAreas}
            mediaAssets={serverMediaAssets}
            local={useLocalVisits}
            showPlace
            controls={{
              grouping: visitGrouping, sorting: visitSorting,
              onGroupingChange: setVisitGrouping, onSortingChange: setVisitSorting
            }}
            collapsible={{
              disclosure: visitDisclosureByGrouping[visitGrouping],
              onToggleGroup: (groupKey, isFirstGroup) => setVisitDisclosureByGrouping((current) => ({
                ...current,
                [visitGrouping]: toggleVisitGroup(current[visitGrouping], groupKey, isFirstGroup)
              })),
              onShowMore: (groupKey) => setVisitDisclosureByGrouping((current) => ({
                ...current,
                [visitGrouping]: expandMoreVisitsInGroup(current[visitGrouping], groupKey)
              }))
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
      <MapViewport view={mapView}>
        <FootprintInteractiveMap
          mapCenter={mapCenter}
          expanded={mapView.expanded}
          target={mapView.target}
          preview={!serverActiveMemberId}
          partnerLocation={partnerLocation}
          savedPlaces={mapPlaceMarkers}
          onOpenPlace={openMapPlace}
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
      </MapViewport>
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
          {!partnerLocation && serverMembers.length > 1 && (
            <div className="resting-cat">
              <IllustratedFootprintCat variant={partnerCatVariant} />
              <span>TA 暂未共享位置</span>
            </div>
          )}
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
        <AppModal label={selectedServerMapArea.name} title={selectedServerMapArea.name} eyebrow="待探索"
          onClose={() => setSelectedServerMapAreaId("")}>
          {selectedServerMapArea.visibility === "shared" && selectedServerMapProposal && selectedServerMapProposal.status !== "abandoned" &&
            <button className="footprint-visit-primary" disabled={isServerFootprintBusy}
              onClick={() => onLightServerPlannedArea(selectedServerMapArea)}>点亮待探索区域</button>}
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
            <div className="footprint-linked-item" aria-label="足迹关联记录">
              <small>已关联共享记录</small>
              <p>{selectedServerMapRecord.content}</p>
              <button
                className="ghost-button"
                type="button"
                onClick={() => onOpenServerRelatedRecord(selectedServerMapRecord.id)}
              >
                <BookOpen size={15} />
                查看关联记录
              </button>
            </div>
          ) : selectedServerMapArea.relatedRecordId ? (
            <small>已关联记录（当前视角不可见）</small>
          ) : null}
          {selectedServerMapMemory ? (
            <div className="footprint-linked-item" aria-label="足迹关联记忆">
              <small>已关联记忆卡片</small>
              <strong>{selectedServerMapMemory.title}</strong>
              <button
                className="ghost-button"
                type="button"
                onClick={() => onOpenServerRelatedMemory(selectedServerMapMemory.id)}
              >
                <Eye size={15} />
                查看关联记忆
              </button>
            </div>
          ) : selectedServerMapArea.relatedMemoryCardId ? (
            <small>已关联记忆（当前视角不可见）</small>
          ) : null}
        </AppModal>
      ) : null}



      {serverActiveMemberId ? (["shared", "private"] as const).map((visibility) => {
        const items = serverAreas.filter((area) => area.visibility === visibility);
        if (visibility === "private" && !items.length) return null;
        const title = visibility === "shared" ? "共同足迹" : "私密地点";
        const scope = visibility === "shared" ? "server-shared" : "server-private";
        return (
          <FootprintAreaSection
            key={visibility}
            title={title}
            areas={items}
            visits={visitEntries}
            mediaAssets={serverMediaAssets}
            empty={<p className="footprint-empty">在地图上点选地点，记下第一次到访。</p>}
            onOpenArea={openServerArea}
            onViewAll={() => setAllAreasScope(scope)}
          />
        );
      }) : (
      <div className="footprint-area-sections">
        <FootprintAreaSection
          title="已点亮区域"
          areas={litAreas}
          visits={visitEntries}
          mediaAssets={[]}
          empty={showExample ? <OnboardingExample kind="place" /> : <p className="footprint-empty">还没有共同区域。到访后可以手动点亮一个片区。</p>}
          onOpenArea={openLocalArea}
          onViewAll={() => setAllAreasScope("local-lit")}
        />

        <FootprintAreaSection
          title="待探索区域"
          areas={plannedAreas}
          visits={visitEntries}
          mediaAssets={[]}
          empty={<p className="footprint-empty">接下附近探索灵感后，会先出现在这里；真正点亮前不算共同足迹。</p>}
          onOpenArea={openLocalArea}
          onViewAll={() => setAllAreasScope("local-planned")}
        />
      </div>
      )}

      {selectedArea?.source === "proposal" ? (
        <article className="footprint-detail" aria-label="足迹区域详情">
          <span>待探索区域</span>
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
          <button className="ghost-button" type="button" onClick={() => onLightPlannedArea(selectedArea.id)}>
            <MapPin size={15} />
            点亮此支线
          </button>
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
              {deleteLabel(selectedArea)}
            </button>
          </div>
        </article>
      ) : null}

        </>
      )}
      </div>

      {allAreasModal ? (
        <FootprintAllAreasModal
          title={allAreasModal.title}
          areas={allAreasModal.areas}
          visits={visitEntries}
          mediaAssets={allAreasModal.mediaAssets}
          onOpenArea={allAreasModal.onOpenArea}
          onClose={() => setAllAreasScope(null)}
        />
      ) : null}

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
          onRecordVisit={async () => {
            const resolved = await ensurePlaceRegion(selectedPlace);
            recordPlace(placeForFavorite(resolved));
          }}
          inWishlist={wishlistPlaces.some((favorite) => favorite.placeId === selectedPlace.id)}
          onAddToWishlist={async () => {
            const resolved = await ensurePlaceRegion(selectedPlace);
            return onUpdateFavorite(placeForFavorite(resolved), "want");
          }}
          onClose={() => setSelectedPlace(null)}
        >
          {sharedSelectedPlace ? <FootprintVisitList
            places={visitAreas}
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
          expandOrigin={areaExpandOriginRef.current}
          onSave={(note, file, removeCover) => saveAreaEditor(editingLocalArea, note, file, removeCover)}
          onClose={() => {
            areaExpandOriginRef.current = undefined;
            setEditingLocalAreaId(null);
          }}
          visitHistory={renderAreaVisitHistory(editingLocalArea)}
        >
          <AreaLinks area={editingLocalArea} memories={memories} records={records}
            openMemory={onOpenRelatedMemory} openRecord={onOpenRelatedRecord} />
          {editingProposal && (
            <div className="footprint-linked-item" aria-label="足迹关联提案">
              <strong>{editingProposal.title}</strong>
              <small>{proposalLabels[editingProposal.kind]} · {statusLabels[editingProposal.status]}</small>
              <button className="ghost-button" type="button" onClick={() => onOpenRelatedProposal(editingProposal.id)}>
                <Swords size={15} />查看关联提案
              </button>
            </div>
          )}
          {editingLocalArea.deleteRequestedBy ? (
            <p className="footprint-delete-note">{actorLabels[editingLocalArea.deleteRequestedBy]} 已发起删除请求，需要另一方同意后才会移除。</p>
          ) : null}
          <div className="footprint-dialog-extra-actions">
            <small>{editingLocalArea.visibility === "shared" ? "双方可见" : "仅自己可见"}</small>
            {!editingLocalArea.relatedMemoryId ? <button className="ghost-button" type="button" onClick={() => onSaveAreaAsMemory(editingLocalArea)}><ClipboardList size={15} />存入记忆</button> : null}
            {editingLocalArea.visibility === "private" && editingLocalArea.createdBy === activeActor ? <button className="ghost-button" type="button" onClick={() => onShareArea(editingLocalArea.id)}><Users size={15} />转为共享</button> : null}
            <button className="ghost-button danger" type="button" onClick={() => onDeleteArea(editingLocalArea.id)}>{deleteLabel(editingLocalArea)}</button>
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
          expandOrigin={areaExpandOriginRef.current}
          onSave={(note, file, removeCover) => saveAreaEditor(editingServerArea, note, file, removeCover)}
          onClose={() => {
            areaExpandOriginRef.current = undefined;
            setEditingServerAreaId(null);
          }}
          visitHistory={renderAreaVisitHistory(editingServerArea)}
        >
          <AreaLinks area={editingServerArea} memories={serverMemories} records={serverRecords}
            openMemory={onOpenServerRelatedMemory} openRecord={onOpenServerRelatedRecord} />
          <small>
            {editingServerArea.visibility === "shared" ? "双方可见" : "仅自己可见"}（半径约 {editingServerArea.radiusMeters}m），更新于 {new Date(editingServerArea.updatedAt).toLocaleString("zh-CN", { hour12: false })}
          </small>
          {editingServerArea.deleteRequestedBy ? (
            <p className="footprint-delete-note">
              {serverMemberNames.get(editingServerArea.deleteRequestedBy) ?? "成员"} 已发起删除请求，需要另一方同意后才会移除。
            </p>
          ) : null}
          <AreaActions area={editingServerArea} memberId={serverActiveMemberId} busy={isServerFootprintBusy}
            remember={onSaveServerAreaAsMemory} inspire={onGenerateServerAreaInspiration}
            share={onShareServerPrivateArea} remove={onDeleteServerPrivateArea} request={onUpdateServerAreaDeleteRequest} />
        </FootprintAreaEditorDialog>
      ) : null}
      {visitTarget ? (
        <FootprintVisitComposer
          placeName={visitTarget.name}
          onPrivate={privatePlace ? async () => {
            if (!visitAreas.some(area => area.visibility === "private" && area.placeId === privatePlace.placeId)) {
              await onSavePrivatePlace(privatePlace);
            }
          } : undefined}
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

function AreaLinks({ area, memories, records, openMemory, openRecord }: {
  area: FootprintArea | V3FootprintArea;
  memories: readonly Pick<MemoryCard, "id" | "title">[];
  records: readonly Pick<SharedRecord, "id" | "content">[];
  openMemory: (id: string) => void;
  openRecord: (id: string) => void;
}) {
  const memoryId = "spaceId" in area ? area.relatedMemoryCardId : area.relatedMemoryId;
  const recordId = area.relatedRecordId;
  if (!memoryId && !recordId) return null;
  return (
    <div className="footprint-linked-item" aria-label="足迹关联内容">
      {memoryId && <strong>{memories.find(item => item.id === memoryId)?.title ?? "已关联记忆卡片"}</strong>}
      {recordId && <p>{records.find(item => item.id === recordId)?.content ?? "已关联共享记录"}</p>}
      {memoryId && <button className="ghost-button" type="button" onClick={() => openMemory(memoryId)}>查看关联记忆</button>}
      {recordId && <button className="ghost-button" type="button" onClick={() => openRecord(recordId)}>查看关联记录</button>}
    </div>
  );
}
