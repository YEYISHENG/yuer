import { useEffect, useState } from "react";
import { recordPageSize, type RecordPage } from "../../shared/recordBrowsing";
import { searchRecords, type V2SharedRecord } from "./partnerSpaceClient";

export function useRecordArchive(space: string | undefined, token: string | undefined, records: V2SharedRecord[] | undefined, query: string | null) {
  const [page, setPage] = useState<RecordPage & { key: string }>();
  const [cursor, setCursor] = useState<{ key: string; after: NonNullable<RecordPage["next"]> }>();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const key = JSON.stringify([space, query]);
  const enabled = !!records && records.length > recordPageSize && query !== null;
  const after = cursor?.key === key ? cursor.after : undefined;
  if (cursor && cursor.key !== key) setCursor(undefined);
  useEffect(() => {
    if (!enabled || !space || !token || query === null) return;
    const controller = new AbortController();
    setBusy(true);
    setFailed(false);
    const timer = setTimeout(async () => {
      try {
        const result = await searchRecords(space, token, query, after, controller.signal);
        if (controller.signal.aborted) return;
        setPage(previous => ({ ...result, key, ids: after && previous?.key === key ? [...previous.ids, ...result.ids] : result.ids }));
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      } finally {
        if (!controller.signal.aborted) setBusy(false);
      }
    }, query ? 200 : 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [key, enabled, space, token, after, query]);
  if (!enabled || failed || !records) return;
  const current = page?.key === key ? page : undefined;
  return {
    ids: current?.ids ?? [],
    busy, total: current?.total, next: current?.next, more: () => current?.next && setCursor({ key, after: current.next })
  };
}
