import {
  type Actor,
  type GameProposal,
  type MemoryCard,
  type MemoryVisibility,
  type SheetId,
} from "../../domain";
import {
  type V2GameProposal,
  type V2MediaAsset,
  type V2Member,
  type V2MemoryCard,
  type V2SharedCardNotice,
} from "../../services/partnerSpaceClient";
import {
  actorLabels,
  filterVisibleTags,
  formatMemoryTime,
  type V2ContentStatus,
} from "../shared/presentation";
import { useState } from "react";
import { SheetCategoryPicker, sheetLabels } from "../../components/SheetCategoryPicker";
import {
  Archive,
  ArrowLeft,
  Check,
  Eye,
  Plus,
  Swords,
  Trash2,
  X,
} from "lucide-react";
import { AppModal } from "../../components/AppModal";
import { OnboardingExample } from "../../components/OnboardingExample";
import { MemoryJournal, type JournalWorkspace } from "./MemoryJournal";

export function MemorySection({
  showExample, organize,
  memories,
  localProposals = [],
  selectedMemory,
  v2Memories,
  v2Proposals = [],
  selectedV2MemoryId,
  journalWorkspace,
  v2Members,
  v2MediaAssets,
  v2SharedCardNotices,
  v2ActiveMember,
  v2ContentStatus,
  activeActor,
  formOpen,
  formVisibility,
  formTitle,
  formContent,
  formSheetId,
  onToggleForm,
  onFormVisibilityChange,
  onFormTitleChange,
  onFormContentChange,
  onFormSheetChange,
  onCreateMemory,
  onDismissSharedNotice,
  onSelectMemory,
  onSelectV2Memory,
  onUpdateMemory,
  onDeleteMemory,
  onDeleteV2PrivateMemory,
  onUpdateV2SharedMemoryDeleteRequest,
  onDismissV2SharedCardNotice,
  onFocusSourceRecord,
  onFocusV2SourceRecord,
  onPublishLocalPlan,
  onPublishV2Plan,
  onOpenLocalProposal,
  onOpenV2Proposal
}: {
  showExample: boolean;
  organize: React.ReactNode;
  memories: MemoryCard[];
  localProposals?: GameProposal[];
  selectedMemory: MemoryCard | null;
  v2Memories: V2MemoryCard[];
  v2Proposals?: V2GameProposal[];
  selectedV2MemoryId: string | null;
  journalWorkspace?: JournalWorkspace;
  v2Members: V2Member[];
  v2MediaAssets: V2MediaAsset[];
  v2SharedCardNotices: V2SharedCardNotice[];
  v2ActiveMember: V2Member | null;
  v2ContentStatus: V2ContentStatus;
  activeActor: Actor;
  formOpen: boolean;
  formVisibility: MemoryVisibility;
  formTitle: string;
  formContent: string;
  formSheetId: SheetId | "";
  onToggleForm: () => void;
  onFormVisibilityChange: (visibility: MemoryVisibility) => void;
  onFormTitleChange: (title: string) => void;
  onFormContentChange: (content: string) => void;
  onFormSheetChange: (sheetId: SheetId | "") => void;
  onCreateMemory: () => void;
  onDismissSharedNotice: (memoryId: string) => void;
  onSelectMemory: (memoryId: string) => void;
  onSelectV2Memory: (memoryId: string | null) => void;
  onUpdateMemory: (memoryId: string, field: "title" | "content" | "sheetId", value: string) => void;
  onDeleteMemory: (memoryId: string) => void;
  onDeleteV2PrivateMemory: (memory: V2MemoryCard) => void;
  onUpdateV2SharedMemoryDeleteRequest: (
    memory: V2MemoryCard,
    action: "request" | "withdraw" | "approve"
  ) => void;
  onDismissV2SharedCardNotice: (noticeId: string) => void;
  onFocusSourceRecord: (memory: MemoryCard) => void;
  onFocusV2SourceRecord: (recordId: string) => void;
  onPublishLocalPlan?: (memory: MemoryCard) => void;
  onPublishV2Plan?: (memory: V2MemoryCard) => void;
  onOpenLocalProposal?: (proposalId: string) => void;
  onOpenV2Proposal?: (proposalId: string) => void;
}) {
  const privateMemories = memories.filter((memory) => memory.visibility === "private");
  const sharedMemories = memories.filter((memory) => memory.visibility === "shared");
  const v2MemoryBusy = v2ContentStatus !== "idle";
  const [mobileDetailId, setMobileDetailId] = useState<string | null>(null);
  const [editingLocalMemoryId, setEditingLocalMemoryId] = useState<string | null>(null);
  const memoryDetailId = selectedMemory?.id;
  const showMobileDetail = mobileDetailId !== null && mobileDetailId === memoryDetailId;
  const isEditingLocalMemory = Boolean(selectedMemory && editingLocalMemoryId === selectedMemory.id);
  const activeSharedNotice = sharedMemories
    .filter((memory) => memory.sharedNoticedBy && !memory.sharedNoticeDismissed)
    .sort((left, right) => {
      const leftTime = new Date(left.sharedNoticedAt ?? left.updatedAt ?? left.createdAt).getTime();
      const rightTime = new Date(right.sharedNoticedAt ?? right.updatedAt ?? right.createdAt).getTime();
      return rightTime - leftTime;
    })[0];
  const activeV2SharedNotice = v2SharedCardNotices
    .slice()
    .sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime())[0];
  const deleteRequesterLabel = selectedMemory?.deleteRequestedBy ? actorLabels[selectedMemory.deleteRequestedBy] : "";
  const deleteActionLabel =
    selectedMemory?.visibility === "shared"
      ? selectedMemory.deleteRequestedBy
        ? selectedMemory.deleteRequestedBy === activeActor
          ? "撤回删除请求"
          : "同意删除"
        : "发起删除请求"
      : "删除卡片";

  function getMemoryListMeta(memory: MemoryCard) {
    if (memory.deleteRequestedBy) return `待 ${memory.deleteRequestedBy === "me" ? "TA" : "我"} 同意删除`;
    if (memory.visibility === "shared" && memory.owner) {
      const savedTime = formatMemoryTime(memory.sharedNoticedAt ?? memory.updatedAt ?? memory.createdAt);
      return `${actorLabels[memory.owner]} ${savedTime ? `${savedTime}保存` : "保存"}`;
    }
    if (memory.sheetId) return sheetLabels[memory.sheetId];
    return filterVisibleTags(memory.tags).slice(0, 2).join(" / ") || "未标记";
  }

  function renderMemoryGroup(title: string, groupMemories: MemoryCard[], emptyText: string) {
    return (
      <div className="memory-group">
        <div className="memory-group-heading">
          <h3>{title}</h3>
          <span>{groupMemories.length}</span>
        </div>
        {groupMemories.length ? (
          groupMemories.map((memory) => (
            <button
              className={`memory-list-item ${memory.visibility} ${selectedMemory?.id === memory.id ? "active" : ""}`}
              key={memory.id}
              type="button"
              onClick={() => {
                setMobileDetailId(memory.id);
                onSelectMemory(memory.id);
              }}
            >
              <span>{memory.title}</span>
              <small>{getMemoryListMeta(memory)}</small>
              <span className="memory-list-preview">{memory.content}</span>
            </button>
          ))
        ) : (
          <div className="memory-group-empty">{emptyText}</div>
        )}
      </div>
    );
  }

  return (
    <section className="memory-section" aria-label="记忆卡片库">
      {journalWorkspace && v2ActiveMember ? <MemoryJournal workspace={journalWorkspace}
        cards={v2Memories} proposals={v2Proposals} activeMember={v2ActiveMember} members={v2Members} assets={v2MediaAssets}
        notice={activeV2SharedNotice} selectedId={selectedV2MemoryId} busy={v2MemoryBusy}
        organize={organize} onSelect={onSelectV2Memory} onDismiss={onDismissV2SharedCardNotice}
        onSource={onFocusV2SourceRecord} onDeletePrivate={onDeleteV2PrivateMemory}
        onDeleteShared={onUpdateV2SharedMemoryDeleteRequest}
        onPublishPlan={onPublishV2Plan} onOpenProposal={onOpenV2Proposal} />
      : <>
        <div className="journal-header">
          <h1 className="page-heading">记忆</h1>
          <p className="page-intro">收藏那些不想忘记的小事。</p>
          <div className="section-actions">{organize}
            <button className="primary-button compact-action-btn" type="button" onClick={onToggleForm}>
              {formOpen ? <X size={15} /> : <Plus size={15} />}新建卡片
            </button>
          </div>
        </div>
      </>}

      {formOpen && !journalWorkspace ? (
        <AppModal label="新建卡片弹窗" className="memory-modal" onClose={onToggleForm}>
          {(closeModal) => (
            <>
              <div className="modal-heading">
                <div>
                  <p className="eyebrow">{actorLabels[activeActor]}的记忆库</p>
                  <h2>新建卡片</h2>
                </div>
                <button className="icon-button" type="button" onClick={closeModal} aria-label="关闭新建卡片">
                  <X size={18} />
                </button>
              </div>
                <div className="memory-form modal-memory-form" aria-label="新建记忆卡片">
                  <div className="kind-selector" aria-label="卡片可见性">
                    {(["private", "shared"] as MemoryVisibility[]).map((visibility) => (
                      <button
                        className={formVisibility === visibility ? "active" : ""}
                        key={visibility}
                        type="button"
                        onClick={() => onFormVisibilityChange(visibility)}
                      >
                        {visibility === "private" ? "私密卡片" : "共享卡片"}
                      </button>
                    ))}
                  </div>
                  <input
                    value={formTitle}
                    onChange={(event) => onFormTitleChange(event.target.value)}
                    placeholder="比如：TA 的咖啡偏好"
                    aria-label="新卡片标题"
                  />
                  <textarea
                    value={formContent}
                    onChange={(event) => onFormContentChange(event.target.value)}
                    placeholder="写下这张卡片想保存的内容。"
                    aria-label="新卡片内容"
                  />
                  <SheetCategoryPicker
                    label="新卡片归类"
                    value={formSheetId}
                    onChange={onFormSheetChange}
                  />
                  <button
                    className="secondary-button full-width-button"
                    type="button"
                    onClick={onCreateMemory}
                    disabled={!formTitle.trim() || !formContent.trim()}
                  >
                    <Archive size={17} />
                    保存卡片
                  </button>
                </div>
            </>
          )}
        </AppModal>
      ) : null}

      {!journalWorkspace && (
        <div
          className={`memory-grid ${selectedMemory ? "has-selection" : ""} ${
            showMobileDetail ? "memory-detail-open" : ""
          }`.trim()}
        >
          <div className="memory-list" aria-label="记忆卡片列表">
              {renderMemoryGroup("私密卡片", privateMemories, "候选记忆确认后，会先放在这里。")}
              {activeSharedNotice ? (
                <div className="shared-card-notice" role="status">
                  <span>
                    {actorLabels[activeSharedNotice.sharedNoticedBy ?? "me"]}{" "}
                    {formatMemoryTime(activeSharedNotice.sharedNoticedAt)}保存了共享卡片
                  </span>
                  <button type="button" onClick={() => onDismissSharedNotice(activeSharedNotice.id)}>
                    <X size={14} />
                    知道了
                  </button>
                </div>
              ) : null}
              {renderMemoryGroup("共享卡片", sharedMemories, "发布共享记录时勾选的卡片，会出现在这里。")}
          {showExample ? <OnboardingExample kind="memory" /> : null}
        </div>

        {selectedMemory ? (
          <article className="memory-editor v2-memory-viewer" aria-label="记忆卡片详情">
            <button className="memory-detail-back ghost-button" type="button" onClick={() => setMobileDetailId(null)}><ArrowLeft size={15} />返回卡片列表</button>
            {isEditingLocalMemory ? (
              <>
            <input
              value={selectedMemory.title}
              onChange={(event) => onUpdateMemory(selectedMemory.id, "title", event.target.value)}
              aria-label="记忆卡片标题"
            />
            <textarea
              value={selectedMemory.content}
              onChange={(event) => onUpdateMemory(selectedMemory.id, "content", event.target.value)}
              aria-label="记忆卡片内容"
            />
            <SheetCategoryPicker
              label="记忆卡片归类"
              value={selectedMemory.sheetId ?? ""}
              onChange={(sheetId) => onUpdateMemory(selectedMemory.id, "sheetId", sheetId)}
            />
              </>
            ) : (
              <>
                <h3>{selectedMemory.title}</h3>
                <p>{selectedMemory.content}</p>
              </>
            )}
            <button className="ghost-button" type="button" onClick={() => setEditingLocalMemoryId(isEditingLocalMemory ? null : selectedMemory.id)}>
              {isEditingLocalMemory ? "完成编辑" : "编辑"}
            </button>
            <div className="tag-row">
              <span className={selectedMemory.visibility === "private" ? "private-tag" : "shared-tag"}>
                {selectedMemory.visibility === "private" ? "私密卡片" : "共享卡片"}
              </span>
              {selectedMemory.visibility === "shared" && selectedMemory.owner ? (
                <span>
                  {actorLabels[selectedMemory.owner]}{" "}
                  {formatMemoryTime(selectedMemory.sharedNoticedAt ?? selectedMemory.updatedAt ?? selectedMemory.createdAt)}
                  保存
                </span>
              ) : null}
              {filterVisibleTags(selectedMemory.tags).map((tag) => (
                <span key={tag}>{tag}</span>
              ))}
            </div>
            {selectedMemory.deleteRequestedBy ? (
              <p className="memory-delete-notice">
                {deleteRequesterLabel} 已发起删除请求，需要另一方同意后，这张共享卡片才会从共享记忆中移除。
              </p>
            ) : null}
            <div className="memory-editor-actions">
              {selectedMemory.sheetId === "plans" ? (() => {
                const linked = localProposals.find((proposal) => proposal.sourceMemoryId === selectedMemory.id);
                return linked && onOpenLocalProposal ? (
                  <button
                    className="secondary-button"
                    type="button"
                    onClick={() => onOpenLocalProposal(linked.id)}
                  >
                    <Swords size={15} />
                    查看已发布副本
                  </button>
                ) : onPublishLocalPlan ? (
                  <button
                    className="secondary-button"
                    type="button"
                    onClick={() => onPublishLocalPlan(selectedMemory)}
                  >
                    <Swords size={15} />
                    发布为主线 / 支线 / DLC
                  </button>
                ) : null;
              })() : null}
              <button
                className="ghost-button"
                type="button"
                onClick={() => onFocusSourceRecord(selectedMemory)}
                disabled={!selectedMemory.sourceRecordId}
              >
                <Eye size={16} />
                回到原始记录
              </button>
              <button
                className="danger-button"
                type="button"
                onClick={() => onDeleteMemory(selectedMemory.id)}
              >
                {selectedMemory.deleteRequestedBy && selectedMemory.deleteRequestedBy !== activeActor ? (
                  <Check size={16} />
                ) : (
                  <Trash2 size={16} />
                )}
                {deleteActionLabel}
              </button>
            </div>
          </article>
        ) : (
          <div className="empty-memory">新建卡片或确认一条候选记忆后，这里会出现可编辑卡片。</div>
        )}
        </div>
      )}
    </section>
  );
}
