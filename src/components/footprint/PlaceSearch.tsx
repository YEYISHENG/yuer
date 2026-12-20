import { useMapService } from "../MapService";
import { AmapError, requestAmap } from "../../services/amapClient";
import { Search } from "lucide-react";
import { useEffect, useRef, useState, type RefObject } from "react";
import { requestForegroundFootprintPosition, type FootprintMapCenter } from "../../services/footprintMapProvider";
import { resolveBaiduInspirationLocation, searchBaiduPlaces, type BaiduMapApi, type BaiduMap, type FootprintPlace } from "../../services/baiduMapSdk";
import { lookupOsmPlaceAtPoint, searchOsmPlaces } from "../../services/osmMapService";
import { distanceLabel, mapPoint, type PlaceScope } from "../../services/placeSearch";

type Scope = "nearby" | "city" | "all";

export function PlaceSearch({ center, onPosition, onSelect, api, map, picking, sequence }: {
  center: FootprintMapCenter; onPosition: (point: FootprintMapCenter) => void; onSelect: (place: FootprintPlace) => void;
  api?: BaiduMapApi | null; map?: RefObject<BaiduMap | null>;
  picking: boolean; sequence: { current: number };
}) {
  const {amapUser,amap,searchPending,setAmap} = useMapService();
  const root = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState<Scope>("nearby");
  const [city, setCity] = useState("");
  const [draftCity, setDraftCity] = useState("");
  const [detected, setDetected] = useState("");
  const [editing, setEditing] = useState(false);
  const [results, setResults] = useState<FootprintPlace[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const cached = useRef<{at: number; point: FootprintMapCenter; city?: string} | undefined>(undefined);
  const timer = useRef<number | undefined>(undefined);
  const pending = useRef<AbortController | undefined>(undefined);
  const fix = useRef<{point: FootprintMapCenter; at: number} | null>(null);
  useEffect(() => {
    if (center.source === "foreground") fix.current = { point:center, at:center.locatedAt ?? Date.now() };
  }, [center]);

  useEffect(() => {
    const close = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) {
        setEditing(false);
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
      pending.current?.abort();
      setOpen(false);
      setBusy(false);
      setQuery("");
      setResults([]);
      setError("");
    }
  }, [picking]);

  async function nearby(force: boolean, signal: AbortSignal): Promise<PlaceScope | undefined> {
    const previous = cached.current;
    const recent = fix.current && (!previous || fix.current.at > previous.at) ? fix.current : previous;
    const point = !force && recent && Date.now() - recent.at < 180000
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

  async function run(text: string, mode: Scope, chosen = city, force = false) {
    clearTimeout(timer.current);
    if (searchPending || !text.trim() || (map && (!api || !map.current))) return;
    const current = ++sequence.current;
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError("");
    setOpen(true);
    setResults([]);
    try {
      const area: PlaceScope | undefined = mode === "nearby" ? await nearby(force, controller.signal) : mode === "city" ? { city: chosen.trim() } : {};
      if (sequence.current !== current) return;
      if (!area || (mode === "city" && !area.city)) {
        setError("请填写城市，或允许定位后搜索附近。");
        setEditing(true);
        return;
      }
      let found: FootprintPlace[];
      if (amapUser) {
        const result = await requestAmap(amapUser, { action:"search", keyword:text, ...area, all:mode==="all" },controller.signal);
        area.city = result.city;
        found = api ? result.places.map(place => ({...place, ...mapPoint(place,"bd09")})) : result.places;
      } else {
        found = api && map?.current
          ? await searchBaiduPlaces(api, map.current, text, area.near, area.city, controller.signal)
          : await searchOsmPlaces(text, area.near ? { ...area.near, city: area.city } : area.city ? { city: area.city } : undefined, undefined, controller.signal);
      }
      if (sequence.current !== current) return;
      if (mode === "nearby") setDetected(area.city ?? "");
      setResults(found);
      if (!found.length) setError(`${area.city || (area.near ? "附近" : "")}未找到地点，可切换城市或直接点地图。`);
    } catch (e) {
      if (sequence.current === current) setError(e instanceof AmapError ? e.message : "暂时无法搜索，请重试或在地图上选点。");
    } finally {
      if (sequence.current === current) setBusy(false);
    }
  }

  function switchScope(mode: Scope) {
    sequence.current++;
    setScope(mode);
    setEditing(false);
    setResults([]);
    setError("");
    setBusy(false);
    if (mode === "city") setCity(draftCity.trim());
    if (mode === "nearby") {
      setDetected("");
      cached.current = undefined;
      fix.current = null;
    }
    void run(query, mode, draftCity, mode === "nearby");
  }

  return <div ref={root} className="footprint-place-search" aria-label="足迹地点搜索">
    <form onSubmit={event => { event.preventDefault(); setEditing(false); void run(query, scope); }}>
      <button type="button" className="search-city" aria-label="切换搜索城市" aria-expanded={editing}
        onClick={() => { clearTimeout(timer.current); setDraftCity(city); setEditing(!editing); setOpen(false); }}>
        {scope === "all" ? "不限" : (scope === "city" ? city : detected).replace(/市$/, "") || "附近"}
      </button>
      <input type="search" maxLength={80} value={query} placeholder={amapUser ? "高德搜地点" : "搜索小店或地点"} aria-label="搜索地图位置"
        onFocus={() => { setEditing(false); setOpen(true); }}
        onChange={event => {
          const text = event.currentTarget.value;
          pending.current?.abort();
          sequence.current++;
          clearTimeout(timer.current);
          setQuery(text); setResults([]); setBusy(false); setError("");
          // 公共 Nominatim 只在明确提交时查询。百度在已有搜索范围时提供输入联想。
          if (!searchPending && !amapUser && api && text.trim() && (scope !== "nearby" || center.source === "foreground" || cached.current)) {
            timer.current = window.setTimeout(() => void run(text, scope), 420);
          }
        }}/>
      <button type="submit" aria-label="搜索地点" disabled={busy || !query.trim() || api === null || searchPending}><Search size={16}/></button>
    </form>
    {searchPending && <div className="city-options">
      {amap === undefined ? "正在读取搜索设置…" : <button onClick={() => setAmap({configured:false,enabled:false})}>设置读取失败，本次改用底图搜索</button>}
    </div>}
    {editing && <div className="city-options">
      <form onSubmit={e => { e.preventDefault(); switchScope("city"); }}>
        <input aria-label="搜索城市名称" placeholder="输入城市，如北京" maxLength={32} value={draftCity} onChange={e => setDraftCity(e.target.value)}/>
        <button type="submit" disabled={!draftCity.trim()}>确定</button>
      </form>
      <button onClick={() => switchScope("nearby")}>定位附近</button>
      <button onClick={() => switchScope("all")}>不限城市</button>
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
