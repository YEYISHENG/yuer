import { Archive, Swords, X } from "lucide-react";
import { confirmAction } from "../../components/confirmDialog";
import { SheetCategoryPicker } from "../../components/SheetCategoryPicker";
import type { MemoryVisibility, OrganizationSuggestion } from "../../domain";
import { Collection } from "../../ui/Collection";
import { filterVisibleTags, suggestionSourceLabels } from "../shared/presentation";

type Suggestion = Pick<OrganizationSuggestion, "id" | "source" | "title" | "content" | "tags" | "sheetId">;
type Changes = Partial<Pick<Suggestion, "title" | "content" | "sheetId">>;

export function SuggestionList<T extends Suggestion>({ items, remote = false, busy = false, onEdit, onSave, onIgnore }: {
  items: T[];
  remote?: boolean;
  busy?: boolean;
  onEdit: (item: T, changes: Changes) => void;
  onSave: (item: T, visibility: MemoryVisibility) => void;
  onIgnore: (id: string) => void;
}) {
  if (!items.length) return null;
  const label = remote ? "待处理建议" : "建议";

  // 本机输入直接落盘，伴侣空间等用户离开字段后才提交。
  function editor(item: T, field: "title" | "content") {
    if (!remote) return {
      value: item[field],
      onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
        onEdit(item, { [field]: event.currentTarget.value })
    };
    return {
      defaultValue: item[field],
      onBlur: (event: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        const value = event.currentTarget.value.trim();
        if (value && value !== item[field]) onEdit(item, { [field]: value });
      }
    };
  }

  return (
    <div className="suggestion-list">
      <Collection items={items}>{item => (
        <article className={remote ? "suggestion-card v2-main-suggestion-card" : "suggestion-card"}
          key={item.id} aria-label={remote ? `整理建议：${item.title}` : undefined}>
          <span className="source-pill">{suggestionSourceLabels[item.source]}</span>
          <input {...editor(item, "title")} aria-label={label + "标题"} disabled={busy} />
          <textarea {...editor(item, "content")} aria-label={label + "内容"} disabled={busy} />
          <SheetCategoryPicker label={label + "归类"} value={item.sheetId ?? ""} disabled={busy}
            onChange={value => onEdit(item, { sheetId: value || undefined })} />
          <div className="tag-row">
            {(remote ? filterVisibleTags(item.tags) : item.tags).map(tag => <span key={tag}>{tag}</span>)}
          </div>
          <div className="suggestion-actions">
            <button type="button" onClick={() => onSave(item, "private")} disabled={busy}>
              <Archive size={15} />存私密
            </button>
            <button type="button" disabled={busy} onClick={async () => {
              if (await confirmAction("保存为共享卡片后，TA 也可以看到。继续吗？")) onSave(item, "shared");
            }}>
              <Swords size={15} />存共享
            </button>
            <button type="button" onClick={() => onIgnore(item.id)} disabled={busy}><X size={15} />忽略</button>
          </div>
        </article>
      )}</Collection>
    </div>
  );
}
