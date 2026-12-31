import {feedback} from "../ui/feedback";
import { useMapService } from "./MapService";
import { LocateFixed, RotateCcw, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { inspirationFarTravelMinutes, type InspirationEvidence, type InspirationGenerationOptions, type InspirationLocation } from "../../shared/partnerSpaceContracts";
import { loadBaiduMapApi, resolveBaiduInspirationLocation } from "../services/baiduMapSdk";
import { requestForegroundFootprintPosition } from "../services/footprintMapProvider";

const preferenceKey = (scope: string) => `shared-memory-space:inspiration:${scope}`;

export function TodayInspirationControls({
  scope, hasCandidates, isBusy, onGenerate, onRevokeLocation
}: {
  scope: string;
  hasCandidates: boolean;
  isBusy?: boolean;
  onGenerate: (options: InspirationGenerationOptions) => Promise<void>;
  onRevokeLocation?: () => Promise<unknown>;
}) {
  const { apiKey } = useMapService();
  const key = preferenceKey(scope);
  const [city, setCity] = useState(() => localStorage.getItem(`${key}:city`) ?? "");
  const [useLocation, setUseLocation] = useState(() => localStorage.getItem(`${key}:location`) === "yes");
  const [isRunning, setIsRunning] = useState(false);
  const [locationMessage, setLocationMessage] = useState("");
  const running = useRef(false);
  const busy = isBusy || isRunning;

  async function generate(batchMode: "normal" | "more", locate = useLocation) {
    if (running.current || isBusy) return;
    running.current = true;
    setIsRunning(true);
    localStorage.setItem(`${key}:day`, new Date().toDateString());
    try {
      const {location, message} = locate ? await captureLocation(apiKey) : {location:undefined, message:""};
      const searchCity = location?.city || city.trim();
      if (searchCity) {
        setCity(searchCity);
        localStorage.setItem(`${key}:city`, searchCity);
      }
      setLocationMessage(message ? message + (searchCity ? "已按" + searchCity + "搜索。" : "可手动填写城市。") : "");
      const less = localStorage.getItem(`${key}:less`);
      await onGenerate({
        batchMode, city: searchCity || undefined, location,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        preference: less ? `少推荐这些类别：${less}`.slice(0, 120) : undefined
      });
    } finally {
      running.current = false;
      setIsRunning(false);
    }
  }

  useEffect(() => {
    if (useLocation && localStorage.getItem(`${key}:day`) !== new Date().toDateString()) void generate("normal");
  }, [useLocation, key]);

  async function toggleLocation(enabled: boolean) {
    setUseLocation(enabled);
    feedback("selection","control");
    localStorage.setItem(`${key}:location`, enabled ? "yes" : "no");
    setLocationMessage("");
    if (enabled) {
      await generate("normal", true);
    } else {
      try {
        await onRevokeLocation?.();
      } catch {
        setLocationMessage("已停止本机定位。云端保存的临时位置会自动过期。");
      }
    }
  }

  return (
    <div className="inspiration-controls">
      <div className="inspiration-search-row">
        <input
          aria-label="搜索城市" placeholder="城市（可选）" value={city} maxLength={40} disabled={busy}
          onChange={event => {
            if (useLocation) void toggleLocation(false);
            setLocationMessage("");
            setCity(event.currentTarget.value);
          }}
        />
        <button
          className="inspiration-location-trigger" type="button" role="switch" aria-checked={useLocation}
          aria-label="用我的位置找灵感" title="用我的位置找灵感" disabled={busy}
          onClick={() => void toggleLocation(!useLocation)}
        >
          <LocateFixed size={16} aria-hidden="true" />
        </button>
        <button className="ghost-button" type="button" disabled={busy} onClick={() => void generate(hasCandidates ? "more" : "normal")}>
          {hasCandidates ? <RotateCcw size={15} /> : <Search size={15} />}
          {busy ? "搜索中" : hasCandidates ? "再看看" : "找周末灵感"}
        </button>
      </div>
      {locationMessage ? <small role="status">{locationMessage}</small> : null}
    </div>
  );
}

export function InspirationSourceDetails({ inspiration, scope }: {
  inspiration: InspirationEvidence & { source?: string; tags: string[] };
  scope: string;
}) {
  const category = inspiration.source === "ai" ? inspiration.tags[0] : undefined;
  const [feedbackSaved, setFeedbackSaved] = useState(false);
  const minutes = inspiration.travelMinutes;
  return (
    <div className="inspiration-source-details">
      {inspiration.source === "localRule" || inspiration.source === "aiFallback" ? <small className="inspiration-local-source">本地建议</small> : null}
      {inspiration.sources?.map((source) => /^https?:\/\//i.test(source.url)
        ? <a key={source.url} href={source.url} target="_blank" rel="noreferrer">{source.title}</a>
        : null)}
      {minutes !== undefined ? <small>较长单程约 {minutes} 分钟（地铁优先）{minutes >= inspirationFarTravelMinutes ? " · 路程较远" : ""}</small> : null}
      {category ? <button className="ghost-button" type="button" disabled={feedbackSaved} onClick={() => {
        const key = `${preferenceKey(scope)}:less`;
        const tags = [...new Set([category, ...(localStorage.getItem(key) ?? "").split("、").filter(Boolean)])];
        localStorage.setItem(key, tags.slice(0, 5).join("、"));
        setFeedbackSaved(true);
      }}>{feedbackSaved ? "已记下" : "少推荐这类"}</button> : null}
    </div>
  );
}

async function captureLocation(key: string): Promise<{location?: InspirationLocation; message?: string}> {
  if (!key && !window.BMap) return {message:"尚未配置百度地图服务。"};
  let timer: number | undefined;
  try {
    const {center, errorCode} = await requestForegroundFootprintPosition(navigator.geolocation);
    if (!center) return {message: errorCode === 1 ? "未获定位权限。" :
      errorCode === 3 ? "获取位置超时。" : "当前设备无法获取位置。"};
    return await Promise.race([
      loadBaiduMapApi(key).then(async api => {
        const location = await resolveBaiduInspirationLocation(api, center);
        return location ? {location} : {message:"地图未返回城市名称。"};
      }),
      new Promise<{message:string}>(resolve => {
        timer = window.setTimeout(() => resolve({message:"地图解析超时。"}), 6000);
      })
    ]);
  } catch {
    return {message:"地图服务暂时不可用。"};
  } finally {
    window.clearTimeout(timer);
  }
}
