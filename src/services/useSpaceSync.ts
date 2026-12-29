import { useEffectEvent, useEffect, type Dispatch, type SetStateAction } from "react";
import { syncRecords, getSpaceContent, type V2SpaceContent } from "./partnerSpaceClient";

// 只在前台阅读时刷新。离开空间或开始写入时取消旧请求，避免覆盖刚提交的内容。
export function useSpaceSync(
  surface: "records" | "drafts" | "recover" | "background" | null,
  spaceId: string | undefined,
  token: string | undefined,
  setContent: Dispatch<SetStateAction<V2SpaceContent | null>>,
  records: V2SpaceContent["records"] | undefined,
  setStale: (stale: boolean) => void
) {
  const currentRecords = useEffectEvent(() => records);
  useEffect(() => {
    if (!surface || !spaceId || !token) return;
    const controller = new AbortController();
    const { signal } = controller;
    let requestId = 0;
    let pending = false;
    const refresh = async (incremental = false) => {
      if ((incremental && pending) || document.hidden || signal.aborted) return;
      pending = true;
      const id = ++requestId;
      const records = currentRecords();
      try {
        if (incremental && records && surface !== "recover" && crypto.subtle) {
          const delta = await syncRecords(spaceId, token, records, signal);
          if (signal.aborted || id !== requestId || currentRecords() !== records) return;
          if (!delta.blocks.length && delta.size === records.length) return;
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
        setStale(false);
        setContent(current => {
          if (signal.aborted) return current;
          if (surface !== "recover" && current && JSON.stringify(current.records) === JSON.stringify(latest.records)) return current;
          return latest;
        });
      } catch {
        if (!signal.aborted && id === requestId) setStale(true);
      } finally {
        if (id === requestId) pending = false;
      }
    };
    const reconnect = () => void refresh();
    if (surface !== "recover") void refresh(true);
    const timer = window.setInterval(() => void refresh(true), 15000);
    document.addEventListener("visibilitychange", reconnect);
    window.addEventListener("online", reconnect);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", reconnect);
      window.removeEventListener("online", reconnect);
    };
  }, [surface, spaceId, token, setContent, setStale]);
}
