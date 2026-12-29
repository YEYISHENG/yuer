import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { getSpaceContent, type V2SpaceContent } from "../../services/partnerSpaceClient";

// 只在前台阅读时刷新。离开空间或开始写入时取消旧请求，避免覆盖刚提交的内容。
export function useRecordSync(
  surface: "records" | "drafts" | null,
  spaceId: string | undefined,
  token: string | undefined,
  setContent: Dispatch<SetStateAction<V2SpaceContent | null>>
) {
  const [stale, setStale] = useState(false);
  useEffect(() => {
    if (!surface || !spaceId || !token) return;
    const controller = new AbortController();
    const { signal } = controller;
    let pending = false;
    const refresh = async () => {
      if (pending || document.hidden || signal.aborted) return;
      pending = true;
      try {
        const latest = await getSpaceContent(spaceId, token, signal);
        if (signal.aborted) return;
        setStale(false);
        setContent(current => {
          if (!current || signal.aborted || JSON.stringify(current.records) === JSON.stringify(latest.records)) return current;
          return latest;
        });
      } catch {
        if (!signal.aborted) setStale(true);
      } finally {
        pending = false;
      }
    };
    void refresh();
    const timer = window.setInterval(refresh, 15000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", refresh);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", refresh);
    };
  }, [surface, spaceId, token, setContent]);
  return surface && spaceId && stale;
}
