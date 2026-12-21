import { useMapService } from "../MapService";
import { AmapError, requestAmap } from "../../services/amapClient";
import { Search } from "lucide-react";
import { useEffect, useRef, useState, type RefObject } from "react";
import { requestForegroundFootprintPosition, type FootprintMapCenter } from "../../services/footprintMapProvider";
import { resolveBaiduInspirationLocation, searchBaiduPlaces, type BaiduMapApi, type BaiduMap, type FootprintPlace } from "../../services/baiduMapSdk";
import { lookupOsmPlaceAtPoint, searchOsmPlaces } from "../../services/osmMapService";
import { distanceLabel, mapPoint, type PlaceScope } from "../../services/placeSearch";

export function PlaceSearch({ center, onPosition, onSelect, api, map, picking, sequence }: {
  center: FootprintMapCenter; onPosition: (point: FootprintMapCenter) => void; onSelect: (place: FootprintPlace) => void;
  api?: BaiduMapApi | null; map?: RefObject<BaiduMap | null>;
  picking: boolean; sequence: { current: number };
}) {
  const {amapUser,amap,searchPending,setAmap} = useMapService();
  const root = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<FootprintPlace[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const cached = useRef<{at: number; point: FootprintMapCenter; city?: string} | undefined>(undefined);
  const timer = useRef<number | undefined>(undefined);
  const composing = useRef(false);
  const pending = useRef<AbortController | undefined>(undefined);
  const fix = useRef<{point: FootprintMapCenter; at: number} | null>(null);
  useEffect(() => {
    if (center.source === "foreground") fix.current = { point:center, at:center.locatedAt ?? Date.now() };
  }, [center]);

  useEffect(() => {
    const close = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) {
        setOpen(false);
        clearTimeout(timer.current);
      }
    };
    document.addEventListener("pointerdown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      clearTimeout(timer.current);
      pending.current?.abort();
      sequence.current++;
    };
  }, [sequence]);

  useEffect(() => {
    if (picking) {
      clearTimeout(timer.current);
      pending.current?.abort();
      setOpen(false);
      setBusy(false);
      setQuery("");
      setResults([]);
      setError("");
    }
  }, [picking]);

  async function nearby(signal: AbortSignal): Promise<(PlaceScope & { near: NonNullable<PlaceScope["near"]> }) | undefined> {
    const previous = cached.current;
    const recent = fix.current && (!previous || fix.current.at > previous.at) ? fix.current : previous;
    const point = recent && Date.now() - recent.at < 180000
      ? recent.point : (await requestForegroundFootprintPosition(navigator.geolocation)).center;
    signal.throwIfAborted();
    if (!point) return;
    if (point !== recent?.point) onPosition(point);
    const near = mapPoint(point, api && !amapUser ? "bd09" : "wgs84");
    if (amapUser) {
      cached.current = {point, at:point.locatedAt ?? Date.now()};
      return {near};
    }
    if (previous?.point === point) return { near, city: previous.city };
    const city = api
      ? (await Promise.race([resolveBaiduInspirationLocation(api, near), new Promise<undefined>(resolve => setTimeout(resolve, 4500))]))?.city
      : (await lookupOsmPlaceAtPoint(near.lat, near.lng)).city;
    signal.throwIfAborted();
    cached.current = { point, city, at: point.locatedAt ?? Date.now() };
    return { near, city };
  }

  async function run(text: string) {
    clearTimeout(timer.current);
    if (composing.current || searchPending || !text.trim() || (map && (!api || !map.current))) return;
    const current = ++sequence.current;
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError("");
    setOpen(true);
    setResults([]);
    try {
      const area = await nearby(controller.signal);
      if (sequence.current !== current) return;
      if (!area) {
        setError("请开启定位权限后搜索附近地点。");
        return;
      }
      let found: FootprintPlace[];
      if (amapUser) {
        const result = await requestAmap(amapUser, { action:"search", keyword:text, ...area },controller.signal);
        area.city = result.city;
        found = api ? result.places.map(place => ({...place, ...mapPoint(place,"bd09")})) : result.places;
      } else {
        found = api && map?.current
          ? await searchBaiduPlaces(api, map.current, text, area.near, area.city, controller.signal)
          : await searchOsmPlaces(text, { ...area.near, city: area.city }, undefined, controller.signal);
      }
      if (sequence.current !== current) return;
      setResults(found);
      if (!found.length) setError(`${area.city || "附近"}未找到地点，请换个关键词或直接点地图。`);
    } catch (e) {
      if (sequence.current === current) setError(e instanceof AmapError ? e.message : "暂时无法搜索，请重试或在地图上选点。");
    } finally {
      if (sequence.current === current) setBusy(false);
    }
  }

  function changeQuery(text: string) {
    pending.current?.abort();
    sequence.current++;
    clearTimeout(timer.current);
    setQuery(text);
    setResults([]);
    setBusy(false);
    setError("");
    const baiduReady = api && (center.source === "foreground" || cached.current);
    // 高德与百度支持输入后自动检索，公共 Nominatim 仍使用主动提交。
    if (!composing.current && !searchPending && text.trim() && (amapUser || baiduReady)) {
      timer.current = window.setTimeout(() => void run(text), amapUser ? 600 : 420);
    }
  }

  return <div ref={root} className="footprint-place-search" aria-label="足迹地点搜索">
    <form onSubmit={event => { event.preventDefault(); void run(query); }}>
      <input type="search" maxLength={80} value={query} disabled={searchPending || api === null} placeholder={amapUser ? "高德搜地点" : "搜索小店或地点"} aria-label="搜索地图位置"
        onFocus={() => setOpen(true)}
        onCompositionStart={() => {
          composing.current = true;
          clearTimeout(timer.current);
        }}
        onCompositionEnd={event => {
          composing.current = false;
          changeQuery(event.currentTarget.value);
        }}
        onChange={event => changeQuery(event.currentTarget.value)}/>
      <button type="submit" aria-label="搜索地点" disabled={busy || !query.trim() || api === null || searchPending}><Search size={16}/></button>
    </form>
    {searchPending && <div className="footprint-place-search-status">
      {amap === undefined ? "正在读取搜索设置…" : <button onClick={() => setAmap({configured:false,enabled:false})}>设置读取失败，本次改用底图搜索</button>}
    </div>}
    {(busy || picking) && <p className="footprint-place-search-status">正在查询地点…</p>}
    {open && error && <p className="footprint-place-search-status error">{error}</p>}
    {open && results.length > 0 && <div className="footprint-place-results" aria-label="地图位置搜索结果">
      {results.map(place => <button type="button" key={place.id} onClick={() => { setOpen(false); onSelect(place); }}>
        <strong>{place.name}</strong>
        <small>{[distanceLabel(place.distanceMeters), place.address || place.city].filter(Boolean).join(" · ")}</small>
      </button>)}
    </div>}
  </div>;
}
