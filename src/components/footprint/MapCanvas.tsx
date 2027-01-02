import {feedback} from "../../ui/feedback";
import { lookupAmapPoint } from "../../services/amapClient";
import { Fragment, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { LocateFixed } from "lucide-react";
import L, { type LatLngExpression, type Map as LeafletMap } from "leaflet";
import type { FootprintCatVariant, V3FootprintLocationState } from "../../../shared/partnerSpaceContracts";
import { useMapService } from "../MapService";
import { mapPoint } from "../../services/placeSearch";
import { PlaceSearch } from "./PlaceSearch";
import type { MapTarget } from "./MapViewport";
import {
  buildFootprintMapFitPadding, buildFootprintMapParticipants, resolveFootprintMapMaxComfortZoom,
  type FootprintMapCenter
} from "../../services/footprintMapProvider";
import {
  convertPointsToBaidu,
  createCustomFootprintPlace,
  loadBaiduMapApi,
  resolveBaiduPointRegion,
  searchBaiduPlacesAtPoint,
  toBaiduPoint,
  type BaiduMap,
  type BaiduMapEvent,
  type BaiduMapApi,
  type BaiduGeolocationControl,
  type BaiduMapPoint,
  type FootprintPlace
} from "../../services/baiduMapSdk";
import { lookupOsmPlaceAtPoint } from "../../services/osmMapService";
import { layoutPlaceMarkers, PlaceMarkerList, type FootprintMapPlaceMarker } from "./PlaceMarkers";

export type { FootprintMapPlaceMarker } from "./PlaceMarkers";

export function IllustratedFootprintCat({ variant }: { variant: FootprintCatVariant }) {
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
  target?: MapTarget;
  expanded: boolean;
  mapCenter: FootprintMapCenter;
  partnerLocation: V3FootprintLocationState | null;
  preview: boolean;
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

export function FootprintInteractiveMap(props: FootprintInteractiveMapProps) {
  const { provider: footprintMapProvider, apiKey: footprintMapApiKey } = useMapService();
  const [groupIds, setGroupIds] = useState<Set<string> | null>(null);
  const { savedPlaces, onSelectSavedPlace, mapCenter, partnerLocation, preview } = props;
  const participants = useMemo(() => buildFootprintMapParticipants(mapCenter, partnerLocation ?? undefined, {
    includeDemoPartner: preview && mapCenter.source !== "foreground"
  }), [preview, mapCenter, partnerLocation]);
  const showSelf = preview || mapCenter.source === "foreground" || mapCenter.source === "manualCalibration";
  const group = groupIds ? savedPlaces.filter(place => groupIds.has(place.id) && (place.isLit || place.isFavorite)) : [];
  const showGroup = (places: FootprintMapPlaceMarker[]) => setGroupIds(new Set(places.map(place => place.id)));
  return (
    <>
      {footprintMapProvider === "baidu"
        ? <FootprintBaiduMap {...props} participants={participants} showSelf={showSelf} apiKey={footprintMapApiKey} showGroup={showGroup} />
        : <FootprintLeafletMap {...props} participants={participants} showSelf={showSelf} showGroup={showGroup} />}
      {group.length > 0 && (
        <PlaceMarkerList places={group} onSelect={onSelectSavedPlace} onClose={() => setGroupIds(null)} />
      )}
      <div className="footprint-map-places-accessible" aria-label="足迹地图地点标记">
        {savedPlaces.map(place => {
          const status = place.isLit ? "已点亮" : "待探索";
          return (
            <Fragment key={place.id}>
              {(place.isLit || place.isPlanned) && (
                <button type="button" aria-label={status + "地图标记"}
                  onClick={() => onSelectSavedPlace(place.litTargetId ?? place.id)}>
                  {status}：{place.name}
                </button>
              )}
              {place.isFavorite && (
                <button type="button" aria-label="收藏地图标记"
                  onClick={() => onSelectSavedPlace(place.favoriteTargetId ?? place.id)}>
                  收藏地点：{place.name}
                </button>
              )}
            </Fragment>
          );
        })}
      </div>
    </>
  );
}

type MapCanvasProps = FootprintInteractiveMapProps & {
  participants: ReturnType<typeof buildFootprintMapParticipants>;
  showSelf: boolean;
  showGroup: (places: FootprintMapPlaceMarker[]) => void;
};

function FootprintBaiduMap({
  target, expanded, showGroup,
  apiKey,
  mapCenter,
  participants, showSelf,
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
}: MapCanvasProps & { apiKey: string }) {
  const { mapStyleConfig, amapUser, searchPending } = useMapService();
  const mapElementRef = useRef<HTMLDivElement | null>(null);
  const scaleBarRef = useRef<HTMLSpanElement | null>(null);
  const mapRef = useRef<BaiduMap | null>(null);
  const geolocationControlRef = useRef<BaiduGeolocationControl | null>(null);
  const userHasMovedMapRef = useRef(false);
  const accuracyCircleRef = useRef<unknown>(null);
  const selectSaved = useEffectEvent(onSelectSavedPlace);
  const openGroup = useEffectEvent(showGroup);
  const [api, setApi] = useState<BaiduMapApi | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isPlaceSearchBusy, setIsPlaceSearchBusy] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const locationTimeoutRef = useRef<number | null>(null);
  const searchSequenceRef = useRef(0);
  const maxComfortZoom = resolveFootprintMapMaxComfortZoom(mapCenter.lat);
  const [baiduParticipants, setBaiduParticipants] = useState<Partial<Record<"self" | "partner", BaiduMapPoint>>>({});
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
        locatedAt: Date.now(),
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
    const resize = new ResizeObserver(() => map.checkResize?.());
    resize.observe(mapElementRef.current);

    return () => {
      resize.disconnect();
      map.clearOverlays();
      mapElementRef.current?.replaceChildren();
      mapRef.current = null;
      geolocationControlRef.current = null;
      if (locationTimeoutRef.current !== null) window.clearTimeout(locationTimeoutRef.current);
      accuracyCircleRef.current = null;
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
    const viewport = mapElementRef.current;
    if (!api || !map || !viewport || savedPlaces.length === 0) return;
    let cancelled = false;
    let overlays: unknown[] = [];
    const events = ["zoomend", "moveend", "resize"];
    let redraw: (() => void) | undefined;
    void convertPointsToBaidu(api, savedPlaces)
      .then(converted => {
        if (cancelled) return;
        const points = savedPlaces.map((place, index) => ({ place, point: toBaiduPoint(api, converted[index]) }));
        redraw = () => {
          const zoom = map.getZoom();
          const maxZoom = Math.min(maxComfortZoom, map.getMapType?.().getMaxZoom() ?? maxComfortZoom);
          const groups = layoutPlaceMarkers(points, point => map.pointToPixel(point), viewport, zoom, maxZoom, {
            select: id => selectSaved(id),
            list: items => openGroup(items),
            zoomTo: (point, level) => {
              userHasMovedMapRef.current = true;
              map.centerAndZoom(point, level);
            }
          });
          overlays.forEach(overlay => map.removeOverlay(overlay));
          overlays = groups.map(({ point, size, html, activate }) => {
            const marker = new api.Label(html, point, { offset: new api.Size(-size / 2, -size / 2) });
            // 百度的标注和底图可能在同一轮事件中都收到点击。
            let handling = false;
            marker.__activateFootprint = () => {
              if (handling) return;
              handling = true;
              queueMicrotask(() => { handling = false; });
              feedback("selection","control");
              activate();
            };
            marker.addEventListener("click", marker.__activateFootprint);
            marker.setStyle({
              width: size + "px", height: size + "px",
              background: "transparent", border: "none", padding: "0", cursor: "pointer"
            });
            map.addOverlay(marker);
            return marker;
          });
        };
        redraw();
        for (const event of events) map.addEventListener(event, redraw);
      })
      .catch(() => {
        if (!cancelled) setLoadError("已保存足迹的坐标转换失败，暂时无法显示地点标记。");
      });

    return () => {
      cancelled = true;
      if (redraw) {
        for (const event of events) map.removeEventListener(event, redraw);
      }
      overlays.forEach(overlay => map.removeOverlay(overlay));
    };
  }, [api, savedPlaces, maxComfortZoom]);

  useEffect(() => {
    const map = mapRef.current;
    if (!api || !map) return;

    const handleMapClick = (event: BaiduMapEvent) => {
      if (searchPending) return;
      if (event.overlay?.__activateFootprint) return event.overlay.__activateFootprint();

      const sequence = ++searchSequenceRef.current;
      setIsPlaceSearchBusy(true);
      const places = amapUser ? lookupAmapPoint(amapUser, {lat:event.point.lat, lng:event.point.lng,coordinateSystem:"bd09"})
        : searchBaiduPlacesAtPoint(api, map, event.point);
      void places
        .then(async (places) => {
          if (sequence !== searchSequenceRef.current) return;
          if (places.length) {
            selectPlace(places[0]);
            return;
          }
          const region = !amapUser
            ? await resolveBaiduPointRegion(api, { lat: event.point.lat, lng: event.point.lng, coordinateSystem: "bd09" }).catch(() => undefined)
            : undefined;
          if (sequence !== searchSequenceRef.current) return;
          selectPlace(createCustomFootprintPlace(event.point.lat, event.point.lng, "bd09", {
            city: region?.city,
            address: [region?.city, region?.district].filter(Boolean).join(" ") || undefined
          }));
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
  }, [api, amapUser, searchPending]);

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

  useEffect(() => {
    const map = mapRef.current;
    if (!expanded || !map?.getCenter) return;
    const before = map.getCenter();
    const zoom = map.getZoom();
    return () => { if (mapRef.current === map) map.centerAndZoom(before, zoom); };
  }, [api, expanded]);

  useEffect(() => {
    const map = mapRef.current;
    if (!api || !map || !target) return;
    userHasMovedMapRef.current = true;
    const point = toBaiduPoint(api, mapPoint(target, "bd09"));
    map.centerAndZoom(point, 17);
    const text = document.createElement("span");
    text.textContent = target.name;
    const label = new api.Label(text.innerHTML, point, { offset: new api.Size(-28, -54) });
    const themeStyles = getComputedStyle(document.documentElement);
    const labelBg = themeStyles.getPropertyValue("--surface").trim() || "#fffefb";
    const labelColor = themeStyles.getPropertyValue("--accent-ink").trim() || "#8c391e";
    const labelBorder = themeStyles.getPropertyValue("--accent").trim() || "#bd512e";
    label.setStyle({ background: labelBg, color: labelColor, border: `2px solid ${labelBorder}`, borderRadius: "12px", padding: "6px 10px" });
    label.addEventListener("click", () => selectSaved(target.id));
    map.addOverlay(label);
    return () => map.removeOverlay(label);
  }, [api, target]);

  function selectPlace(place: FootprintPlace) {
    const map = mapRef.current;
    const activeApi = api;
    if (!map || !activeApi) return;
    const point = new activeApi.Point(place.lng, place.lat);
    userHasMovedMapRef.current = true;
    map.centerAndZoom(point, Math.min(Math.max(map.getZoom(), 16), maxComfortZoom));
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
      <PlaceSearch center={mapCenter} onPosition={point => {
        if (!api || !mapRef.current) return;
        userHasMovedMapRef.current = true;
        const location = mapPoint(point, "bd09");
        mapRef.current.centerAndZoom(toBaiduPoint(api, location), point.zoom);
        onLocate({ ...point, ...location });
      }} map={mapRef} api={api} picking={isPlaceSearchBusy} sequence={searchSequenceRef} onSelect={selectPlace} />
      {locationError && <div className="footprint-map-error footprint-location-error">{locationError}</div>}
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
        {showSelf && <div
          className={`cat-marker leaflet-cat self ${selfCatClass}`}
            style={{ left: markerPositions.self?.x ?? 0, top: markerPositions.self?.y ?? 0 }}
          aria-label={selfCatLabel}
        >
          <IllustratedFootprintCat variant={selfCatVariant} />
          <span className="cat-label">我</span>
        </div>}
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
  target, expanded, showGroup,
  mapCenter,
  participants, showSelf,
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
}: MapCanvasProps) {
  const { mapStyleConfig, amapUser, searchPending } = useMapService();
  const mapElementRef = useRef<HTMLDivElement | null>(null);
  const scaleBarRef = useRef<HTMLSpanElement | null>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const accuracyCircleRef = useRef<L.Circle | null>(null);
  const pickedPinRef = useRef<L.Marker | null>(null);
  const userHasMovedMapRef = useRef(false);
  const onOpenPlaceRef = useRef(onOpenPlace);
  onOpenPlaceRef.current = onOpenPlace;
  const searchSequenceRef = useRef(0);
  const [isPlaceSearchBusy, setIsPlaceSearchBusy] = useState(false);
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
    onOpenPlaceRef.current(place);
  }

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
    const resize = new ResizeObserver(() => map.invalidateSize({ animate: false }));
    resize.observe(mapElementRef.current);

    return () => {
      resize.disconnect();
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      accuracyCircleRef.current = null;
      pickedPinRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!expanded || !map) return;
    const before = map.getCenter();
    const zoom = map.getZoom();
    return () => { if (mapRef.current === map) map.setView(before, zoom, { animate: false }); };
  }, [expanded]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !target) return;
    userHasMovedMapRef.current = true;
    const point = mapPoint(target, "wgs84");
    const coord = L.latLng(point.lat, point.lng);
    const name = document.createElement("strong");
    name.textContent = target.name;
    const label = L.tooltip({ permanent: true, direction: "top", offset: [0, -18], className: "map-target" })
      .setLatLng(coord).setContent(name).addTo(map);
    const ringColor = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || "#bd512e";
    const ring = L.circleMarker(coord, { radius: 20, color: ringColor, weight: 2, fillOpacity: 0.16, interactive: false }).addTo(map);
    map.setView(coord, Math.min(17, map.getMaxZoom()), { animate: false });
    return () => { label.remove(); ring.remove(); };
  }, [target]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const handleMapClick = (event: L.LeafletMouseEvent) => {
      if (searchPending) return;
      const { lat, lng } = event.latlng;
      const sequence = ++searchSequenceRef.current;
      userHasMovedMapRef.current = true;
      showPickedPin(map, lat, lng);
      setIsPlaceSearchBusy(true);
      const picked = amapUser ? lookupAmapPoint(amapUser,{lat,lng,coordinateSystem:"wgs84"})
        .then(items=>items[0]).catch(()=>createCustomFootprintPlace(lat,lng,"wgs84"))
        : lookupOsmPlaceAtPoint(lat,lng);
      void picked
        .then((place) => {
          if (sequence !== searchSequenceRef.current) return;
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
  }, [amapUser, searchPending]);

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

  const selectSaved = useEffectEvent(onSelectSavedPlace);
  const openGroup = useEffectEvent(showGroup);

  useEffect(() => {
    const map = mapRef.current;
    const viewport = mapElementRef.current;
    if (!map || !viewport) return;
    const points = savedPlaces.map(place => {
      const point = mapPoint(place, "wgs84");
      return { place, point: L.latLng(point.lat, point.lng) };
    });
    const layer = L.layerGroup().addTo(map);
    const redraw = () => {
      // 聚合使用浮点像素，避免将不足一像素的不同坐标误判为同址。
      const origin = map.getPixelBounds().getTopLeft();
      const groups = layoutPlaceMarkers(
        points, point => map.project(point).subtract(origin), viewport, map.getZoom(), map.getMaxZoom(), {
          select: id => selectSaved(id),
          list: items => openGroup(items),
          zoomTo: (point, level) => {
            userHasMovedMapRef.current = true;
            map.flyTo(point, level, { duration: 0.4 });
          }
        }
      );
      layer.clearLayers();
      for (const { point, size, html, title, activate } of groups) {
        const tooltip = document.createElement("span");
        tooltip.textContent = title;
        L.marker(point, {
          icon: L.divIcon({ className: "footprint-marker", html, iconSize: [size, size] })
        }).bindTooltip(tooltip).on("click", () => { feedback("selection","control"); activate(); }).addTo(layer);
      }
    };
    redraw();
    map.on("moveend resize", redraw);
    return () => {
      map.off("moveend resize", redraw);
      layer.remove();
    };
  }, [savedPlaces, maxComfortZoom]);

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
          locatedAt: position.timestamp,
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

  return (
    <>
      <div className="footprint-leaflet-map" ref={mapElementRef} aria-hidden="true" />
      <PlaceSearch center={mapCenter} onPosition={point => {
        userHasMovedMapRef.current = true;
        mapRef.current?.setView([point.lat, point.lng], point.zoom, { animate: false });
        onLocate(point);
      }} picking={isPlaceSearchBusy} sequence={searchSequenceRef} onSelect={selectPlace} />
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
        {showSelf && <div
          className={`cat-marker leaflet-cat self ${selfCatClass}`}
          style={{ left: markerPositions.self.x, top: markerPositions.self.y }}
          aria-label={selfCatLabel}
        >
          <IllustratedFootprintCat variant={selfCatVariant} />
          <span className="cat-label">我</span>
        </div>}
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
