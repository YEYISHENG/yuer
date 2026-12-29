import { Download, Trash2 } from "lucide-react";
import { useState } from "react";
import type { RecordComment, SpaceData } from "../../domain";
import { exportMyV2Data } from "../../services/partnerSpaceClient";
import {
  clearLocalBackupData, createLocalBackup, createMemberBackup, downloadDataFile, mergeLocalBackup, previewLocalBackup, readLocalBackup
} from "../../services/spaceBackup";
import { ConfirmModal } from "../../components/AppModal";
import PersonalImport from "../../components/PersonalImport";

export type SettingsBackupProps = {
  local?: {
    data: SpaceData;
    comments: RecordComment[];
    onChange: (data: SpaceData, comments: RecordComment[]) => void;
  };
  personal?: {
    spaceId: string;
    memberId: string;
    token: string;
    onMerged: () => Promise<void>;
  };
};

export default function BackupSettings({ local, personal }: SettingsBackupProps) {
  const [backup, setBackup] = useState<Awaited<ReturnType<typeof readLocalBackup>>>();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [formatOpen, setFormatOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportStatus, setExportStatus] = useState("");
  const [exportError, setExportError] = useState("");
  const preview = backup && local ? previewLocalBackup(backup, local.data, local.comments) : undefined;

  async function exportPersonal(withPhotos: boolean) {
    if (!personal || exporting) return;
    setExporting(true);
    setExportStatus("");
    setExportError("");
    try {
      const exported = await exportMyV2Data(personal.spaceId, personal.token);
      const basename = `存档点-个人数据-${exported.exportedAt.slice(0, 10)}`;
      if (withPhotos) {
        downloadDataFile(await createMemberBackup(exported, personal.token), `${basename}.zip`);
        setExportStatus("已导出个人数据和可见的上传照片。");
      } else {
        downloadDataFile(new Blob([JSON.stringify(exported, null, 2)], { type: "application/json" }), `${basename}.json`);
        setExportStatus("已导出当前账号可见的数据。");
      }
      setFormatOpen(false);
    } catch (caught) {
      setExportError(caught instanceof Error ? caught.message : "导出我的数据失败。");
    } finally {
      setExporting(false);
    }
  }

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
    <div className="settings-detail">
      {personal && (
        <section className="settings-detail settings-backup-section" aria-label="个人数据">
          <h3>个人数据</h3>
          <p>导出当前账号可见的空间数据。</p>
          <button type="button" className="secondary-button" aria-expanded={formatOpen} disabled={exporting}
            onClick={() => setFormatOpen(open => !open)}>
            <Download size={16} aria-hidden="true" />导出我的数据
          </button>
          {formatOpen && (
            <div className="action-row" role="group" aria-label="个人备份格式">
              <button type="button" className="ghost-button" disabled={exporting}
                onClick={() => void exportPersonal(false)}>仅数据（JSON）</button>
              <button type="button" className="ghost-button" disabled={exporting}
                onClick={() => void exportPersonal(true)}>数据和照片（ZIP）</button>
            </div>
          )}
          {exporting && <p role="status">正在导出个人数据…</p>}
          {exportStatus && <p role="status">{exportStatus}</p>}
          {exportError && <p className="v2-error" role="alert">{exportError}</p>}
          <PersonalImport key={personal.memberId} {...personal} />
        </section>
      )}
      {local ? (
        <section className="settings-detail settings-backup-section" aria-label="本机数据">
          <h3>本机数据</h3>
          <p>仅备份此浏览器中的记录和照片。</p>
          <div className="action-row">
            <button className="ghost-button" type="button" disabled={busy} onClick={() => void run(async () => {
              const blob = await createLocalBackup(local.data, local.comments);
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
              <div className="action-row">
                <button className="primary-button" type="button" disabled={busy || !preview.added} onClick={() => void run(async () => {
                  const merged = await mergeLocalBackup(backup, local.data, local.comments);
                  local.onChange(merged.data, merged.comments);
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

      {clearConfirmOpen && local ? (
        <ConfirmModal
          eyebrow="本机数据"
          title="清空这个浏览器的本机数据？"
          description="将移除本机记录、记忆、想法、足迹及照片，建议先导出备份再清空。"
          confirmLabel="确认清空"
          danger
          busy={busy}
          onConfirm={async () => {
            await run(async () => {
              local.onChange(await clearLocalBackupData(local.data), []);
              setBackup(undefined);
              setStatus("已清空本机数据。");
            });
            setClearConfirmOpen(false);
          }}
          onClose={() => setClearConfirmOpen(false)}
        />
      ) : null}
    </div>
  );
}
