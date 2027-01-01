import { type MemoryCard, type SheetId } from "../../domain";
import { type V2Member, type V2MemoryCard } from "../../services/partnerSpaceClient";
import { useState } from "react";
import { SheetCategoryPicker, sheetLabels } from "../../components/SheetCategoryPicker";
import { Layers, Search } from "lucide-react";
import { v2SheetIdValues as sheetIds } from "../../../shared/partnerSpaceContracts";
import { sheetDescriptions } from "../shared/presentation";

export function SheetBoard({
  memories,
  v2Memories,
  v2Members,
  onSelectMemory,
  onSelectV2Memory,
  onFocusSourceRecord
}: {
  memories: MemoryCard[];
  v2Memories: V2MemoryCard[];
  v2Members: V2Member[];
  onSelectMemory: (memoryId: string) => void;
  onSelectV2Memory: (memoryId: string) => void;
  onFocusSourceRecord: (memory: MemoryCard) => void;
}) {
  const [query, setQuery] = useState("");
  const [sheetFilter, setSheetFilter] = useState<SheetId | "all">("all");
  const v2MemberNames = new Map(v2Members.map((member) => [member.id, member.displayName]));
  const normalizedQuery = query.trim().toLowerCase();
  const matchesQuery = (parts: string[]) => {
    if (!normalizedQuery) return true;
    return parts.some((part) => part.toLowerCase().includes(normalizedQuery));
  };
  const visibleLocalMemories = memories.filter((memory) => {
    if (sheetFilter !== "all" && memory.sheetId !== sheetFilter) return false;
    return matchesQuery([memory.title, memory.content, memory.tags.join(" "), memory.sheetId ? sheetLabels[memory.sheetId] : ""]);
  });
  const visibleV2Memories = v2Memories.filter((memory) => {
    if (sheetFilter !== "all" && memory.sheetId !== sheetFilter) return false;
    return matchesQuery([
      memory.title,
      memory.content,
      memory.tags.join(" "),
      memory.sheetId ? sheetLabels[memory.sheetId] : "",
      v2MemberNames.get(memory.ownerId) ?? "",
      memory.visibility === "private" ? "私密" : "共享"
    ]);
  });
  if (!memories.length && !v2Memories.length) return null;
  const hasAnyResult = [...visibleLocalMemories,...visibleV2Memories].some(memory=>memory.sheetId);

  return (
    <section className="sheet-board" aria-label="关系 Sheet">
      <div className="section-heading">
        <Layers size={18} />
        <h2>记录整理</h2>
      </div>

      <div className="sheet-filter-bar" aria-label="整理页轻量筛选">
        <label className="sheet-search">
          <Search size={16} />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜索标题、内容、标签"
            aria-label="搜索整理页"
          />
        </label>
        <SheetCategoryPicker
          mode="filter"
          value={sheetFilter}
          onChange={setSheetFilter}
          label="整理页归类筛选"
        />
      </div>

      {hasAnyResult ? null : (
        <p className="sheet-filter-empty" role="status">
          {sheetFilter==="all" && !normalizedQuery ? "为卡片选择归类后，就能在这里回看。" : "没有找到匹配的记忆。换个词或放宽筛选看看。"}
        </p>
      )}

      <div className="sheet-grid">
        {sheetIds.map((sheetId) => {
          const sheetMemories = visibleLocalMemories.filter((memory) => memory.sheetId === sheetId);
          const sheetV2Memories = visibleV2Memories.filter((memory) => memory.sheetId === sheetId);
          if (!sheetMemories.length && !sheetV2Memories.length) return null;
          const totalCount = sheetMemories.length + sheetV2Memories.length;
          return (
            <article className="sheet-panel" data-sheet={sheetId} key={sheetId}>
              <div className="sheet-panel-head">
                <div>
                  <span className="sheet-panel-title">
                    <span className="sheet-panel-dot" aria-hidden="true" />
                    <h3>{sheetLabels[sheetId]}</h3>
                  </span>
                  <small>{sheetDescriptions[sheetId]}</small>
                </div>
                <span className="sheet-panel-chip">{totalCount}</span>
              </div>
                <div className="sheet-memory-list">
                  {sheetMemories.map((memory) => (
                    <button
                      type="button"
                      key={memory.id}
                      onClick={() => {
                        onSelectMemory(memory.id);
                        onFocusSourceRecord(memory);
                      }}
                    >
                      <strong>{memory.title}</strong>
                      <span>{memory.content}</span>
                    </button>
                  ))}
                  {sheetV2Memories.map((memory) => (
                    <button
                      className="v2-sheet-memory"
                      type="button"
                      key={memory.id}
                      onClick={() => onSelectV2Memory(memory.id)}
                    >
                      <strong>{memory.title}</strong>
                      <span>{memory.content}</span>
                      <small>
                        {memory.visibility === "private" ? "私密卡片" : "共享卡片"} ·{" "}
                        {v2MemberNames.get(memory.ownerId) ?? "成员"} 保存
                      </small>
                    </button>
                  ))}
                </div>

            </article>
          );
        })}
      </div>
    </section>
  );
}
