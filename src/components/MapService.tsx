import type { AmapStatus } from "../../shared/placeSearch";
import { requestAmap } from "../services/amapClient";
import { AmapSettings } from "./AmapSettings";
import { Check, ChevronRight, Compass, KeyRound, Layers } from "lucide-react";
import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from "react";
import { resolveFootprintMapProvider } from "../services/baiduMapSdk";
import { AppModal } from "./AppModal";

export const mapStyleIds = ["voyager", "paper", "positron", "dark", "osm"] as const;
export type MapStyleId = typeof mapStyleIds[number];

export type MapStyleDefinition = {
  id: MapStyleId;
  label: string;
  description: string;
  swatches: readonly [string, string, string];
  tileUrl: string;
  subdomains?: string;
  maxNativeZoom?: number;
  baiduStyle: string;
};

export const mapStyleCatalog: ReadonlyArray<MapStyleDefinition> = [
  {
    id: "voyager",
    label: "柔和手账",
    description: "柔和水彩配色与完整中文路名，耐看不刺眼（默认）",
    swatches: ["#f4f0e8", "#c8dec1", "#9ec9d6"],
    tileUrl: "https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png",
    subdomains: "abc",
    maxNativeZoom: 19,
    baiduStyle: "grassgreen"
  },
  {
    id: "paper",
    label: "暖纸手绘",
    description: "轻暖手账纸感滤镜，与暖米界面融为一体",
    swatches: ["#f7ebd9", "#d6dfc5", "#b7c9c2"],
    tileUrl: "https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png",
    subdomains: "abc",
    maxNativeZoom: 19,
    baiduStyle: "normal"
  },
  {
    id: "positron",
    label: "素雅留白",
    description: "极简象牙浅白，让足迹标点与小猫咪成为视觉主角",
    swatches: ["#f5f5f3", "#e2e4e1", "#cfd6db"],
    tileUrl: "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}",
    maxNativeZoom: 16,
    baiduStyle: "light"
  },
  {
    id: "dark",
    label: "静谧夜色",
    description: "深邃夜空暗调，点亮的足迹像地图上的星光",
    swatches: ["#26282b", "#3a3d42", "#59606a"],
    tileUrl: "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}",
    maxNativeZoom: 16,
    baiduStyle: "midnight"
  },
  {
    id: "osm",
    label: "经典街景",
    description: "OpenStreetMap 原版底图，小店图标与街名最全",
    swatches: ["#f2efe9", "#c8facc", "#aad3df"],
    tileUrl: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    maxNativeZoom: 19,
    baiduStyle: "normal"
  }
];

const mapStyleStorageKey = "yuer:map-style";

function loadMapStyle(): MapStyleId {
  try {
    const saved = localStorage.getItem(mapStyleStorageKey);
    if (saved && (mapStyleIds as readonly string[]).includes(saved)) return saved as MapStyleId;
  } catch {
    // 浏览器禁用存储时沿用默认风格。
  }
  return "voyager";
}

function loadMapConfig(user?: string) {
  const storage = "yuer:baidu-browser-ak:" + (user ?? "local");
  const personal = localStorage.getItem(storage);
  const apiKey = personal || import.meta.env.VITE_FOOTPRINT_MAP_API_KEY?.trim() || "";
  const provider = resolveFootprintMapProvider({
    provider: personal ? "baidu" : import.meta.env.VITE_FOOTPRINT_MAP_PROVIDER, apiKey
  });
  return { storage, personal: Boolean(personal), provider, apiKey: provider === "baidu" ? apiKey : "" };
}

type MapServiceContextValue = ReturnType<typeof loadMapConfig> & {
  user?: string;
  amap?: AmapStatus | null;
  searchPending: boolean;
  amapUser?: string;
  setAmap: (next: AmapStatus) => void;
  mapStyle: MapStyleId;
  mapStyleConfig: MapStyleDefinition;
  setMapStyle: (next: MapStyleId) => void;
};

const MapContext = createContext<MapServiceContextValue | null>(null);

export function MapServiceProvider({ user, children }: { user?: string; children: ReactNode }) {
  const base = useMemo(() => loadMapConfig(user), [user]);
  const [amap,setAmap] = useState<AmapStatus | null>();
  useEffect(() => {
    if (!user) return;
    let active = true;
    void requestAmap(user).then(result => { if (active) setAmap(result); })
      .catch(() => { if (active) setAmap(null); });
    return () => { active = false; };
  }, [user]);
  const [mapStyle, setMapStyleState] = useState<MapStyleId>(() => loadMapStyle());

  function setMapStyle(next: MapStyleId) {
    setMapStyleState(next);
    try {
      localStorage.setItem(mapStyleStorageKey, next);
    } catch {
      // 忽略存储写入异常，保留当前会话生效。
    }
  }

  const mapStyleConfig = mapStyleCatalog.find((item) => item.id === mapStyle) ?? mapStyleCatalog[0];
  const value = useMemo<MapServiceContextValue>(
    () => ({ ...base, user, amap, setAmap, mapStyle, mapStyleConfig, setMapStyle,
      searchPending: Boolean(user && !amap), amapUser: amap?.enabled ? user : undefined }),
    [base, user, amap, mapStyle, mapStyleConfig]
  );
  return <MapContext.Provider value={value}>{children}</MapContext.Provider>;
}

export function useMapService() {
  const value = useContext(MapContext);
  if (!value) throw new Error("地图服务未初始化");
  return value;
}

export function MapStyleModal({ onClose }: { onClose: () => void }) {
  const { mapStyle, setMapStyle } = useMapService();
  return (
    <AppModal label="选择地图风格" eyebrow="足迹地图" title="选择地图风格" className="style-picker-modal" onClose={onClose}>
      {(close) => (
        <div className="style-picker-body">
          <div className="style-picker-list" role="listbox" aria-label="地图风格列表">
            {mapStyleCatalog.map((item) => {
              const selected = item.id === mapStyle;
              return (
                <button
                  type="button"
                  key={item.id}
                  role="option"
                  aria-selected={selected}
                  className={selected ? "style-picker-card selected" : "style-picker-card"}
                  onClick={() => {
                    setMapStyle(item.id);
                    close();
                  }}
                >
                  <span className="style-swatch" aria-hidden="true">
                    {item.swatches.map((color, index) => (
                      <span key={index} style={{ background: color }} />
                    ))}
                  </span>
                  <span className="style-picker-copy">
                    <strong>{item.label}</strong>
                    <small>{item.description}</small>
                  </span>
                  <span className="option-picker-check" aria-hidden="true">
                    {selected ? <Check size={16} /> : null}
                  </span>
                </button>
              );
            })}
          </div>
          <footer className="modal-footer">
            <button type="button" className="ghost-button" onClick={close}>返回</button>
          </footer>
        </div>
      )}
    </AppModal>
  );
}

export function MapSettings() {
  const { storage, personal, provider, mapStyleConfig, user, amap, setAmap } = useMapService();
  const [keyOpen, setKeyOpen] = useState(false);
  const [styleOpen, setStyleOpen] = useState(false);
  const [key, setKey] = useState("");
  const [error, setError] = useState("");

  function apply(value: string) {
    try {
      if (value) localStorage.setItem(storage, value);
      else localStorage.removeItem(storage);
      window.location.reload();
    } catch {
      setError("无法保存，请检查浏览器的网站存储权限。");
    }
  }

  return (
    <section className="v2-space-panel settings-data-tools" aria-label="地图服务">
      <div className="section-heading"><Compass size={17} /><h2>地图服务</h2></div>
      <p>
        {personal
          ? "百度地图 · 已使用本机密钥"
          : provider === "baidu"
            ? "当前配置为百度地图，可在足迹里搜索地点并点选标记。"
            : "当前使用 OpenStreetMap / ArcGIS 免密钥底图，支持直接点击与搜索选点。"}
      </p>
      {user && <AmapSettings user={user} status={amap} onChange={setAmap} />}
      <button type="button" className="settings-entry-row" onClick={() => setStyleOpen(true)}>
        <span className="settings-entry-copy">
          <strong><Layers size={15} />地图风格</strong>
          <small>当前：{mapStyleConfig.label} · 点击切换底图配色</small>
        </span>
        <ChevronRight size={17} aria-hidden="true" />
      </button>
      <button
        type="button"
        className="settings-entry-row"
        onClick={() => { setError(""); setKey(""); setKeyOpen(true); }}
      >
        <span className="settings-entry-copy">
          <strong><KeyRound size={15} />使用自己的百度地图 Key</strong>
          <small>{personal ? "已保存本机浏览器 AK，点击可更换或清除" : "仅保存在当前浏览器，可随时清除恢复默认底图"}</small>
        </span>
        <ChevronRight size={17} aria-hidden="true" />
      </button>

      {styleOpen ? <MapStyleModal onClose={() => setStyleOpen(false)} /> : null}

      {keyOpen ? (
        <AppModal
          label="配置百度地图 Key"
          eyebrow="地图服务"
          title="使用自己的百度地图 Key"
          className="map-key-modal"
          onClose={() => setKeyOpen(false)}
        >
          {(close) => (
            <div className="map-key-dialog-body">
              <small>请输入浏览器端 AK，并在百度地图控制台允许 {location.hostname}。仅保存在当前浏览器，网页脚本可以读取，请勿填写服务端密钥。</small>
              <label>
                百度地图浏览器 AK
                <input
                  type="password"
                  autoComplete="off"
                  value={key}
                  placeholder={personal ? "输入新 AK 替换" : "粘贴浏览器端 AK"}
                  onChange={event => setKey(event.target.value)}
                />
              </label>
              {error ? <p className="v2-error" role="alert">{error}</p> : null}
              <footer className="modal-footer ai-actions">
                {personal ? (
                  <button type="button" className="ghost-button" onClick={() => apply("")}>清除并刷新</button>
                ) : null}
                <button type="button" className="ghost-button" onClick={close}>取消</button>
                <button
                  type="button"
                  className="primary-button"
                  disabled={!key.trim() || /\s/.test(key.trim())}
                  onClick={() => apply(key.trim())}
                >
                  保存并刷新
                </button>
              </footer>
            </div>
          )}
        </AppModal>
      ) : null}
    </section>
  );
}
