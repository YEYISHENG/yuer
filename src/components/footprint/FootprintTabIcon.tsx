import { useEffect, useState } from "react";
import "./footprintTabIcons.css";

export type FootprintTabId = "map" | "visits" | "wishlist" | "review";

const ANIMATION_MS: Record<FootprintTabId, number> = {
  map: 680,
  visits: 620,
  wishlist: 660,
  review: 640
};

/**
 * 足迹页顶部四枚子标签专属微动效图标：
 * - 静止态与动效结束后与原 Lucide 线条轮廓完全一致；
 * - 每次选中对应标签时轻播一次弹性微动效。
 */
export function FootprintTabIcon({ tab, pulseNonce = 0 }: { tab: FootprintTabId; pulseNonce?: number }) {
  const [playingNonce, setPlayingNonce] = useState(0);

  useEffect(() => {
    if (!pulseNonce) {
      setPlayingNonce(0);
      return;
    }
    setPlayingNonce(pulseNonce);
    const timer = window.setTimeout(() => {
      setPlayingNonce((current) => (current === pulseNonce ? 0 : current));
    }, ANIMATION_MS[tab]);
    return () => window.clearTimeout(timer);
  }, [pulseNonce, tab]);

  const animating = playingNonce > 0;

  return (
    <svg
      className={`fp-tab-icon fp-tab-icon-${tab}`}
      data-fp-icon={tab}
      data-animating={animating ? "true" : "false"}
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      shapeRendering="geometricPrecision"
      aria-hidden="true"
    >
      {tab === "map" && (
        <g key={playingNonce}>
          <ellipse className="fp-ic-ripple" cx="12" cy="21" rx="5" ry="1.8" />
          <g className="fp-ic-pin">
            <path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" />
            <circle cx="12" cy="10" r="3" />
          </g>
        </g>
      )}
      {tab === "visits" && (
        <g key={playingNonce}>
          <path d="M2 6a2 2 0 0 1 2-2h5a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4a2 2 0 0 1-2-2z" />
          <path className="fp-ic-page" d="M22 6a2 2 0 0 0-2-2h-5a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h6a2 2 0 0 0 2-2z" />
        </g>
      )}
      {tab === "wishlist" && (
        <g key={playingNonce}>
          <path className="fp-ic-mark" d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z" />
        </g>
      )}
      {tab === "review" && (
        <g key={playingNonce}>
          <path className="fp-ic-bar-1" d="M6 20v-6" />
          <path className="fp-ic-bar-2" d="M12 20V6" />
          <path className="fp-ic-bar-3" d="M18 20v-10" />
        </g>
      )}
    </svg>
  );
}
