import {feedback} from "../../ui/feedback";
import { GlassScorePill } from "../../ui/GlassRating";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChevronRight } from "lucide-react";
import { workLabels, workStatusLabels } from "../../../shared/memoryJournal";
import type { V2MediaAsset, V2Member, V2MemoryCard } from "../../services/partnerSpaceClient";
import { WorkCover } from "./WorkPicker";

type SpotlightScore = {
  who?: string;
  score: number;
};

function summarizeSpotlight(
  card: V2MemoryCard,
  activeMember: V2Member,
  members: V2Member[]
): { subtitle: string; scores: SpotlightScore[]; fallbackBadge: string } {
  const work = card.journal?.work;
  const statusMap = work ? workStatusLabels(work.kind) : undefined;
  const statusText = work && statusMap ? statusMap[card.journal?.status ?? "doing"] : "";
  const kindLabel = work ? workLabels[work.kind] : "";

  const partner = members.find((member) => member.id !== activeMember.id);
  const myReview = card.reviews?.[activeMember.id];
  const partnerReview = partner && card.visibility === "shared" ? card.reviews?.[partner.id] : undefined;

  const scores: SpotlightScore[] = [];
  if (myReview?.score) {
    scores.push({ who: partnerReview?.score ? "我" : undefined, score: myReview.score });
  }
  if (partnerReview?.score) {
    scores.push({ who: partner?.displayName ?? "TA", score: partnerReview.score });
  }

  let progressBadge = "";
  if (!scores.length && work && card.journal?.progress !== undefined) {
    progressBadge =
      work.kind === "anime" || work.kind === "series"
        ? work.total
          ? `${card.journal.progress}/${work.total} 集`
          : `${card.journal.progress} 集`
        : `${card.journal.progress}%`;
  }

  const fallbackBadge = progressBadge || [kindLabel, statusText].filter(Boolean).join(" · ");

  const quoteSource = myReview?.text?.trim() || partnerReview?.text?.trim() || card.content?.trim();
  const metaFallback = [kindLabel, statusText, work?.released, work?.creators].filter(Boolean).join(" · ");
  const subtitle = quoteSource || metaFallback || "点击查看详情与共同记录";

  return { subtitle, scores, fallbackBadge };
}

export function MediaPosterShelf({
  entries,
  activeMember,
  members,
  media,
  fresh, onOpen
}: {
  entries: V2MemoryCard[];
  activeMember: V2Member;
  members: V2Member[];
  media: Map<string, V2MediaAsset>;
  fresh: ReadonlyMap<string, string>;
  onOpen: (card: V2MemoryCard, triggerNode: HTMLElement) => void;
}) {
  const railRef = useRef<HTMLDivElement>(null);
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [focusIndex, setFocusIndex] = useState(0);
  const focusRef = useRef(0);
  const hasInteractedRef = useRef(false);
  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    scrollStart: number;
    moved: boolean;
  }>({ active: false, startX: 0, scrollStart: 0, moved: false });

  const safeFocusIndex = entries.length ? Math.min(focusIndex, entries.length - 1) : 0;
  focusRef.current = safeFocusIndex;

  useEffect(() => {
    if (focusIndex >= entries.length && entries.length > 0) {
      setFocusIndex(0);
    }
  }, [entries.length, focusIndex]);

  useLayoutEffect(() => {
    const rail = railRef.current;
    if (!rail || !entries.length) return;

    const reducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let rafId: number | null = null;

    const updateTransforms = () => {
      rafId = null;
      const buttons = buttonRefs.current.slice(0, entries.length);
      if (!buttons.length) return;

      const maxScroll = Math.max(0, rail.scrollWidth - rail.clientWidth);
      const viewportCenter = rail.scrollLeft + rail.clientWidth / 2;
      let closestIdx = 0;
      let minDistance = Number.POSITIVE_INFINITY;

      // 首尾边缘吸顶时允许第一张或最后一张自然成为焦点
      const atStart = rail.scrollLeft <= 10;
      const atEnd = maxScroll > 10 && rail.scrollLeft >= maxScroll - 10;

      buttons.forEach((btn, idx) => {
        if (!btn) return;
        const itemCenter = btn.offsetLeft + btn.offsetWidth / 2;
        const normalized = (itemCenter - viewportCenter) / 132;
        const absDist = Math.abs(normalized);
        if (absDist < minDistance) {
          minDistance = absDist;
          closestIdx = idx;
        }
      });

      if (atStart) closestIdx = 0;
      else if (atEnd) closestIdx = entries.length - 1;

      buttons.forEach((btn, idx) => {
        if (!btn) return;
        if (reducedMotion || entries.length === 1) {
          btn.style.transform = "";
          btn.style.opacity = "";
          return;
        }
        const delta = idx - closestIdx;
        const itemCenter = btn.offsetLeft + btn.offsetWidth / 2;
        const normalized =
          atStart || atEnd ? delta * 0.85 : (itemCenter - viewportCenter) / 136;
        const clampedAbs = Math.min(Math.abs(normalized), 2.2);
        const isCurrent = idx === closestIdx;
        const scale = isCurrent ? 1.04 : Math.max(0.86, 1 - clampedAbs * 0.085);
        const translateY = isCurrent ? 0 : Math.min(8, clampedAbs * 4.5);
        const rotateY = isCurrent ? 0 : Math.max(-18, Math.min(18, normalized * -11));
        const opacity = isCurrent ? 1 : Math.max(0.68, 1 - clampedAbs * 0.16);

        btn.style.transform = `perspective(760px) translate3d(0, ${translateY.toFixed(1)}px, 0) scale(${scale.toFixed(3)}) rotateY(${rotateY.toFixed(1)}deg)`;
        btn.style.opacity = opacity.toFixed(2);
      });

      if (closestIdx !== focusRef.current) {
        focusRef.current = closestIdx;
        setFocusIndex(closestIdx);
        if (hasInteractedRef.current) feedback("snap","navigation");
      }
    };

    const scheduleUpdate = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(updateTransforms);
      }
    };

    hasInteractedRef.current=false;
    updateTransforms();

    const onScroll = scheduleUpdate;

    const settled=()=>{hasInteractedRef.current=false;};
    rail.addEventListener("scrollend",settled);
    rail.addEventListener("scroll", onScroll, { passive: true });
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(scheduleUpdate) : null;
    observer?.observe(rail);

    return () => {
      rail.removeEventListener("scrollend",settled);
      rail.removeEventListener("scroll", onScroll);
      observer?.disconnect();
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [entries]);

  const focusedCard = entries[safeFocusIndex];
  const focusedWork = focusedCard?.journal?.work;
  const spotlight = focusedCard ? summarizeSpotlight(focusedCard, activeMember, members) : null;

  return (
    <div className="journal-shelf-stage">
      <div
        ref={railRef}
        className="journal-posters journal-poster-shelf"
        data-single={entries.length === 1 ? "true" : undefined}
        onWheel={()=>{hasInteractedRef.current=true}}
        onPointerDown={(event) => {
          hasInteractedRef.current=true;
          if (event.pointerType === "touch" || event.button !== 0) return;
          const rail = railRef.current;
          if (!rail) return;
          dragStateRef.current = {
            active: true,
            startX: event.clientX,
            scrollStart: rail.scrollLeft,
            moved: false
          };
        }}
        onPointerMove={(event) => {
          const state = dragStateRef.current;
          const rail = railRef.current;
          if (!state.active || !rail) return;
          const dx = event.clientX - state.startX;
          if (Math.abs(dx) > 6) {
            state.moved = true;
            hasInteractedRef.current = true;
          }
          if (state.moved) {
            rail.scrollLeft = state.scrollStart - dx;
          }
        }}
        onPointerUp={() => {
          dragStateRef.current.active = false;
        }}
        onPointerCancel={() => {
          dragStateRef.current.active = false;
        }}
        onPointerLeave={() => {
          dragStateRef.current.active = false;
        }}
      >
        {entries.map((card, idx) => {
          const work = card.journal?.work;
          if (!work) return null;
          const isFocused = idx === safeFocusIndex;
          return (
            <button
              type="button"
              key={card.id}
              ref={(node) => {
                buttonRefs.current[idx] = node;
              }}
              className={isFocused ? "is-focused" : undefined}
              data-memory-id={card.id} data-fresh={fresh.has(card.id)}
              data-work-kind={work.kind}
              onClick={(event) => {
                if (dragStateRef.current.moved) {
                  dragStateRef.current.moved = false;
                  event.preventDefault();
                  return;
                }
                if (!isFocused && entries.length > 1) {
                  hasInteractedRef.current = false;
                  feedback("snap","navigation");
                  setFocusIndex(idx);
                  event.currentTarget.scrollIntoView({
                    behavior: "smooth",
                    inline: "center",
                    block: "nearest"
                  });
                  return;
                }
                onOpen(card, event.currentTarget);
              }}
            >
              <span className="journal-poster-art">
                {work.kind === "music" && <span className="journal-vinyl-disc" aria-hidden="true" />}
                <WorkCover work={work} asset={media.get(card.journal?.posterId ?? "")} />
              </span>
              <span>{work.title}</span>
            </button>
          );
        })}
      </div>

      {focusedCard && focusedWork && spotlight && (
        <button
          type="button"
          className="journal-spotlight-bar"
          aria-label={`打开《${focusedWork.title}》详情`}
          onClick={(event) => {
            const posterBtn = buttonRefs.current[safeFocusIndex] ?? event.currentTarget;
            onOpen(focusedCard, posterBtn);
          }}
        >
          <span className="journal-spotlight-copy">
            <strong>{focusedWork.title}</strong>
            <small>{spotlight.subtitle}</small>
          </span>
          {spotlight.scores.length > 0 ? (
            <span className="glass-score-pills journal-spotlight-scores">
              {spotlight.scores.map((item, idx) => (
                <GlassScorePill key={`${item.who ?? "solo"}-${idx}`} who={item.who} score={item.score} />
              ))}
            </span>
          ) : spotlight.fallbackBadge ? (
            <span className="journal-spotlight-badge">{spotlight.fallbackBadge}</span>
          ) : null}
          <ChevronRight size={14} className="journal-spotlight-arrow" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
