import { pollDelay } from "./syncPolicy";
import { useEffectEvent, useEffect, useRef, type Dispatch, type SetStateAction } from "react";
import { syncRecords, getSpaceContent, type V2SpaceContent } from "./partnerSpaceClient";

// 只在前台阅读时刷新。离开空间或开始写入时取消旧请求，避免覆盖刚提交的内容。
export function useSpaceSync(
  surface: "records" | "drafts" | "recover" | "background" | null,
  spaceId: string | undefined,
  token: string | undefined,
  setContent: Dispatch<SetStateAction<V2SpaceContent | null>>,
  records: V2SpaceContent["records"] | undefined,
  setStale: (stale: boolean) => void,
  { connected, records: hint, content }: { connected: boolean; records: number; content: number }
) {
  const applied = useRef(0);
  const currentRecords = useEffectEvent(() => records);
  useEffect(() => {
    if (!surface || !spaceId || !token) return;
    const controller = new AbortController();
    const { signal } = controller;
    let timer: number | undefined;
    let idle = 0;
    let requestId = 0;
    let pending = false;
    const refresh = async (incremental = false) => {
      if ((incremental && pending) || document.hidden || !navigator.onLine || signal.aborted) return;
      window.clearTimeout(timer);
      pending = true;
      const id = ++requestId;
      const records = currentRecords();
      try {
        if (applied.current === content && incremental && records && surface !== "recover" && crypto.subtle) {
          const delta = await syncRecords(spaceId, token, records, signal);
          if (signal.aborted || id !== requestId || currentRecords() !== records) return;
          if (!delta.blocks.length && delta.size === records.length) { idle++; return; }
          idle = 0;
          const next = records.slice(0, delta.size);
          for (const block of delta.blocks) next.splice(block.start, block.records.length, ...block.records);
          // 记录之外的关联资源变化时，同步更新媒体、足迹和记忆。
          if (next.length === records.length && next.every((record, i) =>
            record.id === records[i].id && record.content === records[i].content &&
            JSON.stringify(record.mediaAssetIds) === JSON.stringify(records[i].mediaAssetIds) &&
            JSON.stringify(record.visit) === JSON.stringify(records[i].visit))) {
            setContent(current => current?.records === records ? { ...current, records: next } : current);
            return;
          }
        }
        const latest = await getSpaceContent(spaceId, token, signal);
        if (signal.aborted || id !== requestId || currentRecords() !== records) return;
        applied.current = content;
        idle = 0;
        setStale(false);
        setContent(current => {
          if (signal.aborted) return current;
          if (current && JSON.stringify(current) === JSON.stringify(latest)) return current;
          return latest;
        });
      } catch {
        if (!signal.aborted && id === requestId) setStale(true);
      } finally {
        if (id === requestId && !signal.aborted) {
          pending = false;
          const delay = surface === "recover" ? 15000 : pollDelay("records", connected, idle);
          timer = window.setTimeout(() => void refresh(true), delay);
        }
      }
    };
    const reconnect = () => {
      if (!document.hidden) void refresh(false);
    };
    if (surface !== "recover") void refresh(true);
    else timer = window.setTimeout(() => void refresh(false), 15000);
    document.addEventListener("visibilitychange", reconnect);
    window.addEventListener("online", reconnect);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", reconnect);
      window.removeEventListener("online", reconnect);
    };
  }, [surface, spaceId, token, setContent, setStale, connected, hint, content]);
}
