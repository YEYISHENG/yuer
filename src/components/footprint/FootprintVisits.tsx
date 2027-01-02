import { confirmAction } from "../confirmDialog";
import { FilterRow, useBatch } from "../../ui/Collection";
import { ArrowUpDown, Camera, ChevronDown, ChevronRight, LayoutGrid, List, MapPin, Plus, Star, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import {
  footprintRevisitValues,
  footprintVisitPhotoLimit,
  type FootprintRevisit,
  type V2MediaAsset,
  type V3CreateFootprintVisit,
  type V3FootprintVisit
} from "../../../shared/partnerSpaceContracts";
import {
  compareVisitsByRecent, footprintCategoryLevels, formatFootprintVisitDay, resolveFootprintVisitCategory, reviewFootprintVisits, visitGroupOptions, visitSortOptions,
  type FootprintVisitGrouping, type FootprintVisitPlace, type FootprintVisitSorting
} from "../../services/footprintVisitReview";
import {
  getVisitGroupVisibleCount,
  isVisitGroupExpanded,
  type VisitGroupDisclosure
} from "../../services/footprintListModel";
import { FootprintCoverImage, FootprintDialogShell } from "./FootprintPlaceDetails";
import { DatePicker } from "../DatePicker";
import { StarRating } from "../StarRating";
import { TimePicker } from "../TimePicker";
import { preparePhotoFiles } from "../../services/photoUpload";
import "./footprintLongLists.css";

const visitSortShortLabels: Record<FootprintVisitSorting, string> = {
  recent: "最近",
  rating: "高分",
  price: "人均"
};

function formatShortVisitDate(visitedOn: string): string {
  const parts = visitedOn.split("-");
  if (parts.length === 3) return `${parts[1]}.${parts[2]}`;
  return visitedOn;
}

function formatListVisitDate(visitedOn: string): string {
  const parts = visitedOn.split("-");
  if (parts.length === 3) return `${Number(parts[1])}月${Number(parts[2])}日`;
  return visitedOn;
}

export type FootprintVisitDraft = Omit<V3CreateFootprintVisit, "destination" | "mediaAssetIds" | "confirmShared">;

export type FootprintVisitEntry = {
  id: string;
  visit: V3FootprintVisit;
  scores?: {name: string; rating?: number}[];
  author: string;
  canDelete: boolean;
  content: string;
  photoIds: string[];
  place?: FootprintVisitPlace;
  createdAt: string;
};

// 封面只参与展示，不能写入本次到访的照片列表或删除队列。
export function VisitCover({ entry, local, mediaAssets, index = 0, alt, preview = false }: {
  entry: FootprintVisitEntry; local: boolean; mediaAssets: V2MediaAsset[]; index?: number; alt?: string; preview?: boolean;
}) {
  const { place, visit } = entry;
  const photo = entry.photoIds[index];
  const title = alt ?? visit.placeName + "到访照片";
  const cover = <FootprintCoverImage preview={preview} localMediaId={local ? place?.coverMediaId : undefined}
    serverMediaAssetId={local ? undefined : place?.coverMediaAssetId}
    representativeImageUrl={place?.representativeImageUrl} category={visit.category || place?.category}
    mediaAssets={mediaAssets} alt={title} />;
  return photo ? <FootprintCoverImage preview={preview} localMediaId={local ? photo : undefined}
    serverMediaAssetId={local ? undefined : photo} mediaAssets={mediaAssets} alt={title} fallback={cover} /> : cover;
}

export const revisitLabels: Record<FootprintRevisit, string> = {
  yes: "想再去", maybe: "看情况", no: "不去了"
};

function NewVisitPhoto({ file }: { file: File }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    const src = URL.createObjectURL(file);
    setUrl(src);
    return () => URL.revokeObjectURL(src);
  }, [file]);

  return url ? <img src={url} alt={file.name} /> : null;
}

export function FootprintVisitComposer({
  placeName, category, shared, maxPhotoBytes, existing, memberId, outings, mediaAssets, onSave, onPrivate, onClose
}: {
  placeName: string;
  category?: string;
  shared: boolean;
  maxPhotoBytes: number;
  existing?: FootprintVisitEntry;
  onPrivate?: () => Promise<void>;
  memberId?: string | null;
  outings: readonly string[];
  mediaAssets: V2MediaAsset[];
  onSave: (draft: FootprintVisitDraft, photos: File[], retainedPhotoIds: string[], expectedRevision: number) => Promise<void>;
  onClose: () => void;
}) {
  const [id] = useState(() => existing?.id ?? crypto.randomUUID());
  const visit = existing?.visit;
  const [expectedRevision] = useState(visit?.revision ?? 0);
  const [date, setDate] = useState(() => {
    if (visit) return visit.visitedOn;
    const today = new Date();
    return new Date(today.getTime() - today.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
  });
  const [time, setTime] = useState(visit?.visitedTime ?? "");
  const [mode, setMode] = useState<"visit" | "private">("visit");
  const [rating, setRating] = useState(memberId && visit?.ratings ? visit.ratings[memberId] : visit?.rating);
  const [primaryCategory, setPrimaryCategory] = useState(visit?.category ?? "");
  const [subcategory, setSubcategory] = useState(visit?.subcategory ?? "");
  const [cost, setCost] = useState(visit?.pricePerPerson?.toString() ?? "");
  const [highlights, setHighlights] = useState(visit?.highlights ?? "");
  const [content, setContent] = useState(existing?.content ?? "");
  const [tags, setTags] = useState(visit?.tags?.join("、") ?? "");
  const [shopUrl, setShopUrl] = useState(visit?.shopUrl ?? "");
  const [revisit, setRevisit] = useState<FootprintRevisit | undefined>(visit?.revisit);
  const [outingName, setOutingName] = useState(visit?.outingName ?? "");
  const [retainedPhotoIds, setRetainedPhotoIds] = useState(existing?.photoIds ?? []);
  const [photos, setPhotos] = useState<File[]>([]);
  const [processingPhotos, setProcessingPhotos] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const outingOptionsId = useId();
  const revisitLabelId = useId();
  const categories = footprintCategoryLevels(category);
  const isFood = /美食|餐饮|餐厅|饭店|饭馆|菜馆|酒楼|酒家|食堂|小馆|餐馆|火锅|涮肉|串串|烧烤|烤肉|烤鱼|日料|寿司|居酒屋|拉面|面馆|粉面|米粉|螺蛳粉|米线|粤菜|川菜|湘菜|江浙菜|本帮菜|东北菜|西北菜|云南菜|贵州菜|泰餐|西餐|意餐|法餐|韩餐|自助|早茶|茶楼|茶馆|茶室|茶饮|奶茶|咖啡|甜品|甜点|糖水|蛋糕|烘焙|面包|冰激凌|冰淇淋|雪糕|炸鸡|汉堡|披萨|轻食|沙拉|小吃|夜市|排档|酒吧|清吧|酒馆|精酿|小酌|bistro|cafe|café|coffee|bar|pub|restaurant|bakery|dessert|ramen|sushi|hotpot|bbq/i.test(
    `${primaryCategory || category || ""} ${subcategory || ""} ${placeName}`
  );
  const photoCount = retainedPhotoIds.length + photos.length;
  const formSnapshot = JSON.stringify({
    date, time, rating, primaryCategory, subcategory, cost, highlights, content, tags, shopUrl, revisit, outingName, retainedPhotoIds
  });
  const initialSnapshotRef = useRef(formSnapshot);
  const dirty = formSnapshot !== initialSnapshotRef.current || photos.length > 0;
  const closePolicy = saving || processingPhotos ? "block" : dirty ? "confirm" : "allow";

  return (
    <FootprintDialogShell title={existing ? "编辑到访" : "记一次到访"} closePolicy={closePolicy} onClose={onClose}>
      {(close) => (
        <form className="footprint-visit-form" onSubmit={async (event) => {
          event.preventDefault();
          if (saving) return;

          if (mode === "private" && onPrivate) {
            if (dirty && !await confirmAction("仅保存地点，放弃已填的到访信息和照片？")) return;
            setSaving(true);
            try { await onPrivate(); onClose(); }
            catch (cause) { setError(cause instanceof Error ? cause.message : "保存地点失败"); }
            finally { setSaving(false); }
            return;
          }
          if (!date) {
            setError("请选择到访日期。");
            return;
          }
          const tagList = [...new Set(tags.split(/[、,，]/).map((tag) => tag.trim()).filter(Boolean))];
          if (tagList.length > 8 || tagList.some((tag) => tag.length > 24)) {
            setError("最多可填 8 个标签，每个不超过 24 个字符。");
            return;
          }
          if (shopUrl.trim() && !/^https?:\/\//i.test(shopUrl.trim())) {
            setError("店铺链接请填写以 http 或 https 开头的地址。");
            return;
          }

          setSaving(true);
          setError("");
          try {
            await onSave({
              id, visitedOn: date, visitedTime: time || undefined, content: content.trim(), rating,
              category: primaryCategory.trim() || undefined, subcategory: subcategory.trim() || undefined,
              pricePerPerson: cost ? Number(cost) : undefined,
              highlights: highlights.trim() || undefined,
              tags: tagList.length ? tagList : undefined,
              shopUrl: shopUrl.trim() || undefined, revisit, outingName: outingName.trim() || undefined
            }, photos, retainedPhotoIds, expectedRevision);
            onClose();
          } catch (caught) {
            setError(caught instanceof Error ? caught.message : "暂时没保存成功，请再试一次。");
          } finally {
            setSaving(false);
          }
        }}>
          <p className="footprint-visit-venue"><MapPin size={16} /> {placeName}</p>
          {onPrivate && <FilterRow label="保存方式" options={{visit:"记录到访",private:"仅存私密地点"}}
            value={mode} change={setMode} disabled={saving || processingPhotos} />}
          {mode === "private" ? <p>只保存地点，TA 看不到，也不会发布到访记录。</p> : <>
          <div className="visit-quick-fields">
            <DatePicker compact value={date} onChange={setDate} title="选择到访日期"
              ariaLabel="到访日期" allowClear={false} disabled={saving} />
            <StarRating label={existing && shared ? "我的评分" : "评分"} unit="分" value={rating} onChange={setRating} disabled={saving} />
          </div>
          <label>到访备注<textarea rows={3} value={content} maxLength={2000} placeholder="那天有什么值得记住？" onChange={(event) => setContent(event.currentTarget.value)} /></label>
          <label className="footprint-visit-photo-picker">
            <Camera size={17} />
            <span>
              {processingPhotos
                ? "正在压缩照片…"
                : photoCount
                  ? `添加照片 · ${photoCount}/${footprintVisitPhotoLimit}`
                  : "添加照片"}
            </span>
            <input
              aria-label="添加到访照片"
              type="file"
              multiple
              accept="image/*"
              disabled={saving || processingPhotos}
              onChange={async (event) => {
                const selected = Array.from(event.currentTarget.files ?? []);
                event.currentTarget.value = "";
                if (!selected.length) return;
                const remaining = footprintVisitPhotoLimit - photoCount;
                if (remaining <= 0) {
                  setError(`最多可添加 ${footprintVisitPhotoLimit} 张照片。`);
                  return;
                }
                setProcessingPhotos(true);
                setError("");
                try {
                  const { files: ready, error: photoError } = await preparePhotoFiles(selected, {
                    maxCount: remaining,
                    maxBytes: maxPhotoBytes
                  });
                  if (ready.length) setPhotos((current) => [...current, ...ready]);
                  if (photoError) setError(photoError);
                } finally {
                  setProcessingPhotos(false);
                }
              }}
            />
          </label>
          {photoCount ? (
            <div className="visit-form-photo-grid">
              {retainedPhotoIds.map((photoId, index) => (
                <div key={photoId}>
                  <FootprintCoverImage localMediaId={shared ? undefined : photoId} serverMediaAssetId={shared ? photoId : undefined} mediaAssets={mediaAssets} alt={`已保存照片 ${index + 1}`} />
                  {(!shared || mediaAssets.some(asset => asset.id === photoId && asset.ownerId === memberId)) &&
                  <button className="icon-button" type="button" aria-label={`移除已保存照片 ${index + 1}`} disabled={saving}
                    onClick={e => {
                      prepareSand(e.currentTarget.parentElement, "sand", "danger")();
                      setRetainedPhotoIds((current) => current.filter((id) => id !== photoId));
                    }}><X size={13} /></button>}
                </div>
              ))}
              {photos.map((photo, index) => (
                <div key={`${photo.name}-${photo.lastModified}-${index}`}>
                  <NewVisitPhoto file={photo} />
                  <button className="icon-button" type="button" aria-label={`移除新照片 ${index + 1}`} disabled={saving}
                    onClick={e => {
                      prepareSand(e.currentTarget.parentElement, "sand", "danger")();
                      setPhotos((current) => current.filter((_, itemIndex) => itemIndex !== index));
                    }}><X size={13} /></button>
                </div>
              ))}
            </div>
          ) : null}
          <details className="visit-details" open={Boolean(existing)}>
            <summary>更多细节</summary>
            <div className="visit-form-section">
              <div className="footprint-visit-form-grid">
                <div className="visit-form-control">
                  <span className="visit-form-control-label">到访时间</span>
                  <TimePicker
                    value={time}
                    onChange={setTime}
                    title="选择到访时间"
                    ariaLabel="到访时间"
                    placeholder="选填时间"
                    disabled={saving}
                  />
                </div>
                <label>分类<input value={primaryCategory} maxLength={40} placeholder={categories.category ?? "选填"} onChange={(event) => setPrimaryCategory(event.currentTarget.value)} /></label>
                <label>细分<input value={subcategory} maxLength={40} placeholder={primaryCategory ? "选填" : categories.subcategory ?? "选填"} onChange={(event) => setSubcategory(event.currentTarget.value)} /></label>
              </div>
              {isFood || cost || highlights ? (
                <div className="footprint-visit-food">
                  <p className="visit-revisit-label">人均和推荐菜（可选）</p>
                  <div className="footprint-visit-form-grid">
                    <label>人均（元）<input inputMode="decimal" type="number" min={0} max={100000} step={0.01} value={cost} onChange={(event) => setCost(event.currentTarget.value)} /></label>
                    <label>推荐菜<input value={highlights} maxLength={200} onChange={(event) => setHighlights(event.currentTarget.value)} /></label>
                  </div>
                </div>
              ) : null}
              <label>标签<input value={tags} maxLength={200} placeholder="用顿号或逗号分隔" onChange={(event) => setTags(event.currentTarget.value)} /></label>
              <label>店铺链接<input type="url" value={shopUrl} maxLength={2000} placeholder="粘贴店铺页地址" onChange={(event) => setShopUrl(event.currentTarget.value)} /></label>
              <div>
                <p className="visit-revisit-label" id={revisitLabelId}>还想再去吗</p>
                <div className="visit-revisit-options" role="group" aria-labelledby={revisitLabelId}>
                  {footprintRevisitValues.map((option) => (
                    <button type="button" className="ghost-button" key={option} aria-pressed={revisit === option}
                      onClick={() => setRevisit(revisit === option ? undefined : option)}>{revisitLabels[option]}</button>
                  ))}
                </div>
              </div>
              <label>归入出行<input value={outingName} maxLength={60} list={outingOptionsId} placeholder="选填，默认按同日回看" onChange={(event) => setOutingName(event.currentTarget.value)} /></label>
              <datalist id={outingOptionsId}>{outings.map((name) => <option key={name} value={name} />)}</datalist>
            </div>
          </details>

          </>}
          {error ? <p className="footprint-cover-error" role="alert">{error}</p> : null}
          <footer className="modal-footer visit-form-footer">
            <button type="button" className="ghost-button" disabled={saving} onClick={close}>
              取消
            </button>
            <button className="primary-button" type="submit" disabled={saving || processingPhotos}>
              <Plus size={17} />{saving ? "保存中" : processingPhotos ? "处理照片中…" : mode === "private" ? "保存私密地点" : existing ? "保存修改" : shared ? "保存并共享" : "保存到访"}
            </button>
          </footer>
        </form>
      )}
    </FootprintDialogShell>
  );
}

export function FootprintVisitPhotos({ photoIds, placeName, mediaAssets, local }: {
  photoIds: string[];
  placeName: string;
  mediaAssets: V2MediaAsset[];
  local: boolean;
}) {
  if (!photoIds.length) return null;
  return (
    <div className="footprint-visit-photos">
      {photoIds.map((photoId, index) => (
        <FootprintCoverImage
          key={photoId} localMediaId={local ? photoId : undefined}
          serverMediaAssetId={local ? undefined : photoId} mediaAssets={mediaAssets}
          alt={`${placeName}到访照片 ${index + 1}`}
        />
      ))}
    </div>
  );
}

export type FootprintVisitReviewControls = {
  grouping: FootprintVisitGrouping;
  sorting: FootprintVisitSorting;
  onGroupingChange: (value: FootprintVisitGrouping) => void;
  onSortingChange: (value: FootprintVisitSorting) => void;
};

export type FootprintVisitCollapsible = {
  disclosure?: VisitGroupDisclosure;
  onToggleGroup: (groupKey: string, isFirstGroup: boolean) => void;
  onShowMore: (groupKey: string) => void;
};

export function FootprintVisitList({ entries, mediaAssets, local, showPlace = false, places = [], controls, collapsible, onOpenVisit }: {
  entries: FootprintVisitEntry[];
  mediaAssets: V2MediaAsset[];
  local: boolean;
  showPlace?: boolean;
  places?: readonly FootprintVisitPlace[];
  controls?: FootprintVisitReviewControls;
  collapsible?: FootprintVisitCollapsible;
  onOpenVisit: (recordId: string, triggerNode?: HTMLElement) => void;
}) {
  const grouping = controls?.grouping ?? "day";
  const sorting = controls?.sorting ?? "recent";
  const [viewMode, setViewMode] = useState<"stream" | "gallery">("stream");
  const [groupingOpen, setGroupingOpen] = useState(false);
  const [sortSpin, setSortSpin] = useState(0);
  const groupMenuRef = useRef<HTMLDivElement>(null);
  const gooFilterId = `yuer-goo-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;

  useEffect(() => {
    if (!groupingOpen) return;
    function onPointerDown(event: PointerEvent) {
      if (groupMenuRef.current && !groupMenuRef.current.contains(event.target as Node)) {
        setGroupingOpen(false);
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setGroupingOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [groupingOpen]);
  const galleryBatch = useBatch(entries.length, `${sorting}:${viewMode}`, 16, 16);
  const batch = useBatch(entries.length, places[0]?.id, 3, 6);
  const history = collapsible ? entries : [...entries].sort(compareVisitsByRecent).slice(0, batch.limit);
  const review = reviewFootprintVisits(history, places, grouping, sorting);
  const placesById = new Map(places.map((place) => [place.id, place]));
  const activeGroupLabel = visitGroupOptions.find((option) => option.value === grouping)?.label ?? "按时间";
  const flatGalleryEntries = viewMode === "gallery"
    ? review.groups.flatMap((group) => group.entries)
    : [];

  function cycleSort() {
    if (!controls) return;
    const currentIndex = visitSortOptions.findIndex((opt) => opt.value === sorting);
    const nextOption = visitSortOptions[(currentIndex + 1) % visitSortOptions.length];
    setSortSpin((n) => n + 1);
    controls.onSortingChange(nextOption.value);
  }

  return (
    <section className="footprint-visit-list" aria-label={showPlace ? "全部到访" : "到访历史"}>
      {controls ? (
        <div className="footprint-visit-toolbar-shell">
          <p className="footprint-visit-sr-stats" aria-label="到访统计">
            {review.placeCount} 个地点 · {review.visitCount} 次到访 · {review.averageRating === undefined
              ? "暂无评分"
              : <>平均 <strong>{review.averageRating.toFixed(1)}</strong> 分</>}
          </p>
          <div className={`footprint-visit-editorial-bar${groupingOpen ? " is-grouping-open" : ""}`} ref={groupMenuRef}>
            {viewMode === "stream" ? (
              <div className="footprint-goo-stage">
                <svg width="0" height="0" className="footprint-goo-defs" aria-hidden="true" focusable="false">
                  <defs>
                    <filter id={gooFilterId}>
                      <feGaussianBlur in="SourceGraphic" stdDeviation="4" result="blur" />
                      <feColorMatrix
                        in="blur"
                        mode="matrix"
                        values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9"
                        result="goo"
                      />
                      <feComposite in="SourceGraphic" in2="goo" operator="atop" />
                    </filter>
                  </defs>
                </svg>
                <div className="footprint-goo-layer" aria-hidden="true">
                  <div className="footprint-goo-bg" style={{ filter: `url(#${gooFilterId})` }}>
                    {visitGroupOptions.map(({ value }, index) => (
                      <span
                        key={value}
                        className={`footprint-goo-blob${index === 0 ? " is-anchor" : ""}${grouping === value ? " is-active" : ""}`}
                        style={{ ["--goo-i" as string]: index }}
                      />
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  className={`footprint-group-trigger${grouping !== "month" ? " is-active" : ""}${groupingOpen ? " is-hidden" : ""}`}
                  aria-expanded={groupingOpen}
                  aria-haspopup="true"
                  aria-label={`切换分组维度，当前${activeGroupLabel}`}
                  onClick={() => setGroupingOpen((open) => !open)}
                >
                  <span key={grouping} className="footprint-group-trigger-label">{activeGroupLabel}</span>
                  <ChevronRight size={13} className="footprint-group-caret" aria-hidden="true" />
                </button>
                <div
                  className={`footprint-group-goo-fg${groupingOpen ? " is-open" : ""}`}
                  role="group"
                  aria-label="到访分组"
                  aria-hidden={!groupingOpen}
                >
                  {visitGroupOptions.map(({ value, label }, index) => {
                    const active = grouping === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        style={{ ["--goo-i" as string]: index }}
                        tabIndex={groupingOpen ? 0 : -1}
                        aria-label={label}
                        aria-pressed={active}
                        onClick={() => {
                          controls.onGroupingChange(value);
                          setGroupingOpen(false);
                        }}
                      >
                        {label.slice(1)}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <span className="footprint-gallery-caption">共 {flatGalleryEntries.length} 次到访</span>
            )}
            <div className="footprint-visit-right-tools">
              <button
                type="button"
                className={`footprint-sort-cycle-btn${sorting !== "recent" ? " is-active" : ""}`}
                aria-label="到访排序"
                title={`当前：${visitSortShortLabels[sorting]}，点击切换排序`}
                data-sort={sorting}
                onClick={cycleSort}
              >
                <ArrowUpDown
                  key={sortSpin}
                  size={13}
                  className={sortSpin > 0 ? "footprint-sort-icon is-spinning" : "footprint-sort-icon"}
                  aria-hidden="true"
                />
                <span key={sorting} className="footprint-sort-label">{visitSortShortLabels[sorting]}</span>
              </button>
              <button
                type="button"
                className={`footprint-view-mode-btn${viewMode === "gallery" ? " is-active" : ""}`}
                aria-label={viewMode === "stream" ? "切换海报画廊视图" : "切换列表视图"}
                aria-pressed={viewMode === "gallery"}
                title={viewMode === "stream" ? "海报画廊视图" : "列表视图"}
                onClick={() => {
                  setGroupingOpen(false);
                  setViewMode((current) => (current === "stream" ? "gallery" : "stream"));
                }}
              >
                {viewMode === "stream" ? <LayoutGrid size={14} aria-hidden="true" /> : <List size={14} aria-hidden="true" />}
              </button>
            </div>
          </div>
        </div>
      ) : <h3>到访历史</h3>}
      {!review.groups.length ? <p className="footprint-visit-empty">还没有到访记录。</p> : null}
      {controls && viewMode === "gallery" && flatGalleryEntries.length ? (
        <>
          <div className="footprint-visit-gallery-grid">
            {flatGalleryEntries.slice(0, galleryBatch.limit).map((entry) => {
              const { visit } = entry;
              const place = visit.footprintAreaId ? placesById.get(visit.footprintAreaId) : undefined;
              const levels = resolveFootprintVisitCategory(visit, place?.category);
              const category = levels.subcategory ?? levels.category;
              return (
                <article key={entry.id} className="footprint-visit-poster-card">
                  <button
                    className="visit-poster-btn"
                    type="button"
                    aria-label={`查看到访：${visit.placeName} ${visit.visitedOn}`}
                    onClick={(event) => onOpenVisit(entry.id, event.currentTarget)}
                  >
                    <VisitCover entry={entry} local={local} mediaAssets={mediaAssets} preview />
                    {entry.photoIds.length > 1 ? (
                      <span className="visit-photo-count" aria-hidden="true">{entry.photoIds.length}</span>
                    ) : null}
                    <span className="visit-poster-scrim">
                      <span className="visit-poster-copy">
                        <strong>{visit.placeName}</strong>
                        <small>
                          {formatShortVisitDate(visit.visitedOn)}
                          {visit.pricePerPerson !== undefined ? ` · ¥${visit.pricePerPerson}` : category ? ` · ${category}` : ""}
                        </small>
                      </span>
                      {visit.rating !== undefined ? (
                        <span className="visit-poster-score" aria-label={`评分 ${visit.rating} 分`}>
                          <Star size={11} fill="currentColor" aria-hidden="true" />
                          <strong>{visit.rating.toFixed(1)}</strong>
                        </span>
                      ) : null}
                    </span>
                  </button>
                </article>
              );
            })}
          </div>
          {galleryBatch.more}
        </>
      ) : review.groups.map((group, groupIndex) => {
        const isFirstGroup = groupIndex === 0;
        const expanded = collapsible
          ? isVisitGroupExpanded(collapsible.disclosure, group.key, isFirstGroup)
          : true;
        const visibleCount = collapsible
          ? getVisitGroupVisibleCount(collapsible.disclosure, group.key)
          : group.entries.length;
        const visibleEntries = expanded ? group.entries.slice(0, visibleCount) : [];
        const remainingCount = expanded ? Math.max(0, group.entries.length - visibleEntries.length) : 0;
        const groupTitle = group.dateTime
          ? <time dateTime={group.dateTime}>{group.label}</time>
          : group.label;

        return (
          <section key={group.key} className="footprint-visit-day" aria-label={group.label}>
            {collapsible ? (
              <h4 className="footprint-visit-day-heading">
                <button
                  type="button"
                  className="footprint-visit-group-toggle"
                  aria-expanded={expanded}
                  onClick={() => collapsible.onToggleGroup(group.key, isFirstGroup)}
                >
                  <span className="footprint-visit-group-title">{groupTitle}</span>
                  <span className="footprint-visit-group-meta">
                    <span className="footprint-visit-group-count">
                      <strong>{group.entries.length}</strong> 条<span className="footprint-visit-sr-stats">（{group.entries.length} 次到访）</span>
                    </span>
                    {expanded ? <ChevronDown size={14} aria-hidden="true" /> : <ChevronRight size={14} aria-hidden="true" />}
                  </span>
                </button>
              </h4>
            ) : (
              <h4>
                {groupTitle}
                {showPlace && grouping === "outing" ? <span>{group.entries.length} 条</span> : null}
              </h4>
            )}
            {visibleEntries.map((entry) => {
                const { visit } = entry;
                const place = visit.footprintAreaId ? placesById.get(visit.footprintAreaId) : undefined;
                const levels = resolveFootprintVisitCategory(visit, place?.category);
                const category = levels.subcategory ?? levels.category;
                const listDate = formatListVisitDate(visit.visitedOn);
                const summaryHint =
                  visit.highlights?.trim() ||
                  category ||
                  visit.outingName?.trim() ||
                  (visit.tags?.[0] ? `#${visit.tags[0]}` : undefined);
                return (
                  <article key={entry.id} className="footprint-visit-card visit-compact-card">
                    <button
                      className="visit-compact-row" type="button"
                      aria-label={`查看到访：${visit.placeName} ${visit.visitedOn}`}
                      onClick={(event) => onOpenVisit(entry.id, event.currentTarget)}
                    >
                      <span className={`visit-photo-stack${entry.photoIds.length > 1 ? " has-stack" : ""}`}>
                        {entry.photoIds.length > 1 ? <span className="visit-photo-stack-back" aria-hidden="true" /> : null}
                        <span className="visit-photo-stack-front">
                          <VisitCover entry={entry} local={local} mediaAssets={mediaAssets} preview />
                          {entry.photoIds.length > 1 ? (
                            <span className="visit-photo-count" aria-hidden="true">{entry.photoIds.length}</span>
                          ) : null}
                        </span>
                      </span>
                      <span className="visit-compact-copy">
                        <span className="visit-compact-head">
                          <span className="visit-compact-title-group">
                            <strong>{showPlace ? visit.placeName : entry.content || visit.placeName}</strong>
                            {showPlace && visit.revisit === "yes" ? (
                              <small className="visit-revisit-chip is-yes">{revisitLabels.yes}</small>
                            ) : showPlace && visit.revisit === "no" ? (
                              <small className="visit-revisit-chip is-no">{revisitLabels.no}</small>
                            ) : null}
                          </span>
                          {showPlace && visit.rating !== undefined ? (
                            <span className="visit-rating-badge" aria-label={`评分 ${visit.rating} 分`}>
                              <span className="visit-rating-value">
                                <Star size={11} fill="currentColor" aria-hidden="true" />
                                <strong>{visit.rating.toFixed(1)}</strong>
                              </span>
                            </span>
                          ) : null}
                        </span>
                        {showPlace ? (
                          <span className="visit-compact-meta-line">
                            <time dateTime={visit.visitedOn}>{listDate}</time>
                            {visit.pricePerPerson !== undefined ? (
                              <>
                                <span className="visit-meta-dot" aria-hidden="true">·</span>
                                <span className="visit-meta-price">¥{visit.pricePerPerson}/人</span>
                              </>
                            ) : null}
                            {summaryHint ? (
                              <>
                                <span className="visit-meta-dot" aria-hidden="true">·</span>
                                <span className="visit-meta-hint">{summaryHint}</span>
                              </>
                            ) : null}
                          </span>
                        ) : (
                          <span className="footprint-visit-card-meta">
                            <small>{entry.author}</small>
                            <time dateTime={visit.visitedOn}>{formatFootprintVisitDay(visit.visitedOn)}{visit.visitedTime ? ` ${visit.visitedTime}` : ""}</time>
                            {visit.rating !== undefined ? <small><Star size={12} />{visit.rating} 分</small> : null}
                            {visit.pricePerPerson !== undefined ? <small>¥{visit.pricePerPerson}/人</small> : null}
                          </span>
                        )}
                      </span>
                      {!showPlace || visit.rating === undefined ? (
                        <ChevronRight size={15} className="visit-compact-chevron" aria-hidden="true" />
                      ) : null}
                    </button>
                  </article>
                );
              })}
            {remainingCount > 0 ? (
              <button
                type="button"
                className="footprint-list-more-button"
                onClick={() => collapsible?.onShowMore(group.key)}
              >
                继续查看（剩余 {remainingCount} 条）
              </button>
            ) : null}
          </section>
        );
      })}
      {!collapsible && batch.more}
    </section>
  );
}
import { prepareSand } from "../../ui/effects";
