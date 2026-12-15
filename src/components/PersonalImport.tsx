import { useState } from "react";
import { Upload } from "lucide-react";
import { importLabels, type ImportSummary } from "../../shared/partnerSpaceContracts";
import { importPersonalData } from "../services/partnerSpaceClient";
import { readPersonalBackup } from "../services/spaceBackup";

type Preview = Awaited<ReturnType<typeof readPersonalBackup>> & { summary: ImportSummary };

export default function PersonalImport({ spaceId, memberId, token, onMerged }: {
  spaceId: string; memberId: string; token: string; onMerged: () => Promise<void>;
}) {
  const [preview, setPreview] = useState<Preview>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function processFile(file?: File) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (file) {
        setPreview(undefined);
        const backup = await readPersonalBackup(file, spaceId, memberId);
        const summary = await importPersonalData(spaceId, token, backup.exported, backup.photos);
        setPreview({ ...backup, summary });
      } else if (preview) {
        const result = await importPersonalData(spaceId, token, preview.exported, preview.photos, preview.summary);
        const added = Object.values(result.counts).reduce((sum, c) => sum + c.added, 0);
        setPreview(undefined);
        setMessage(`已合并 ${added} 项（含照片），已有内容保持不变。`);
        await onMerged();
      }
    } catch (e) {
      setError(e instanceof Error && !(e instanceof SyntaxError) ? e.message : "无法读取备份，请检查文件。");
    } finally {
      setBusy(false);
    }
  }

  const rows = preview ? Object.entries(preview.summary.counts).filter(([, c]) => c.added + c.duplicates + c.skipped) : [];
  const canMerge = rows.some(([, c]) => c.added);
  return <>
    <label className="settings-backup-input personal-import">
      <Upload size={16} />{busy ? "处理中…" : "导入并合并数据"}
      <input type="file" disabled={busy} accept=".json,.zip" onChange={e => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (file) void processFile(file);
      }} />
    </label>
    <small>支持本人在当前空间导出的 JSON、含照片的 ZIP 和本机 ZIP。先预览，再合并。</small>
    {preview && <div className="settings-backup-preview">
      <strong>导入预览</strong>
      <table className="import-counts">
        <thead><tr><th>内容</th><th>新增</th><th>重复</th><th>跳过</th></tr></thead>
        <tbody>{rows.map(([key, c]) => <tr key={key}>
          <td>{importLabels[key as keyof typeof importLabels]}</td><td>{c.added}</td><td>{c.duplicates}</td><td>{c.skipped}</td>
        </tr>)}</tbody>
      </table>
      {preview.omitted > 0 && <small>另有 {preview.omitted} 项本机内容因属于他人或缺少坐标而未上传。</small>}
      {rows.some(([, c]) => c.skipped) && <small>跳过他人创建、缺少关联或缺少附件的内容。恢复照片请使用含照片的 ZIP。</small>}
      <small>{canMerge ? `其中 ${preview.summary.shared} 条内容将对 TA 可见。不会覆盖现有数据。` : "没有可新增的内容"}</small>
      <div className="v2-actions">
        <button type="button" className="ghost-button" disabled={busy} onClick={() => { setPreview(undefined); setError(""); }}>取消导入</button>
        {canMerge && <button type="button" className="primary-button" disabled={busy} onClick={() => void processFile()}>确认合并</button>}
      </div>
    </div>}
    {error && <p role="alert" className="v2-error">{error}</p>}
    {message && <p role="status">{message}</p>}
  </>;
}
