import { prepareSand } from "../../ui/effects";
import { Collection } from "../../ui/Collection";
import { Bookmark, MapPin, Star, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { FootprintFavoritePlace, FootprintWishlistPriority } from "../../../shared/partnerSpaceContracts";
import { GlassActivePill, useGlidingPill } from "../../ui/GlassPillBar";

type WishlistEntry = FootprintFavoritePlace & { id: string };

export function FootprintWishlist({
  places, visitedPlaceIds, shared, onSelectOnMap, onUpdate, onRecordVisit
}: {
  places: WishlistEntry[];
  visitedPlaceIds: ReadonlySet<string>;
  shared: boolean;
  onSelectOnMap: () => void;
  onUpdate: (place: FootprintFavoritePlace, action: FootprintWishlistPriority | "remove") => Promise<void>;
  onRecordVisit: (place: FootprintFavoritePlace) => void;
}) {
  const [priority, setPriority] = useState<FootprintWishlistPriority>("want");
  const prevPriorityRef = useRef<FootprintWishlistPriority>(priority);
  const transitionDir = useMemo<"none" | "forward" | "backward">(
    () => (prevPriorityRef.current === priority ? "none" : priority === "must" ? "forward" : "backward"),
    [priority]
  );
  useEffect(() => {
    prevPriorityRef.current = priority;
  }, [priority]);
  const [pending, setPending] = useState<string>();
  const [error, setError] = useState("");
  const visible = places.filter((place) => place.wishlistPriority === priority);
  const priorityPill = useGlidingPill<HTMLDivElement>({
    activeIndex: priority === "want" ? 0 : 1,
    itemCount: 2,
    onSelectIndex: (index) => setPriority(index === 0 ? "want" : "must"),
  });

  async function update(place: WishlistEntry, action: FootprintWishlistPriority | "remove", row?: Element | null) {
    const finish = row && prepareSand(row, "sand", "danger");
    setPending(place.id);
    setError("");
    try {
      await onUpdate(place, action);
      finish?.();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "暂时无法更新想去清单。");
    } finally {
      setPending(undefined);
    }
  }

  return (
    <section className="footprint-visit-panel" role="tabpanel" aria-label="想去清单">
      <div className="section-heading section-heading-between">
        <div><Bookmark size={17} /><h2>想去清单</h2></div>
        <span className="footprint-wishlist-scope">{shared ? "双方共用" : "本机清单"}</span>
      </div>
      <div
        ref={priorityPill.containerRef}
        className="footprint-visit-grouping footprint-wishlist-priorities glass-segment-track glass-pill-bar"
        role="group"
        aria-label="地点优先级"
        {...priorityPill.pointerHandlers}
      >
        <GlassActivePill
          pillRef={priorityPill.pillRef}
          style={priorityPill.pillStyle}
          ready={priorityPill.isReady}
          gliding={priorityPill.isGliding}
          dragging={priorityPill.isDragging}
          variant="segment"
        />
        <button type="button" aria-pressed={priority === "want"} onClick={() => setPriority("want")}>想去</button>
        <button type="button" aria-pressed={priority === "must"} onClick={() => setPriority("must")}>必去</button>
      </div>
      <div key={priority} className="subview-stage" data-transition={transitionDir}>
      {visible.length ? <Collection items={visible} scope={priority} initial={4} step={12}>{(place) => (
        <article className="footprint-visit-card" key={place.id}>
          <h3>{place.name}</h3>
          <p className="footprint-visit-card-meta">
            {place.address || place.city}
            {visitedPlaceIds.has(place.placeId) ? <small>已到访</small> : null}
          </p>
          <div className="footprint-wishlist-actions">
            <button className="ghost-button" type="button" onClick={() => onRecordVisit(place)}><MapPin size={15} />记一次到访</button>
            <button className="ghost-button" type="button" disabled={Boolean(pending)}
              onClick={() => void update(place, priority === "want" ? "must" : "want")}>
              <Star size={15} />{priority === "want" ? "标为必去" : "移回想去"}
            </button>
            <button className="ghost-button danger" type="button" disabled={Boolean(pending)}
              onClick={e => void update(place, "remove", e.currentTarget.closest("article"))}><Trash2 size={15} />移出清单</button>
          </div>
        </article>
      )}</Collection> : <p className="footprint-visit-empty">{priority === "want" ? "还没有想去的地点。" : "还没有标为必去的地点。"}</p>}
      </div>
      <button className="ghost-button" type="button" onClick={onSelectOnMap}><MapPin size={15} />去地图找地点</button>
      {error ? <p className="footprint-cover-error" role="alert">{error}</p> : null}
    </section>
  );
}
