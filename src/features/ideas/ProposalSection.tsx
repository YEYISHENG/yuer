import { useState } from "react";
import { ChevronDown, ChevronUp, ChevronRight, Plus, Swords } from "lucide-react";
import { Collection, FilterRow } from "../../ui/Collection";
import { OnboardingExample } from "../../components/OnboardingExample";
import { AppModal } from "../../components/AppModal";
import { ProposalCard, ProposalEmptyCard, V2MainProposalCard } from "./ProposalCards";
import { proposalLabels } from "../shared/presentation";
import type { GameProposal } from "../../domain";
import type { V2GameProposal, V2Member } from "../../services/partnerSpaceClient";

export type MainProposalDetail =
  | { source: "local"; proposal: GameProposal }
  | { source: "v2"; proposal: V2GameProposal };

export function ProposalSection({
  localProposals, v2Proposals, v2Members, removingProposalIds, removingV2ProposalIds,
  showExample, ideasProposalCollapsed, onToggle, onCreate, setSelectedProposalDetail
}: {
  localProposals: GameProposal[];
  v2Proposals: V2GameProposal[];
  v2Members: V2Member[];
  removingProposalIds: ReadonlySet<string>;
  removingV2ProposalIds: ReadonlySet<string>;
  showExample: boolean;
  ideasProposalCollapsed: boolean;
  onToggle: () => void;
  onCreate: () => void;
  setSelectedProposalDetail: (detail: MainProposalDetail) => void;
}) {
  const [proposalMode, setProposalMode] = useState("completed");
  const [proposalKindFilter, setProposalKindFilter] = useState("all");
  const [proposalHistoryOpen, setProposalHistoryOpen] = useState(false);
  const proposalCards = [
    ...localProposals.map((proposal) => ({
      kind: proposal.kind,
      status: proposal.status,
      isRemoving: removingProposalIds.has(proposal.id),
      card: (variant: "card" | "history") => <ProposalCard
        key={proposal.id} proposal={proposal} isRemoving={removingProposalIds.has(proposal.id)}
        variant={variant}
        onOpen={() => { setProposalHistoryOpen(false); setSelectedProposalDetail({ source: "local", proposal }); }}
      />
    })),
    ...v2Proposals.map((proposal) => ({
      kind: proposal.kind,
      status: proposal.status,
      isRemoving: removingV2ProposalIds.has(proposal.id),
      card: (variant: "card" | "history") => <V2MainProposalCard
        key={proposal.id} proposal={proposal} members={v2Members} isRemoving={removingV2ProposalIds.has(proposal.id)}
        variant={variant}
        onOpen={() => { setProposalHistoryOpen(false); setSelectedProposalDetail({ source: "v2", proposal }); }}
      />
    }))
  ];
  const activeProposalCards = proposalCards.filter(({ status, isRemoving }) => status === "active" || isRemoving);
  const completedProposalCards = proposalCards.filter(({ status }) => status === "completed");

  const proposalList = proposalCards.filter(item => item.status === proposalMode &&
    (proposalKindFilter === "all" || proposalKindFilter === item.kind));
  return (
    <section className={`proposal-section ideas-proposal-panel ${ideasProposalCollapsed ? "collapsed" : "expanded"}`} aria-label="游戏化提案">
      <div className="section-heading section-heading-between sticky-section-heading">
        <button
          className="fold-heading-button"
          type="button"
          aria-expanded={!ideasProposalCollapsed}
          onClick={onToggle}
        >
          <Swords size={18} />
          <h2>主线 / 支线 / DLC</h2>
          {ideasProposalCollapsed ? <ChevronDown size={17} /> : <ChevronUp size={17} />}
        </button>
        {!ideasProposalCollapsed ? (
          <button
            className="secondary-button compact-action-btn"
            type="button"
            onClick={onCreate}
          >
            <Plus size={15} />
            创建提案
          </button>
        ) : null}
      </div>

      {!ideasProposalCollapsed ? (
        <>
          {showExample ? <OnboardingExample kind="proposal" /> : (
            <div className="proposal-strip pending-proposals">
              {activeProposalCards.length ? activeProposalCards.slice(0, 5).map(({ card }) => card("card")) : (
                <ProposalEmptyCard
                  title="还没有新的冒险纸条"
                  description="可以先放一个很小的想法：想去的地方、想讲的故事，或者以后再补完的番外。"
                />
              )}
            </div>
          )}
          {activeProposalCards.length > 5 && <button type="button" className="ghost-button collection-more"
            onClick={() => { setProposalMode("active"); setProposalKindFilter("all"); setProposalHistoryOpen(true); }}>
            全部进行中提案 {activeProposalCards.length} ›
          </button>}
          {completedProposalCards.length ? (
            <button
              type="button"
              className="settings-entry-row proposal-history-entry"
              onClick={() => { setProposalMode("completed"); setProposalKindFilter("all"); setProposalHistoryOpen(true); }}
            >
              <span className="settings-entry-copy">
                <strong>已完成提案</strong>
                <small>共 {completedProposalCards.length} 条已完成的记录，点击回看</small>
              </span>
              <ChevronRight size={17} aria-hidden="true" />
            </button>
          ) : null}
          {proposalHistoryOpen ? (
            <AppModal
              label={proposalMode === "completed" ? "已完成提案弹窗" : "进行中提案弹窗"}
              eyebrow="主线 / 支线 / DLC"
              title={proposalMode === "completed" ? "已完成提案" : "进行中提案"}
              className="proposal-modal"
              onClose={() => setProposalHistoryOpen(false)}
            >
              {(close) => (
                <div className="proposal-history-modal-body">
                  <FilterRow label="提案状态" options={{ active: "进行中", completed: "已完成" }} value={proposalMode} change={setProposalMode} />
                  <FilterRow label="提案类型" options={{ all: "全部", ...proposalLabels }} value={proposalKindFilter} change={setProposalKindFilter} />
                  <div className="proposal-history-list">
                    <Collection items={proposalList} scope={proposalMode + proposalKindFilter}>{({card}) => card("history")}</Collection>
                    {!proposalList.length && <p>没有匹配的提案</p>}
                  </div>
                  <footer className="modal-footer">
                    <button type="button" className="ghost-button" onClick={close}>返回</button>
                  </footer>
                </div>
              )}
            </AppModal>
          ) : null}
        </>
      ) : null}
    </section>
  );
}
