import { Collection } from "../../ui/Collection";
import { SuggestionList } from "./SuggestionList";
import { useState } from "react";
import { Archive, RotateCcw, Sparkles } from "lucide-react";
import { formatScheduleTime, suggestionSourceLabels, type ApiHealth, type V2SuggestionAction } from "../shared/presentation";
import {
  ignoreV2Suggestion, listV2Suggestions, restoreV2Suggestion, runV2WeeklyOrganizationJob, saveV2SuggestionAsMemory,
  updateV2Suggestion, type V2OrganizationSuggestion
} from "../../services/partnerSpaceClient";
import type { SpaceInbox } from "./SuggestionInbox";

export function SpaceSuggestions({ space }: { space: SpaceInbox }) {
  const { id, token, content, refresh } = space;
  const { suggestions, weeklyOrganizationSchedule: schedule } = content;
  const privateCards = content.memories.filter(card => card.visibility === "private" && card.ownerId === space.member.id);
  const latestJob = content.organizationJobs.filter(job => job.source === "weekly")
    .sort((a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt))[0];
  const [authorized, setAuthorized] = useState(new Set<string>());
  const [ignored, setIgnored] = useState<V2OrganizationSuggestion[] | null>(null);
  const [action, setAction] = useState<V2SuggestionAction | null>(null);
  const [error, setError] = useState("");
  const busy = action !== null;

  function toggleAuthorization(memoryId: string) {
    setAuthorized(previous => {
      const next = new Set(previous);
      if (next.has(memoryId)) next.delete(memoryId);
      else next.add(memoryId);
      return next;
    });
  }

  async function run(operation: V2SuggestionAction, submit: () => Promise<unknown>) {
    setAction(operation);
    setError("");
    try {
      await submit();
      if (operation !== "loadingIgnoredSuggestions") {
        setIgnored(null);
        await refresh();
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "未能完成整理，请重试。");
    } finally {
      setAction(null);
    }
  }

  function generate(batchMode: "normal" | "more") {
    return run(batchMode === "more" ? "runningWeeklyMore" : "runningWeeklyJob", async () => {
      const authorizedPrivateMemoryIds = privateCards.filter(card => authorized.has(card.id)).map(card => card.id);
      await runV2WeeklyOrganizationJob(id, { authorizedPrivateMemoryIds, batchMode }, token);
      setAuthorized(new Set());
    });
  }

  function toggleIgnored() {
    if (ignored) return setIgnored(null);
    return run("loadingIgnoredSuggestions", async () => setIgnored(await listV2Suggestions(id, "ignored", token)));
  }

  return (
    <div className="v2-main-suggestion-panel" aria-label="账号整理建议">
      {error && <p role="alert" className="v2-error">{error}</p>}
      <div className="suggestion-group-heading">
        <div>
          <p className="card-kicker">{space.member.displayName}的周回顾</p>
          <h4>低打扰整理</h4>
        </div>
        <span>{suggestions.length} 条待处理</span>
      </div>
      <div className="v2-weekly-job main-v2-weekly-job" aria-label="每周整理">
        <div>
          <strong>本周整理</strong>
          <p>默认只整理共享记录和共享卡片；勾选私密卡片时，只授权本次整理。</p>
          {latestJob ? (
            <small>
              最近生成 {latestJob.generatedSuggestionIds.length} 条建议，范围：
              {latestJob.inputScope === "sharedOnly" ? "共享内容" : "共享内容 + 本次授权私密卡片"}
            </small>
          ) : null}
          {schedule ? (
            <small className="v2-schedule-note" aria-label="每周整理节奏">
              下次建议整理时间 {formatScheduleTime(schedule.nextRunAfter)}
              {schedule.canRunNow ? " · 可手动运行" : " · 安静等待"}
            </small>
          ) : null}
          <AiAvailabilityHint apiHealth={space.health} />
          {privateCards.length ? (
            <div className="v2-private-authorization compact" aria-label="一次性私密整理授权">
              <span>可选授权</span>
              <Collection items={privateCards}>{(memory) => (
                <label key={memory.id}>
                  <input
                    type="checkbox"
                    checked={authorized.has(memory.id)}
                    onChange={() => toggleAuthorization(memory.id)}
                    disabled={busy}
                  />
                  <span>{memory.title}</span>
                </label>
              )}</Collection>
            </div>
          ) : null}
        </div>
        <div className="v2-weekly-actions">
          <button type="button" onClick={() => generate("normal")} disabled={busy}>
            <Sparkles size={15} />
            {action === "runningWeeklyJob" ? "整理中" : "整理本周记录"}
          </button>
          <button className="ghost-button" type="button" onClick={() => generate("more")} disabled={busy}>
            <Sparkles size={15} />
            {action === "runningWeeklyMore" ? "再看看中" : "再看看"}
          </button>
        </div>
      </div>
      <SuggestionList items={suggestions} remote busy={busy}
        onEdit={(item, changes) => run("editingSuggestion", () => updateV2Suggestion(id, item.id, {
          title: item.title, content: item.content, tags: item.tags, ...changes,
          sheetId: "sheetId" in changes ? changes.sheetId ?? null : item.sheetId
        }, token))}
        onSave={(item, visibility) => run("savingSuggestion", () => saveV2SuggestionAsMemory(id, item.id, visibility, token))}
        onIgnore={suggestionId => run("ignoringSuggestion", () => ignoreV2Suggestion(id, suggestionId, token))}
      />
      <div className="ignored-suggestion-pocket" aria-label="已忽略建议">
        <button
          className="ghost-button"
          type="button"
          onClick={toggleIgnored}
          disabled={busy}
        >
          <Archive size={15} />
          {action === "loadingIgnoredSuggestions"
            ? "读取中"
            : ignored !== null
              ? "收起已忽略建议"
              : "查看已忽略建议"}
        </button>
        {ignored !== null ? (
          <div className="ignored-suggestion-list">
            {ignored.length ? (
              <Collection items={ignored}>{(suggestion) => (
                <article
                  className="suggestion-card ignored-suggestion-card"
                  key={suggestion.id}
                  aria-label={`已忽略建议：${suggestion.title}`}
                >
                  <span className="source-pill">{suggestionSourceLabels[suggestion.source]}</span>
                  <strong>{suggestion.title}</strong>
                  <p>{suggestion.content}</p>
                  <button
                    className="ghost-button"
                    type="button"
                    onClick={() => run("restoringSuggestion", () => restoreV2Suggestion(id, suggestion.id, token))}
                    disabled={busy}
                  >
                    <RotateCcw size={14} />
                    放回建议箱
                  </button>
                </article>
              )}</Collection>
            ) : (
              <div className="empty-suggestion compact">没有已忽略建议。</div>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function AiAvailabilityHint({
  apiHealth
}: {
  apiHealth: ApiHealth | null;
}) {
  if (apiHealth?.aiConfigured) {
    return (
      <small className="v2-ai-availability" aria-label="AI 可用性">
        本周使用 {apiHealth.model}，模型不可用时自动使用内置整理。
      </small>
    );
  }

  if (apiHealth) {
    return (
      <small className="v2-ai-availability" aria-label="AI 可用性">
        尚未配置模型，本周将使用内置整理。
      </small>
    );
  }

  return (
    <small className="v2-ai-availability" aria-label="AI 可用性">
      AI 状态：暂时无法确认，请稍后再试。
    </small>
  );
}
