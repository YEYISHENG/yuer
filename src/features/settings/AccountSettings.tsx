import { useState } from "react";
import { LogOut } from "lucide-react";
import { AppModal } from "../../components/AppModal";

export function AccountSettings({
  emailMode, recoveryCode, busy, error, onRecover, onSignOut, onClose
}: {
  emailMode: boolean;
  recoveryCode?: string;
  busy: boolean;
  error: string | null;
  onRecover: (code: string) => Promise<boolean>;
  onSignOut: () => Promise<boolean>;
  onClose: () => void;
}) {
  const [codeVisible, setCodeVisible] = useState(false);
  const [code, setCode] = useState("");
  const [signingOut, setSigningOut] = useState(false);

  return (
    <AppModal label="账号与设备" title="账号与设备" className="settings-modal" onClose={onClose}>
      {(close) => (
        <div className="settings-detail">
          {emailMode ? (
            <p>在新设备用同一个邮箱登录，即可回到当前空间。</p>
          ) : recoveryCode ? (
            <>
              <p>保存恢复码后，可以在新的浏览器找回这台设备对应的空间身份。</p>
              <button type="button" className="secondary-button" aria-expanded={codeVisible}
                onClick={() => setCodeVisible(visible => !visible)}>
                {codeVisible ? "隐藏恢复码" : "查看恢复码"}
              </button>
              {codeVisible && (
                <label>当前恢复码
                  <input className="settings-recovery-code" value={recoveryCode} readOnly onFocus={event => event.currentTarget.select()} />
                </label>
              )}
            </>
          ) : (
            <form className="settings-detail" onSubmit={async event => {
              event.preventDefault();
              if (!busy && code.trim() && await onRecover(code.trim())) close();
            }}>
              <label>恢复码
                <input aria-label="恢复码输入" value={code} autoComplete="off" placeholder="粘贴之前保存的恢复码"
                  onChange={event => setCode(event.target.value)} disabled={busy} required />
              </label>
              <button className="primary-button" disabled={busy || !code.trim()}>{busy ? "恢复中…" : "恢复本设备会话"}</button>
            </form>
          )}
          {error && <p className="v2-error" role="alert">{error}</p>}
          {(emailMode || recoveryCode) && (
            <footer className="modal-footer">
              <button type="button" className="ghost-button" disabled={busy || signingOut} onClick={async () => {
                setSigningOut(true);
                try {
                  if (await onSignOut()) close();
                } finally {
                  setSigningOut(false);
                }
              }}><LogOut size={16} aria-hidden="true" />退出本设备</button>
            </footer>
          )}
        </div>
      )}
    </AppModal>
  );
}
