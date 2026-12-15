import { apiFetch } from "./emailAuth";
import { createContext, useContext, useEffect, useState } from "react";
import type { V2MediaAsset } from "../../shared/partnerSpaceContracts";

export const MediaSessionContext = createContext<string | undefined>(undefined);

export function useV2MediaHref(asset?: V2MediaAsset): string | undefined {
  const token = useContext(MediaSessionContext);
  const localUrl = asset?.storage === "local" ? asset.url : undefined;
  const [media, setMedia] = useState<{ source: string; token: string; href: string }>();

  useEffect(() => {
    if (!localUrl || !token || !localUrl.startsWith("/api/v2/spaces/")) return;

    const controller = new AbortController();
    let href: string | undefined;
    void (async () => {
      try {
        const response = await apiFetch(localUrl, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal
        });
        if (!response.ok) return;
        const blob = await response.blob();
        if (controller.signal.aborted) return;
        href = URL.createObjectURL(blob);
        setMedia({ source: localUrl, token, href });
      } catch {
        // 请求失败时保留媒体占位。
      }
    })();

    return () => {
      controller.abort();
      if (href) URL.revokeObjectURL(href);
    };
  }, [localUrl, token]);

  if (!localUrl) return asset?.url;
  return media?.source === localUrl && media.token === token ? media.href : undefined;
}
