import { ChevronRight, Compass, KeyRound } from "lucide-react";
import { createContext, type ReactNode, useContext, useMemo, useState } from "react";
import { resolveFootprintMapProvider } from "../services/baiduMapSdk";
import { AppModal } from "./AppModal";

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
  const [open, setOpen] = useState(false);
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
            : "当前使用 OpenStreetMap 底图（支持直接点击与搜索选点）；如需百度地图底图，可配置自己的百度浏览器 AK。"}
      </p>
      <button
        type="button"
        className="settings-entry-row"
        onClick={() => { setError(""); setKey(""); setOpen(true); }}
      >
        <span className="settings-entry-copy">
          <strong><KeyRound size={15} />使用自己的百度地图 Key</strong>
          <small>{personal ? "已保存本机浏览器 AK，点击可更换或清除" : "仅保存在当前浏览器，可随时清除恢复默认底图"}</small>
        </span>
        <ChevronRight size={17} aria-hidden="true" />
      </button>

      {open ? (
        <AppModal
          label="配置百度地图 Key"
          eyebrow="地图服务"
          title="使用自己的百度地图 Key"
          className="map-key-modal"
          onClose={() => setOpen(false)}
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
