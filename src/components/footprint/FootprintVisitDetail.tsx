import {feedback} from "../../ui/feedback";
import {prepareSand} from "../../ui/effects";
import { ArrowLeft, ChevronLeft, ChevronRight, MapPin, Pencil, Star, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import type { V2MediaAsset } from "../../../shared/partnerSpaceContracts";
import { confirmAction } from "../confirmDialog";
import { formatFootprintVisitDay, resolveFootprintVisitCategory } from "../../services/footprintVisitReview";
import { VisitCover, revisitLabels, type FootprintVisitEntry } from "./FootprintVisits";

export function FootprintVisitDetail({
  entry, address, category, placeUrl, mediaAssets, local, backLabel = "返回到访列表", onBack, onOpenPlace, onEdit, onDelete
}: {
  entry: FootprintVisitEntry;
  address?: string;
  category?: string;
  placeUrl?: string;
  mediaAssets: V2MediaAsset[];
  local: boolean;
  backLabel?: string;
  onBack: () => void;
  onOpenPlace?: () => void;
  onEdit?: () => void;
  onDelete: () => Promise<void>;
}) {
  const [photoIndex, setPhotoIndex] = useState(0);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const swipeStart = useRef<{ x: number; y: number } | null>(null);
  const { visit, photoIds } = entry;
  const currentPhoto = Math.min(photoIndex, photoIds.length - 1);
  const levels = resolveFootprintVisitCategory(visit, category);
  const categoryLabel = [levels.category, levels.subcategory].filter(Boolean).join(" · ");
  const link = visit.shopUrl ?? placeUrl;
  const safeLink = link && /^https?:\/\//i.test(link) ? link : undefined;

  function stepPhoto(delta: -1 | 1) {
    if (photoIds.length < 2 || currentPhoto+delta<0 || currentPhoto+delta>=photoIds.length) return;
    feedback("tick","navigation");
    setPhotoIndex((index) => Math.max(0, Math.min(photoIds.length - 1, Math.min(index, photoIds.length - 1) + delta)));
  }

  function handleSwipeStart(x: number, y: number) {
    if (photoIds.length < 2) return;
    swipeStart.current = { x, y };
  }

  function handleSwipeEnd(x: number, y: number) {
    const start = swipeStart.current;
    swipeStart.current = null;
    if (!start || photoIds.length < 2) return;
    const dx = x - start.x;
    const dy = y - start.y;
    if (Math.abs(dx) >= 36 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      stepPhoto(dx < 0 ? 1 : -1);
    }
  }

  async function deleteVisit() {
    const finish=prepareSand(document.querySelector(".visit-detail-gallery"),"sand","danger");
    const message = local
      ? "删除这次到访及其照片？"
      : "删除这次到访及其照片？这条记录将从双方的足迹和共享记录中移除。";
    if (deleting || !(await confirmAction(message))) return;
    setDeleting(true);
    setError("");
    try {
      await onDelete();
      finish();
      onBack();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "删除失败，请再试一次。");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <section className="footprint-visit-detail-page" aria-label="到访详情">
      <div className="visit-detail-toolbar">
        <button type="button" className="icon-button" aria-label={backLabel} onClick={onBack}><ArrowLeft size={18} /></button>
        {onEdit ? <button type="button" className="ghost-button" onClick={onEdit}><Pencil size={15} />编辑</button> : null}
      </div>
      {currentPhoto >= 0 || entry.place ? (
        <div
          className={`visit-detail-gallery${photoIds.length > 1 ? " is-swipeable" : ""}`}
          onTouchStart={(event) => {
            const touch = event.touches[0];
            if (touch) handleSwipeStart(touch.clientX, touch.clientY);
          }}
          onTouchEnd={(event) => {
            const touch = event.changedTouches[0];
            if (touch) handleSwipeEnd(touch.clientX, touch.clientY);
          }}
          onPointerDown={(event) => {
            if (event.pointerType !== "touch") handleSwipeStart(event.clientX, event.clientY);
          }}
          onPointerUp={(event) => {
            if (event.pointerType !== "touch") handleSwipeEnd(event.clientX, event.clientY);
          }}
        >
          <VisitCover entry={entry} local={local} mediaAssets={mediaAssets} index={Math.max(0,currentPhoto)}
            alt={visit.placeName + (currentPhoto >= 0 ? "到访照片 " + (currentPhoto+1) : "地点封面")} />
          {photoIds.length > 1 ? (
            <div className="visit-detail-photo-pages" role="group" aria-label="照片切换">
              <button
                className="visit-photo-nav-btn"
                type="button"
                aria-label="上一张照片"
                disabled={currentPhoto === 0}
                onClick={(event) => {
                  event.stopPropagation();
                  stepPhoto(-1);
                }}
              >
                <ChevronLeft size={16} aria-hidden="true" />
              </button>
              <span className="visit-photo-page-count">{currentPhoto + 1} / {photoIds.length}</span>
              <button
                className="visit-photo-nav-btn"
                type="button"
                aria-label="下一张照片"
                disabled={currentPhoto >= photoIds.length - 1}
                onClick={(event) => {
                  event.stopPropagation();
                  stepPhoto(1);
                }}
              >
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      <article className="visit-detail-paper">
        <header className="visit-detail-heading">
          <div>
            <h2>{visit.placeName}</h2>
            <p>{[categoryLabel, formatFootprintVisitDay(visit.visitedOn), visit.visitedTime].filter(Boolean).join(" · ")}</p>
          </div>
          {visit.rating !== undefined ? <strong className="visit-detail-score"><Star size={16} />{visit.rating} 分</strong> : null}
        </header>
        {address ? <p className="visit-detail-address"><MapPin size={15} />{address}</p> : null}
        {onOpenPlace || safeLink ? (
          <div className="visit-detail-place-actions">
            {onOpenPlace ? <button className="footprint-visit-primary" type="button" onClick={onOpenPlace}><MapPin size={15} />在地图上查看</button> : null}
            {safeLink ? <a className="ghost-button" href={safeLink} target="_blank" rel="noreferrer">{visit.shopUrl ? "店铺链接" : "地点链接"}</a> : null}
          </div>
        ) : null}
        <dl className="visit-detail-facts">
          <div><dt>记录人</dt><dd>{entry.author}</dd></div>
          {visit.revisit ? <div><dt>再去意愿</dt><dd>{revisitLabels[visit.revisit]}</dd></div> : null}
          {visit.pricePerPerson !== undefined ? <div><dt>人均</dt><dd>¥{visit.pricePerPerson}</dd></div> : null}
        </dl>
        {visit.tags?.length ? <div className="tag-row">{visit.tags.map((tag) => <span key={tag}>{tag}</span>)}</div> : null}
        {visit.outingName ? <section><h3>归入出行</h3><p>{visit.outingName}</p></section> : null}
        {visit.highlights ? <section><h3>推荐菜</h3><p>{visit.highlights}</p></section> : null}
        {entry.content ? <section><h3>到访备注</h3><p>{entry.content}</p></section> : null}
        {entry.canDelete ? <button className="ghost-button danger visit-detail-delete" type="button" disabled={deleting} onClick={() => void deleteVisit()}>
          <Trash2 size={15} />{deleting ? "删除中" : "删除这次到访"}
        </button> : null}
        {error ? <p className="footprint-cover-error" role="alert">{error}</p> : null}
      </article>
    </section>
  );
}
