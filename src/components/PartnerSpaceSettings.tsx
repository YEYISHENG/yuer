import { useState } from "react";
import { Pencil, Link, RotateCcw, UserPlus, Users, X } from "lucide-react";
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
  emailMode,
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
  onRename,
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
  emailMode?: boolean;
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
  onRename: (names: { spaceName?: string; displayName?: string }) => Promise<boolean>;
  onRefreshSpace: () => void;
  onLeaveLocalSession: () => void;
}) {
  const isBusy = status !== "idle";
  const [editing, setEditing] = useState<"spaceName" | "displayName">();
  const [value, setValue] = useState("");
  function editButton(field: "spaceName" | "displayName", initial: string) {
    return <button type="button" className="name-pencil" disabled={isBusy}
      aria-label={field === "spaceName" ? "修改空间名称" : "修改我的称呼"}
      onClick={() => { setEditing(field); setValue(initial); }}><Pencil size={14} /></button>;
  }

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
          {emailMode ? (
            <button type="button" className="ghost-button" disabled={isBusy} onClick={onLeaveLocalSession}>退出本设备</button>
          ) : <div className="v2-recovery-box" aria-label="V2 本地会话恢复">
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
          </div>}
        </div>
      ) : (
        <div className="v2-space-state">
          <div className="v2-space-meta">
            <strong>{space.name}{editButton("spaceName", space.name)}</strong>
            <span>{space.members.length}/2 位成员已在场</span>
          </div>
          <div className="v2-member-row" aria-label="V2 成员列表">
            {space.members.map((member) => (
              <span key={member.id}>
                {member.displayName}{member.id === currentMember.id && editButton("displayName", member.displayName)}
                <small>
                  {member.role === "owner" ? "创建者" : "伴侣"}
                  {member.accountId ? " · 账号会话" : ""}
                </small>
              </span>
            ))}
          </div>
          {editing && <form className="name-editor" onSubmit={async event => {
            event.preventDefault();
            if (!isBusy && value.trim() && await onRename({ [editing]: value.trim() })) setEditing(undefined);
          }}>
            <input autoFocus required aria-label={editing === "spaceName" ? "新空间名称" : "新称呼"}
              value={value} disabled={isBusy} maxLength={editing === "spaceName" ? 40 : 24}
              onChange={event => setValue(event.target.value)} />
            <button className="ghost-button" type="button" disabled={isBusy} onClick={() => setEditing(undefined)}>取消</button>
            <button className="primary-button" disabled={isBusy || !value.trim()}>保存</button>
          </form>}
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
          <p className="v2-local-session-note">{emailMode ? "下次登录这个邮箱即可回到当前空间。" : "退出后可用恢复码回到当前空间。"}</p>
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
