import { ChevronRight } from "lucide-react";
import { type V2GameProposal, type V2Member } from "../../services/partnerSpaceClient";
import { actorLabels, proposalLabels, statusLabels } from "../shared/presentation";
import { type GameProposal, type ProposalKind } from "../../domain";
import { proposalProgress } from "./proposalStages";

function ProposalProgressBar({ stages }: { stages?: GameProposal["stages"] }) {
  const { done, total, stageCount } = proposalProgress({ stages });
  if (!total) return null;
  const next = stages?.flatMap(stage => stage.steps).find(step => !step.done);
  const percent = Math.round((done / total) * 100);
  return (
    <>
    {next && <p className="task-next">下一步 · {next.title}</p>}
    <div className="proposal-card-progress" aria-label={`进度 ${done}/${total}`}>
      <div className="proposal-card-progress-track">
        <span style={{ width: `${percent}%` }} />
      </div>
      <small>{stageCount} 阶段 · {done}/{total}</small>
    </div>
    </>
  );
}

export function ProposalEmptyCard({
  title,
  description
}: {
  title: string;
  description: string;
}) {
  return (
    <article className="proposal-card proposal-empty-card" aria-label="提案空状态">
      <div className="proposal-card-content">
        <div className="proposal-topline">
          <span>空白委托栏</span>
          <small>随时可写</small>
        </div>
        <h3>{title}</h3>
        <p>{description}</p>
        <small className="proposal-actor">完成后可以回来翻看这段经历。</small>
      </div>
    </article>
  );
}

export function ProposalHistoryItem({
  kind,
  title,
  creatorLabel,
  statusLabel,
  ariaLabel,
  onOpen
}: {
  kind: ProposalKind;
  title: string;
  creatorLabel?: string;
  statusLabel: string;
  ariaLabel?: string;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      className="proposal-history-item"
      aria-label={ariaLabel}
      onClick={onOpen}
    >
      <div className="proposal-history-main">
        <div className="proposal-history-meta">
          <span className="proposal-kind-pill" data-kind={kind}>{proposalLabels[kind]}</span>
          <small>{creatorLabel ? `由 ${creatorLabel} 提议 · ${statusLabel}` : statusLabel}</small>
        </div>
        <h3>{title}</h3>
      </div>
      <ChevronRight size={16} aria-hidden="true" />
    </button>
  );
}

export function V2MainProposalCard({
  proposal,
  members,
  variant = "card",
  onOpen
}: {
  proposal: V2GameProposal;
  members: V2Member[];
  variant?: "card" | "history";
  onOpen: () => void;
}) {
  const creatorName = members.find((member) => member.id === proposal.createdBy)?.displayName ?? "成员";
  if (variant === "history") {
    return (
      <ProposalHistoryItem
        kind={proposal.kind as ProposalKind}
        title={proposal.title}
        creatorLabel={creatorName}
        statusLabel={statusLabels[proposal.status]}
        ariaLabel={`提案：${proposal.title}`}
        onOpen={onOpen}
      />
    );
  }
  return (
    <article
      className={`proposal-card v2-main-proposal-card ${proposal.status}`}
      aria-label={`提案：${proposal.title}`}
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onOpen();
        }
      }}
    >
      <div className="proposal-card-content">
        <div className="proposal-topline">
          <span className="proposal-kind-pill" data-kind={proposal.kind}>{proposalLabels[proposal.kind as ProposalKind]}</span>
          <div className="proposal-badges">
            <small>由 {creatorName} 提议</small>
            <small>{statusLabels[proposal.status]}</small>
          </div>
        </div>
        <h3>{proposal.title}</h3>
        <ProposalProgressBar stages={proposal.stages} />
      </div>
    </article>
  );
}

export function ProposalCard({
  proposal,
  variant = "card",
  onOpen
}: {
  proposal: GameProposal;
  variant?: "card" | "history";
  onOpen: () => void;
}) {
  if (variant === "history") {
    return (
      <ProposalHistoryItem
        kind={proposal.kind}
        title={proposal.title}
        creatorLabel={proposal.createdBy ? actorLabels[proposal.createdBy] : undefined}
        statusLabel={statusLabels[proposal.status]}
        onOpen={onOpen}
      />
    );
  }

  return (
    <article
      className={`proposal-card ${proposal.status}`}
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onOpen();
        }
      }}
    >
      <div className="proposal-card-content">
        <div className="proposal-topline">
          <span className="proposal-kind-pill" data-kind={proposal.kind}>{proposalLabels[proposal.kind]}</span>
          <div className="proposal-badges">
            {proposal.createdBy ? <small>由 {actorLabels[proposal.createdBy]} 提议</small> : null}
            <small>{statusLabels[proposal.status]}</small>
          </div>
        </div>
        <h3>{proposal.title}</h3>
        <ProposalProgressBar stages={proposal.stages} />
      </div>
    </article>
  );
}
