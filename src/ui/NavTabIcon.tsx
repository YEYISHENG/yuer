import { useEffect, useId, useState } from "react";
import "./navIcons.css";

export type NavTabId = "records" | "drafts" | "memories" | "footprints" | "settings";

const ANIMATION_DURATION_MS: Record<NavTabId, number> = {
  records: 860,
  drafts: 880,
  memories: 860,
  footprints: 860,
  settings: 840
};

/**
 * 底部导航栏五枚专属微动效图标：
 * - 静止态与动效结束后均 100% 保持原 Lucide 轮廓；
 * - 每次选中对应导航项时播放一次专属小动画，结束后自动复原。
 */
export function NavTabIcon({ tab, pulseNonce = 0 }: { tab: NavTabId; pulseNonce?: number }) {
  const [playingNonce, setPlayingNonce] = useState(0);
  const clipId = useId();

  useEffect(() => {
    if (!pulseNonce) {
      setPlayingNonce(0);
      return;
    }
    setPlayingNonce(pulseNonce);
    const timer = window.setTimeout(() => {
      setPlayingNonce((current) => (current === pulseNonce ? 0 : current));
    }, ANIMATION_DURATION_MS[tab]);
    return () => window.clearTimeout(timer);
  }, [pulseNonce, tab]);

  const animating = playingNonce > 0;

  return (
    <svg
      className={`nav-tab-icon nav-tab-icon-${tab}`}
      data-nav-icon={tab}
      data-animating={animating ? "true" : "false"}
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      shapeRendering="geometricPrecision"
      aria-hidden="true"
    >
      {tab === "records" && (
        <g key={playingNonce} className="nav-icon-stage">
          <defs>
            <clipPath id={clipId}>
              <rect x="-4" y="-14" width="32" height="22.5" />
            </clipPath>
          </defs>
          {/* 抽屉箱体与拉手 */}
          <g className="nav-records-body">
            <path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8" />
            <path d="M10 12h4" />
          </g>
          {/* 滑入抽屉的小纸片（在抽屉口处被柔和裁剪没入） */}
          <g clipPath={`url(#${clipId})`}>
            <g className="nav-records-paper">
              <rect x="8.5" y="-5" width="7" height="8" rx="1.2" strokeWidth="1.8" />
              <path d="M10.5 -2h3" strokeWidth="1.5" />
            </g>
          </g>
          {/* 抽屉盖 */}
          <rect className="nav-records-lid" width="20" height="5" x="2" y="3" rx="1" />
        </g>
      )}

      {tab === "drafts" && (
        <g key={playingNonce} className="nav-icon-stage">
          {/* 原始静态底线 */}
          <path className="nav-drafts-baseline" d="M13 21h8" />
          {/* 笔尖划出的两笔 C1 连续柔顺波浪曲线 */}
          <path
            className="nav-drafts-curve"
            d="M2.6 20.6 C 5.2 16.6, 8.2 16.6, 10.6 20 C 13 23.2, 15.8 23, 18.4 18.8 S 21.2 18.2, 22 19.6"
            strokeWidth="1.85"
            pathLength={1}
          />
          {/* 笔身 */}
          <g className="nav-drafts-pen">
            <path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" />
          </g>
        </g>
      )}

      {tab === "memories" && (
        <g key={playingNonce} className="nav-icon-stage nav-memories-board">
          <rect width="8" height="4" x="8" y="2" rx="1" ry="1" />
          <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
          {/* 原便签静止态的两行点线 */}
          <g className="nav-memories-static">
            <path d="M12 11h4" />
            <path d="M12 16h4" />
            <path d="M8 11h.01" />
            <path d="M8 16h.01" />
          </g>
          {/* 逐行流畅书写的 3 行柔顺字迹 */}
          <g className="nav-memories-writing">
            <path className="nav-memories-line-1" d="M8 9.5h8" strokeWidth="1.9" pathLength={1} />
            <path className="nav-memories-line-2" d="M8 13.5h8" strokeWidth="1.9" pathLength={1} />
            <path className="nav-memories-line-3" d="M8 17.5h5.6" strokeWidth="1.9" pathLength={1} />
          </g>
        </g>
      )}

      {tab === "footprints" && (
        <g key={playingNonce} className="nav-icon-stage">
          {/* 左后方冒出的小地点标记（保持等粗清晰线条） */}
          <g className="nav-footprints-pop-left" strokeWidth="2.4">
            <path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" />
            <circle cx="12" cy="10" r="3" />
          </g>
          {/* 右后方冒出的小地点标记 */}
          <g className="nav-footprints-pop-right" strokeWidth="2.5">
            <path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" />
            <circle cx="12" cy="10" r="3" />
          </g>
          {/* 主地点标记 */}
          <g className="nav-footprints-main">
            <path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" />
            <circle cx="12" cy="10" r="3" />
          </g>
        </g>
      )}

      {tab === "settings" && (
        <g key={playingNonce} className="nav-icon-stage nav-settings-gear">
          <path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915" />
          <circle cx="12" cy="12" r="3" />
        </g>
      )}
    </svg>
  );
}
