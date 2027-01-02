import { AppModal } from "../AppModal";
import { useHorizontalDrag } from "../../ui/useHorizontalDrag";
import {feedback,motionAllowed} from "../../ui/feedback";
import {prepareSand} from "../../ui/effects";
import { ArrowLeft, ChevronLeft, ChevronRight, MapPin, Pencil, Trash2 } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import type { V2MediaAsset } from "../../../shared/partnerSpaceContracts";
import { GlassDualRatingCard, StarGlyph } from "../../ui/GlassRating";
import {
  playSharedExpandClose,
  playSharedExpandOpen,
  type SharedExpandOrigin
} from "../../ui/sharedExpand";
import { spotlightHandlers } from "../../ui/useSpotlight";
import { confirmAction } from "../confirmDialog";
import { formatFootprintVisitDay, resolveFootprintVisitCategory } from "../../services/footprintVisitReview";
import { VisitCover, revisitLabels, type FootprintVisitEntry } from "./FootprintVisits";

export function FootprintVisitDetail({
  entry, address, category, placeUrl, mediaAssets, local, backLabel = "返回到访列表", expandOrigin, onBack, onOpenPlace, onEdit, onDelete
}: {
  entry: FootprintVisitEntry;
  address?: string;
  category?: string;
  placeUrl?: string;
  mediaAssets: V2MediaAsset[];
  local: boolean;
  backLabel?: string;
  expandOrigin?: SharedExpandOrigin;
  onBack: () => void;
  onOpenPlace?: () => void;
  onEdit?: () => void;
  onDelete: () => Promise<void>;
}) {
  const [photoIndex, setPhotoIndex] = useState(0);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [zoom,setZoom]=useState(false);
  const [offset,setOffset]=useState<number>();
  const dragged=useRef(false);
  const pageRef = useRef<HTMLElement>(null);
  const closingRef = useRef(false);
  const expandOriginRef = useRef(expandOrigin);
  expandOriginRef.current = expandOrigin;

  useLayoutEffect(() => {
    if (!pageRef.current || !expandOriginRef.current) return;
    return playSharedExpandOpen(pageRef.current, expandOriginRef.current, ".visit-detail-gallery .footprint-cover-image");
  }, []);

  function handleBack() {
    if (closingRef.current) return;
    if (pageRef.current && expandOriginRef.current) {
      const started = playSharedExpandClose(pageRef.current, expandOriginRef.current, ".visit-detail-gallery .footprint-cover-image");
      if (started) {
        closingRef.current = true;
        const animations = pageRef.current.getAnimations();
        void Promise.allSettled(animations.map((animation) => animation.finished)).then(() => {
          onBack();
        });
        return;
      }
    }
    onBack();
  }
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

  const drag=useHorizontalDrag(({dx,width})=>{
    dragged.current=true;
    const edge=dx>0 ? currentPhoto===0 : currentPhoto===photoIds.length-1;
    setOffset(edge ? Math.tanh(dx/width)*width*.16 : Math.max(-width,Math.min(width,dx)));
  },result=>{
    setOffset(undefined);
    if(result && (Math.abs(result.dx)>result.width*.22 || (Math.abs(result.dx)>24 && Math.abs(result.velocity)>.45))) {
      stepPhoto(result.dx<0?1:-1);
    }
  },".visit-detail-photo-pages");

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
    <section ref={pageRef} className="footprint-visit-detail-page" aria-label="到访详情">
      <div className="visit-detail-toolbar">
        <button type="button" className="icon-button" aria-label={backLabel} onClick={handleBack}><ArrowLeft size={18} /></button>
        {onEdit ? <button type="button" className="ghost-button" onClick={onEdit}><Pencil size={15} />编辑</button> : null}
      </div>
      {currentPhoto >= 0 || entry.place ? (
        <div
          className={`visit-detail-gallery${photoIds.length > 1 ? " is-swipeable" : ""}`}
          {...drag}
          onPointerDown={event=>{dragged.current=false;drag.onPointerDown(event);}}
          onDragStart={event=>event.preventDefault()}
          data-motion={motionAllowed() && offset===undefined}
        >
          {currentPhoto<0 ? <VisitCover entry={entry} local={local} mediaAssets={mediaAssets} alt={visit.placeName+"地点封面"}/> :
            [currentPhoto-1,currentPhoto,currentPhoto+1].filter(i=>photoIds[i]).map(i=>(
              <button type="button" key={photoIds[i]} className="photo-slide" aria-hidden={i!==currentPhoto}
                tabIndex={i===currentPhoto?0:-1} aria-label="放大照片"
                style={{transform:`translateX(calc(${(i-currentPhoto)*100}% + ${offset??0}px))`}}
                onClick={event=>{if(!dragged.current || !event.detail) setZoom(true);}}>
                <VisitCover entry={entry} local={local} mediaAssets={mediaAssets} index={i} alt={visit.placeName+"到访照片 "+(i+1)} />
              </button>
            ))}
          {zoom && <AppModal label="照片大图" title={visit.placeName} className="photo-zoom" onClose={()=>setZoom(false)}>
            <VisitCover entry={entry} local={local} mediaAssets={mediaAssets} index={currentPhoto}/>
          </AppModal>}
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

      <article className="visit-detail-paper glass-spotlight" {...spotlightHandlers()}>
        <header className="visit-detail-heading">
          <div>
            <h2>{visit.placeName}</h2>
            <p>{[categoryLabel, formatFootprintVisitDay(visit.visitedOn), visit.visitedTime].filter(Boolean).join(" · ")}</p>
          </div>
          {visit.rating !== undefined ? (
            <strong className="visit-detail-score glass-score-pill">
              <StarGlyph size={13} filled className="glass-score-pill-star" />
              <span>{entry.scores ? "均分 " : ""}{visit.rating} 分</span>
            </strong>
          ) : null}
        </header>
        {address ? <p className="visit-detail-address"><MapPin size={15} />{address}</p> : null}
        {onOpenPlace || safeLink ? (
          <div className="visit-detail-place-actions">
            {onOpenPlace ? <button className="footprint-visit-primary" type="button" onClick={onOpenPlace}><MapPin size={15} />在地图上查看</button> : null}
            {safeLink ? <a className="ghost-button" href={safeLink} target="_blank" rel="noreferrer">{visit.shopUrl ? "店铺链接" : "地点链接"}</a> : null}
          </div>
        ) : null}
        {entry.scores?.length ? (
          <GlassDualRatingCard
            unit="分"
            emptyText="未评分"
            items={entry.scores.map(({ name, rating }) => ({
              label: `${name}的评分`,
              score: rating
            }))}
          />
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
