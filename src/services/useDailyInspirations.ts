import { shouldCheckInspirations, inspirationCheckInterval } from "./syncPolicy";
import { useEffect, useEffectEvent } from "react";
import { generateV3TodayInspirations } from "./partnerSpaceClient";

export function useDailyInspirations(
  space: string | undefined,
  member: string | undefined,
  token: string | undefined,
  enabled: boolean,
  revision: string,
  refresh: () => Promise<void>
) {
  const reload = useEffectEvent(refresh);
  useEffect(() => {
    if (!enabled || !space || !member || !token) return;
    let disposed = false,
      pending = false;
    let lastSuccess = 0;
    let retry: number | undefined;
    const check = async () => {
      const now = Date.now();
      if (disposed || document.hidden || pending || !navigator.onLine || !shouldCheckInspirations(lastSuccess, now)) return;
      if (document.querySelector('[role="dialog"]')) {
        clearTimeout(retry);
        retry = window.setTimeout(check, 5000);
        return;
      }
      pending = true;
      const key = `shared-memory-space:inspiration:${space}/${member}`;
      const less = localStorage.getItem(key + ":less");
      try {
        const result = await generateV3TodayInspirations(
          space,
          {
            providerMode: "online",
            automatic: true,
            timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            preference: less ? "少推荐这些类别：" + less : undefined
          },
          token
        );
        lastSuccess = now;
        if (!disposed && result) await reload();
      } catch {
        /* 保留原候选，回到前台后再检查 */
      } finally {
        pending = false;
      }
    };
    const first = setTimeout(check, 800);
    const timer = setInterval(check, inspirationCheckInterval);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("online", check);
    return () => {
      disposed = true;
      clearTimeout(retry);
      clearTimeout(first);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("online", check);
    };
  }, [space, member, token, enabled, revision]);
}
