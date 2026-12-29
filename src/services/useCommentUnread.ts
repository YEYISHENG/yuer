import { useCallback, useEffect, useRef, useMemo, type Dispatch, type SetStateAction } from "react";
import { markCommentsRead, type V2SpaceContent } from "./partnerSpaceClient";

export function useCommentUnread(spaceId: string | undefined, member: string | undefined, token: string | undefined,
  content: V2SpaceContent | null, setContent: Dispatch<SetStateAction<V2SpaceContent | null>>) {
  const key = spaceId && member ? `yuer:read:${spaceId}:${member}` : undefined;
  const submit = useRef<() => void>(() => {});
  const unread = useMemo(() => {
    const result = new Map<string, string[]>();
    if (member) for (const record of content?.records ?? []) {
      const ids = record.comments?.filter(c => c.unreadBy?.includes(member)).map(c => c.id);
      if (ids?.length) result.set(record.id, ids);
    }
    return result;
  }, [content?.records, member]);

  const applyRead = useCallback((recordId: string, ids: string[]) => {
    if (!member) return;
    setContent(current => {
      const record = current?.records.find(item => item.id === recordId);
      if (!current || !record?.comments?.some(c => ids.includes(c.id) && c.unreadBy?.includes(member))) return current;
      const comments = record.comments.map(c => ids.includes(c.id)
        ? { ...c, unreadBy: c.unreadBy?.filter(id => id !== member) } : c);
      return { ...current, records: current.records.map(item => item === record ? { ...record, comments } : item) };
    });
  }, [setContent, member]);

  // 只缓存实际看过的留言编号，重连时按原空间和成员幂等重放。
  const acknowledge = useCallback((recordId: string, ids: string[]) => {
    if (!key || !spaceId || !token || !member) return;
    const pending: Record<string,string[]> = JSON.parse(localStorage.getItem(key) ?? "{}");
    pending[recordId] = [...new Set([...(pending[recordId] ?? []), ...ids])];
    localStorage.setItem(key, JSON.stringify(pending));
    submit.current();
    applyRead(recordId, ids);
  }, [key, member, applyRead, spaceId, token]);

  useEffect(() => {
    if (!key || !spaceId || !token || !member) return;
    let busy = false;
    let stopped = false;
    const flush = async () => {
      if (busy || !navigator.onLine || !localStorage.getItem(key)) return;
      busy = true;
      try {
        const pending: Record<string,string[]> = JSON.parse(localStorage.getItem(key)!);
        for (const [recordId, all] of Object.entries(pending)) {
          if (stopped) break;
          const ids = all.slice(0, 100);
          await markCommentsRead(spaceId, recordId, ids, token);
          if (!stopped) applyRead(recordId, ids);
          const current: Record<string,string[]> = JSON.parse(localStorage.getItem(key) ?? "{}");
          const left = current[recordId]?.filter(id => !ids.includes(id));
          if (left?.length) current[recordId] = left;
          else delete current[recordId];
          if (Object.keys(current).length) localStorage.setItem(key, JSON.stringify(current));
          else localStorage.removeItem(key);
        }
      } catch {
        // 请求中断保留队列。
      } finally { busy = false; }
    };
    submit.current = flush;
    void flush();
    const timer = window.setInterval(flush, 10000);
    window.addEventListener("online", flush);
    return () => { stopped = true; clearInterval(timer); window.removeEventListener("online", flush); };
  }, [key, spaceId, token, member, applyRead]);
  return { unread, acknowledge, total: [...unread.values()].reduce((sum, ids) => sum + ids.length, 0) };
}
