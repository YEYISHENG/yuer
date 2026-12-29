import { SuggestionList } from "./SuggestionList";
import { Sparkles } from "lucide-react";
import type { Actor, MemoryVisibility, OrganizationSuggestion, SheetId, SpaceData } from "../../domain";
import { actorLabels, trimText } from "../shared/presentation";
import { createSuggestion, createMemoryCardFromSuggestion } from "../../services/localRepository";
import type { LocalInbox } from "./SuggestionInbox";

function dedupeSuggestionSeeds(suggestions: Parameters<typeof createSuggestion>[0][]) {
  const seen = new Set<string>();
  return suggestions.filter((suggestion) => {
    const fingerprint = `${suggestion.title.trim().toLowerCase()}::${suggestion.content.trim().toLowerCase()}`;
    if (seen.has(fingerprint)) return false;
    seen.add(fingerprint);
    return true;
  });
}

function createWeeklySuggestionSeeds(data: SpaceData, owner: Actor) {
  const sharedRecords = data.records.slice(0, 2).map((record) => ({
    owner,
    source: "weekly" as const,
    title: `${actorLabels[record.author]}留下的一条记录`,
    content: trimText(record.content, 72),
    tags: ["本周整理", "共享记录"],
    sheetId: /咖啡|想去|周末|下次|计划|旅行|约/.test(record.content) ? ("plans" as SheetId) : undefined
  }));

  const sharedMemories = data.memories
    .filter((memory) => memory.visibility === "shared")
    .slice(0, 2)
    .map((memory) => ({
      owner,
      source: "weekly" as const,
      title: memory.title,
      content: trimText(memory.content, 72),
      tags: ["本周整理", ...memory.tags.slice(0, 2)],
      sheetId: memory.sheetId
    }));

  return dedupeSuggestionSeeds([...sharedMemories, ...sharedRecords]).slice(0, 3);
}

export function LocalSuggestions({ workspace, suggestions }: { workspace: LocalInbox; suggestions: OrganizationSuggestion[] }) {
  const { actor: activeActor, data: spaceData, update: setSpaceData, select: setSelectedMemoryId, notify: setSummaryNotice } = workspace;
  function generateWeeklySuggestions() {
    const seeds = createWeeklySuggestionSeeds(spaceData, activeActor);
    if (!seeds.length) {
      setSummaryNotice("当前共享内容还不多，整理建议箱先保持安静。");
      return;
    }

    const suggestions = seeds.map((seed) => createSuggestion(seed));
    setSpaceData((current) => ({ ...current, suggestions: [...suggestions, ...current.suggestions] }));
    setSummaryNotice(`已为${actorLabels[activeActor]}生成 ${suggestions.length} 条整理建议。`);
  }

  function saveSuggestionAsMemory(suggestion: OrganizationSuggestion, visibility: MemoryVisibility) {
    const memory = createMemoryCardFromSuggestion(suggestion, visibility);
    setSpaceData((current) => ({
      ...current,
      suggestions: current.suggestions.filter((item) => item.id !== suggestion.id),
      memories: [memory, ...current.memories]
    }));
    setSelectedMemoryId(memory.id);
  }

  function ignoreSuggestion(suggestionId: string) {
    setSpaceData((current) => ({
      ...current,
      suggestions: current.suggestions.map((suggestion) =>
        suggestion.id === suggestionId
          ? { ...suggestion, status: "ignored", updatedAt: new Date().toISOString() }
          : suggestion
      )
    }));
  }

  return <>
    <div className="suggestion-inbox-head">
      <div>
        <p className="card-kicker">个人建议箱</p>
        <h3>{actorLabels[activeActor]}的整理建议</h3>
      </div>
      <button className="ghost-button" type="button" onClick={generateWeeklySuggestions}>
        <Sparkles size={15} />
        生成整理建议
      </button>
    </div>
    <SuggestionList items={suggestions} onSave={saveSuggestionAsMemory} onIgnore={ignoreSuggestion}
      onEdit={(item, changes) => setSpaceData(current => ({
        ...current,
        suggestions: current.suggestions.map(suggestion => suggestion.id === item.id
          ? { ...suggestion, ...changes, updatedAt: new Date().toISOString() } : suggestion)
      }))} />
  </>;
}
