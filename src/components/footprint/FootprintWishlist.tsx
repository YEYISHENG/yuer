import { Bookmark, MapPin, Star, Trash2 } from "lucide-react";
import { useState } from "react";
import type { FootprintFavoritePlace, FootprintWishlistPriority } from "../../../shared/partnerSpaceContracts";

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
  const [pending, setPending] = useState<string>();
  const [error, setError] = useState("");
  const visible = places.filter((place) => place.wishlistPriority === priority);

  async function update(place: WishlistEntry, action: FootprintWishlistPriority | "remove") {
    setPending(place.id);
    setError("");
    try {
      await onUpdate(place, action);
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
      <div className="footprint-visit-grouping footprint-wishlist-priorities" role="group" aria-label="地点优先级">
        <button type="button" aria-pressed={priority === "want"} onClick={() => setPriority("want")}>想去</button>
        <button type="button" aria-pressed={priority === "must"} onClick={() => setPriority("must")}>必去</button>
      </div>
      {visible.length ? visible.map((place) => (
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
              onClick={() => void update(place, "remove")}><Trash2 size={15} />移出清单</button>
          </div>
        </article>
      )) : <p className="footprint-visit-empty">{priority === "want" ? "还没有想去的地点。" : "还没有标为必去的地点。"}</p>}
      <button className="ghost-button" type="button" onClick={onSelectOnMap}><MapPin size={15} />去地图找地点</button>
      {error ? <p className="footprint-cover-error" role="alert">{error}</p> : null}
    </section>
  );
}
