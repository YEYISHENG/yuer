import {feedback} from "../../ui/feedback";
import type { ClosePolicy } from "../../components/AppModal";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Check, ImagePlus, Lock, X } from "lucide-react";
import {
  type CatalogWork,
  type MemoryJournal,
  type MemoryReview,
  type WorkKind,
  workLabels,
  workStatusLabels
} from "../../../shared/memoryJournal";
import type { V2MediaAsset, V2MemoryCard, V2MemoryVisibility, V3FootprintArea } from "../../services/partnerSpaceClient";
import { DatePicker } from "../../components/DatePicker";
import { OptionPicker } from "../../components/OptionPicker";
import { StarRating } from "../../components/StarRating";
import { GlassActivePill, useGlidingPill } from "../../ui/GlassPillBar";
import { categoryOf, journalCategories, journalLabels, progressInfo, type JournalFilter } from "./journalPresentation";
import { WorkCover, WorkPicker } from "./WorkPicker";
import { type JournalWrite } from "./journalWrite";
import { useV2MediaHref } from "../../services/mediaAssetUrl";
import { preparePhotoFiles } from "../../services/photoUpload";

const photoLimit = 8;
const photoMaxBytes = 2 * 1024 * 1024;

function MemoryPhoto({ asset, file }: { asset?: V2MediaAsset; file?: File }) {
  const assetHref = useV2MediaHref(asset);
  const [preview, setPreview] = useState<string>();
  useEffect(() => {
    if (!file) return;
    const href = URL.createObjectURL(file);
    setPreview(href);
    return () => URL.revokeObjectURL(href);
  }, [file]);
  const src = file ? preview : assetHref;
  return src ? <img src={src} alt="记忆照片" loading="lazy" /> : null;
}

export { MemoryPhoto };

export function MemoryJournalEditor({
  card,
  initialCategory,
  scope,
  memberId,
  spaceId,
  token,
  initialWorkKind,
  areas,
  media,
  busy,
  onClosePolicy,
  onCancel,
  onSave
}: {
  card?: V2MemoryCard;
  initialCategory: JournalFilter;
  scope: V2MemoryVisibility;
  memberId: string;
  spaceId: string;
  token: string;
  initialWorkKind?: WorkKind;
  areas: V3FootprintArea[];
  media: Map<string, V2MediaAsset>;
  busy: boolean;
  onClosePolicy: (value: ClosePolicy) => void;
  onCancel: () => void;
  onSave: (data: JournalWrite) => Promise<void>;
}) {
  const [category, setCategory] = useState(card ? categoryOf(card) : initialCategory);
  const [visibility, setVisibility] = useState(card?.visibility ?? scope);
  const [title, setTitle] = useState(
    card?.title === card?.content && (category === "preferences" || category === "insideJokes") ? "" : card?.title ?? ""
  );
  const [content, setContent] = useState(card?.content ?? "");
  const [journal, setJournal] = useState<MemoryJournal>(card?.journal ?? { yearly: true });
  const [review, setReview] = useState<MemoryReview>(card?.reviews?.[memberId] ?? { text: "" });
  const [assetIds, setAssetIds] = useState(card?.mediaAssetIds ?? []);
  const [files, setFiles] = useState<File[]>([]);
  const [processingPhotos, setProcessingPhotos] = useState(false);
  const [feedbackText, setFeedback] = useState("");
  const [saving, setSaving] = useState(false);

  const fields = JSON.stringify({ category, visibility, title, content, journal, review, assetIds });
  const original = useRef(fields);
  const changed = fields !== original.current || files.length > 0;
  // 输入与关闭策略须在同一帧生效，避免快速点按遮罩时读到上一次的状态。
  useLayoutEffect(() => {
    onClosePolicy(saving || processingPhotos ? "block" : changed ? "confirm" : "allow");
    return () => onClosePolicy("allow");
  }, [changed, saving, processingPhotos, onClosePolicy]);

  const work = journal.work;
  const short = category === "preferences" || category === "insideJokes";
  const isPlan = category === "plans";
  const isAnniversary = category === "anniversaries";
  const isMedia = category === "media";
  const [kind, setKind] = useState(work?.kind ?? initialWorkKind ?? "movie");
  const progress = isMedia ? progressInfo(work ?? { kind }) : undefined;
  const canChangeVisibility = !card || (card.ownerId === memberId && !card.deleteRequestedBy);
  const otherReviewer = !!Object.keys(card?.reviews ?? {}).find((id) => id !== memberId);
  const availableAreas = useMemo(
    () => areas.filter((area) => area.visibility === "shared" || (visibility === "private" && area.creatorId === memberId)),
    [areas, visibility, memberId]
  );
  const areaOptions = useMemo(
    () => [
      {
        value: "",
        label: availableAreas.length ? "不关联足迹地点" : "暂无可选地点",
        description: availableAreas.length ? undefined : "请先在足迹地图添加地点"
      },
      ...availableAreas.map((area) => ({ value: area.id, label: area.name }))
    ],
    [availableAreas]
  );
  const visibilityValues: readonly V2MemoryVisibility[] = ["shared", "private"];
  const visibilityPill = useGlidingPill<HTMLDivElement>({
    activeIndex: visibility === "private" ? 1 : 0,
    itemCount: 2,
    onSelectIndex: canChangeVisibility ? (index) => setVisibility(visibilityValues[index]) : undefined
  });
  const workStatusEntries = useMemo(
    () => (work ? (Object.entries(workStatusLabels(work.kind)) as Array<[NonNullable<MemoryJournal["status"]>, string]>) : []),
    [work]
  );
  const currentWorkStatus = journal.status ?? "doing";
  const statusActiveIndex = Math.max(0, workStatusEntries.findIndex(([key]) => key === currentWorkStatus));
  const statusPill = useGlidingPill<HTMLDivElement>({
    activeIndex: statusActiveIndex,
    itemCount: workStatusEntries.length,
    onSelectIndex: (index) => {
      const next = workStatusEntries[index]?.[0];
      if (next) setJournal((old) => ({ ...old, status: next }));
    }
  });
  const photoIds = assetIds.filter((id) => id !== journal.posterId);
  const canSave = isMedia ? !!work : short ? !!content.trim() : !!title.trim() && (!isAnniversary || !!journal.date);
  const fileSlots = photoLimit - assetIds.length - files.length - (isMedia && work?.poster && !journal.posterId ? 1 : 0);
  const reviewLabel = work?.kind === "book" ? "书评与回忆" : work?.kind === "music" ? "乐评与回忆" : "影评与回忆";

  function changeWork(next?: CatalogWork) {
    setAssetIds((ids) => ids.filter((id) => id !== journal.posterId));
    setJournal((old) => ({ ...old, work: next, posterId: undefined, progress: next ? old.progress : undefined }));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || saving || !canSave) return;
    setSaving(true);
    setFeedback("");
    try {
      await onSave({
        title: (isMedia ? work?.title : title.trim() || content.trim())?.slice(0, 80) ?? "",
        content: isMedia ? (card?.journal?.work ? card.content : "") : content.trim(),
        visibility,
        sheetId: category === "all" || category === "other" || isMedia ? undefined : category,
        journal: {
          place: card?.journal?.place,
          caption: journal.caption?.trim() || undefined,
          areaId: availableAreas.some((area) => area.id === journal.areaId) ? journal.areaId : undefined,
          date: isMedia || isPlan || isAnniversary ? journal.date : undefined,
          yearly: isAnniversary ? journal.yearly ?? true : undefined,
          pinned: isPlan ? journal.pinned : undefined,
          done: isPlan ? journal.done : undefined,
          steps: isPlan ? journal.steps?.trim() || undefined : undefined,
          work: isMedia ? work : undefined,
          progress: progress ? journal.progress : undefined,
          status: isMedia ? journal.status ?? "doing" : undefined,
          posterId: isMedia ? journal.posterId : undefined
        },
        review: isMedia ? review : undefined,
        mediaAssetIds: isMedia ? assetIds : photoIds,
        files
      });
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "暂时无法保存。");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="journal-form" onSubmit={submit}>
      <header className="journal-sheet-head">
        <button type="button" className="ghost-button" onClick={onCancel} disabled={saving}>
          取消
        </button>
        <h2>{card ? `编辑${category === "other" ? "记忆" : journalLabels[category]}` : "新建记忆"}</h2>
        <button type="submit" className="primary-button journal-save-btn" disabled={busy || saving || processingPhotos || !canSave}>
          {saving ? "保存中…" : processingPhotos ? "处理照片…" : "保存"}
        </button>
      </header>

      <div className="journal-sheet-body">
        <div
          ref={visibilityPill.containerRef}
          className="journal-scope journal-vis-banner glass-pill-bar glass-segment-track"
          role="group"
          aria-label="可见范围"
          {...(canChangeVisibility ? visibilityPill.pointerHandlers : {})}
        >
          <GlassActivePill
            pillRef={visibilityPill.pillRef}
            style={visibilityPill.pillStyle}
            ready={visibilityPill.isReady}
            gliding={visibilityPill.isGliding}
            dragging={visibilityPill.isDragging}
            variant="segment"
          />
          <button
            type="button"
            aria-pressed={visibility === "shared"}
            disabled={!canChangeVisibility}
            onClick={() => setVisibility("shared")}
          >
            <span>共享记忆</span>
            <small>双方可见</small>
          </button>
          <button
            type="button"
            aria-pressed={visibility === "private"}
            disabled={!canChangeVisibility}
            onClick={() => setVisibility("private")}
          >
            <Lock size={12} />
            <span>私密记忆</span>
            <small>仅自己</small>
          </button>
        </div>

        {(!card || categoryOf(card) === "other") && (
          <div className="journal-filter" role="group" aria-label="记忆分类">
            {journalCategories
              .filter((item) => !card || item !== "media")
              .map((item) => (
                <button type="button" key={item} aria-pressed={category === item} onClick={() => {if(category!==item)feedback("tick","control");setCategory(item)}}>
                  {item === "insideJokes" ? "梗" : journalLabels[item]}
                </button>
              ))}
          </div>
        )}

        {/* 主内容区（必填/核心字段在前） */}
        {isMedia ? (
          <>
            {otherReviewer && work ? (
              <div className="journal-selected-field">
                <span className="journal-field-caption">已关联作品</span>
                <div className="journal-match is-selected">
                  <WorkCover work={work} asset={media.get(journal.posterId ?? "")} />
                  <div className="journal-match-body">
                    <strong>{work.title}</strong>
                    <small>{[workLabels[work.kind], work.released, work.creators].filter(Boolean).join(" · ")}</small>
                  </div>
                </div>
              </div>
            ) : (
              <WorkPicker
                spaceId={spaceId}
                token={token}
                kind={kind}
                onKindChange={(next) => {
                  if (next !== kind) setJournal({ ...journal, progress: undefined });
                  setKind(next);
                }}
                selected={work}
                asset={media.get(journal.posterId ?? "")}
                onChange={changeWork}
              />
            )}

            {work && (
              <div className="journal-media-controls">
                <div className="journal-control-field">
                  <span className="journal-field-caption">状态</span>
                  <div
                    ref={statusPill.containerRef}
                    className="journal-status-segment glass-pill-bar glass-segment-track"
                    role="group"
                    aria-label="状态"
                    {...statusPill.pointerHandlers}
                  >
                    <GlassActivePill
                      pillRef={statusPill.pillRef}
                      style={statusPill.pillStyle}
                      ready={statusPill.isReady}
                      gliding={statusPill.isGliding}
                      dragging={statusPill.isDragging}
                      variant="segment"
                    />
                    {workStatusEntries.map(([key, label]) => (
                      <button
                        type="button"
                        key={key}
                        aria-pressed={currentWorkStatus === key}
                        onClick={() => {if(currentWorkStatus!==key)feedback("selection","control"); setJournal({ ...journal, status: key })}}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                <StarRating
                  label="我的评分"
                  unit="星"
                  value={review.score}
                  disabled={saving}
                  onChange={(score) => setReview({ ...review, score })}
                />
              </div>
            )}

            <label>
              {reviewLabel}
              <textarea
                maxLength={1200}
                value={review.text}
                placeholder="写下观后感或当时的共同回忆…"
                onChange={(event) => setReview({ ...review, text: event.target.value })}
              />
            </label>
          </>
        ) : short ? (
          <label>
            内容
            <textarea
              required
              maxLength={1200}
              value={content}
              placeholder={
                category === "preferences" ? "比如：喝奶茶三分糖去冰，不加椰果" : "比如：一句只有你们懂的小暗号…"
              }
              onChange={(event) => setContent(event.target.value)}
            />
          </label>
        ) : (
          <>
            <label>
              标题
              <input
                required
                maxLength={80}
                value={title}
                placeholder={isAnniversary ? "如：相识纪念日" : "如：初雪去吃铜锅涮肉"}
                onChange={(event) => setTitle(event.target.value)}
              />
            </label>
            {isAnniversary && (
              <div className="journal-control-field">
                <span className="journal-field-caption">纪念日期</span>
                <DatePicker
                  value={journal.date ?? ""}
                  onChange={(nextDate) => setJournal({ ...journal, date: nextDate || undefined })}
                  title="选择纪念日期"

                  ariaLabel="纪念日期"
                  placeholder="请选择纪念日期"

                  allowClear={false}
                  disabled={saving}
                />
              </div>
            )}
          </>
        )}

        {/* 所有可不填的选填项统一收纳于后方 */}
        <small className="journal-optional">选填项</small>

        {!isMedia && !short && (
          <label>
            备注
            <textarea
              maxLength={1200}
              value={content}
              placeholder="补充细节…"
              onChange={(event) => setContent(event.target.value)}
            />
          </label>
        )}

        {isPlan && (
          <label>
            准备清单
            <textarea
              value={journal.steps ?? ""}
              maxLength={800}
              placeholder="每行一条"
              onChange={(event) => setJournal({ ...journal, steps: event.target.value })}
            />
          </label>
        )}

        {short && (
          <label>
            小标题
            <input maxLength={80} value={title} placeholder="短内容可不填" onChange={(event) => setTitle(event.target.value)} />
          </label>
        )}
        {(isMedia || isPlan) && (
          <div className="journal-control-field">
            <span className="journal-field-caption">{isMedia ? "记录日期" : "计划日期"}</span>
            <DatePicker
              value={journal.date ?? ""}
              onChange={(nextDate) => setJournal({ ...journal, date: nextDate || undefined })}
              title={isMedia ? "选择记录日期" : "选择计划日期"}

              ariaLabel={isMedia ? "记录日期" : "计划日期"}
              placeholder="选填日期"

              disabled={saving}
            />
          </div>
        )}
        <div className="journal-control-field">
          <span className="journal-field-caption">地点 · 关联足迹</span>
          <OptionPicker
            value={availableAreas.some((area) => area.id === journal.areaId) ? journal.areaId ?? "" : ""}
            options={areaOptions}
            onChange={(nextAreaId) => setJournal({ ...journal, areaId: nextAreaId || undefined })}
            title="关联足迹地点"
            eyebrow="地点"
            ariaLabel="地点 · 关联足迹"
            placeholder={availableAreas.length ? "选择地图上的足迹" : "暂无可选地点，请先在足迹地图添加"}
            searchPlaceholder="搜索足迹地点"
            searchable={availableAreas.length > 0}
            disabled={saving || !availableAreas.length}
          />
        </div>
        {isAnniversary && (
          <button
            type="button"
            className="journal-toggle-chip"
            aria-pressed={journal.yearly ?? true}
            onClick={() => setJournal({ ...journal, yearly: !(journal.yearly ?? true) })}
          >
            <span className="journal-toggle-check" aria-hidden="true">
              {(journal.yearly ?? true) ? <Check size={14} /> : null}
            </span>
            <span>每年纪念，提前 14 天提示</span>
          </button>
        )}

        {isPlan && (
          <div className="journal-check-row">
            <button
              type="button"
              className="journal-toggle-chip"
              aria-pressed={!!journal.done}
              onClick={() => setJournal({ ...journal, done: !journal.done })}
            >
              <span className="journal-toggle-check" aria-hidden="true">
                {journal.done ? <Check size={14} /> : null}
              </span>
              <span>已实现</span>
            </button>
            <button
              type="button"
              className="journal-toggle-chip"
              aria-pressed={!!journal.pinned}
              onClick={() => setJournal({ ...journal, pinned: !journal.pinned })}
            >
              <span className="journal-toggle-check" aria-hidden="true">
                {journal.pinned ? <Check size={14} /> : null}
              </span>
              <span>优先展示</span>
            </button>
          </div>
        )}

        {!isMedia && (
          <>
            <div className="journal-photos-field">
              <span className="journal-field-caption">照片</span>
              <div className="journal-photos" aria-label="照片">
                {photoIds.map((id) => (
                  <div key={id}>
                    <MemoryPhoto asset={media.get(id)} />
                    {(!card || card.ownerId === memberId || media.get(id)?.ownerId === memberId) && (
                      <button
                        aria-label="移除照片"
                        type="button"
                        onClick={e => {
                          prepareSand(e.currentTarget.parentElement, "sand", "danger")();
                          setAssetIds((ids) => ids.filter((other) => other !== id));
                        }}
                      >
                        <X size={13} />
                      </button>
                    )}
                  </div>
                ))}
                {files.map((file, i) => (
                  <div key={file.name + i}>
                    <MemoryPhoto file={file} />
                    <button
                      aria-label="移除待上传照片"
                      type="button"
                      onClick={e => {
                        prepareSand(e.currentTarget.parentElement, "sand", "danger")();
                        setFiles((all) => all.filter((_, index) => index !== i));
                      }}
                    >
                      <X size={13} />
                    </button>
                  </div>
                ))}
                {fileSlots > 0 && (
                  <label className="journal-upload">
                    <ImagePlus size={18} />
                    {processingPhotos ? "处理中" : "传照片"}
                    <input
                      aria-label="传照片"
                      type="file"
                      accept="image/*"
                      multiple
                      disabled={saving || processingPhotos}
                      onChange={async (event) => {
                        const selected = Array.from(event.target.files ?? []);
                        event.target.value = "";
                        if (!selected.length) return;
                        setProcessingPhotos(true);
                        setFeedback("");
                        try {
                          const { files: ready, error } = await preparePhotoFiles(selected, {
                            maxCount: fileSlots,
                            maxBytes: photoMaxBytes
                          });
                          if (ready.length) setFiles((old) => [...old, ...ready]);
                          if (error) setFeedback(error);
                        } finally {
                          setProcessingPhotos(false);
                        }
                      }}
                    />
                  </label>
                )}
              </div>
            </div>

            {!!(photoIds.length || files.length) && (
              <label>
                图片说明
                <input
                  value={journal.caption ?? ""}
                  maxLength={180}
                  placeholder="选填"
                  onChange={(event) => setJournal({ ...journal, caption: event.target.value })}
                />
              </label>
            )}
          </>
        )}

        {progress && (
          <label>
            {progress.label}（{progress.unit}）
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={progress.total ?? 10000}
              value={journal.progress ?? ""}
              placeholder={progress.total ? `0–${progress.total}` : "已看集数"}
              onChange={(event) => setJournal({ ...journal,
                progress: event.target.value === "" ? undefined : Number(event.target.value)
              })}
            />
          </label>
        )}

        {feedbackText && (
          <p className="journal-error" role="alert">
            {feedbackText}
          </p>
        )}
      </div>
    </form>
  );
}
import { prepareSand } from "../../ui/effects";
