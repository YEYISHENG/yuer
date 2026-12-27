import { type V2GameProposal, type V2Member } from "../../services/partnerSpaceClient";
import { actorLabels, proposalLabels, statusLabels } from "../shared/presentation";
import { type GameProposal, type ProposalKind } from "../../domain";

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

export function V2MainProposalCard({
  proposal,
  members,
  isRemoving,
  onOpen
}: {
  proposal: V2GameProposal;
  members: V2Member[];
  isRemoving: boolean;
  onOpen: () => void;
}) {
  const creatorName = members.find((member) => member.id === proposal.createdBy)?.displayName ?? "成员";
  return (
    <article
      className={`proposal-card v2-main-proposal-card ${proposal.status} ${isRemoving ? "removing" : ""}`}
      aria-label={`V2 首页提案：${proposal.title}`}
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
          <span>{proposalLabels[proposal.kind as ProposalKind]}</span>
          <div className="proposal-badges">
            <small>由 {creatorName} 提议</small>
            <small>{statusLabels[proposal.status]}</small>
          </div>
        </div>
        <h3>{proposal.title}</h3>
      </div>
    </article>
  );
}

export function ProposalCard({
  proposal,
  isRemoving,
  onOpen
}: {
  proposal: GameProposal;
  isRemoving: boolean;
  onOpen: () => void;
}) {

  return (
    <article
      className={`proposal-card ${proposal.status} ${isRemoving ? "removing" : ""}`}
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
          <span>{proposalLabels[proposal.kind]}</span>
          <div className="proposal-badges">
            {proposal.createdBy ? <small>由 {actorLabels[proposal.createdBy]} 提议</small> : null}
            <small>{statusLabels[proposal.status]}</small>
          </div>
        </div>
        <h3>{proposal.title}</h3>
      </div>
    </article>
  );
}
