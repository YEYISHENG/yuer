import { ChevronRight, Search } from "lucide-react";
import { useState } from "react";
import type { AmapAction, AmapStatus } from "../../shared/placeSearch";
import { requestAmap } from "../services/amapClient";
import { AppModal } from "./AppModal";
import { confirmAction } from "./confirmDialog";

export function AmapSettings({
  user,
  status,
  onChange
}: {
  user: string;
  status?: AmapStatus | null;
  onChange: (status: AmapStatus) => void;
}) {
  const [open, setOpen] = useState(false);
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function apply(action: Extract<AmapAction, { action: "save" | "delete" | "toggle" }>) {
    if (busy) return;
    const finish = action.action === "delete" ? prepareSand(document.activeElement, "sand", "danger") : undefined;
    if (action.action === "delete" && !(await confirmAction("删除个人高德密钥？之后将使用当前底图的搜索服务。")))
      return;
    setBusy(true);
    setError("");
    try {
      onChange(await requestAmap(user, action));
      finish?.();
      setKey("");
      setOpen(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "保存失败，请重试。");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button
        type="button"
        className="settings-entry-row"
        disabled={status === undefined}
        onClick={() => {
          setError("");
          setKey("");
          setOpen(true);
        }}
      >
        <span className="settings-entry-copy">
          <strong>
            <Search size={15} />
            高德地点搜索
          </strong>
          <small>
            {status === undefined
              ? "读取中…"
              : !status
                ? "读取失败，请刷新重试"
                : status.enabled
                  ? "已启用 · 国内地点优先用高德"
                  : status.configured
                    ? "已停用 · 使用底图搜索"
                    : "未配置 · 可接入个人 Web 服务 Key"}
          </small>
        </span>
        <ChevronRight size={17} />
      </button>
      {open && (
        <AppModal
          label="高德地点搜索"
          title="高德地点搜索"
          eyebrow="个人地图服务"
          onClose={() => {
            setKey("");
            setOpen(false);
          }}
        >
          <div className="map-key-dialog-body">
            <small>
              用于搜店、附近搜索和地图选点。底图保持不变。密钥按账号加密保存，另一位成员需单独配置。
            </small>
            <label>
              Web 服务 Key
              <input
                type="password"
                autoComplete="off"
                spellCheck={false}
                autoCapitalize="none"
                value={key}
                placeholder={
                  status?.configured ? "输入新 Key 替换已保存的密钥" : "请使用 Web 服务类型，非 JS API"
                }
                onChange={(e) => setKey(e.target.value)}
              />
            </label>
            <small>验证会查询一次公共地点。搜索附近时会将定位发送给高德，不会开启位置共享。</small>
            {error && (
              <p role="alert" className="v2-error">
                {error}
              </p>
            )}
            <footer className="modal-footer ai-actions">
              {status?.configured && (
                <>
                  <button
                    type="button"
                    className="ghost-button danger"
                    disabled={busy}
                    onClick={() => void apply({ action: "delete" })}
                  >
                    删除密钥
                  </button>
                  <button
                    type="button"
                    className="ghost-button"
                    disabled={busy}
                    onClick={() => void apply({ action: "toggle", enabled: !status.enabled })}
                  >
                    {status.enabled ? "停用高德" : "启用高德"}
                  </button>
                </>
              )}
              <button
                type="button"
                className="primary-button"
                disabled={busy || !key.trim()}
                onClick={() => void apply({ action: "save", key: key.trim() })}
              >
                {busy ? "处理中…" : "验证并启用"}
              </button>
            </footer>
          </div>
        </AppModal>
      )}
    </>
  );
}
import { prepareSand } from "../ui/effects";
