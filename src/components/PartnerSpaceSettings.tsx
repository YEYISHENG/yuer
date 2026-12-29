import { useState } from "react";
import { ChevronRight, Copy, Pencil, RotateCcw, UserPlus } from "lucide-react";
import type { MemberSettings, V2Member, V2PartnerSpace } from "../../shared/partnerSpaceContracts";
import { AppModal } from "./AppModal";

export type PartnerSpaceStatus = "idle" | "creating" | "inviting" | "accepting" | "refreshing" | "recovering";

export type PartnerSpaceSettingsProps = {
  space: V2PartnerSpace | null;
  currentMember: V2Member | null;
  inviteCode: string;
  status: PartnerSpaceStatus;
  error: string | null;
  onClearError: () => void;
  onCreateSpace: (displayName: string, spaceName: string) => Promise<boolean>;
  onCreateInvitation: () => Promise<void>;
  onAcceptInvitation: (displayName: string, code: string) => Promise<boolean>;
  onRename: (names: MemberSettings) => Promise<boolean>;
  onRefreshSpace: () => Promise<boolean>;
};

type SpaceDialog = "create" | "join" | "invite" | "manage";

const dialogTitles: Record<SpaceDialog, string> = {
  create: "创建双人空间",
  join: "用邀请码加入",
  invite: "邀请 TA",
  manage: "管理空间"
};

export function PartnerSpaceSettings({
  space, currentMember, inviteCode, status, error, onClearError,
  onCreateSpace, onCreateInvitation, onAcceptInvitation, onRename, onRefreshSpace
}: PartnerSpaceSettingsProps) {
  const [dialog, setDialog] = useState<SpaceDialog>();
  const [displayName, setDisplayName] = useState("我");
  const [spaceName, setSpaceName] = useState("我们的存档点");
  const [joinCode, setJoinCode] = useState("");
  const [editing, setEditing] = useState<"spaceName" | "displayName">();
  const [value, setValue] = useState("");
  const [copyStatus, setCopyStatus] = useState("");
  const joined = Boolean(space && currentMember);
  const paired = joined && space?.members.length === 2;
  const isBusy = status !== "idle";
  const dialogTitle = dialog && dialogTitles[dialog];

  function openDialog(next: SpaceDialog) {
    onClearError();
    setEditing(undefined);
    setCopyStatus("");
    setDialog(next);
    if (next === "invite" && !inviteCode) void onCreateInvitation();
  }

  return (
    <section className="v2-space-panel settings-space-card" aria-label="双人空间">
      <div className="settings-space-top">
        <h2 className="section-title">{joined ? space?.name : "伴侣空间"}</h2>
        {joined && <small>{paired ? "2/2 位成员已在场" : "等待 TA 加入"}</small>}
      </div>
      {joined ? (
        <>
          <ul className="settings-space-members" aria-label="空间成员列表">
            {space?.members.map(member => (
              <li key={member.id}>
                <span className="settings-member-initial" aria-hidden="true">{Array.from(member.displayName)[0]}</span>
                <span>{member.displayName}{member.id === currentMember?.id ? "（我）" : ""}</span>
              </li>
            ))}
          </ul>
          <div className="action-row settings-space-actions">
            {!paired && (
              <button type="button" className="secondary-button" disabled={isBusy} onClick={() => openDialog("invite")}>
                <UserPlus size={16} aria-hidden="true" />邀请 TA
              </button>
            )}
            <button type="button" className="ghost-button" disabled={isBusy} onClick={() => openDialog("manage")}>
              管理空间 <ChevronRight size={15} aria-hidden="true" />
            </button>
          </div>
        </>
      ) : (
        <div className="action-row settings-space-actions">
          <button type="button" className="primary-button" disabled={isBusy} onClick={() => openDialog("create")}>创建空间</button>
          <button type="button" className="ghost-button" disabled={isBusy} onClick={() => openDialog("join")}>用邀请码加入</button>
        </div>
      )}

      {!dialog && error && <p className="v2-error" role="alert">{error}</p>}

      {dialogTitle && (
        <AppModal key={dialog} label={dialogTitle} title={dialogTitle} className="settings-modal" onClose={() => setDialog(undefined)}>
          {(close) => (
            <div className="settings-detail">
              {(dialog === "create" || dialog === "join") && (
                <form className="settings-detail" onSubmit={async event => {
                  event.preventDefault();
                  if (isBusy) return;
                  const saved = dialog === "create"
                    ? await onCreateSpace(displayName, spaceName)
                    : await onAcceptInvitation(displayName, joinCode);
                  if (saved) {
                    setJoinCode("");
                    close();
                  }
                }}>
                  <label>我的称呼
                    <input value={displayName} maxLength={24} autoComplete="nickname"
                      onChange={event => setDisplayName(event.target.value)} disabled={isBusy} required />
                  </label>
                  {dialog === "create" ? (
                    <label>空间名称
                      <input value={spaceName} maxLength={40} onChange={event => setSpaceName(event.target.value)} disabled={isBusy} />
                    </label>
                  ) : (
                    <label>邀请码
                      <input aria-label="邀请码输入" value={joinCode} onChange={event => setJoinCode(event.target.value)}
                        autoComplete="off" disabled={isBusy} required />
                    </label>
                  )}
                  {error && <p className="v2-error" role="alert">{error}</p>}
                  <footer className="modal-footer">
                    <button type="button" className="ghost-button" onClick={close}>取消</button>
                    <button className="primary-button" disabled={isBusy || !displayName.trim() || (dialog === "join" && !joinCode.trim())}>
                      {dialog === "create" ? (isBusy ? "创建中…" : "创建双人空间") : (isBusy ? "加入中…" : "加入空间")}
                    </button>
                  </footer>
                </form>
              )}
              {dialog === "invite" && (
                <>
                  {inviteCode ? (
                    <>
                      <div className="settings-invite-code" aria-label="邀请码展示">
                        <span>邀请码</span><strong>{inviteCode}</strong>
                      </div>
                      <p>把邀请码发给 TA，在「用邀请码加入」里填写。</p>
                      <button type="button" className="secondary-button" onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(inviteCode);
                          setCopyStatus("已复制邀请码");
                        } catch {
                          setCopyStatus("请选中上方的邀请码手动复制。");
                        }
                      }}><Copy size={16} aria-hidden="true" />复制邀请码</button>
                      {copyStatus && <p role="status">{copyStatus}</p>}
                    </>
                  ) : isBusy ? <p role="status">正在生成邀请码…</p> : (
                    <button type="button" className="secondary-button" onClick={() => void onCreateInvitation()}>重新生成邀请码</button>
                  )}
                  {error && <p className="v2-error" role="alert">{error}</p>}
                </>
              )}
              {dialog === "manage" && space && currentMember && (
                <>
                  <dl className="settings-space-details">
                    {([
                      { key: "spaceName", label: "空间名称", text: space.name, action: "修改空间名称" },
                      { key: "displayName", label: "我的称呼", text: currentMember.displayName, action: "修改我的称呼" }
                    ] as const).map(field => (
                      <div key={field.key}>
                        <dt>{field.label}</dt>
                        <dd>
                          {field.text}
                          <button type="button" className="name-pencil" aria-label={field.action} disabled={isBusy}
                            onClick={() => { onClearError(); setEditing(field.key); setValue(field.text); }}>
                            <Pencil size={15} aria-hidden="true" />
                          </button>
                        </dd>
                      </div>
                    ))}
                  </dl>
                  {editing && (
                    <form className="settings-detail" onSubmit={async event => {
                      event.preventDefault();
                      if (!isBusy && value.trim() && await onRename({ [editing]: value.trim() })) setEditing(undefined);
                    }}>
                      <label>{editing === "spaceName" ? "新空间名称" : "新称呼"}
                        <input autoFocus required value={value} maxLength={editing === "spaceName" ? 40 : 24}
                          onChange={event => setValue(event.target.value)} disabled={isBusy} />
                      </label>
                      <div className="action-row">
                        <button type="button" className="ghost-button" disabled={isBusy} onClick={() => setEditing(undefined)}>取消</button>
                        <button className="primary-button" disabled={isBusy || !value.trim()}>保存</button>
                      </div>
                    </form>
                  )}
                  {error && <p className="v2-error" role="alert">{error}</p>}
                  <button type="button" className="ghost-button" disabled={isBusy} onClick={() => void onRefreshSpace()}>
                    <RotateCcw size={16} aria-hidden="true" />{isBusy && !editing ? "刷新中…" : "刷新空间"}
                  </button>
                </>
              )}
            </div>
          )}
        </AppModal>
      )}
    </section>
  );
}
