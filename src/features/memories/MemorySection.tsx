import {
  type Actor,
  type MemoryCard,
  type MemoryVisibility,
  type OrganizationSuggestion,
  type SheetId,
  type SuggestionSource,
} from "../../domain";
import {
  type V2MediaAsset,
  type V2Member,
  type V2MemoryCard,
  type V2MemoryVisibility,
  type V2OrganizationJob,
  type V2OrganizationSuggestion,
  type V2SharedCardNotice,
  type V2SheetId,
  type V2WeeklyOrganizationSchedule,
} from "../../services/partnerSpaceClient";
import {
  actorLabels,
  filterVisibleTags,
  formatMemoryTime,
  formatScheduleTime,
  mediaKindLabels,
  suggestionSourceLabels,
  type AiQuestionContextSummary,
  type ApiHealth,
  type V2ContentStatus,
  type V2SuggestionAction,
} from "../shared/presentation";
import { type AiAnswer, type AiAnswerSuggestion } from "../../services/aiClient";
import { useState } from "react";
import { SheetCategoryPicker, sheetLabels } from "../../components/SheetCategoryPicker";
import {
  Archive,
  ArrowLeft,
  Check,
  ClipboardList,
  Eye,
  Link,
  PenLine,
  Plus,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Swords,
  Trash2,
  X,
} from "lucide-react";
import { AppModal } from "../../components/AppModal";
import { OnboardingExample } from "../../components/OnboardingExample";
import { MediaCover, MediaNearViewport, V2MediaLink } from "../shared/SpaceMedia";

export function MemorySection({
  showExample,
  memories,
  selectedMemory,
  v2Memories,
  selectedV2Memory,
  v2Members,
  v2MediaAssets,
  v2SharedCardNotices,
  v2ActiveMember,
  v2ContentStatus,
  editingV2MemoryId,
  editingV2MemoryTitle,
  editingV2MemoryContent,
  editingV2MemorySheetId,
  v2MemoryTitle,
  v2MemoryContent,
  v2MemoryVisibility,
  v2MemorySheetId,
  v2Suggestions,
  v2IgnoredSuggestions,
  v2IgnoredSuggestionsOpen,
  v2SuggestionAction,
  v2OrganizationJobs,
  v2WeeklyOrganizationSchedule,
  apiHealth,
  apiHealthError,
  v2AuthorizedPrivateMemoryIds,
  activeActor,
  formOpen,
  formVisibility,
  formTitle,
  formContent,
  formSheetId,
  suggestionInboxOpen,
  onToggleInbox,
  suggestions,
  aiQuestion,
  aiAnswer,
  aiQuestionContextSummary,
  aiQuestionError,
  aiQuestionHasBoundaryHint,
  isAskingAi,
  onToggleForm,
  onFormVisibilityChange,
  onFormTitleChange,
  onFormContentChange,
  onFormSheetChange,
  onCreateMemory,
  onV2MemoryTitleChange,
  onV2MemoryContentChange,
  onV2MemoryVisibilityChange,
  onV2MemorySheetChange,
  onCreateV2Memory,
  onGenerateWeeklySuggestions,
  onAiQuestionChange,
  onAskAi,
  onConvertAiAnswerToSuggestion,
  onUpdateSuggestion,
  onSaveSuggestion,
  onIgnoreSuggestion,
  onRunV2WeeklyOrganizationJob,
  onToggleV2PrivateMemoryAuthorization,
  onUpdateV2Suggestion,
  onSaveV2Suggestion,
  onIgnoreV2Suggestion,
  onToggleV2IgnoredSuggestions,
  onRestoreV2Suggestion,
  onDismissSharedNotice,
  onSelectMemory,
  onSelectV2Memory,
  onUpdateMemory,
  onDeleteMemory,
  onStartEditV2Memory,
  onCancelEditV2Memory,
  onEditV2MemoryTitleChange,
  onEditV2MemoryContentChange,
  onEditV2MemorySheetChange,
  onSaveV2MemoryEdit,
  onDeleteV2PrivateMemory,
  onUpdateV2SharedMemoryDeleteRequest,
  onDismissV2SharedCardNotice,
  onFocusSourceRecord,
  onFocusV2SourceRecord
}: {
  showExample: boolean;
  memories: MemoryCard[];
  selectedMemory: MemoryCard | null;
  v2Memories: V2MemoryCard[];
  selectedV2Memory: V2MemoryCard | null;
  v2Members: V2Member[];
  v2MediaAssets: V2MediaAsset[];
  v2SharedCardNotices: V2SharedCardNotice[];
  v2ActiveMember: V2Member | null;
  v2ContentStatus: V2ContentStatus;
  editingV2MemoryId: string | null;
  editingV2MemoryTitle: string;
  editingV2MemoryContent: string;
  editingV2MemorySheetId: V2SheetId | "";
  v2MemoryTitle: string;
  v2MemoryContent: string;
  v2MemoryVisibility: V2MemoryVisibility;
  v2MemorySheetId: SheetId | "";
  v2Suggestions: V2OrganizationSuggestion[];
  v2IgnoredSuggestions: V2OrganizationSuggestion[];
  v2IgnoredSuggestionsOpen: boolean;
  v2SuggestionAction: V2SuggestionAction | null;
  v2OrganizationJobs: V2OrganizationJob[];
  v2WeeklyOrganizationSchedule: V2WeeklyOrganizationSchedule | null;
  apiHealth: ApiHealth | null;
  apiHealthError: string | null;
  v2AuthorizedPrivateMemoryIds: string[];
  activeActor: Actor;
  formOpen: boolean;
  formVisibility: MemoryVisibility;
  formTitle: string;
  formContent: string;
  formSheetId: SheetId | "";
  suggestionInboxOpen: boolean;
  onToggleInbox: () => void;
  suggestions: OrganizationSuggestion[];
  aiQuestion: string;
  aiAnswer: AiAnswer | null;
  aiQuestionContextSummary: AiQuestionContextSummary | null;
  aiQuestionError: string | null;
  aiQuestionHasBoundaryHint: boolean;
  isAskingAi: boolean;
  onToggleForm: () => void;
  onFormVisibilityChange: (visibility: MemoryVisibility) => void;
  onFormTitleChange: (title: string) => void;
  onFormContentChange: (content: string) => void;
  onFormSheetChange: (sheetId: SheetId | "") => void;
  onCreateMemory: () => void;
  onV2MemoryTitleChange: (title: string) => void;
  onV2MemoryContentChange: (content: string) => void;
  onV2MemoryVisibilityChange: (visibility: V2MemoryVisibility) => void;
  onV2MemorySheetChange: (sheetId: SheetId | "") => void;
  onCreateV2Memory: () => void;
  onGenerateWeeklySuggestions: () => void;
  onAiQuestionChange: (question: string) => void;
  onAskAi: () => void;
  onConvertAiAnswerToSuggestion: (suggestion: AiAnswerSuggestion) => void;
  onUpdateSuggestion: (suggestionId: string, field: "title" | "content" | "sheetId", value: string) => void;
  onSaveSuggestion: (suggestionId: string, visibility: MemoryVisibility) => void;
  onIgnoreSuggestion: (suggestionId: string) => void;
  onRunV2WeeklyOrganizationJob: (batchMode?: "normal" | "more") => void;
  onToggleV2PrivateMemoryAuthorization: (memoryId: string) => void;
  onUpdateV2Suggestion: (
    suggestion: V2OrganizationSuggestion,
    field: "title" | "content" | "sheetId",
    value: string
  ) => void;
  onSaveV2Suggestion: (suggestionId: string, visibility: V2MemoryVisibility) => void;
  onIgnoreV2Suggestion: (suggestionId: string) => void;
  onToggleV2IgnoredSuggestions: () => void;
  onRestoreV2Suggestion: (suggestionId: string) => void;
  onDismissSharedNotice: (memoryId: string) => void;
  onSelectMemory: (memoryId: string) => void;
  onSelectV2Memory: (memoryId: string) => void;
  onUpdateMemory: (memoryId: string, field: "title" | "content" | "sheetId", value: string) => void;
  onDeleteMemory: (memoryId: string) => void;
  onStartEditV2Memory: (memory: V2MemoryCard) => void;
  onCancelEditV2Memory: () => void;
  onEditV2MemoryTitleChange: (title: string) => void;
  onEditV2MemoryContentChange: (content: string) => void;
  onEditV2MemorySheetChange: (sheetId: V2SheetId | "") => void;
  onSaveV2MemoryEdit: (memory: V2MemoryCard) => void;
  onDeleteV2PrivateMemory: (memory: V2MemoryCard) => void;
  onUpdateV2SharedMemoryDeleteRequest: (
    memory: V2MemoryCard,
    action: "request" | "withdraw" | "approve"
  ) => void;
  onDismissV2SharedCardNotice: (noticeId: string) => void;
  onFocusSourceRecord: (memory: MemoryCard) => void;
  onFocusV2SourceRecord: (recordId: string) => void;
}) {
  const privateMemories = memories.filter((memory) => memory.visibility === "private");
  const sharedMemories = memories.filter((memory) => memory.visibility === "shared");
  const v2PrivateMemories = v2Memories.filter((memory) => memory.visibility === "private");
  const v2SharedMemories = v2Memories.filter((memory) => memory.visibility === "shared");
  const v2MemberNames = new Map(v2Members.map((member) => [member.id, member.displayName]));
  const v2MediaById = new Map(v2MediaAssets.map((mediaAsset) => [mediaAsset.id, mediaAsset]));
  const v2SuggestionBusy = Boolean(v2SuggestionAction);
  const v2MemoryBusy = v2ContentStatus !== "idle";
  const [mobileDetailId, setMobileDetailId] = useState<string | null>(null);
  const [aiOrganizeTab, setAiOrganizeTab] = useState<"ask" | "inbox">("ask");
  const pendingSuggestionCount = v2ActiveMember ? v2Suggestions.length : suggestions.length;
  const [editingLocalMemoryId, setEditingLocalMemoryId] = useState<string | null>(null);
  const memoryDetailId = selectedV2Memory?.id ?? selectedMemory?.id;
  const showMobileDetail = mobileDetailId !== null && mobileDetailId === memoryDetailId;
  const isEditingLocalMemory = Boolean(selectedMemory && editingLocalMemoryId === selectedMemory.id);
  const hasV2MemoryContext = Boolean(v2ActiveMember);
  const isEditingSelectedV2Memory = Boolean(selectedV2Memory && editingV2MemoryId === selectedV2Memory.id);
  const latestV2WeeklyJob = v2OrganizationJobs
    .filter((job) => job.source === "weekly")
    .sort((left, right) => new Date(right.completedAt).getTime() - new Date(left.completedAt).getTime())[0];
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
  const activeV2NoticeMemory = activeV2SharedNotice
    ? v2SharedMemories.find((memory) => memory.id === activeV2SharedNotice.memoryCardId)
    : undefined;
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
    return memory.tags.slice(0, 2).join(" / ") || "未标记";
  }

  function getV2MemoryListMeta(memory: V2MemoryCard) {
    const ownerName = v2MemberNames.get(memory.ownerId) ?? "成员";
    if (memory.deleteRequestedBy) {
      const requesterName = v2MemberNames.get(memory.deleteRequestedBy) ?? "成员";
      return `待删除确认 · ${requesterName} 发起`;
    }
    if (memory.visibility === "private") return `${ownerName}可见`;
    if (memory.sheetId) return `${sheetLabels[memory.sheetId]} · 共享`;
    return `${ownerName}保存 · 共享`;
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

  function renderV2MemoryGroup(title: string, groupMemories: V2MemoryCard[], emptyText: string) {
    return (
      <div className="memory-group v2-memory-group">
        <div className="memory-group-heading">
          <h3>{title}</h3>
          <span>{groupMemories.length}</span>
        </div>
        {groupMemories.length ? (
          groupMemories.map((memory) => {
            const cover = memory.mediaAssetIds.map(id => v2MediaById.get(id)).find(asset => asset?.kind === "image");
            return (
              <button
                className={`memory-list-item ${memory.visibility} v2-memory-list-item ${
                  selectedV2Memory?.id === memory.id ? "active" : ""
                }`}
                key={memory.id}
                type="button"
                onClick={() => {
                  setMobileDetailId(memory.id);
                  onSelectV2Memory(memory.id);
                }}
              >
                {cover && <MediaNearViewport><MediaCover asset={cover} /></MediaNearViewport>}
                <span>{memory.title}</span>
                <small>{getV2MemoryListMeta(memory)}</small>
                <span className="memory-list-preview">{memory.content}</span>
              </button>
            );
          })
        ) : (
          <div className="memory-group-empty">{emptyText}</div>
        )}
      </div>
    );
  }

  return (
    <section className="memory-section" aria-label="记忆卡片库">
      <h1 className="page-heading">记忆</h1>
      <div className="section-heading section-heading-between">
        <div>
          <ClipboardList size={18} />
          <h1>记忆卡片库</h1>
        </div>
        <div className="section-actions">
          <button
            className="secondary-button compact-action-btn"
            type="button"
            aria-haspopup="dialog"
            aria-expanded={suggestionInboxOpen}
            onClick={onToggleInbox}
          >
            <Sparkles size={15} />
            AI 整理
            {pendingSuggestionCount > 0 ? <span className="pill-badge">{pendingSuggestionCount}</span> : null}
          </button>
          <button className="primary-button compact-action-btn" type="button" onClick={onToggleForm}>
            {formOpen ? <X size={15} /> : <Plus size={15} />}
            新建卡片
          </button>
        </div>
      </div>

      {suggestionInboxOpen ? (
        <AppModal
          label="整理建议箱"
          eyebrow={v2ActiveMember ? `${v2ActiveMember.displayName}的卡片库` : `${actorLabels[activeActor]}的卡片库`}
          title="AI 整理"
          className="ai-organize-modal"
          onClose={onToggleInbox}
        >
          {(close) => (
            <div className="ai-organize-modal-body">
              <div className="kind-selector ai-organize-tabs" role="tablist" aria-label="AI 整理模式">
                <button
                  type="button"
                  role="tab"
                  aria-selected={aiOrganizeTab === "ask"}
                  className={aiOrganizeTab === "ask" ? "active" : ""}
                  onClick={() => setAiOrganizeTab("ask")}
                >
                  问 AI 回看
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={aiOrganizeTab === "inbox"}
                  className={aiOrganizeTab === "inbox" ? "active" : ""}
                  onClick={() => setAiOrganizeTab("inbox")}
                >
                  整理建议箱{pendingSuggestionCount > 0 ? ` (${pendingSuggestionCount})` : ""}
                </button>
              </div>

              {aiOrganizeTab === "ask" ? (
                <div className="ai-question-box" aria-label="问 AI 整理">
                  {hasV2MemoryContext ? <small>仅发送问题、近期共享卡片和共享记录给你选择的服务商。</small> : null}
                  <textarea
                    value={aiQuestion}
                    onChange={(event) => onAiQuestionChange(event.target.value)}
                    placeholder="比如：最近 TA 提到过哪些计划？"
                    aria-label="AI 整理问题"
                  />
                  {aiQuestionHasBoundaryHint ? (
                    <p className="ai-boundary-hint">
                      这个问题可能带有关系判断。AI 会尽量改成记录回看，不判断谁对谁错。
                    </p>
                  ) : null}
                  <button className="secondary-button full-width-button" type="button" onClick={onAskAi} disabled={!aiQuestion.trim() || isAskingAi}>
                    <Search size={16} />
                    {isAskingAi ? "整理中" : "问 AI 整理一下"}
                  </button>
                  {aiQuestionError ? <p className="ai-question-error">{aiQuestionError}</p> : null}
                  {aiAnswer ? (
                    <article className="ai-answer-card">
                      <p>{aiAnswer.answer}</p>
                      {aiQuestionContextSummary ? (
                        <small className="ai-context-summary">
                          {aiQuestionContextSummary.total
                            ? `本次只参考：共享记录 ${aiQuestionContextSummary.sharedRecords} 条、共享卡片 ${aiQuestionContextSummary.sharedMemories} 张、我的私密卡片 ${aiQuestionContextSummary.privateMemories} 张。`
                            : "本次没有可引用材料，AI 只会按整理边界给出温和回应。"}
                        </small>
                      ) : null}
                      {aiAnswer.suggestion ? (
                        <button
                          type="button"
                          disabled={isAskingAi}
                          onClick={() => {
                            onConvertAiAnswerToSuggestion(aiAnswer.suggestion!);
                            setAiOrganizeTab("inbox");
                          }}
                        >
                          <Sparkles size={15} />
                          转为整理建议
                        </button>
                      ) : null}
                    </article>
                  ) : null}
                </div>
              ) : (
                <div className="ai-organize-inbox-pane">
                  {!hasV2MemoryContext ? (
                    <div className="suggestion-inbox-head">
                      <div>
                        <p className="card-kicker">个人建议箱</p>
                        <h3>{actorLabels[activeActor]}的整理建议</h3>
                      </div>
                      <button className="ghost-button" type="button" onClick={onGenerateWeeklySuggestions}>
                        <Sparkles size={15} />
                        生成整理建议
                      </button>
                    </div>
                  ) : null}

                  {v2ActiveMember ? (
                    <div className="v2-main-suggestion-panel" aria-label="账号整理建议">
                      <div className="suggestion-group-heading">
                        <div>
                          <p className="card-kicker">{v2ActiveMember.displayName}的周回顾</p>
                          <h4>低打扰整理</h4>
                        </div>
                        <span>{v2Suggestions.length} 条待处理</span>
                      </div>
                      <div className="v2-weekly-job main-v2-weekly-job" aria-label="每周整理">
                        <div>
                          <strong>本周整理</strong>
                          <p>默认只整理共享记录和共享卡片；勾选私密卡片时，只授权本次整理。</p>
                          {latestV2WeeklyJob ? (
                            <small>
                              最近生成 {latestV2WeeklyJob.generatedSuggestionIds.length} 条建议，范围：
                              {latestV2WeeklyJob.inputScope === "sharedOnly" ? "共享内容" : "共享内容 + 本次授权私密卡片"}
                            </small>
                          ) : null}
                          {v2WeeklyOrganizationSchedule ? (
                            <small className="v2-schedule-note" aria-label="每周整理节奏">
                              下次建议整理时间 {formatScheduleTime(v2WeeklyOrganizationSchedule.nextRunAfter)}
                              {v2WeeklyOrganizationSchedule.canRunNow ? " · 可手动运行" : " · 安静等待"}
                            </small>
                          ) : null}
                          <AiAvailabilityHint apiHealth={apiHealth} apiHealthError={apiHealthError} />
                          {v2PrivateMemories.length ? (
                            <div className="v2-private-authorization compact" aria-label="一次性私密整理授权">
                              <span>可选授权</span>
                              {v2PrivateMemories.map((memory) => (
                                <label key={memory.id}>
                                  <input
                                    type="checkbox"
                                    checked={v2AuthorizedPrivateMemoryIds.includes(memory.id)}
                                    onChange={() => onToggleV2PrivateMemoryAuthorization(memory.id)}
                                    disabled={v2SuggestionBusy}
                                  />
                                  <span>{memory.title}</span>
                                </label>
                              ))}
                            </div>
                          ) : null}
                        </div>
                        <div className="v2-weekly-actions">
                          <button type="button" onClick={() => onRunV2WeeklyOrganizationJob("normal")} disabled={v2SuggestionBusy}>
                            <Sparkles size={15} />
                            {v2SuggestionAction === "runningWeeklyJob" ? "整理中" : "整理本周记录"}
                          </button>
                          <button className="ghost-button" type="button" onClick={() => onRunV2WeeklyOrganizationJob("more")} disabled={v2SuggestionBusy}>
                            <Sparkles size={15} />
                            {v2SuggestionAction === "runningWeeklyMore" ? "再看看中" : "再看看"}
                          </button>
                        </div>
                      </div>
                      {v2Suggestions.length ? (
                        <div className="suggestion-list">
                          {v2Suggestions.map((suggestion) => (
                            <article className="suggestion-card v2-main-suggestion-card" key={suggestion.id} aria-label={`整理建议：${suggestion.title}`}>
                              <span className="source-pill">{suggestionSourceLabels[suggestion.source as SuggestionSource]}</span>
                              <input
                                defaultValue={suggestion.title}
                                onBlur={(event) => {
                                  const nextValue = event.currentTarget.value.trim();
                                  if (nextValue && nextValue !== suggestion.title) {
                                    onUpdateV2Suggestion(suggestion, "title", nextValue);
                                  }
                                }}
                                aria-label="待处理建议标题"
                                disabled={v2SuggestionBusy}
                              />
                              <textarea
                                defaultValue={suggestion.content}
                                onBlur={(event) => {
                                  const nextValue = event.currentTarget.value.trim();
                                  if (nextValue && nextValue !== suggestion.content) {
                                    onUpdateV2Suggestion(suggestion, "content", nextValue);
                                  }
                                }}
                                aria-label="待处理建议内容"
                                disabled={v2SuggestionBusy}
                              />
                              <SheetCategoryPicker
                                label="待处理建议归类"
                                value={suggestion.sheetId ?? ""}
                                onChange={(value) => onUpdateV2Suggestion(suggestion, "sheetId", value)}
                                disabled={v2SuggestionBusy}
                              />
                              <div className="tag-row">
                                {filterVisibleTags(suggestion.tags).map((tag) => (
                                  <span key={tag}>{tag}</span>
                                ))}
                              </div>
                              <div className="suggestion-actions">
                                <button type="button" onClick={() => onSaveV2Suggestion(suggestion.id, "private")} disabled={v2SuggestionBusy}>
                                  <Archive size={15} />
                                  存私密
                                </button>
                                <button type="button" onClick={() => onSaveV2Suggestion(suggestion.id, "shared")} disabled={v2SuggestionBusy}>
                                  <Swords size={15} />
                                  存共享
                                </button>
                                <button type="button" onClick={() => onIgnoreV2Suggestion(suggestion.id)} disabled={v2SuggestionBusy}>
                                  <X size={15} />
                                  忽略
                                </button>
                              </div>
                            </article>
                          ))}
                        </div>
                      ) : null}
                      <div className="ignored-suggestion-pocket" aria-label="已忽略建议">
                        <button
                          className="ghost-button"
                          type="button"
                          onClick={onToggleV2IgnoredSuggestions}
                          disabled={v2SuggestionBusy}
                        >
                          <Archive size={15} />
                          {v2SuggestionAction === "loadingIgnoredSuggestions"
                            ? "读取中"
                            : v2IgnoredSuggestionsOpen
                              ? "收起已忽略建议"
                              : "查看已忽略建议"}
                        </button>
                        {v2IgnoredSuggestionsOpen ? (
                          <div className="ignored-suggestion-list">
                            {v2IgnoredSuggestions.length ? (
                              v2IgnoredSuggestions.map((suggestion) => (
                                <article
                                  className="suggestion-card ignored-suggestion-card"
                                  key={suggestion.id}
                                  aria-label={`已忽略建议：${suggestion.title}`}
                                >
                                  <span className="source-pill">{suggestionSourceLabels[suggestion.source as SuggestionSource]}</span>
                                  <strong>{suggestion.title}</strong>
                                  <p>{suggestion.content}</p>
                                  <button
                                    className="ghost-button"
                                    type="button"
                                    onClick={() => onRestoreV2Suggestion(suggestion.id)}
                                    disabled={v2SuggestionBusy}
                                  >
                                    <RotateCcw size={14} />
                                    放回建议箱
                                  </button>
                                </article>
                              ))
                            ) : (
                              <div className="empty-suggestion compact">没有已忽略建议。</div>
                            )}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  ) : null}

                  {!hasV2MemoryContext && suggestions.length ? (
                    <div className="suggestion-list">
                      {suggestions.map((suggestion) => (
                        <article className="suggestion-card" key={suggestion.id}>
                          <span className="source-pill">{suggestionSourceLabels[suggestion.source]}</span>
                          <input
                            value={suggestion.title}
                            onChange={(event) => onUpdateSuggestion(suggestion.id, "title", event.target.value)}
                            aria-label="建议标题"
                          />
                          <textarea
                            value={suggestion.content}
                            onChange={(event) => onUpdateSuggestion(suggestion.id, "content", event.target.value)}
                            aria-label="建议内容"
                          />
                          <SheetCategoryPicker
                            label="建议归类"
                            value={suggestion.sheetId ?? ""}
                            onChange={(value) => onUpdateSuggestion(suggestion.id, "sheetId", value)}
                          />
                          <div className="tag-row">
                            {suggestion.tags.map((tag) => (
                              <span key={tag}>{tag}</span>
                            ))}
                          </div>
                          <div className="suggestion-actions">
                            <button type="button" onClick={() => onSaveSuggestion(suggestion.id, "private")}>
                              <Archive size={15} />
                              存私密
                            </button>
                            <button type="button" onClick={() => onSaveSuggestion(suggestion.id, "shared")}>
                              <Swords size={15} />
                              存共享
                            </button>
                            <button type="button" onClick={() => onIgnoreSuggestion(suggestion.id)}>
                              <X size={15} />
                              忽略
                            </button>
                          </div>
                        </article>
                      ))}
                    </div>
                  ) : null}

                  {hasV2MemoryContext ? (
                    !v2Suggestions.length ? (
                      <div className="empty-suggestion">
                        <Sparkles size={17} />
                        <span>暂无待处理建议。</span>
                      </div>
                    ) : null
                  ) : !suggestions.length ? (
                    <div className="empty-suggestion">
                      <Sparkles size={17} />
                      <span>这里先保持安静。可以手动生成一次整理。</span>
                    </div>
                  ) : null}
                </div>
              )}

              <footer className="modal-footer">
                <button type="button" className="ghost-button" onClick={close}>返回</button>
              </footer>
            </div>
          )}
        </AppModal>
      ) : null}

      {formOpen ? (
        <AppModal label="新建卡片弹窗" className="memory-modal" onClose={onToggleForm}>
          {(closeModal) => (
            <>
              <div className="modal-heading">
                <div>
                  <p className="eyebrow">
                    {hasV2MemoryContext ? `${v2ActiveMember?.displayName ?? "我"}的记忆库` : `${actorLabels[activeActor]}的记忆库`}
                  </p>
                  <h2>新建卡片</h2>
                </div>
                <button className="icon-button" type="button" onClick={closeModal} aria-label="关闭新建卡片">
                  <X size={18} />
                </button>
              </div>
              {hasV2MemoryContext ? (
                <div className="memory-form v2-memory-form modal-memory-form" aria-label="新建记忆卡片">
                  <div className="kind-selector" aria-label="卡片可见性">
                    {(["private", "shared"] as V2MemoryVisibility[]).map((visibility) => (
                      <button
                        className={v2MemoryVisibility === visibility ? "active" : ""}
                        key={visibility}
                        type="button"
                        onClick={() => onV2MemoryVisibilityChange(visibility)}
                      >
                        {visibility === "private" ? "私密卡片" : "共享卡片"}
                      </button>
                    ))}
                  </div>
                  <input
                    value={v2MemoryTitle}
                    onChange={(event) => onV2MemoryTitleChange(event.target.value)}
                    placeholder="比如：TA 的咖啡偏好"
                    aria-label="新卡片标题"
                  />
                  <textarea
                    value={v2MemoryContent}
                    onChange={(event) => onV2MemoryContentChange(event.target.value)}
                    placeholder="写下这张卡片想保存的内容。"
                    aria-label="新卡片内容"
                  />
                  <SheetCategoryPicker
                    label="新卡片归类"
                    value={v2MemorySheetId}
                    onChange={onV2MemorySheetChange}
                    disabled={v2MemoryBusy}
                  />
                  <button
                    className="secondary-button full-width-button"
                    type="button"
                    onClick={onCreateV2Memory}
                    disabled={v2MemoryBusy || !v2MemoryTitle.trim() || !v2MemoryContent.trim()}
                  >
                    <Archive size={17} />
                    {v2MemoryBusy ? "保存中" : "保存卡片"}
                  </button>
                </div>
              ) : (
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
              )}
            </>
          )}
        </AppModal>
      ) : null}

      <div
        className={`memory-grid ${selectedV2Memory || selectedMemory ? "has-selection" : ""} ${
          showMobileDetail ? "memory-detail-open" : ""
        }`.trim()}
      >
        <div className="memory-list" aria-label="记忆卡片列表">
          {v2ActiveMember ? (
            <>
              {renderV2MemoryGroup(
                `我的私密卡片 · ${v2ActiveMember.displayName}`,
                v2PrivateMemories,
                "当前身份还没有私密卡片。"
              )}
              {activeV2SharedNotice ? (
                <div className="shared-card-notice v2-shared-card-notice" role="status">
                  <span>
                    {v2MemberNames.get(activeV2SharedNotice.createdBy) ?? "TA"}{" "}
                    {formatMemoryTime(activeV2SharedNotice.createdAt)}保存了共享卡片
                    {activeV2NoticeMemory ? `「${activeV2NoticeMemory.title}」` : ""}
                  </span>
                  <button type="button" onClick={() => onDismissV2SharedCardNotice(activeV2SharedNotice.id)}>
                    <X size={14} />
                    知道了
                  </button>
                </div>
              ) : null}
              {renderV2MemoryGroup("共享卡片", v2SharedMemories, "共享卡片会同时出现在你们两人的空间里。")}
            </>
          ) : (
            <>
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
            </>
          )}
          {showExample ? <OnboardingExample kind="memory" /> : null}
        </div>

        {selectedV2Memory ? (
          <article className="memory-editor v2-memory-viewer" aria-label="记忆卡片详情">
            <button className="memory-detail-back ghost-button" type="button" onClick={() => setMobileDetailId(null)}><ArrowLeft size={15} />返回卡片列表</button>
            <div className="v2-memory-viewer-head">
              <span className={selectedV2Memory.visibility === "private" ? "private-tag" : "shared-tag"}>
                {selectedV2Memory.visibility === "private" ? "私密卡片" : "共享卡片"}
              </span>
            </div>
            {isEditingSelectedV2Memory ? (
              <>
                <input
                  value={editingV2MemoryTitle}
                  onChange={(event) => onEditV2MemoryTitleChange(event.target.value)}
                  aria-label="记忆卡片标题"
                />
                <textarea
                  value={editingV2MemoryContent}
                  onChange={(event) => onEditV2MemoryContentChange(event.target.value)}
                  aria-label="记忆卡片内容"
                />
                <SheetCategoryPicker
                  label="记忆卡片归类"
                  value={editingV2MemorySheetId}
                  onChange={onEditV2MemorySheetChange}
                  disabled={v2MemoryBusy}
                />
              </>
            ) : (
              <>
                <h3>{selectedV2Memory.title}</h3>
                <p>{selectedV2Memory.content}</p>
              </>
            )}
            <div className="tag-row">
              <span>{v2MemberNames.get(selectedV2Memory.ownerId) ?? "成员"} 保存</span>
              {selectedV2Memory.sheetId ? <span>{sheetLabels[selectedV2Memory.sheetId]}</span> : null}
              {filterVisibleTags(selectedV2Memory.tags).map((tag) => (
                <span key={tag}>{tag}</span>
              ))}
            </div>
            {selectedV2Memory.mediaAssetIds.length ? (
              <div className="v2-memory-media-list" aria-label="记忆卡片素材">
                {selectedV2Memory.mediaAssetIds
                  .map((mediaAssetId) => v2MediaById.get(mediaAssetId))
                  .filter((mediaAsset): mediaAsset is V2MediaAsset => Boolean(mediaAsset))
                  .map((mediaAsset) => (
                    <V2MediaLink asset={mediaAsset} key={mediaAsset.id}>
                      <Link size={13} />
                      <span>{mediaKindLabels[mediaAsset.kind]}</span>
                      {mediaAsset.title ?? mediaAsset.filename ?? mediaAsset.url}
                    </V2MediaLink>
                  ))}
              </div>
            ) : null}
            {selectedV2Memory.deleteRequestedBy ? (
              <p className="memory-delete-notice">
                {v2MemberNames.get(selectedV2Memory.deleteRequestedBy) ?? "TA"} 已发起删除请求，需要另一方同意后才会移除。
              </p>
            ) : null}
            <div className="memory-editor-actions">
              <button
                className="ghost-button"
                type="button"
                onClick={() => {
                  if (selectedV2Memory.sourceRecordId) onFocusV2SourceRecord(selectedV2Memory.sourceRecordId);
                }}
                disabled={!selectedV2Memory.sourceRecordId}
              >
                <Eye size={16} />
                回到原始记录
              </button>
              {isEditingSelectedV2Memory ? (
                <>
                  <button
                    className="secondary-button"
                    type="button"
                    onClick={() => onSaveV2MemoryEdit(selectedV2Memory)}
                    disabled={v2MemoryBusy || !editingV2MemoryTitle.trim() || !editingV2MemoryContent.trim()}
                  >
                    <Save size={16} />
                    保存
                  </button>
                  <button className="ghost-button" type="button" onClick={onCancelEditV2Memory} disabled={v2MemoryBusy}>
                    <X size={16} />
                    取消
                  </button>
                </>
              ) : (
                <button className="ghost-button" type="button" onClick={() => onStartEditV2Memory(selectedV2Memory)} disabled={v2MemoryBusy}>
                  <PenLine size={16} />
                  编辑
                </button>
              )}
              {selectedV2Memory.visibility === "private" ? (
                <button
                  className="danger-button"
                  type="button"
                  onClick={() => onDeleteV2PrivateMemory(selectedV2Memory)}
                  disabled={v2MemoryBusy || selectedV2Memory.ownerId !== v2ActiveMember?.id}
                >
                  <Trash2 size={16} />
                  删除私密
                </button>
              ) : selectedV2Memory.deleteRequestedBy === v2ActiveMember?.id ? (
                <button
                  className="ghost-button"
                  type="button"
                  onClick={() => onUpdateV2SharedMemoryDeleteRequest(selectedV2Memory, "withdraw")}
                  disabled={v2MemoryBusy}
                >
                  <RotateCcw size={16} />
                  撤回删除
                </button>
              ) : selectedV2Memory.deleteRequestedBy ? (
                <button
                  className="danger-button"
                  type="button"
                  onClick={() => onUpdateV2SharedMemoryDeleteRequest(selectedV2Memory, "approve")}
                  disabled={v2MemoryBusy}
                >
                  <Check size={16} />
                  同意删除
                </button>
              ) : (
                <button
                  className="danger-button"
                  type="button"
                  onClick={() => onUpdateV2SharedMemoryDeleteRequest(selectedV2Memory, "request")}
                  disabled={v2MemoryBusy}
                >
                  <Trash2 size={16} />
                  请求删除
                </button>
              )}
            </div>
          </article>
        ) : selectedMemory ? (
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
    </section>
  );
}

function AiAvailabilityHint({
  apiHealth,
  apiHealthError
}: {
  apiHealth: ApiHealth | null;
  apiHealthError: string | null;
}) {
  if (apiHealth?.aiConfigured) {
    return (
      <small className="v2-ai-availability" aria-label="AI 可用性">
        本周使用 {apiHealth.model}，模型不可用时自动使用内置整理。
      </small>
    );
  }

  if (apiHealth) {
    return (
      <small className="v2-ai-availability" aria-label="AI 可用性">
        尚未配置模型，本周将使用内置整理。
      </small>
    );
  }

  return (
    <small className="v2-ai-availability" aria-label="AI 可用性">
      AI 状态：{apiHealthError ? "暂时无法确认，请稍后再试。" : "正在确认配置。"}
    </small>
  );
}
