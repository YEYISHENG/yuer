import { useState, type Dispatch, type SetStateAction } from "react";
import { Search, Sparkles } from "lucide-react";
import type { Actor, SpaceData } from "../../domain";
import { AppModal } from "../../components/AppModal";
import { askAi, type AiAnswer, type AiAnswerSuggestion, type AiQuestionContextItem } from "../../services/aiClient";
import { createV2Suggestion, type V2Member, type V2SpaceContent } from "../../services/partnerSpaceClient";
import { createSuggestion } from "../../services/localRepository";
import { describeSharedRecord } from "../../../shared/footprintVisit";
import { actorLabels, type AiQuestionContextSummary, type ApiHealth } from "../shared/presentation";
import { LocalSuggestions } from "./LocalSuggestions";
import { SpaceSuggestions } from "./SpaceSuggestions";

export type LocalInbox = {
  kind: "local";
  actor: Actor;
  data: SpaceData;
  update: Dispatch<SetStateAction<SpaceData>>;
  select: (id: string) => void;
  notify: (text: string) => void;
};

export type SpaceInbox = {
  kind: "space";
  id: string;
  token: string;
  member: V2Member;
  content: Pick<V2SpaceContent, "memories" | "records" | "suggestions" | "organizationJobs" | "weeklyOrganizationSchedule">;
  refresh: () => Promise<void>;
  health: ApiHealth | null;
};

function looksLikeRelationshipJudgment(question: string) {
  return /(谁对谁错|对不对|爱不爱|是不是不在乎|该不该|应该怎么回|怎么拿捏|操控|分手|真实想法|责任|关系好坏|关系健康|评分)/.test(
    question
  );
}

function buildAiQuestionContext(data: SpaceData, actor: Actor): AiQuestionContextItem[] {
  const sharedRecordContext = data.records.slice(0, 6).map((record) => ({
    type: "sharedRecord" as const,
    title: `${actorLabels[record.author]}的共享记录`,
    content: record.content,
    tags: ["共享记录"]
  }));

  const memoryContext = data.memories
    .filter((memory) => memory.visibility === "shared" || memory.owner === actor)
    .slice(0, 12)
    .map((memory) => ({
      type: memory.visibility === "shared" ? ("sharedMemory" as const) : ("privateMemory" as const),
      title: memory.title,
      content: memory.content,
      tags: memory.tags
    }));

  return [...memoryContext, ...sharedRecordContext].slice(0, 18);
}

function summarizeAiQuestionContext(context: AiQuestionContextItem[]): AiQuestionContextSummary {
  return {
    total: context.length,
    sharedRecords: context.filter((item) => item.type === "sharedRecord").length,
    sharedMemories: context.filter((item) => item.type === "sharedMemory").length,
    privateMemories: context.filter((item) => item.type === "privateMemory").length
  };
}

export function SuggestionInbox({ workspace, emailUserId }: { workspace: LocalInbox | SpaceInbox; emailUserId?: string }) {
  const [suggestionInboxOpen, setSuggestionInboxOpen] = useState(false);
  const [aiOrganizeTab, setAiOrganizeTab] = useState<"ask" | "inbox">("ask");
  const [aiQuestion, setAiQuestion] = useState("");
  const [aiAnswer, setAiAnswer] = useState<AiAnswer | null>(null);
  const [aiQuestionContextSummary, setAiQuestionContextSummary] = useState<AiQuestionContextSummary | null>(null);
  const [isAskingAi, setIsAskingAi] = useState(false);
  const [aiQuestionError, setAiQuestionError] = useState<string | null>(null);
  const space = workspace.kind === "space";
  const name = space ? workspace.member.displayName : actorLabels[workspace.actor];
  const local = space ? [] : workspace.data.suggestions
    .filter(item => item.owner === workspace.actor && item.status === "pending")
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const pendingSuggestionCount = space ? workspace.content.suggestions.length : local.length;

  async function askOrganizationQuestion() {
    if (!aiQuestion.trim()) return;
    setIsAskingAi(true);
    setAiQuestionError(null);
    setAiAnswer(null);
    setAiQuestionContextSummary(null);

    try {
      const context = workspace.kind === "space" ? [
        ...workspace.content.memories.filter(item => item.visibility === "shared").slice(0, 12).map(item => ({
          type: "sharedMemory" as const, title: item.title.slice(0, 80), content: item.content.slice(0, 600),
          tags: item.tags.slice(0, 6).map(tag => tag.slice(0, 20))
        })),
        ...workspace.content.records.slice(0, 6).map(item => ({
          type: "sharedRecord" as const, content: describeSharedRecord(item).slice(0, 600)
        }))
      ] : buildAiQuestionContext(workspace.data, workspace.actor);
      const answer = await askAi(aiQuestion.trim(), context, emailUserId);
      setAiAnswer(answer);
      setAiQuestionContextSummary(summarizeAiQuestionContext(context));
    } catch (caught) {
      setAiQuestionError(caught instanceof Error ? caught.message : "AI 暂时没有回答。");
    } finally {
      setIsAskingAi(false);
    }
  }

  async function convertAiAnswerToSuggestion(suggestion: AiAnswerSuggestion) {
    const input = {
      source: "aiQuestion" as const, title: suggestion.title, content: suggestion.content,
      tags: suggestion.tags.length ? suggestion.tags : ["问 AI"], sheetId: suggestion.sheetId
    };
    setIsAskingAi(true);
    setAiQuestionError(null);
    try {
      if (workspace.kind === "space") {
        await createV2Suggestion(workspace.id, input, workspace.token);
        await workspace.refresh();
      } else {
        const saved = createSuggestion({ ...input, owner: workspace.actor });
        workspace.update(current => ({ ...current, suggestions: [saved, ...current.suggestions] }));
      }
      setAiAnswer(current => current && { ...current, suggestion: undefined });
      setAiOrganizeTab("inbox");
    } catch {
      setAiQuestionError("建议保存失败，请重试。");
    } finally {
      setIsAskingAi(false);
    }
  }

  return (
    <>
      <button
        className={space ? "ghost-button" : "secondary-button compact-action-btn"}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={suggestionInboxOpen}
        onClick={() => setSuggestionInboxOpen(true)}
        aria-label="AI 整理"
      >
        <Sparkles size={15} />
        {space ? "整理" : "AI 整理"}
        {pendingSuggestionCount > 0 ? <span className="pill-badge">{pendingSuggestionCount}</span> : null}
      </button>
      {suggestionInboxOpen ? (
        <AppModal
          label="整理建议箱"
          eyebrow={`${name}的卡片库`}
          title="AI 整理"
          className="ai-organize-modal"
          onClose={() => setSuggestionInboxOpen(false)}
        >
          {(close) => (
            <div className="ai-organize-modal-body">
              <div className="kind-selector ai-organize-tabs" role="tablist" aria-label="AI 整理模式">
                <button
                  type="button"
                  role="tab"
                  aria-selected={aiOrganizeTab === "ask"}
                  className={aiOrganizeTab === "ask" ? "active" : ""}
                  onClick={() => setAiOrganizeTab("ask")}
                >
                  问 AI 回看
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={aiOrganizeTab === "inbox"}
                  className={aiOrganizeTab === "inbox" ? "active" : ""}
                  onClick={() => setAiOrganizeTab("inbox")}
                >
                  整理建议箱{pendingSuggestionCount > 0 ? ` (${pendingSuggestionCount})` : ""}
                </button>
              </div>

              {aiOrganizeTab === "ask" ? (
                <div className="ai-question-box" aria-label="问 AI 整理">
                  {space ? <small>仅发送问题、近期共享卡片和共享记录给你选择的服务商。</small> : null}
                  <textarea
                    value={aiQuestion}
                    onChange={(event) => setAiQuestion(event.target.value)}
                    placeholder="比如：最近 TA 提到过哪些计划？"
                    aria-label="AI 整理问题"
                  />
                  {looksLikeRelationshipJudgment(aiQuestion) ? (
                    <p className="ai-boundary-hint">
                      这个问题可能带有关系判断。AI 会尽量改成记录回看，不判断谁对谁错。
                    </p>
                  ) : null}
                  <button className="secondary-button full-width-button" type="button" onClick={askOrganizationQuestion} disabled={!aiQuestion.trim() || isAskingAi}>
                    <Search size={16} />
                    {isAskingAi ? "整理中" : "问 AI 整理一下"}
                  </button>
                  {aiQuestionError ? <p className="ai-question-error">{aiQuestionError}</p> : null}
                  {aiAnswer ? (
                    <article className="ai-answer-card">
                      <p>{aiAnswer.answer}</p>
                      {aiQuestionContextSummary ? (
                        <small className="ai-context-summary">
                          {aiQuestionContextSummary.total
                            ? `本次只参考：共享记录 ${aiQuestionContextSummary.sharedRecords} 条、共享卡片 ${aiQuestionContextSummary.sharedMemories} 张、我的私密卡片 ${aiQuestionContextSummary.privateMemories} 张。`
                            : "本次没有可引用材料，AI 只会按整理边界给出温和回应。"}
                        </small>
                      ) : null}
                      {aiAnswer.suggestion ? (
                        <button
                          type="button"
                          disabled={isAskingAi}
                          onClick={() => void convertAiAnswerToSuggestion(aiAnswer.suggestion!)}
                        >
                          <Sparkles size={15} />
                          转为整理建议
                        </button>
                      ) : null}
                    </article>
                  ) : null}
                </div>
              ) : (
                <div className="ai-organize-inbox-pane">
                  {space ? <SpaceSuggestions space={workspace} /> : <LocalSuggestions workspace={workspace} suggestions={local} />}
                  {!pendingSuggestionCount && (
                    <div className="empty-suggestion">
                      <Sparkles size={17} />
                      <span>{space ? "暂无待处理建议。" : "这里先保持安静。可以手动生成一次整理。"}</span>
                    </div>
                  )}
                </div>
              )}
              <footer className="modal-footer">
                <button type="button" className="ghost-button" onClick={close}>返回</button>
              </footer>
            </div>
          )}
        </AppModal>
      ) : null}
    </>
  );
}
