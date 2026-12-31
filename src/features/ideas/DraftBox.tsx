import { Collection } from "../../ui/Collection";
import { useState } from "react";
import { type Draft } from "../../domain";
import { type V2Draft, type V2MediaAsset, type V2Member } from "../../services/partnerSpaceClient";
import { BookOpen } from "lucide-react";
import { actorLabels } from "../shared/presentation";
import { V2MediaList } from "../shared/SpaceMedia";

export function DraftBox({
  drafts,
  v2Drafts = [],
  v2Members = [],
  v2MediaAssets = [],
  isV2Busy = false,
  editingV2DraftId = null,
  editingV2DraftContent = "",
  previewV2DraftId = null,
  onOpenDraft,
  onDiscardDraft,
  onStartEditV2Draft,
  onEditV2DraftContentChange,
  onCancelEditV2Draft,
  onSaveV2DraftEdit,
  onDiscardV2Draft,
  onPreviewV2Draft,
  onPublishV2Draft
}: {
  drafts: Draft[];
  v2Drafts?: V2Draft[];
  v2Members?: V2Member[];
  v2MediaAssets?: V2MediaAsset[];
  isV2Busy?: boolean;
  editingV2DraftId?: string | null;
  editingV2DraftContent?: string;
  previewV2DraftId?: string | null;
  onOpenDraft: (draft: Draft) => void;
  onDiscardDraft: (draftId: string) => void;
  onStartEditV2Draft?: (draft: V2Draft) => void;
  onEditV2DraftContentChange?: (content: string) => void;
  onCancelEditV2Draft?: () => void;
  onSaveV2DraftEdit?: (draft: V2Draft) => void;
  onDiscardV2Draft?: (draft: V2Draft, row: Element | null) => void;
  onPreviewV2Draft?: (draft: V2Draft) => void;
  onPublishV2Draft?: (draft: V2Draft) => void;
}) {
  const [query, setQuery] = useState("");
  const matches = (draft: Draft | V2Draft) => draft.content.toLowerCase().includes(query.trim().toLowerCase());
  const recent = (a: Draft | V2Draft, b: Draft | V2Draft) => b.updatedAt.localeCompare(a.updatedAt);
  const v2MemberNames = new Map(v2Members.map((member) => [member.id, member.displayName]));
  const v2MediaById = new Map(v2MediaAssets.map((mediaAsset) => [mediaAsset.id, mediaAsset]));

  if (!drafts.length && !v2Drafts.length) return null;

  return (
    <section className="draft-box" aria-label="草稿箱">
      <div className="section-heading">
        <BookOpen size={18} />
        <h2>草稿箱</h2>
      </div>
      {drafts.length + v2Drafts.length > 12 && <input type="search" placeholder="搜索草稿" aria-label="搜索草稿" value={query} onChange={e => setQuery(e.target.value)} />}
      <div className="draft-list">
        <Collection items={drafts.filter(matches).sort(recent)} scope={query}>{(draft) => (
          <article className="draft-item" key={draft.id}>
            <div>
              <strong>{actorLabels[draft.author]}的草稿</strong>
              <p>{draft.content}</p>
            </div>
            <div className="draft-actions">
              <button type="button" onClick={() => onOpenDraft(draft)}>
                继续
              </button>
              <button type="button" onClick={e => {
                prepareSand(e.currentTarget.closest("article"), "sand", "danger")();
                onDiscardDraft(draft.id);
              }}>
                丢弃
              </button>
            </div>
          </article>
        )}</Collection>
        <Collection items={v2Drafts.filter(matches).sort(recent)} scope={query}>{(draft) => (
          <article className="draft-item v2-draft-item" key={draft.id}>
            <div className="v2-draft-main">
              <strong>{v2MemberNames.get(draft.authorId) ?? "我"}的草稿</strong>
              {editingV2DraftId === draft.id ? (
                <textarea
                  value={editingV2DraftContent}
                  onChange={(event) => onEditV2DraftContentChange?.(event.target.value)}
                  aria-label="草稿内容"
                />
              ) : (
                <p>{draft.content}</p>
              )}
              <V2MediaList mediaAssetIds={draft.mediaAssetIds} mediaById={v2MediaById} />
              {previewV2DraftId === draft.id ? (
                <div className="v2-draft-publish-preview" aria-label={`草稿发布前预览：${draft.id}`}>
                  <span>将发布为双方共享记录</span>
                  <blockquote>{draft.content}</blockquote>
                  {draft.mediaAssetIds.length ? <small>{draft.mediaAssetIds.length} 个素材会随记录共享。</small> : null}
                  <button type="button" onClick={() => onPublishV2Draft?.(draft)} disabled={isV2Busy || !onPublishV2Draft}>
                    确认发布
                  </button>
                </div>
              ) : null}
            </div>
            {editingV2DraftId === draft.id ? (
              <div className="draft-actions">
                <button type="button" onClick={() => onSaveV2DraftEdit?.(draft)} disabled={isV2Busy || !editingV2DraftContent.trim()}>
                  保存
                </button>
                <button type="button" onClick={onCancelEditV2Draft} disabled={isV2Busy}>
                  取消
                </button>
              </div>
            ) : (
              <div className="draft-actions">
                <button type="button" onClick={() => onStartEditV2Draft?.(draft)} disabled={isV2Busy || !onStartEditV2Draft}>
                  继续
                </button>
                <button type="button" onClick={() => onPreviewV2Draft?.(draft)} disabled={isV2Busy || !onPreviewV2Draft}>
                  发布预览
                </button>
                <button type="button" onClick={e => onDiscardV2Draft?.(draft, e.currentTarget.closest("article"))} disabled={isV2Busy || !onDiscardV2Draft}>
                  丢弃
                </button>
              </div>
            )}
          </article>
        )}</Collection>
      </div>
    </section>
  );
}
import { prepareSand } from "../../ui/effects";
