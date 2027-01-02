import { InspirationDeck } from "./InspirationDeck";
import { FilterRow } from "../../ui/Collection";
import { PlanCandidate,type AcceptPlan } from "./PlanCandidate";
import { type ProposalKind, type TodayInspiration } from "../../domain";
import { v2SheetIdValues, type InspirationGenerationOptions } from "../../../shared/partnerSpaceContracts";
import { Check, ClipboardList, Compass, X } from "lucide-react";
import {
  InspirationSourceDetails,
  TodayInspirationControls,
} from "../../components/TodayInspirationControls";
import { filterVisibleTags, proposalLabels, type V3ServerInspirationNotice } from "../shared/presentation";
import {
  type V3TodayInspiration,
} from "../../services/partnerSpaceClient";
import {
  buildAcceptV3TodayInspirationOptions, createV3ServerInspirationDraft,
  type V3ServerInspirationDraft,
} from "../../services/v3JourneyFlow";
import { useState } from "react";
import { AppModal } from "../../components/AppModal";
import { OptionPicker } from "../../components/OptionPicker";
import { sheetLabels } from "../../components/SheetCategoryPicker";

export function TodayInspirationPanel({
  inspirations,
  providerStatus,
  onGenerate,
  onAccept,
  onDismiss,
  onSaveAsMemory
}: {
  inspirations: TodayInspiration[];
  providerStatus: string;
  onGenerate: (options: InspirationGenerationOptions) => Promise<void>;
  onAccept: (inspiration: TodayInspiration, direct?: boolean) => void;
  onDismiss: (inspirationId: string,element:HTMLElement) => void;
  onSaveAsMemory: (inspiration: TodayInspiration) => void;
}) {
  return (
    <section
      className={`ideas-inspiration-panel today-inspiration-panel expanded`}
      aria-label="今日灵感候选列表"
    >
      <h2 className="section-title">今日灵感</h2>
          <TodayInspirationControls scope="local" hasCandidates={inspirations.length > 0} onGenerate={onGenerate} />
          {providerStatus ? <div className="today-inspiration-status" role="status" aria-label="今日灵感生成状态">{providerStatus}</div> : null}
          <div className="today-inspiration-list">
            {inspirations.length ? (
              <InspirationDeck items={inspirations} take={i=>onAccept(inspirations[i],true)}>{inspirations.map((inspiration) => (
                <article data-inspiration={inspiration.id} className="today-inspiration-card" key={inspiration.id}>
                  <div className="proposal-topline deck-duplicate-title">
                    <span className="proposal-kind-pill" data-kind={inspiration.kindHint}>{proposalLabels[inspiration.kindHint]}倾向</span>
                    <small>候选</small>
                  </div>
                  <strong className="deck-duplicate-title">{inspiration.title}</strong>
                  <p>{inspiration.content}</p>
                  <InspirationSourceDetails inspiration={inspiration} scope="local" />
                  <details><summary>灵感缘由</summary><small className="today-inspiration-reason">出现原因：{inspiration.reason}</small>
                  <div className="tag-row">
                    {filterVisibleTags(inspiration.tags).map((tag) => (
                      <span key={tag}>{tag}</span>
                    ))}
                  </div></details>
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
              ))}</InspirationDeck>
            ) : (
              <div className="today-inspiration-empty">
                <Compass size={17} />
                <span>找一个适合你们的周末点子。</span>
              </div>
            )}
          </div>
    </section>
  );
}

export function ServerInspirationPreview({
  inspirations,
  scope,
  isBusy,
  notice,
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
  onGenerate: (options: InspirationGenerationOptions) => Promise<void>;
  onTakePlan:AcceptPlan;
  onRevokeLocation: () => Promise<unknown>;
  onAccept: (inspiration: V3TodayInspiration, draft: V3ServerInspirationDraft) => void;
  onDismiss: (inspirationId: string,element:HTMLElement) => void;
  onSaveAsMemory: (inspiration: V3TodayInspiration, draft: V3ServerInspirationDraft) => void;
}) {
  const [drafts, setDrafts] = useState<Record<string, V3ServerInspirationDraft>>({});
  const [activeDialog, setActiveDialog] = useState<{ mode: "proposal" | "memory" | "plan"; inspirationId: string } | null>(null);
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
      className={`ideas-inspiration-panel server-inspiration-preview expanded`}
      aria-label="今日灵感候选列表"
    >
      <h2 className="section-title">今日灵感</h2>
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
            <InspirationDeck items={inspirations} take={i=>{
              if (isBusy) return;
              const item = inspirations[i];
              const draft = getDraft(item);
              if (item.plan) setActiveDialog({mode:"plan", inspirationId:item.id});
              else if (item.personal || buildAcceptV3TodayInspirationOptions(item,draft).footprintPlan)
                setActiveDialog({mode:"proposal", inspirationId:item.id});
              else onAccept(item,draft);
            }}>{inspirations.map((inspiration) => inspiration.plan?
              <PlanCandidate open={activeDialog?.mode === "plan" && activeDialog.inspirationId === inspiration.id}
                setOpen={open=>setActiveDialog(open ? {mode:"plan",inspirationId:inspiration.id} : null)}
                item={inspiration} key={inspiration.id} onTake={onTakePlan} busy={isBusy} onDismiss={element=>onDismiss(inspiration.id,element)}/> : (
              <article key={inspiration.id} data-inspiration={inspiration.id}>
                <span className="proposal-kind-pill deck-duplicate-title" data-kind={inspiration.kindHint}>
                  {proposalLabels[inspiration.kindHint as ProposalKind]}倾向
                </span>
                <strong className="deck-duplicate-title">{inspiration.title}</strong>
                <p>{inspiration.content}</p>
                <details><summary>灵感缘由</summary><small>{inspiration.reason}</small></details>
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
            ))}</InspirationDeck>
          </div>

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
              <FilterRow label="今日灵感提案分类" value={dialogDraft.proposalKind} options={proposalLabels} disabled={isBusy}
                change={proposalKind => updateDraft(dialogInspiration, current => ({...current, proposalKind}))} />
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
          title="存入记忆"
          followKeyboard
          className="inspiration-memory"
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
              <FilterRow label="今日灵感记忆可见性" value={dialogDraft.memoryVisibility} options={{private:"私密", shared:"共享"}} disabled={isBusy}
                change={memoryVisibility => updateDraft(dialogInspiration, current => ({...current, memoryVisibility}))} />
              <div className="memory-classification">
                <span>归入分类</span>
                <OptionPicker
                title="选择记忆分类"
                ariaLabel="今日灵感记忆归类"
                options={[{ value: "" as const, label: "暂不归类" },
                  ...v2SheetIdValues.map(value => ({value, label: sheetLabels[value]}))]}
                value={dialogDraft.memorySheetId}
                onChange={(value) => updateDraft(dialogInspiration, (current) => ({ ...current, memorySheetId: value }))}
                disabled={isBusy}
              />
              </div>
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
