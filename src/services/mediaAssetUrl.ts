import { apiFetch } from "./emailAuth";
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useState } from "react";
import type { V2MediaAsset } from "../../shared/partnerSpaceContracts";
import { MediaCache } from "./mediaCache";

export const MediaSessionContext = createContext<MediaCache | undefined>(undefined);

export function useMediaSession(spaceId: string | undefined, token: string | undefined, assets: V2MediaAsset[]) {
  const cache = useMemo(() => {
    if (!spaceId || !token) return;
    return new MediaCache(async (url, signal) => {
      if (!url.startsWith(`/api/v2/spaces/${spaceId}/media-assets/`)) throw new Error("图片不在当前空间");
      const response = await apiFetch(url, { headers: { Authorization: `Bearer ${token}` }, signal });
      if (!response.ok) throw new Error("无法读取图片");
      return response.blob();
    });
  }, [spaceId, token]);
  useLayoutEffect(() => () => cache?.clear(), [cache]);
  useLayoutEffect(() => cache?.retain(new Set(assets.map((asset) => asset.url))), [cache, assets]);
  return cache;
}

export function useV2MediaHref(asset?: V2MediaAsset, preview = false): string | undefined {
  const cache = useContext(MediaSessionContext);
  const url =
    asset?.storage === "local" ? asset.url + (preview && asset.hasPreview ? "?preview=1" : "") : undefined;
  const [media, setMedia] = useState<{ source: string; cache: MediaCache; href: string }>();

  useEffect(() => {
    if (!url || !cache) return;
    let disposed = false;
    let href: string | undefined;
    void cache
      .get(url)
      .then((blob) => {
        if (disposed) return;
        href = URL.createObjectURL(blob);
        setMedia({ source: url, cache, href });
      })
      .catch(() => {
        /* 失败时保留占位，下一次可以重新请求。 */
      });
    return () => {
      disposed = true;
      if (href) URL.revokeObjectURL(href);
    };
  }, [url, cache]);

  if (!url) return asset?.url;
  return media?.source === url && media.cache === cache ? media.href : undefined;
}
