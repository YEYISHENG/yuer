import { useCommentWindow } from "./useCommentWindow";
import { JournalCover } from "./JournalCover";
import { mediaKindLabels } from "../shared/presentation";
import type { V2MediaAsset } from "../../services/partnerSpaceClient";
import type { FeedItem, RecordFeedModel } from "./recordFeedModel";
import { matchesRecord } from "../../../shared/recordBrowsing";
import { Archive, ArrowLeft, BookOpen, ClipboardList, Link, MessageCircle, Send } from "lucide-react";
import { OnboardingExample } from "../../components/OnboardingExample";
import { MemberAvatar } from "../../components/MemberAvatar";
import { FootprintVisitPhotos } from "../../components/footprint/FootprintVisits";
import { localDateKey } from "../../services/calendar";
import { useV2MediaHref } from "../../services/mediaAssetUrl";

const UUID_FILENAME_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?:\.[a-z0-9]+)?$/i;

function formatRecordMediaLabel(asset: V2MediaAsset, index: number): string {
  const candidate = (asset.title ?? asset.filename ?? "").trim();
  if (candidate && !UUID_FILENAME_PATTERN.test(candidate)) return candidate;
  if (asset.kind === "image") return `照片 ${index + 1}`;
  if (asset.kind === "link") return asset.url;
  return `${mediaKindLabels[asset.kind]} ${index + 1}`;
}

export function FeedSection({
  feed, archiveIds, unread, unreadOnly, loading,
  highlightRecordId,
  journal,
  hideHeading = false,
  showExample = false,
  page,
  onOpenRecord
}: {
  feed: RecordFeedModel;
  archiveIds?: string[];
  unread: Map<string,string[]>;
  unreadOnly?: boolean;
  loading?: boolean;
  highlightRecordId: string | null;
  journal?: { archive: boolean; query: string; month?: string; review: React.ReactNode };
  hideHeading?: boolean;
  showExample?: boolean;
  page?: { limit: number; onMore: () => void };
  onOpenRecord: (recordKey: string) => void;
}) {
  const { members: v2Members, memberById: v2MemberById, mediaById: v2MediaById } = feed;
  const feedItems = archiveIds ? archiveIds.flatMap(id => feed.byKey.get("v2:" + id) ?? []) : feed.items;
  const byDate = new Map<string, FeedItem[]>();
  const home = journal && !journal.archive;
  const query = journal?.query ?? "";
  const visible = unreadOnly ? feedItems.filter(item => unread.has(item.id)).sort((a, b) =>
    (b.comments.at(-1)?.createdAt ?? "").localeCompare(a.comments.at(-1)?.createdAt ?? "")) : home ? feedItems.slice(0, 3)
    : feedItems.filter(item => (!journal?.month || localDateKey(new Date(item.createdAt)).startsWith(journal.month)) &&
      matchesRecord(query, item.content, item.authorLabel));
  for (const item of visible.slice(0, page?.limit)) {
    const created = new Date(item.createdAt);
    const date = Number.isNaN(created.getTime()) ? "" : localDateKey(created);
    const key = unreadOnly ? item.recordKey : date;
    const records = byDate.get(key);
    if (records) records.push(item);
    else byDate.set(key, [item]);
  }

  if (home) return <section className="feed-section journal-recent" aria-label="记录概览">
    <JournalCover members={v2Members} media={v2MediaById} items={feedItems} onOpen={onOpenRecord} />
    {journal.review}
  </section>;
  return (
    <section className="feed-section" aria-label="共享记录流">
      {hideHeading ? null : (
        <div className="section-heading">
          <Archive size={18} />
          <h2>最近共享记录</h2>
        </div>
      )}

      {showExample ? <OnboardingExample kind="record" /> : null}
      {visible.length ? [...byDate].map(([key, items]) => {
        const date = unreadOnly ? localDateKey(new Date(items[0].createdAt)) : key;
        return (
        <section className="diary-day" key={key} aria-label={date || "未标日期"}>
          <h3>{date ? <time dateTime={date}>{new Date(items[0].createdAt).toLocaleDateString("zh-CN", { year: date.slice(0, 4) === String(new Date().getFullYear()) ? undefined : "numeric", month: "long", day: "numeric", weekday: "short" })}</time> : "未标日期"}</h3>
          {items.map(record => (
              <article
                className={`record-card ${record.authorSide}-record-card ${record.source === "v2" ? "v2-record-card" : ""} ${
                  highlightRecordId === record.id ? "highlight" : ""
                }`}
                key={record.id}
                data-record-id={record.id}
                aria-label={`共享记录详情入口：${record.content}`}
                role="button"
                tabIndex={0}
                onClick={() => onOpenRecord(record.recordKey)}
                onKeyDown={(event) => {
                  if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) {
                    event.preventDefault();
                    onOpenRecord(record.recordKey);
                  }
                }}
              >
                <div className="record-meta">
                  <span>
                    {record.source === "v2" && v2MemberById.get(record.authorId)?.avatarMediaId ? (
                      <MemberAvatar
                        name={record.authorLabel}
                        avatarMediaId={v2MemberById.get(record.authorId)?.avatarMediaId}
                        mediaById={v2MediaById}
                        size="xs"
                      />
                    ) : null}
                    {record.authorLabel}
                  </span>
                  {date && <time dateTime={record.createdAt}>{new Date(record.createdAt).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", hour12: false })}</time>}
                </div>
                <p>{record.content || record.mediaAssets.map(asset=>mediaKindLabels[asset.kind]).join(" · ")}</p>
                <div className="record-footer">
                  {record.memoryCount > 0 ? (
                    <div className="memory-links">
                      <ClipboardList size={15} />
                      {record.memoryCount} 张记忆卡片
                    </div>
                  ) : null}
                  <span
                    className={`record-comment-badge${(record.comments.length) > 0 ? " has-comments" : ""}${unread.has(record.id) ? " has-unread" : ""}`}
                    aria-label={`留言 ${record.comments.length} 条`}
                  >
                    {unread.has(record.id) && <i className="comment-unread" aria-label="有未读留言" />}
                    <MessageCircle size={13} aria-hidden="true" />
                    <span>{record.comments.length}</span>
                  </span>
                </div>
              </article>
            ))}
        </section>
      ); }) : (
        loading ? <p>读取中…</p> : unreadOnly ? <p className="feed-empty">新留言都看过了。</p> : home || showExample ? null : query ? <p className="feed-empty">没有找到匹配的记录。</p> : <p className="feed-empty">还没有共享记录。</p>
      )}
      {page && visible.length > page.limit && (
        <button className="ghost-button full-width-button" type="button" onClick={page.onMore}>查看更多记录</button>
      )}
    </section>
  );
}

export function RecordDetailView({
  unread, onRead,
  record,
  feed,
  commentDraft,
  activeCommenterLabel,
  onCommentDraftChange,
  onSubmitComment,
  onDelete,
  onBack,
  backLabel = "返回想法"
}: {
  unread: string[]; onRead: (ids: string[]) => void;
  record: FeedItem;
  feed: RecordFeedModel;
  commentDraft: string;
  activeCommenterLabel: string;
  onCommentDraftChange: (value: string) => void;
  onSubmitComment: () => void;
  onDelete?: (element: HTMLElement) => void;
  onBack: () => void;
  backLabel?: string;
}) {
  const { memberById: v2MemberById, mediaById: v2MediaById } = feed;
  const { comments } = record;
  const thread = useCommentWindow(comments, unread, onRead);
  return (
    <section className="record-detail-view" aria-label="共享记录详情">
      <button className="back-button" type="button" onClick={onBack}>
        <ArrowLeft size={17} />
        {backLabel}
      </button>

      <article className={`record-detail-card ${record.authorSide}-record-card ${record.source === "v2" ? "v2-record-card" : ""}`}>
        <div className="record-meta">
          <span>
            {record.source === "v2" && v2MemberById.get(record.authorId)?.avatarMediaId ? (
              <MemberAvatar
                name={record.authorLabel}
                avatarMediaId={v2MemberById.get(record.authorId)?.avatarMediaId}
                mediaById={v2MediaById}
                size="xs"
              />
            ) : null}
            {record.authorLabel}
          </span>
          {record.visit ? <time dateTime={record.visit.visitedOn}>到访 {record.visit.visitedOn}</time> :
            <time>{new Date(record.createdAt).toLocaleString("zh-CN", { hour12: false })}</time>}
        </div>
        {onDelete && <button type="button" className="danger-button" onClick={e=>onDelete(e.currentTarget)}>删除想法</button>}
        <p className="record-detail-content">{record.content}</p>

        {record.visit && record.localPhotoIds?.length ? (
          <FootprintVisitPhotos photoIds={record.localPhotoIds} placeName={record.visit.placeName} mediaAssets={[]} local />
        ) : <RecordDetailMedia mediaAssets={record.mediaAssets} />}

        <div className="record-footer">
          {record.memoryCount > 0 ? (
            <div className="memory-links">
              <ClipboardList size={15} />
              {record.memoryCount} 张记忆卡片
            </div>
          ) : null}
        </div>
      </article>

      <section className="record-comments" aria-label="共享记录留言">
        <div className="section-heading section-heading-between">
          <div>
            <BookOpen size={17} />
            <h2>留言</h2>
          </div>
          <span>{comments.length ? `${comments.length} 条` : "安静"}</span>
        </div>

        {comments.length ? (
          <div className="comment-list" ref={thread.list}>
            {thread.start > 0 && <button className="ghost-button" onClick={thread.earlier}>更早的留言</button>}
            {thread.visible.map((comment) => (
              <article className="comment-item" key={comment.id} data-unread={unread.includes(comment.id) ? comment.id : undefined}>
                {comment.id === thread.first && <small className="unread-divider">以下是新留言</small>}
                <div>
                  <strong className="comment-author">
                    {v2MemberById.get(comment.authorId)?.avatarMediaId ? (
                      <MemberAvatar
                        name={comment.authorLabel}
                        avatarMediaId={v2MemberById.get(comment.authorId)?.avatarMediaId}
                        mediaById={v2MediaById}
                        size="xs"
                      />
                    ) : null}
                    {comment.authorLabel}
                  </strong>
                  <time>{new Date(comment.createdAt).toLocaleString("zh-CN", { hour12: false })}</time>
                </div>
                <p>{comment.content}</p>
              </article>
            ))}
            {thread.end < comments.length && <button className="ghost-button" onClick={thread.later}>更多留言</button>}
          </div>
        ) : (
          <p className="comment-empty">还没有留言。可以像朋友圈那样轻轻接一句，不会变成新的任务。</p>
        )}

        <div className="comment-composer">
          <label>
            {activeCommenterLabel} 留言
            <textarea
              value={commentDraft}
              onChange={(event) => onCommentDraftChange(event.target.value)}
              placeholder="写一句回应、补充，或者只留一个小小的回声。"
              aria-label="记录回复输入"
            />
          </label>
          <button className="primary-button" type="button" onClick={onSubmitComment} disabled={!commentDraft.trim()}>
            <Send size={16} />
            发布留言
          </button>
        </div>
      </section>
    </section>
  );
}

function RecordDetailMedia({ mediaAssets }: { mediaAssets: V2MediaAsset[] }) {
  if (!mediaAssets.length) {
    return <p className="record-detail-media-empty">这条记录暂时没有附加图片、音视频或链接。</p>;
  }

  return (
    <div className="record-detail-media" aria-label="共享记录详细素材">
      {mediaAssets.map((asset, index) => <RecordDetailMediaItem key={asset.id} asset={asset} index={index} />)}
    </div>
  );
}

function RecordDetailMediaItem({ asset, index }: { asset: V2MediaAsset; index: number }) {
  const href = useV2MediaHref(asset);
  const title = formatRecordMediaLabel(asset, index);
  if (!href) return <span>{title}</span>;

  switch (asset.kind) {
    case "image":
      return (
        <a className="record-detail-image" href={href} target="_blank" rel="noreferrer">
          <img src={href} alt={title} />
          <span>{title}</span>
        </a>
      );
    case "video":
    case "audio":
      return (
        <figure className="record-detail-media-frame">
          {asset.kind === "video" ? <video src={href} controls /> : <audio src={href} controls />}
          <figcaption>{title}</figcaption>
        </figure>
      );
    case "link":
      return (
        <a className="record-detail-link" href={href} target="_blank" rel="noreferrer">
          <Link size={15} />
          <span>{mediaKindLabels[asset.kind]}</span>
          {title}
        </a>
      );
  }
}
