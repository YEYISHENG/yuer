import { type RecordComment, type SpaceData } from "../../domain";
import { actorLabels, mediaKindLabels, type RelationshipSide } from "../shared/presentation";
import {
  type V2MediaAsset,
  type V2Member,
  type V2SharedRecord,
} from "../../services/partnerSpaceClient";
import { type V3FootprintVisit } from "../../../shared/partnerSpaceContracts";
import { describeSharedRecord } from "../../../shared/footprintVisit";
import { Archive, ArrowLeft, BookOpen, ClipboardList, Link, Send } from "lucide-react";
import { OnboardingExample } from "../../components/OnboardingExample";
import { V2MediaLink } from "../shared/SpaceMedia";
import { FootprintVisitPhotos } from "../../components/footprint/FootprintVisits";
import { useV2MediaHref } from "../../services/mediaAssetUrl";

export type FeedItem = {
  comments?: RecordComment[];
  source: "local" | "v2";
  id: string;
  recordKey: string;
  authorId: string;
  authorLabel: string;
  authorSide: RelationshipSide;
  content: string;
  createdAt: string;
  memoryCount: number;
  mediaAssets: V2MediaAsset[];
  visit?: V3FootprintVisit;
  localPhotoIds?: string[];
};

export function FeedSection({
  records,
  v2Records,
  v2Members,
  v2MemberSides,
  v2MediaAssets,
  highlightRecordId,
  hideHeading = false,
  showExample = false,
  onOpenRecord
}: {
  records: SpaceData["records"];
  v2Records: V2SharedRecord[];
  v2Members: V2Member[];
  v2MemberSides?: Map<string, RelationshipSide>;
  v2MediaAssets: V2MediaAsset[];
  highlightRecordId: string | null;
  hideHeading?: boolean;
  showExample?: boolean;
  onOpenRecord: (recordKey: string) => void;
}) {
  const v2MemberNames = new Map(v2Members.map((member) => [member.id, member.displayName]));
  const memberSides = v2MemberSides ?? new Map(v2Members.map((member) => [member.id, member.role === "owner" ? "inviter" : "invitee"] as const));
  const v2MediaById = new Map(v2MediaAssets.map((mediaAsset) => [mediaAsset.id, mediaAsset]));
  const feedItems: FeedItem[] = [
    ...v2Records.map((record) => ({
      source: "v2" as const,
      id: record.id,
      recordKey: `v2:${record.id}`,
      authorId: record.authorId,
      authorLabel: v2MemberNames.get(record.authorId) ?? "V2 成员",
      authorSide: memberSides.get(record.authorId) ?? "invitee",
      content: describeSharedRecord(record),
      createdAt: record.createdAt,
      memoryCount: record.memoryCardIds.length,
      mediaAssets: record.mediaAssetIds
        .map((mediaAssetId) => v2MediaById.get(mediaAssetId))
        .filter((mediaAsset): mediaAsset is V2MediaAsset => Boolean(mediaAsset))
    })),
    ...records.map((record) => ({
      source: "local" as const,
      id: record.id,
      recordKey: `local:${record.id}`,
      authorId: record.author,
      authorLabel: actorLabels[record.author],
      authorSide: (record.author === "me" ? "inviter" : "invitee") as RelationshipSide,
      content: describeSharedRecord(record),
      createdAt: record.createdAt,
      memoryCount: record.memoryCardIds.length,
      mediaAssets: []
    }))
  ].sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime());

  return (
    <section className="feed-section" aria-label="共享记录流">
      {hideHeading ? null : (
        <div className="section-heading">
          <Archive size={18} />
          <h2>最近共享记录</h2>
        </div>
      )}

      {showExample ? <OnboardingExample kind="record" /> : null}
      {feedItems.length ? feedItems.map((record) => (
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
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              onOpenRecord(record.recordKey);
            }
          }}
        >
          <div className="record-meta">
            <span>
              {record.authorLabel}
              {record.source === "v2" ? <em className="record-source-pill">V2 账号会话</em> : null}
            </span>
            <time>{new Date(record.createdAt).toLocaleDateString("zh-CN")}</time>
          </div>
          <p>{record.content}</p>
          <div className="record-footer">
            {record.memoryCount > 0 ? (
              <div className="memory-links">
                <ClipboardList size={15} />
                {record.memoryCount} 张记忆卡片
              </div>
            ) : null}
            {record.mediaAssets.length ? (
              <div className="record-media-list" aria-label="V2 记录素材">
                {record.mediaAssets.map((mediaAsset) => (
                  <V2MediaLink asset={mediaAsset} key={mediaAsset.id} stopPropagation>
                    <Link size={13} />
                    <span>{mediaKindLabels[mediaAsset.kind]}</span>
                    {mediaAsset.title ?? mediaAsset.url}
                  </V2MediaLink>
                ))}
              </div>
            ) : null}
          </div>
        </article>
      )) : (
        showExample ? null : <p className="feed-empty">还没有共享记录。可以先写一条私密草稿，再决定什么时候发布。</p>
      )}
    </section>
  );
}

export function RecordDetailView({
  record,
  comments,
  commentDraft,
  activeCommenterLabel,
  onCommentDraftChange,
  onSubmitComment,
  onBack
}: {
  record: FeedItem;
  comments: RecordComment[];
  commentDraft: string;
  activeCommenterLabel: string;
  onCommentDraftChange: (value: string) => void;
  onSubmitComment: () => void;
  onBack: () => void;
}) {
  return (
    <section className="record-detail-view" aria-label="共享记录详情">
      <button className="back-button" type="button" onClick={onBack}>
        <ArrowLeft size={17} />
        返回想法
      </button>

      <article className={`record-detail-card ${record.authorSide}-record-card ${record.source === "v2" ? "v2-record-card" : ""}`}>
        <div className="record-meta">
          <span>
            {record.authorLabel}
            {record.source === "v2" ? <em className="record-source-pill">V2 账号会话</em> : null}
          </span>
          {record.visit ? <time dateTime={record.visit.visitedOn}>到访 {record.visit.visitedOn}</time> :
            <time>{new Date(record.createdAt).toLocaleString("zh-CN", { hour12: false })}</time>}
        </div>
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
          <div className="comment-list">
            {comments.map((comment) => (
              <article className="comment-item" key={comment.id}>
                <div>
                  <strong>{comment.authorLabel}</strong>
                  <time>{new Date(comment.createdAt).toLocaleString("zh-CN", { hour12: false })}</time>
                </div>
                <p>{comment.content}</p>
              </article>
            ))}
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
      {mediaAssets.map((asset) => <RecordDetailMediaItem key={asset.id} asset={asset} />)}
    </div>
  );
}

function RecordDetailMediaItem({ asset }: { asset: V2MediaAsset }) {
  const href = useV2MediaHref(asset);
  const title = asset.title || asset.filename || asset.url;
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
