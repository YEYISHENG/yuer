import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { Compass } from "lucide-react";
import { resolveFootprintMapProvider } from "../services/baiduMapSdk";

function loadMapConfig(user?: string) {
  const storage = "yuer:baidu-browser-ak:" + (user ?? "local");
  const personal = localStorage.getItem(storage);
  const apiKey = personal || import.meta.env.VITE_FOOTPRINT_MAP_API_KEY?.trim() || "";
  const provider = resolveFootprintMapProvider({
    provider: personal ? "baidu" : import.meta.env.VITE_FOOTPRINT_MAP_PROVIDER, apiKey
  });
  return { storage, personal: Boolean(personal), provider, apiKey: provider === "baidu" ? apiKey : "" };
}

const MapContext = createContext<ReturnType<typeof loadMapConfig> | null>(null);
export function MapServiceProvider({ user, children }: { user?: string; children: ReactNode }) {
  const config = useMemo(() => loadMapConfig(user), [user]);
  return <MapContext.Provider value={config}>{children}</MapContext.Provider>;
}
export function useMapService() {
  const value = useContext(MapContext);
  if (!value) throw new Error("地图服务未初始化");
  return value;
}

export function MapSettings() {
  const { storage, personal, provider } = useMapService();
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
  return <section className="v2-space-panel settings-data-tools" aria-label="地图服务">
    <div className="section-heading"><Compass size={17}/><h2>地图服务</h2></div>
    <p>{personal ? "百度地图 · 已使用本机密钥" : provider === "baidu"
      ? "当前配置为百度地图，可在足迹里搜索地点并加入想去清单。"
      : "当前使用 OpenStreetMap 底图，配置百度地图后可搜索地点。"}</p>
    <details className="map-key">
      <summary>使用自己的百度地图 Key</summary>
      <small>请输入浏览器端 AK，并在百度地图控制台允许 {location.hostname}。仅保存在当前浏览器，网页脚本可以读取，请勿填写服务端密钥。</small>
      <label>百度地图浏览器 AK
        <input type="password" autoComplete="off" value={key} placeholder={personal ? "输入新 AK 替换" : "粘贴浏览器端 AK"}
          onChange={event => setKey(event.target.value)} />
      </label>
      <div className="ai-actions">
        {personal && <button className="ghost-button" onClick={() => apply("")}>清除并刷新</button>}
        <button className="secondary-button" disabled={!key.trim() || /\s/.test(key.trim())} onClick={() => apply(key.trim())}>保存并刷新</button>
      </div>
      {error && <p role="alert">{error}</p>}
    </details>
  </section>;
}
