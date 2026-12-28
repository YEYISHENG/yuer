import { type V2MediaAsset } from "../../services/partnerSpaceClient";
import { mediaKindLabels } from "./presentation";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { useV2MediaHref } from "../../services/mediaAssetUrl";

export function V2MediaList({
  mediaAssetIds,
  mediaById
}: {
  mediaAssetIds: string[];
  mediaById: Map<string, V2MediaAsset>;
}) {
  const mediaAssets = mediaAssetIds.map((mediaAssetId) => mediaById.get(mediaAssetId)).filter(Boolean) as V2MediaAsset[];
  if (!mediaAssets.length) return null;

  return (
    <div className="v2-media-list" aria-label="V2 已附加素材">
      {mediaAssets.map((mediaAsset) => (
        <V2MediaLink asset={mediaAsset} key={mediaAsset.id}>
          <span>{mediaKindLabels[mediaAsset.kind]}</span>
          {mediaAsset.title || mediaAsset.filename || mediaAsset.url}
          {mediaAsset.storage === "local" ? <small>本地文件</small> : null}
        </V2MediaLink>
      ))}
    </div>
  );
}

export function V2MediaLink({ asset, children, stopPropagation, showCover }: {
  asset: V2MediaAsset;
  children: ReactNode;
  stopPropagation?: boolean;
  showCover?: boolean;
}) {
  const href = useV2MediaHref(asset);
  return (
    <>
      {showCover && href && <img className="entry-cover" src={href} alt="" loading="lazy" />}
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        aria-disabled={href ? undefined : true}
        onClick={stopPropagation ? (event) => event.stopPropagation() : undefined}
      >
        {children}
      </a>
    </>
  );
}

export function MediaNearViewport({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (visible || !ref.current) return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(({ isIntersecting }) => isIntersecting)) {
        observer.disconnect();
        setVisible(true);
      }
    }, { rootMargin: "160px" });
    observer.observe(ref.current.parentElement ?? ref.current);
    return () => observer.disconnect();
  }, [visible]);

  return <div ref={ref}>{visible ? children : null}</div>;
}

export function MediaCover({ asset }: { asset: V2MediaAsset }) {
  const href = useV2MediaHref(asset);
  return href ? <img className="entry-cover" src={href} alt="" loading="lazy" /> : null;
}
