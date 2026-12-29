import type { ClosePolicy } from "../../components/AppModal";
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { ImagePlus, Lock, X } from "lucide-react";
import {
  type CatalogWork,
  type MemoryJournal,
  type MemoryReview,
  type WorkKind,
  workLabels,
  workStatusLabels
} from "../../../shared/memoryJournal";
import type { V2MediaAsset, V2MemoryCard, V2MemoryVisibility, V3FootprintArea } from "../../services/partnerSpaceClient";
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
  const [feedback, setFeedback] = useState("");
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
  const availableAreas = areas.filter(
    (area) => area.visibility === "shared" || (visibility === "private" && area.creatorId === memberId)
  );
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
        <div className="journal-scope journal-vis-banner" role="group" aria-label="可见范围">
          <button
            type="button"
            aria-pressed={visibility === "shared"}
            disabled={!canChangeVisibility}
            onClick={() => setVisibility("shared")}
          >
            共享记忆 · 双方可见
          </button>
          <button
            type="button"
            aria-pressed={visibility === "private"}
            disabled={!canChangeVisibility}
            onClick={() => setVisibility("private")}
          >
            <Lock size={12} />
            私密记忆 · 仅自己
          </button>
        </div>

        {(!card || categoryOf(card) === "other") && (
          <div className="journal-filter" role="group" aria-label="记忆分类">
            {journalCategories
              .filter((item) => !card || item !== "media")
              .map((item) => (
                <button type="button" key={item} aria-pressed={category === item} onClick={() => setCategory(item)}>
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
              <div className="journal-field-row">
                <label>
                  状态
                  <select
                    value={journal.status ?? "doing"}
                    onChange={(event) => setJournal({ ...journal, status: event.target.value as MemoryJournal["status"] })}
                  >
                    {Object.entries(workStatusLabels(work.kind)).map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  我的评分
                  <select
                    value={review.score ?? ""}
                    onChange={(event) =>
                      setReview({
                        ...review,
                        score: event.target.value ? Number(event.target.value) : undefined
                      })
                    }
                  >
                    <option value="">未评分</option>
                    {Array.from({ length: 10 }, (_, index) => (index + 1) / 2).map((score) => (
                      <option key={score} value={score}>
                        {score} 星
                      </option>
                    ))}
                  </select>
                </label>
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
              <label>
                纪念日期
                <input
                  type="date"
                  required
                  value={journal.date ?? ""}
                  onChange={(event) => setJournal({ ...journal, date: event.target.value || undefined })}
                />
              </label>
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
          <label>
            {isMedia ? "记录日期" : "计划日期"}
            <input type="date" value={journal.date ?? ""}
              onChange={(event) => setJournal({ ...journal, date: event.target.value || undefined })} />
          </label>
        )}
        <label>
          地点 · 关联足迹
          <select value={availableAreas.some((area) => area.id === journal.areaId) ? journal.areaId : ""}
            onChange={(event) => setJournal({ ...journal, areaId: event.target.value || undefined })}>
            <option value="">{availableAreas.length ? "选择地图上的足迹" : "暂无可选地点，请先在足迹地图添加"}</option>
            {availableAreas.map((area) => <option key={area.id} value={area.id}>{area.name}</option>)}
          </select>
        </label>
        {isAnniversary && (
          <label className="journal-check">
            <input
              type="checkbox"
              checked={journal.yearly ?? true}
              onChange={(event) => setJournal({ ...journal, yearly: event.target.checked })}
            />
            每年纪念，提前 14 天提示
          </label>
        )}

        {isPlan && (
          <div className="journal-check-row">
            <label className="journal-check">
              <input
                type="checkbox"
                checked={!!journal.done}
                onChange={(event) => setJournal({ ...journal, done: event.target.checked })}
              />
              已实现
            </label>
            <label className="journal-check">
              <input
                type="checkbox"
                checked={!!journal.pinned}
                onChange={(event) => setJournal({ ...journal, pinned: event.target.checked })}
              />
              优先展示
            </label>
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
                        onClick={() => setAssetIds((ids) => ids.filter((other) => other !== id))}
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
                      onClick={() => setFiles((all) => all.filter((_, index) => index !== i))}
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

        {feedback && (
          <p className="journal-error" role="alert">
            {feedback}
          </p>
        )}
      </div>
    </form>
  );
}
