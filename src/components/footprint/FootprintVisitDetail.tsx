import { ArrowLeft, ChevronLeft, ChevronRight, MapPin, Pencil, Star, Trash2 } from "lucide-react";
import { useState } from "react";
import type { V2MediaAsset } from "../../../shared/partnerSpaceContracts";
import { formatFootprintVisitDay, resolveFootprintVisitCategory } from "../../services/footprintVisitReview";
import { FootprintCoverImage } from "./FootprintPlaceDetails";
import { revisitLabels, type FootprintVisitEntry } from "./FootprintVisits";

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
  const { visit, photoIds } = entry;
  const currentPhoto = Math.min(photoIndex, photoIds.length - 1);
  const levels = resolveFootprintVisitCategory(visit, category);
  const categoryLabel = [levels.category, levels.subcategory].filter(Boolean).join(" · ");
  const link = visit.shopUrl ?? placeUrl;
  const safeLink = link && /^https?:\/\//i.test(link) ? link : undefined;

  async function deleteVisit() {
    const message = local
      ? "删除这次到访及其照片？"
      : "删除这次到访及其照片？这条记录将从双方的足迹和共享记录中移除。";
    if (deleting || !window.confirm(message)) return;
    setDeleting(true);
    setError("");
    try {
      await onDelete();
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
        {onEdit && entry.canDelete ? <button type="button" className="ghost-button" onClick={onEdit}><Pencil size={15} />编辑</button> : null}
      </div>
      {currentPhoto >= 0 ? (
        <div className="visit-detail-gallery">
          <FootprintCoverImage
            localMediaId={local ? photoIds[currentPhoto] : undefined}
            serverMediaAssetId={local ? undefined : photoIds[currentPhoto]}
            mediaAssets={mediaAssets}
            alt={`${visit.placeName}到访照片 ${currentPhoto + 1}`}
          />
          {photoIds.length > 1 ? (
            <div className="visit-detail-photo-pages">
              <button className="icon-button" type="button" aria-label="上一张照片" disabled={currentPhoto === 0} onClick={() => setPhotoIndex(currentPhoto - 1)}><ChevronLeft size={16} /></button>
              <span>{currentPhoto + 1} / {photoIds.length}</span>
              <button className="icon-button" type="button" aria-label="下一张照片" disabled={currentPhoto >= photoIds.length - 1} onClick={() => setPhotoIndex(currentPhoto + 1)}><ChevronRight size={16} /></button>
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
