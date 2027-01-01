import { useState } from "react";
import { ChevronRight, Plus } from "lucide-react";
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
  localProposals, v2Proposals, v2Members, syncingTitle,
  showExample, onCreate, setSelectedProposalDetail
}: {
  syncingTitle?: string;
  localProposals: GameProposal[];
  v2Proposals: V2GameProposal[];
  v2Members: V2Member[];
  showExample: boolean;
  onCreate: () => void;
  setSelectedProposalDetail: (detail: MainProposalDetail) => void;
}) {
  const [proposalMode, setProposalMode] = useState("completed");
  const [proposalKindFilter, setProposalKindFilter] = useState("all");
  const [proposalHistoryOpen, setProposalHistoryOpen] = useState(false);
  const proposalCards = [
    ...localProposals.map((proposal) => ({
      id: proposal.id,
      createdAt: proposal.createdAt,
      kind: proposal.kind,
      status: proposal.status,
      card: (variant: "card" | "history") => <ProposalCard
        key={proposal.id} proposal={proposal}
        variant={variant}
        onOpen={() => { setProposalHistoryOpen(false); setSelectedProposalDetail({ source: "local", proposal }); }}
      />
    })),
    ...v2Proposals.map((proposal) => ({
      id: proposal.id,
      createdAt: proposal.createdAt,
      kind: proposal.kind,
      status: proposal.status,
      card: (variant: "card" | "history") => <V2MainProposalCard
        key={proposal.id} proposal={proposal} members={v2Members}
        variant={variant}
        onOpen={() => { setProposalHistoryOpen(false); setSelectedProposalDetail({ source: "v2", proposal }); }}
      />
    }))
  ];
  const activeProposalCards = proposalCards.filter(({ status }) => status === "active")
    .sort((a, b) => (b.createdAt ? Date.parse(b.createdAt) : 0) - (a.createdAt ? Date.parse(a.createdAt) : 0));
  const completedProposalCards = proposalCards.filter(({ status }) => status === "completed");

  const proposalList = proposalCards.filter(item => item.status === proposalMode &&
    (proposalKindFilter === "all" || proposalKindFilter === item.kind));
  return (
    <section className="proposal-section ideas-proposal-panel expanded" aria-label="游戏化提案">
      <div className="section-heading section-heading-between">
        <h2 className="section-title">主线 / 支线 / DLC</h2>
          <button
            className="secondary-button compact-action-btn"
            type="button"
            onClick={onCreate}
          >
            <Plus size={15} />
            发布任务
          </button>
      </div>
      <div className="task-scroll">
          {syncingTitle && <article className="proposal-card" role="status"><small>同步中</small><h3>{syncingTitle}</h3></article>}
          {showExample && !syncingTitle ? <OnboardingExample kind="proposal" /> : (
            <div key={activeProposalCards[0]?.id} className="proposal-strip pending-proposals">
              {activeProposalCards.length ? activeProposalCards.slice(0, 5).map(({ card }) => card("card")) : syncingTitle ? null : (
                <ProposalEmptyCard
                  title="还没有新的冒险纸条"
                  description="可以先放一个很小的想法：想去的地方、想讲的故事，或者以后再补完的番外。"
                />
              )}
            </div>
          )}
          {activeProposalCards.length > 5 && <button type="button" className="ghost-button collection-more"
            onClick={() => { setProposalMode("active"); setProposalKindFilter("all"); setProposalHistoryOpen(true); }}>
            全部进行中的任务 {activeProposalCards.length} ›
          </button>}
          {completedProposalCards.length ? (
            <button
              type="button"
              className="settings-entry-row proposal-history-entry"
              onClick={() => { setProposalMode("completed"); setProposalKindFilter("all"); setProposalHistoryOpen(true); }}
            >
              <span className="settings-entry-copy">
                <strong>已完成任务</strong>
                <small>共 {completedProposalCards.length} 条已完成的记录，点击回看</small>
              </span>
              <ChevronRight size={17} aria-hidden="true" />
            </button>
          ) : null}
      </div>
          {proposalHistoryOpen ? (
            <AppModal
              label="任务档案"
              title="任务档案"
              className="task-archive"
              onClose={() => setProposalHistoryOpen(false)}
            >

                <div className="proposal-history-modal-body">
                  <FilterRow label="提案状态" options={{ active: "进行中", completed: "已完成" }} value={proposalMode} change={setProposalMode} />
                  <FilterRow label="提案类型" options={{ all: "全部", ...proposalLabels }} value={proposalKindFilter} change={setProposalKindFilter} />
                  <div className="proposal-history-list">
                    <Collection items={proposalList} scope={proposalMode + proposalKindFilter}>{({card}) => card("history")}</Collection>
                    {!proposalList.length && <p>暂无匹配的任务</p>}
                  </div>
                </div>
            </AppModal>
          ) : null}
    </section>
  );
}
