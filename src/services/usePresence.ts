import { useEffect, useEffectEvent } from "react";
import { getPresence } from "./partnerSpaceClient";
import { pollDelay } from "./syncPolicy";

export function usePresence(
  space: string | undefined,
  token: string | undefined,
  connected: boolean,
  revision: number,
  receive: (data: Awaited<ReturnType<typeof getPresence>>) => void
) {
  const apply = useEffectEvent(receive);
  useEffect(() => {
    if (!space || !token) return;
    const controller = new AbortController();
    let timer: number | undefined;
    let idle = 0;
    let pending = false;
    const refresh = async () => {
      window.clearTimeout(timer);
      if (document.hidden || !navigator.onLine || controller.signal.aborted || pending) return;
      pending = true;
      let active = false;
      try {
        const data = await getPresence(space, token, controller.signal);
        if (controller.signal.aborted) return;
        active = data.footprintLocations.length > 0;
        apply(data);
      } catch {
        // 网络恢复前不覆盖当前位置，短间隔重试。
        idle = 0;
        active = true;
      } finally {
        pending = false;
        if (!controller.signal.aborted && !document.hidden) {
          timer = window.setTimeout(refresh, pollDelay(active ? "active" : "presence", connected, idle));
          idle = active ? 0 : idle + 1;
        }
      }
    };
    void refresh();
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", refresh);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", refresh);
    };
  }, [space, token, connected, revision]);
}
