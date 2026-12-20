import { Maximize, Minimize } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { FootprintMapPoint } from "../../services/baiduMapSdk";
import { useMapService } from "../MapService";
import "./mapViewport.css";

export type MapTarget = FootprintMapPoint & { name: string; id: string };

// 历史项只记录地点标识。坐标和名称始终从当前账号可见的地图标记中读取。
function readMapView() {
  return { expanded: history.state?.footprintFullscreen === true, markerId: history.state?.markerId as string | undefined };
}

export function useMapExpansion(markers: readonly MapTarget[]) {
  const [state, setState] = useState(readMapView);
  function expand(markerId?: string) {
    if (!state.expanded) history.pushState({ footprintFullscreen: true, markerId }, "", location.href);
    setState(readMapView());
  }
  useEffect(() => {
    const sync = () => setState(readMapView());
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);
  return { expanded: state.expanded, expand, target: markers.find(marker => marker.id === state.markerId) };
}

export function MapViewport({ view, children }: { view: ReturnType<typeof useMapExpansion>; children: ReactNode }) {
  const { mapStyle, provider } = useMapService();
  const panel = useRef<HTMLDivElement>(null);
  const slot = useRef<HTMLDivElement>(null);
  const wasExpanded = useRef(false);
  const { expanded } = view;
  useLayoutEffect(() => {
    const element = panel.current;
    const host = slot.current;
    if (!element || !host || expanded === wasExpanded.current) return;
    wasExpanded.current = expanded;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // 固定原占位，只在合成层过渡，缩放和拖动状态沿用同一个地图实例。
    const box = host.getBoundingClientRect();
    const full = { transform: "none", borderRadius: "0" };
    const small = { transform: `translate(${box.left}px,${box.top}px) scale(${box.width / innerWidth},${box.height / innerHeight})`, borderRadius: "20px" };
    const frames = expanded ? [small, full] : [
      { transform: `translate(${-box.left}px,${-box.top}px) scale(${innerWidth / box.width},${innerHeight / box.height})`, borderRadius:"0" },
      { transform: "none", borderRadius: "20px" }
    ];
    const animation = element.animate(frames, { duration: 350, easing: "cubic-bezier(.22,.75,.18,1)" });
    return () => animation.cancel();
  }, [expanded]);
  useEffect(() => {
    if (!expanded) return;
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented && !document.querySelector('[aria-modal="true"]')) history.back();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [expanded]);
  return <div className="map-slot" ref={slot}>
    <div ref={panel} className={`footprint-map ${provider === "baidu" ? "baidu-map" : "openStreetMap"} map-style-${mapStyle} real-map`}
      data-map-provider={provider} data-map-style={mapStyle} data-expanded={expanded} aria-label="足迹纪念地图">
      {children}
      <button className="footprint-map-style-button map-expand" type="button" aria-label={expanded ? "退出全屏" : "全屏地图"}
        onClick={() => expanded ? history.back() : view.expand()}>
        {expanded ? <Minimize size={18}/> : <Maximize size={18}/>}
      </button>
    </div>
  </div>;
}
