import { ChevronRight, CircleHelp, Download, HardDrive, Trash2 } from "lucide-react";
import { useState } from "react";
import type { RecordComment, SpaceData } from "../domain";
import {
  clearLocalBackupData, createLocalBackup, downloadDataFile, mergeLocalBackup, previewLocalBackup, readLocalBackup
} from "../services/spaceBackup";
import { AppModal, ConfirmModal } from "./AppModal";
import { MapSettings } from "./MapService";
import { ThemeSettings } from "./ThemeService";

const usageTips = [
  ["换手机怎么找回数据？", "邮箱账号用同一邮箱登录即可找回空间。本地试用账号使用恢复码。本机记录可以先导出 ZIP 备份，再在新设备选择备份并确认合并。"],
  ["双人空间怎么同步？", "加入同一个空间后，共享记录、想去清单和共同足迹会保存到该空间。私密卡片与草稿由各自账号保管。"],
  ["为什么有的到访没出现在地图上？", "地图只显示关联了地点的记录。撤下地图地点后，之前的到访仍可在到访列表回看。"],
  ["App 更新后记录还在吗？", "使用同一个浏览器和网站地址，常规更新会保留本机资料。换浏览器、换站点或清除浏览器数据前，可以先导出备份。"],
  ["怎么加到手机桌面？", "在手机浏览器菜单中选择「添加到主屏幕」或「安装应用」。不同浏览器的菜单叫法可能不同。"]
] as const;

export default function SettingsDataTools({ data, comments, onChange, emailMode }: {
  emailMode: boolean;
  data: SpaceData;
  comments: RecordComment[];
  onChange: (next: SpaceData, comments: RecordComment[]) => void;
}) {
  const [backup, setBackup] = useState<Awaited<ReturnType<typeof readLocalBackup>>>();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [tipsOpen, setTipsOpen] = useState(false);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const preview = backup ? previewLocalBackup(backup, data, comments) : undefined;

  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setStatus("");
    setError("");
    try {
      await action();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "暂时无法完成备份操作。");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {!emailMode ? (
        <section className="v2-space-panel settings-data-tools" aria-label="本机数据">
          <div className="section-heading"><HardDrive size={17} /><h2>本机数据</h2></div>
          <p>备份这个浏览器的记录和照片。导入时保留现有同 ID 的记录。</p>
          <div className="settings-data-actions">
            <button className="ghost-button" type="button" disabled={busy} onClick={() => void run(async () => {
              const blob = await createLocalBackup(data, comments);
              downloadDataFile(blob, `存档点-本机备份-${new Date().toISOString().slice(0, 10)}.zip`);
              setStatus("已导出本机备份。");
            })}><Download size={16} />导出本机备份</button>
            <label className="settings-backup-input">
              选择本机备份
              <input type="file" accept=".zip,application/zip" disabled={busy} onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = "";
                if (!file) return;
                setBackup(undefined);
                void run(async () => setBackup(await readLocalBackup(file)));
              }} />
            </label>
            <button className="ghost-button danger" type="button" disabled={busy} onClick={() => setClearConfirmOpen(true)}>
              <Trash2 size={16} />清空本机数据
            </button>
          </div>
          {backup && preview ? (
            <div className="settings-backup-preview">
              <p>新增 {preview.added} 条 · 重复 {preview.duplicates} 条</p>
              <div className="settings-data-actions">
                <button className="ghost-button" type="button" disabled={busy || !preview.added} onClick={() => void run(async () => {
                  const merged = await mergeLocalBackup(backup, data, comments);
                  onChange(merged.data, merged.comments);
                  setBackup(undefined);
                  setStatus(`已合并备份，新增 ${preview.added} 条。`);
                })}>确认合并</button>
                <button className="ghost-button" type="button" disabled={busy} onClick={() => setBackup(undefined)}>取消导入</button>
              </div>
            </div>
          ) : null}
          {status ? <p role="status">{status}</p> : null}
          {error ? <p className="v2-error" role="alert">{error}</p> : null}
        </section>
      ) : null}

      <div className="settings-list">
        <ThemeSettings />

        <MapSettings />

        <section className="v2-space-panel settings-data-tools" aria-label="使用小贴士">
          <button type="button" className="settings-entry-row" onClick={() => setTipsOpen(true)}>
            <span className="settings-entry-copy">
              <strong><CircleHelp size={15} />使用小贴士</strong>
              <small>数据找回、双人同步、添加到桌面等 {usageTips.length} 条说明</small>
            </span>
            <ChevronRight size={17} aria-hidden="true" />
          </button>
        </section>
      </div>

      {tipsOpen ? (
        <AppModal
          label="使用小贴士弹窗"
          eyebrow="帮助与说明"
          title="使用小贴士"
          className="tips-modal"
          onClose={() => setTipsOpen(false)}
        >
          {(close) => (
            <div className="tips-modal-body">
              {usageTips.map(([question, answer]) => (
                <article key={question} className="tip-card">
                  <strong>{question}</strong>
                  <p>{answer}</p>
                </article>
              ))}
              <footer className="modal-footer">
                <button type="button" className="primary-button" onClick={close}>知道了</button>
              </footer>
            </div>
          )}
        </AppModal>
      ) : null}

      {clearConfirmOpen ? (
        <ConfirmModal
          eyebrow="本机数据"
          title="清空这个浏览器的本机数据？"
          description="将移除本机记录、记忆、想法、足迹及照片，建议先导出备份再清空。"
          confirmLabel="确认清空"
          danger
          busy={busy}
          onConfirm={async () => {
            await run(async () => {
              onChange(await clearLocalBackupData(data), []);
              setBackup(undefined);
              setStatus("已清空本机数据。");
            });
            setClearConfirmOpen(false);
          }}
          onClose={() => setClearConfirmOpen(false)}
        />
      ) : null}
    </>
  );
}
