import {prepareSand} from "../../ui/effects";
import {feedback} from "../../ui/feedback";
import { proposalStageLimit, proposalStepLimits } from "../../../shared/partnerSpaceContracts";
import { useState } from "react";
import { BellPlus, BookmarkPlus, Check, Plus, Sparkles, Trash2, X } from "lucide-react";
import { AppModal } from "../../components/AppModal";
import type { SharedExpandOrigin } from "../../ui/sharedExpand";
import { confirmAction } from "../../components/confirmDialog";
import type { ProposalKind, ProposalStage, ProposalStatus } from "../../domain";
import type {
  ProposalBreakdownStage,
  ProposalStageDraft,
  V2ExplicitReminder
} from "../../services/partnerSpaceClient";
import type { V2ProposalTerminalStatus } from "../../../shared/partnerSpaceContracts";
import { proposalLabels, statusLabels } from "../shared/presentation";
import { proposalProgress, toStageDrafts } from "./proposalStages";

type EditablePreviewStage = {
  key: string;
  title: string;
  steps: Array<{ key: string; title: string }>;
};

export function ProposalDetailModal({
  proposalId,
  kind,
  title,
  note,
  status,
  creator,
  operator,
  sourceMemoryTitle,
  stages,
  busy,
  error,
  reminders,
  canCreateReminder,
  memberNameOf,
  onDelete,
  onClose,
  onChangeStatus,
  onSaveStages,
  onRequestAiBreakdown,
  onOpenAiSettings,
  onAddStepReminder,
  onSaveAsSharedMemory,
  expandOrigin
}: {
  proposalId: string;
  kind: ProposalKind;
  title: string;
  note: string;
  status: ProposalStatus;
  creator: string;
  operator: string | null;
  sourceMemoryTitle?: string | null;
  stages: ProposalStage[];
  busy: boolean;
  error: string | null;
  reminders: V2ExplicitReminder[];
  canCreateReminder: boolean;
  memberNameOf: (id?: string) => string | null;
  onDelete: (element: HTMLElement) => void;
  onClose: () => void;
  onChangeStatus: (next: V2ProposalTerminalStatus,element:HTMLElement) => Promise<void>;
  onSaveStages: (next: ProposalStageDraft[]) => Promise<boolean>;
  onRequestAiBreakdown: () => Promise<ProposalBreakdownStage[]>;
  onOpenAiSettings?: () => void;
  onAddStepReminder?: (stageTitle: string, stepId: string, stepTitle: string) => Promise<boolean>;
  onSaveAsSharedMemory?: () => Promise<boolean>;
  expandOrigin?: SharedExpandOrigin;
}) {
  const [stageError, setStageError] = useState<string | null>(null);
  const [missingAiKey, setMissingAiKey] = useState(false);
  const [breakingDown, setBreakingDown] = useState(false);
  const [savingStages, setSavingStages] = useState(false);
  const [previewStages, setPreviewStages] = useState<EditablePreviewStage[] | null>(null);
  const [newStageOpen, setNewStageOpen] = useState(false);
  const [newStageTitle, setNewStageTitle] = useState("");
  const [newStageFirstStep, setNewStageFirstStep] = useState("");
  const [stepDraftByStage, setStepDraftByStage] = useState<Record<string, string>>({});
  const [remindingStepId, setRemindingStepId] = useState<string | null>(null);
  const [savingMemory, setSavingMemory] = useState(false);
  const [savedMemoryTip, setSavedMemoryTip] = useState(false);

  const remainingStages = proposalStageLimit - stages.length;
  const tooManyStages = (previewStages?.length ?? 0) > remainingStages;
  const isActive = status === "active";
  const progress = proposalProgress({ stages });
  const percent = progress.total ? Math.round((progress.done / progress.total) * 100) : 0;
  const activeReminderStepIds = new Set(
    reminders
      .filter((item) => item.sourceProposalId === proposalId && item.sourceStepId && item.status === "active")
      .map((item) => item.sourceStepId!)
  );

  async function commitStages(next: ProposalStageDraft[]) {
    if (savingStages || busy) return false;
    setSavingStages(true);
    setStageError(null);
    try {
      return await onSaveStages(next);
    } catch (caught) {
      setStageError(caught instanceof Error ? caught.message : "保存阶段步骤失败，请再试一次。");
      return false;
    } finally {
      setSavingStages(false);
    }
  }

  async function handleToggleStep(stageId: string, stepId: string,button:HTMLElement) {
    if (!isActive) return;
    const next = toStageDrafts(stages).map((stage) =>
      stage.id !== stageId
        ? stage
        : {
            ...stage,
            steps: stage.steps.map((step) => (step.id === stepId ? { ...step, done: !step.done } : step))
          }
    );
    const done=next.find(s=>s.id===stageId)?.steps.find(s=>s.id===stepId)?.done;
    const finish=prepareSand(button.querySelector(".proposal-step-box"),"success","task",true);
    if(await commitStages(next)){
      if(done)finish();
      else feedback("selection","control");
    }
  }

  async function handleAddStep(stageId: string) {
    const text = (stepDraftByStage[stageId] ?? "").trim();
    if (!text || !isActive) return;
    const next = toStageDrafts(stages).map((stage) =>
      stage.id !== stageId
        ? stage
        : { ...stage, steps: [...stage.steps, { title: text, done: false }] }
    );
    if (await commitStages(next)) {
      setStepDraftByStage((current) => ({ ...current, [stageId]: "" }));
    }
  }

  async function handleRemoveStep(stageId: string, stepId: string,btn:HTMLElement) {
    const finish=prepareSand(btn.closest("li"),"sand","danger");
    if (!isActive) return;
    const next = toStageDrafts(stages).map((stage) =>
      stage.id !== stageId
        ? stage
        : { ...stage, steps: stage.steps.filter((step) => step.id !== stepId) }
    );
    if(await commitStages(next))finish();
  }

  async function handleRemoveStage(stageId: string, stageTitle: string,btn:HTMLElement) {
    const finish=prepareSand(btn.closest("article"),"sand","danger");
    if (!isActive) return;
    if (!(await confirmAction(`删除阶段「${stageTitle}」及其全部步骤？`))) return;
    const next = toStageDrafts(stages).filter((stage) => stage.id !== stageId);
    if(await commitStages(next))finish();
  }

  async function handleCreateManualStage() {
    const cleanTitle = newStageTitle.trim();
    const cleanStep = newStageFirstStep.trim();
    if (!cleanTitle || !isActive) return;
    const next: ProposalStageDraft[] = [
      ...toStageDrafts(stages),
      {
        title: cleanTitle,
        steps: cleanStep ? [{ title: cleanStep, done: false }] : []
      }
    ];
    if (await commitStages(next)) {
      setNewStageTitle("");
      setNewStageFirstStep("");
      setNewStageOpen(false);
    }
  }

  async function handleGenerateAiPreview() {
    if (breakingDown || savingStages || !isActive) return;
    setBreakingDown(true);
    setStageError(null);
    setMissingAiKey(false);
    try {
      const generated = await onRequestAiBreakdown();
      setPreviewStages(
        generated.map((stage, stageIndex) => ({
          key: `ai-stage-${stageIndex}-${Date.now()}`,
          title: stage.title,
          steps: stage.steps.map((stepTitle, stepIndex) => ({
            key: `ai-step-${stageIndex}-${stepIndex}-${Date.now()}`,
            title: stepTitle
          }))
        }))
      );
    } catch (caught) {
      const code = (caught as { code?: string } | null)?.code;
      setMissingAiKey(code === "MISSING_API_KEY");
      setStageError(caught instanceof Error ? caught.message : "AI 拆解阶段失败，请稍后重试。");
    } finally {
      setBreakingDown(false);
    }
  }

  async function handleConfirmPreview() {
    if (!previewStages?.length || !isActive) return;
    const cleaned: ProposalStageDraft[] = previewStages
      .map((stage) => ({
        title: stage.title.trim(),
        steps: stage.steps
          .map((step) => ({ title: step.title.trim(), done: false }))
          .filter((step) => step.title.length > 0)
      }))
      .filter((stage) => stage.title.length > 0 && stage.steps.length > 0);
    if (!cleaned.length) {
      setStageError("请至少保留一个带步骤的阶段。");
      return;
    }
    const merged = [...toStageDrafts(stages), ...cleaned];
    if (await commitStages(merged)) {
      feedback("confirm","action");
      setPreviewStages(null);
    }
  }

  async function handleRemindStep(stageTitle: string, stepId: string, stepTitle: string) {
    if (!onAddStepReminder || remindingStepId) return;
    setRemindingStepId(stepId);
    setStageError(null);
    try {
      await onAddStepReminder(stageTitle, stepId, stepTitle);
    } catch (caught) {
      setStageError(caught instanceof Error ? caught.message : "加入安静提醒失败。");
    } finally {
      setRemindingStepId(null);
    }
  }

  async function handleArchiveMemory() {
    if (!onSaveAsSharedMemory || savingMemory || savedMemoryTip) return;
    setSavingMemory(true);
    setStageError(null);
    try {
      if (await onSaveAsSharedMemory()) { feedback("success","action");setSavedMemoryTip(true); }
    } catch (caught) {
      setStageError(caught instanceof Error ? caught.message : "沉淀为共享记忆失败。");
    } finally {
      setSavingMemory(false);
    }
  }

  const controlsBusy = busy || savingStages || breakingDown;

  return (
    <AppModal
      label="提案详情弹窗"
      eyebrow={proposalLabels[kind]}
      title={title}
      closeLabel="关闭提案详情"
      className="proposal-modal proposal-detail-modal"
      expandOrigin={expandOrigin}
      onClose={onClose}
    >
      {() => (
        <div className="proposal-detail-body">
          <div className="proposal-detail-meta">
            <span>由 {creator} 提议</span>
            <span>{statusLabels[status]}</span>
            {operator && status !== "active" ? <span>由 {operator} 标记</span> : null}
            {sourceMemoryTitle ? <span className="proposal-source-chip">来自计划：{sourceMemoryTitle}</span> : null}
          </div>

          <p className="proposal-detail-note">{note}</p>

          {progress.total > 0 ? (
            <div className="proposal-progress-box" aria-label="副本阶段进度">
              <div className="proposal-progress-head">
                <span>
                  {progress.stageCount} 个阶段 · 已完成 {progress.done} / {progress.total} 步
                </span>
                <strong>{percent}%</strong>
              </div>
              <div className="proposal-progress-track" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
                <span className="proposal-progress-fill" style={{ width: `${percent}%` }} />
              </div>
            </div>
          ) : null}

          <section className="proposal-stages-section" aria-label="阶段计划与引导步骤">
            <div className="proposal-stages-head">
              <h3>阶段与引导</h3>
              {isActive ? (
                <div className="proposal-stages-toolbar">
                  <button
                    type="button"
                    className="secondary-button compact-action-btn"
                    disabled={controlsBusy || remainingStages <= 0}
                    onClick={() => void handleGenerateAiPreview()}
                  >
                    <Sparkles size={14} aria-hidden="true" />
                    {breakingDown ? "拆解中…" : "AI 拆解阶段"}
                  </button>
                  <button
                    type="button"
                    className="ghost-button compact-action-btn"
                    disabled={controlsBusy || remainingStages <= 0}
                    onClick={() => {
                      setStageError(null);
                      setNewStageOpen((open) => !open);
                    }}
                  >
                    <Plus size={14} aria-hidden="true" />
                    加阶段
                  </button>
                </div>
              ) : null}
            </div>

            {stageError ? (
              <div className="proposal-stage-error" role="alert">
                <span>{stageError}</span>
                {missingAiKey && onOpenAiSettings ? (
                  <button
                    type="button"
                    className="ghost-button compact-action-btn"
                    onClick={() => {
                      onClose();
                      onOpenAiSettings();
                    }}
                  >
                    前往 AI 设置
                  </button>
                ) : null}
              </div>
            ) : null}

            {previewStages ? (
              <div className="proposal-ai-preview" aria-label="AI 阶段拆解预览">
                <div className="proposal-ai-preview-head">
                  <div>
                    <strong>AI 阶段草稿预览</strong>
                    <small>
                      {stages.length > 0
                        ? "确认后将追加到现有阶段末尾，不会覆盖已勾选项。"
                        : "可以先删改标题与步骤，确认后再保存到副本。"}
                    </small>
                  </div>
                  <button
                    type="button"
                    className="icon-button"
                    aria-label="取消 AI 预览"
                    onClick={() => setPreviewStages(null)}
                  >
                    <X size={15} />
                  </button>
                </div>
                <div className="proposal-ai-preview-list">
                  {previewStages.map((stage) => (
                    <div className="proposal-ai-preview-stage" key={stage.key}>
                      <div className="proposal-ai-preview-stage-row">
                        <input
                          value={stage.title}
                          aria-label="预览阶段标题"
                          onChange={(event) => {
                            const value = event.target.value;
                            setPreviewStages((current) =>
                              current?.map((item) => (item.key === stage.key ? { ...item, title: value } : item)) ?? null
                            );
                          }}
                        />
                        <button
                          type="button"
                          className="icon-button"
                          aria-label="移除预览阶段"
                          onClick={e => {
                            prepareSand(e.currentTarget.parentElement?.parentElement ?? null, "sand", "danger")();
                            setPreviewStages((current) => current?.filter((item) => item.key !== stage.key) ?? null);
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                      <div className="proposal-ai-preview-steps">
                        {stage.steps.map((step) => (
                          <div className="proposal-ai-preview-step-row" key={step.key}>
                            <input
                              value={step.title}
                              aria-label="预览步骤内容"
                              onChange={(event) => {
                                const value = event.target.value;
                                setPreviewStages((current) =>
                                  current?.map((item) =>
                                    item.key !== stage.key
                                      ? item
                                      : {
                                          ...item,
                                          steps: item.steps.map((s) => (s.key === step.key ? { ...s, title: value } : s))
                                        }
                                  ) ?? null
                                );
                              }}
                            />
                            <button
                              type="button"
                              className="icon-button"
                              aria-label="移除预览步骤"
                              onClick={e => {
                                prepareSand(e.currentTarget.parentElement, "sand", "danger")();
                                setPreviewStages((current) =>
                                  current?.map((item) =>
                                    item.key !== stage.key
                                      ? item
                                      : { ...item, steps: item.steps.filter((s) => s.key !== step.key) }
                                  ) ?? null
                                )
                              }}
                            >
                              <X size={13} />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
                {tooManyStages && <p role="alert">还可加入 {remainingStages} 个阶段，请移除多余的草稿后再确认。</p>}
                <div className="proposal-ai-preview-actions">
                  <button type="button" className="ghost-button" onClick={() => setPreviewStages(null)}>
                    放弃草稿
                  </button>
                  <button
                    type="button"
                    className="primary-button"
                    disabled={savingStages || tooManyStages}
                    onClick={() => void handleConfirmPreview()}
                  >
                    <Check size={15} />
                    确认加入阶段
                  </button>
                </div>
              </div>
            ) : null}

            {newStageOpen && isActive ? (
              <div className="proposal-stage-composer" aria-label="新增阶段表单">
                <input
                  value={newStageTitle}
                  onChange={(event) => setNewStageTitle(event.target.value)}
                  placeholder="阶段名称，例如：行前小准备"
                  aria-label="新阶段名称"
                />
                <input
                  value={newStageFirstStep}
                  onChange={(event) => setNewStageFirstStep(event.target.value)}
                  placeholder="第一条引导步骤（选填）"
                  aria-label="首条步骤内容"
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      void handleCreateManualStage();
                    }
                  }}
                />
                <div className="proposal-stage-composer-actions">
                  <button type="button" className="ghost-button" onClick={() => setNewStageOpen(false)}>
                    取消
                  </button>
                  <button
                    type="button"
                    className="secondary-button"
                    disabled={!newStageTitle.trim() || controlsBusy}
                    onClick={() => void handleCreateManualStage()}
                  >
                    添加阶段
                  </button>
                </div>
              </div>
            ) : null}

            {stages.length ? (
              <div className="proposal-stage-list">
                {stages.map((stage, stageIndex) => {
                  const stageDone = stage.steps.filter((step) => step.done).length;
                  return (
                    <article className="proposal-stage-card" key={stage.id} aria-label={`阶段：${stage.title}`}>
                      <header className="proposal-stage-card-head">
                        <div>
                          <span className="proposal-stage-index">阶段 {stageIndex + 1}</span>
                          <strong>{stage.title}</strong>
                        </div>
                        <div className="proposal-stage-card-meta">
                          <small>
                            {stageDone}/{stage.steps.length}
                          </small>
                          {isActive ? (
                            <button
                              type="button"
                              className="proposal-inline-icon-btn"
                              aria-label={`删除阶段 ${stage.title}`}
                              disabled={controlsBusy}
                              onClick={e => void handleRemoveStage(stage.id, stage.title,e.currentTarget)}
                            >
                              <Trash2 size={13} aria-hidden="true" />
                            </button>
                          ) : null}
                        </div>
                      </header>
                      <ul className="proposal-step-list">
                        {stage.steps.map((step) => {
                          const doneName = step.done ? memberNameOf(step.doneBy) : null;
                          const alreadyReminded = activeReminderStepIds.has(step.id);
                          return (
                            <li className={`proposal-step-item${step.done ? " is-done" : ""}`} key={step.id}>
                              <button
                                type="button"
                                className="proposal-step-toggle"
                                role="checkbox"
                                aria-checked={step.done}
                                disabled={!isActive || controlsBusy}
                                onClick={event => void handleToggleStep(stage.id, step.id,event.currentTarget)}
                              >
                                <span className="proposal-step-box" aria-hidden="true">
                                  {step.done ? <Check size={12} /> : null}
                                </span>
                                <span className="proposal-step-copy">
                                  <span>{step.title}</span>
                                  {doneName ? <small>{doneName} 已完成</small> : null}
                                </span>
                              </button>
                              {isActive ? (
                                <div className="proposal-step-actions">
                                  {canCreateReminder && !step.done && onAddStepReminder ? (
                                    <button
                                      type="button"
                                      className={`proposal-inline-icon-btn${alreadyReminded ? " is-reminded" : ""}`}
                                      aria-label={alreadyReminded ? `已在安静提醒中：${step.title}` : `加入我的安静提醒：${step.title}`}
                                      title={alreadyReminded ? "已在安静提醒中" : "加入我的安静提醒"}
                                      disabled={alreadyReminded || remindingStepId === step.id || controlsBusy}
                                      onClick={() => void handleRemindStep(stage.title, step.id, step.title)}
                                    >
                                      <BellPlus size={14} aria-hidden="true" />
                                    </button>
                                  ) : null}
                                  <button
                                    type="button"
                                    className="proposal-inline-icon-btn"
                                    aria-label={`删除步骤：${step.title}`}
                                    disabled={controlsBusy}
                                    onClick={e => void handleRemoveStep(stage.id, step.id,e.currentTarget)}
                                  >
                                    <X size={13} aria-hidden="true" />
                                  </button>
                                </div>
                              ) : null}
                            </li>
                          );
                        })}
                      </ul>
                      {isActive && stage.steps.length < proposalStepLimits.count ? (
                        <div className="proposal-add-step-row">
                          <input
                            value={stepDraftByStage[stage.id] ?? ""}
                            onChange={(event) =>
                              setStepDraftByStage((current) => ({ ...current, [stage.id]: event.target.value }))
                            }
                            placeholder="补一条随手可做的引导步骤…"
                            aria-label={`为阶段 ${stage.title} 添加步骤`}
                            disabled={controlsBusy}
                            onKeyDown={(event) => {
                              if (event.key === "Enter") {
                                event.preventDefault();
                                void handleAddStep(stage.id);
                              }
                            }}
                          />
                          <button
                            type="button"
                            className="ghost-button compact-action-btn"
                            disabled={!(stepDraftByStage[stage.id] ?? "").trim() || controlsBusy}
                            onClick={() => void handleAddStep(stage.id)}
                          >
                            添一步
                          </button>
                        </div>
                      ) : null}
                    </article>
                  );
                })}
              </div>
            ) : (
              <p className="proposal-stage-empty">
                还没有拆分阶段。可以点上方「AI 拆解阶段」生成引导草稿，或随手记下几步。
              </p>
            )}
          </section>

          {error ? (
            <p className="v2-error" role="alert">
              {error}
            </p>
          ) : null}

          {isActive ? (
            <div className="proposal-actions proposal-detail-actions">
              <button
                className="secondary-button"
                type="button"
                disabled={controlsBusy}
                onClick={event => void onChangeStatus("completed",event.currentTarget)}
              >
                <Check size={15} />
                完成
              </button>
              <button
                className="crossout-action"
                type="button"
                disabled={controlsBusy}
                onClick={event => void onChangeStatus("abandoned",event.currentTarget)}
              >
                放弃
              </button>
            </div>
          ) : status === "completed" ? (
            <div className="proposal-archive-bar">
              <button type="button" className="danger-button" onClick={e=>onDelete(e.currentTarget)}>删除任务</button>
              {onSaveAsSharedMemory && <button
                type="button"
                className="secondary-button"
                disabled={savingMemory || savedMemoryTip}
                onClick={() => void handleArchiveMemory()}
              >
                <BookmarkPlus size={15} aria-hidden="true" />
                {savedMemoryTip ? "已沉淀到共享记忆" : savingMemory ? "保存中…" : "沉淀为共享记忆"}
              </button>}
            </div>
          ) : null}
        </div>
      )}
    </AppModal>
  );
}
