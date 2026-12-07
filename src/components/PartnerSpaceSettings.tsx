import { Link, RotateCcw, UserPlus, Users, X } from "lucide-react";
import type { V2Invitation, V2Member, V2PartnerSpace } from "../../shared/partnerSpaceContracts";

export type PartnerSpaceStatus = "idle" | "creating" | "inviting" | "accepting" | "refreshing" | "recovering";

export function PartnerSpaceSettings({
  space,
  currentMember,
  invitation,
  creatorName,
  spaceName,
  inviteCode,
  recoveryToken,
  localSessionToken,
  status,
  error,
  onCreatorNameChange,
  onSpaceNameChange,
  onInviteCodeChange,
  onRecoveryTokenChange,
  onCreateSpace,
  onCreateInvitation,
  onAcceptInvitation,
  onRecoverLocalSession,
  onRefreshSpace,
  onLeaveLocalSession
}: {
  space: V2PartnerSpace | null;
  currentMember: V2Member | null;
  invitation: V2Invitation | null;
  creatorName: string;
  spaceName: string;
  inviteCode: string;
  recoveryToken: string;
  localSessionToken?: string;
  status: PartnerSpaceStatus;
  error: string | null;
  onCreatorNameChange: (name: string) => void;
  onSpaceNameChange: (name: string) => void;
  onInviteCodeChange: (code: string) => void;
  onRecoveryTokenChange: (token: string) => void;
  onCreateSpace: () => void;
  onCreateInvitation: () => void;
  onAcceptInvitation: () => void;
  onRecoverLocalSession: () => void;
  onRefreshSpace: () => void;
  onLeaveLocalSession: () => void;
}) {
  const isBusy = status !== "idle";

  return (
    <section className="v2-space-panel" aria-label="V2 真实双人入口">
      <div className="v2-space-head">
        <div>
          <h2>伴侣空间</h2>
        </div>
        <Users size={20} />
      </div>

      {!space || !currentMember ? (
        <div className="v2-form-grid">
          <label>
            我的称呼
            <input
              value={creatorName}
              onChange={(event) => onCreatorNameChange(event.target.value)}
              placeholder="比如：我"
              aria-label="V2 我的称呼"
            />
          </label>
          <label>
            空间名称
            <input
              value={spaceName}
              onChange={(event) => onSpaceNameChange(event.target.value)}
              placeholder="比如：我们的存档点"
              aria-label="V2 空间名称"
            />
          </label>
          <button className="secondary-button full-width-button" type="button" onClick={onCreateSpace} disabled={isBusy || !creatorName.trim()}>
            <Users size={16} />
            {status === "creating" ? "创建中" : "创建真实双人空间"}
          </button>
          <label>
            邀请码
            <input value={inviteCode} onChange={(event) => onInviteCodeChange(event.target.value)} aria-label="邀请码输入" />
          </label>
          <button className="secondary-button full-width-button" type="button" onClick={onAcceptInvitation} disabled={isBusy || !creatorName.trim() || !inviteCode.trim()}>
            <UserPlus size={16} />
            {status === "accepting" ? "加入中" : "用邀请码加入"}
          </button>
          <div className="v2-recovery-box" aria-label="V2 本地会话恢复">
            <label>
              本地恢复码
              <input
                value={recoveryToken}
                onChange={(event) => onRecoveryTokenChange(event.target.value)}
                placeholder="粘贴这个账号之前保存的恢复码"
                aria-label="V2 本地恢复码输入"
              />
            </label>
            <button
              className="ghost-button full-width-button"
              type="button"
              onClick={onRecoverLocalSession}
              disabled={isBusy || !recoveryToken.trim()}
            >
              <RotateCcw size={15} />
              {status === "recovering" ? "恢复中" : "恢复本设备会话"}
            </button>
            <small>本地 Beta 工具：恢复码只用于找回当前账号会话，不是正式登录密码。</small>
          </div>
        </div>
      ) : (
        <div className="v2-space-state">
          <div className="v2-space-meta">
            <strong>{space.name}</strong>
            <span>{space.members.length}/2 位成员已在场</span>
          </div>
          <div className="v2-member-row" aria-label="V2 成员列表">
            {space.members.map((member) => (
              <span key={member.id}>
                {member.displayName}
                <small>
                  {member.role === "owner" ? "创建者" : "伴侣"}
                  {member.accountId ? " · 账号会话" : ""}
                </small>
              </span>
            ))}
          </div>
          <div className="v2-actions">
            <button className="ghost-button" type="button" onClick={onCreateInvitation} disabled={isBusy || space.members.length >= 2}>
              <Link size={15} />
              {status === "inviting" ? "生成中" : "生成邀请"}
            </button>
            <button className="ghost-button" type="button" onClick={onRefreshSpace} disabled={isBusy}>
              <RotateCcw size={15} />
              刷新空间
            </button>
            <button className="ghost-button v2-leave-button" type="button" onClick={onLeaveLocalSession} disabled={isBusy}>
              <X size={15} />
              退出本设备
            </button>
          </div>
          <p className="v2-local-session-note">退出只清除当前浏览器保存的账号会话，不会删除 V2 store 里的伴侣空间、共享记录或私密内容。</p>
          {localSessionToken ? (
            <div className="v2-recovery-code" aria-label="V2 本地恢复码">
              <span>当前视角恢复码</span>
              <input readOnly value={localSessionToken} aria-label="V2 当前恢复码" />
              <small>本地 Beta 可用来在退出本设备后恢复这个账号视角，请只在自己的设备上保存。</small>
            </div>
          ) : null}
        </div>
      )}

      {invitation || (currentMember?.role === "owner" && inviteCode) ? (
        <div className="v2-invite-code" aria-label="V2 邀请码展示">
          <span>邀请码</span>
          <strong>{invitation?.code ?? inviteCode}</strong>
          <small>{space?.members.length === 2 || invitation?.status === "accepted" ? "已被使用" : "等待 TA 加入"}</small>
        </div>
      ) : null}

      {error ? <p className="v2-error" role="alert">{error}</p> : null}
    </section>
  );
}
