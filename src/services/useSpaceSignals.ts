import { useEffect, useState } from "react";
import { supabase } from "./emailAuth";

const initial = { connected: false, records: 0, content: 0, presence: 0 };

// 仅传失效提示。业务内容始终通过鉴权 API 获取，重连后主动校验。
export function useSpaceSignals(space: string | undefined, actor: string | undefined) {
  const [signals, set] = useState(initial);
  useEffect(() => {
    set(initial);
    const client = supabase;
    if (!client || !space || !actor) return;
    let disposed = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const events = new Set<"records" | "content" | "presence">();
    const channel = client.channel("yuer:" + actor, { config: { private: true } });
    for (const event of ["records", "content", "presence"] as const) {
      channel.on("broadcast", { event }, () => {
        if (disposed) return;
        events.add(event);
        if (timer) return;
        timer = setTimeout(() => {
          timer = undefined;
          const changed = [...events];
          events.clear();
          if (!disposed)
            set((current) => {
              const next = { ...current };
              for (const key of changed) next[key]++;
              return next;
            });
        }, 200);
      });
    }
    channel.subscribe((status) => {
      if (disposed) return;
      const connected = status === "SUBSCRIBED";
      set((current) => ({ ...current, connected, content: current.content + Number(connected) }));
    });
    return () => {
      disposed = true;
      clearTimeout(timer);
      void client.removeChannel(channel);
    };
  }, [space, actor]);
  return signals;
}
