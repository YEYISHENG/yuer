import {feedback} from "../ui/feedback";
import { shouldPublish } from "./syncPolicy";
import { useEffect, useRef, useState } from "react";
import { confirmAction } from "../components/confirmDialog";
import {
  createBrowserFootprintLocationAdapter,
  createFootprintLocationSession,
  type FootprintLocationSession,
  type FootprintLocationSnapshot
} from "./footprintLocation";
import { updateV3FootprintLocation, updateV3FootprintMode } from "./partnerSpaceClient";

type SharingState = {
  status: "off" | "starting" | "sharing" | "stopping";
  error?: string;
};

type ShareRun = {
  spaceId: string;
  token: string;
  stopped: boolean;
  watcher?: FootprintLocationSession;
  heartbeat?: number;
  latest?: FootprintLocationSnapshot;
  sent?: FootprintLocationSnapshot;
  sentAt?: number;
  activation?: Promise<unknown>;
  upload?: Promise<unknown>;
  publishing?: boolean;
  release?: Promise<void>;
};

function releaseSharing(run: ShareRun): Promise<void> {
  if (run.release) return run.release;
  run.stopped = true;
  run.watcher?.stop();
  window.clearInterval(run.heartbeat);

  run.release = (async () => {
    // 等待已经发出的开启和写入请求结束，最后提交关闭。
    if (!run.activation) return;
    await Promise.allSettled([run.activation, run.upload]);
    await updateV3FootprintMode(run.spaceId, { mode: "realtimeOff" }, run.token);
  })();
  return run.release;
}

export function useFootprintSharing(
  spaceId: string | undefined,
  token: string | undefined,
  onLocation: (snapshot: FootprintLocationSnapshot) => void
) {
  const current = useRef<ShareRun | null>(null);
  const [state, setState] = useState<SharingState>({ status: "off" });

  useEffect(() => {
    setState({ status: "off" });
    const resume = () => { if (current.current) void publish(current.current); };
    document.addEventListener("visibilitychange", resume);
    return () => {
      document.removeEventListener("visibilitychange", resume);
      const run = current.current;
      current.current = null;
      if (run) void releaseSharing(run).catch(() => undefined);
    };
  }, [spaceId, token]);

  async function stop(error?: string) {
    const run = current.current;
    if (!run || run.stopped) return;
    setState({ status: "stopping" });

    try {
      await releaseSharing(run);
      if(!error)feedback("confirm","action");
    } catch {
      error = "暂时无法确认共享已关闭，最后一次位置会自动失效。";
    }

    if (current.current === run) {
      current.current = null;
      setState({ status: "off", error });
    }
  }

  async function publish(run: ShareRun) {
    if (run.stopped || run.publishing || !run.latest) return;
    if (document.hidden || !navigator.onLine || !shouldPublish(run.sent, run.latest, performance.now() - (run.sentAt ?? 0))) return;
    run.publishing = true;
    try {
      run.activation ??= updateV3FootprintMode(run.spaceId, { mode: "realtime", confirmRealtime: true }, run.token);
      await run.activation;
      if (run.stopped) return;
      const location = run.latest;
      run.upload = updateV3FootprintLocation(run.spaceId, location, run.token);
      await run.upload;
      if(!run.sent&&!run.stopped)feedback("confirm","action");
      run.sent = location;
      run.sentAt = performance.now();
      if (!run.stopped) setState({ status: "sharing" });
    } catch {
      if (!run.stopped) void stop("位置同步失败，请稍后再试。");
    } finally {
      run.upload = undefined;
      run.publishing = false;
    }
  }

  async function toggle() {
    if (current.current) {
      void stop();
      return;
    }
    if (!spaceId || !token) return;
    if (!(await confirmAction("共享后，TA 可以看到你的最新位置。你可以随时关闭共享。继续吗？"))) return;

    const adapter = createBrowserFootprintLocationAdapter(navigator.geolocation);
    if (!adapter) {
      setState({ status: "off", error: "当前浏览器无法定位。" });
      return;
    }

    const run: ShareRun = { spaceId, token, stopped: false };
    current.current = run;
    setState({ status: "starting" });
    const watcher = createFootprintLocationSession(adapter, (snapshot) => {
      if (run.stopped) return;
      run.latest = snapshot;
      onLocation(snapshot);
      void publish(run);
    }, () => {
      if (!run.stopped) void stop("无法获取当前位置，请检查浏览器定位权限。");
    });

    if (run.stopped) watcher.stop();
    else {
      run.watcher = watcher;
      run.heartbeat = window.setInterval(() => void publish(run), 5000);
    }
  }

  return { ...state, toggle, stop };
}
