import { PlanCandidate,type AcceptPlan } from "./PlanCandidate";
import { type ProposalKind, type TodayInspiration } from "../../domain";
import { type InspirationGenerationOptions } from "../../../shared/partnerSpaceContracts";
import { Check, ChevronDown, ChevronUp, ClipboardList, Compass, X } from "lucide-react";
import {
  InspirationSourceDetails,
  TodayInspirationControls,
} from "../../components/TodayInspirationControls";
import { filterVisibleTags, proposalLabels, type V3ServerInspirationNotice } from "../shared/presentation";
import {
  type V2MemoryVisibility,
  type V2ProposalKind,
  type V3TodayInspiration,
} from "../../services/partnerSpaceClient";
import {
  createV3ServerInspirationDraft,
  type V3ServerInspirationDraft,
} from "../../services/v3JourneyFlow";
import { useState } from "react";
import { AppModal } from "../../components/AppModal";
import { SheetCategoryPicker } from "../../components/SheetCategoryPicker";

export function TodayInspirationPanel({
  inspirations,
  providerStatus,
  collapsed,
  onToggleCollapsed,
  onGenerate,
  onAccept,
  onDismiss,
  onSaveAsMemory
}: {
  inspirations: TodayInspiration[];
  providerStatus: string;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  onGenerate: (options: InspirationGenerationOptions) => Promise<void>;
  onAccept: (inspiration: TodayInspiration) => void;
  onDismiss: (inspirationId: string,element:HTMLElement) => void;
  onSaveAsMemory: (inspiration: TodayInspiration) => void;
}) {
  return (
    <section
      className={`ideas-inspiration-panel today-inspiration-panel ${collapsed ? "collapsed" : "expanded"}`}
      aria-label="今日灵感候选列表"
    >
      <div className="section-heading section-heading-between sticky-section-heading">
        <button
          className="fold-heading-button"
          type="button"
          aria-expanded={!collapsed}
          onClick={onToggleCollapsed}
        >
          <Compass size={18} />
          <h2>今日灵感</h2>
          {collapsed ? <ChevronDown size={17} /> : <ChevronUp size={17} />}
        </button>
        {collapsed && inspirations.length > 0 ? (
          <span className="ideas-fold-count">{inspirations.length} 条候选</span>
        ) : null}
      </div>
      {!collapsed ? (
        <>
          <TodayInspirationControls scope="local" hasCandidates={inspirations.length > 0} onGenerate={onGenerate} />
          {providerStatus ? <div className="today-inspiration-status" role="status" aria-label="今日灵感生成状态">{providerStatus}</div> : null}
          <div className="today-inspiration-list">
            {inspirations.length ? (
              inspirations.map((inspiration) => (
                <article className="today-inspiration-card" key={inspiration.id}>
                  <div className="proposal-topline">
                    <span className="proposal-kind-pill" data-kind={inspiration.kindHint}>{proposalLabels[inspiration.kindHint]}倾向</span>
                    <small>候选</small>
                  </div>
                  <strong>{inspiration.title}</strong>
                  <p>{inspiration.content}</p>
                  <InspirationSourceDetails inspiration={inspiration} scope="local" />
                  <small className="today-inspiration-reason">出现原因：{inspiration.reason}</small>
                  <div className="tag-row">
                    {filterVisibleTags(inspiration.tags).map((tag) => (
                      <span key={tag}>{tag}</span>
                    ))}
                  </div>
                  <div className="today-inspiration-actions">
                    <button className="inspiration-accept-btn" type="button" onClick={() => onAccept(inspiration)}>
                      <Check size={14} />
                      接下
                    </button>
                    <button className="inspiration-dismiss-btn" type="button" onClick={event => onDismiss(inspiration.id,event.currentTarget)}>
                      <X size={14} />
                      划掉
                    </button>
                    <button className="inspiration-memory-btn" type="button" onClick={() => onSaveAsMemory(inspiration)}>
                      <ClipboardList size={14} />
                      存入记忆
                    </button>
                  </div>
                </article>
              ))
            ) : (
              <div className="today-inspiration-empty">
                <Compass size={17} />
                <span>找一个适合你们的周末点子。</span>
              </div>
            )}
          </div>
        </>
      ) : null}
    </section>
  );
}

export function ServerInspirationPreview({
  inspirations,
  scope,
  isBusy,
  notice,
  collapsed,
  onToggleCollapsed,
  onGenerate,
  onTakePlan,
  onRevokeLocation,
  onAccept,
  onDismiss,
  onSaveAsMemory
}: {
  inspirations: V3TodayInspiration[];
  scope: string;
  isBusy: boolean;
  notice: V3ServerInspirationNotice;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  onGenerate: (options: InspirationGenerationOptions) => Promise<void>;
  onTakePlan:AcceptPlan;
  onRevokeLocation: () => Promise<unknown>;
  onAccept: (inspiration: V3TodayInspiration, draft: V3ServerInspirationDraft) => void;
  onDismiss: (inspirationId: string,element:HTMLElement) => void;
  onSaveAsMemory: (inspiration: V3TodayInspiration, draft: V3ServerInspirationDraft) => void;
}) {
  const [drafts, setDrafts] = useState<Record<string, V3ServerInspirationDraft>>({});
  const [activeDialog, setActiveDialog] = useState<{ mode: "proposal" | "memory"; inspirationId: string } | null>(null);
  function getDraft(inspiration: V3TodayInspiration) {
    return drafts[inspiration.id] ?? createV3ServerInspirationDraft(inspiration);
  }

  function updateDraft(inspiration: V3TodayInspiration, updater: (draft: V3ServerInspirationDraft) => V3ServerInspirationDraft) {
    setDrafts((current) => ({
      ...current,
      [inspiration.id]: updater(current[inspiration.id] ?? createV3ServerInspirationDraft(inspiration))
    }));
  }

  const dialogInspiration = activeDialog
    ? inspirations.find((item) => item.id === activeDialog.inspirationId) ?? null
    : null;
  const dialogDraft = dialogInspiration ? getDraft(dialogInspiration) : null;

  return (
    <section
      className={`ideas-inspiration-panel server-inspiration-preview ${collapsed ? "collapsed" : "expanded"}`}
      aria-label="今日灵感候选列表"
    >
      <div className="section-heading section-heading-between sticky-section-heading">
        <button
          className="fold-heading-button"
          type="button"
          aria-expanded={!collapsed}
          onClick={onToggleCollapsed}
        >
          <Compass size={18} />
          <h2>今日灵感</h2>
          {collapsed ? <ChevronDown size={17} /> : <ChevronUp size={17} />}
        </button>
        {collapsed && inspirations.length > 0 ? (
          <span className="ideas-fold-count">{inspirations.length} 条候选</span>
        ) : null}
      </div>
      {!collapsed ? (
        <>
          <TodayInspirationControls
            key={scope} scope={scope} hasCandidates={inspirations.length > 0} isBusy={isBusy}
            onGenerate={onGenerate} onRevokeLocation={onRevokeLocation}
          />
          {notice.state === "fallback" || notice.state === "error" ? (
            <div className="today-inspiration-status" role="status" aria-label="今日灵感生成状态">
              <span>{notice.message}</span>
              {notice.detail ? <small>{notice.detail}</small> : null}
            </div>
          ) : null}
          <div className="server-inspiration-preview-list">
            {inspirations.map((inspiration) => inspiration.plan?
              <PlanCandidate item={inspiration} key={inspiration.id} onTake={onTakePlan} busy={isBusy} onDismiss={element=>onDismiss(inspiration.id,element)}/> : (
              <article key={inspiration.id}>
                <span className="proposal-kind-pill" data-kind={inspiration.kindHint}>
                  {proposalLabels[inspiration.kindHint as ProposalKind]}倾向
                </span>
                <strong>{inspiration.title}</strong>
                <p>{inspiration.content}</p>
                <small>出现原因：{inspiration.reason}</small>
                <InspirationSourceDetails inspiration={inspiration} scope={scope} />

                <div className="v2-suggestion-actions">
                  <button
                    className="inspiration-accept-btn"
                    type="button"
                    onClick={() => setActiveDialog({ mode: "proposal", inspirationId: inspiration.id })}
                    disabled={isBusy}
                  >
                    接下
                  </button>
                  <button
                    className="inspiration-dismiss-btn"
                    type="button"
                    onClick={event => onDismiss(inspiration.id,event.currentTarget)}
                    disabled={isBusy}
                  >
                    划掉
                  </button>
                  <button
                    className="inspiration-memory-btn"
                    type="button"
                    onClick={() => setActiveDialog({ mode: "memory", inspirationId: inspiration.id })}
                    disabled={isBusy}
                  >
                    存入记忆
                  </button>
                </div>
              </article>
            ))}
          </div>
        </>
      ) : null}

      {activeDialog?.mode === "proposal" && dialogInspiration && dialogDraft ? (
        <AppModal
          label={`今日灵感确认：${dialogInspiration.title}`}
          eyebrow="接下今日灵感"
          title="确认后转为正式提案"
          className="proposal-modal"
          onClose={() => setActiveDialog(null)}
        >
          {(close) => (
            <div className="proposal-form modal-proposal-form">
              <div className="kind-selector" role="group" aria-label="今日灵感提案分类">
                {(["main", "side", "dlc"] as V2ProposalKind[]).map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    className={dialogDraft.proposalKind === kind ? "active" : ""}
                    onClick={() => updateDraft(dialogInspiration, (current) => ({ ...current, proposalKind: kind }))}
                    disabled={isBusy}
                  >
                    {proposalLabels[kind as ProposalKind]}
                  </button>
                ))}
              </div>
              <input
                value={dialogDraft.proposalTitle}
                onChange={(event) => {
                  const value = event.currentTarget.value;
                  updateDraft(dialogInspiration, (current) => ({ ...current, proposalTitle: value }));
                }}
                aria-label="今日灵感提案标题"
                disabled={isBusy}
              />
              <textarea
                value={dialogDraft.proposalNote}
                onChange={(event) => {
                  const value = event.currentTarget.value;
                  updateDraft(dialogInspiration, (current) => ({ ...current, proposalNote: value }));
                }}
                aria-label="今日灵感提案说明"
                disabled={isBusy}
              />
              <footer className="modal-footer">
                <button type="button" className="ghost-button" onClick={close}>取消</button>
                <button
                  type="button"
                  className="primary-button"
                  disabled={isBusy || !dialogDraft.proposalTitle.trim() || !dialogDraft.proposalNote.trim()}
                  onClick={() => {
                    onAccept(dialogInspiration, dialogDraft);
                    setActiveDialog(null);
                  }}
                >
                  确认接下
                </button>
              </footer>
            </div>
          )}
        </AppModal>
      ) : null}

      {activeDialog?.mode === "memory" && dialogInspiration && dialogDraft ? (
        <AppModal
          label={`今日灵感记忆确认：${dialogInspiration.title}`}
          eyebrow="今日灵感"
          title="存入记忆卡片"
          className="memory-modal"
          onClose={() => setActiveDialog(null)}
        >
          {(close) => (
            <div className="proposal-form modal-proposal-form">
              <input
                value={dialogDraft.memoryTitle}
                onChange={(event) => {
                  const value = event.currentTarget.value;
                  updateDraft(dialogInspiration, (current) => ({ ...current, memoryTitle: value }));
                }}
                aria-label="今日灵感记忆标题"
                disabled={isBusy}
              />
              <textarea
                value={dialogDraft.memoryContent}
                onChange={(event) => {
                  const value = event.currentTarget.value;
                  updateDraft(dialogInspiration, (current) => ({ ...current, memoryContent: value }));
                }}
                aria-label="今日灵感记忆内容"
                disabled={isBusy}
              />
              <div className="kind-selector compact-kind-selector" aria-label="今日灵感记忆可见性">
                {(["private", "shared"] as V2MemoryVisibility[]).map((visibility) => (
                  <button
                    className={dialogDraft.memoryVisibility === visibility ? "active" : ""}
                    key={visibility}
                    type="button"
                    onClick={() => updateDraft(dialogInspiration, (current) => ({ ...current, memoryVisibility: visibility }))}
                    disabled={isBusy}
                  >
                    {visibility === "private" ? "私密" : "共享"}
                  </button>
                ))}
              </div>
              <SheetCategoryPicker
                label="今日灵感记忆归类"
                value={dialogDraft.memorySheetId}
                onChange={(value) => updateDraft(dialogInspiration, (current) => ({ ...current, memorySheetId: value }))}
                disabled={isBusy}
              />
              <footer className="modal-footer">
                <button type="button" className="ghost-button" onClick={close}>取消</button>
                <button
                  type="button"
                  className="primary-button"
                  disabled={isBusy || !dialogDraft.memoryTitle.trim() || !dialogDraft.memoryContent.trim()}
                  onClick={() => {
                    onSaveAsMemory(dialogInspiration, dialogDraft);
                    setActiveDialog(null);
                  }}
                >
                  确认存入
                </button>
              </footer>
            </div>
          )}
        </AppModal>
      ) : null}
    </section>
  );
}
