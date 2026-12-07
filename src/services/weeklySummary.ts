import type { Actor, GameProposal, MemoryCard, SharedRecord, SpaceData } from "../domain";

export type WeeklySummary = {
  generatedAt: string;
  records: SharedRecord[];
  memories: MemoryCard[];
  changedProposals: GameProposal[];
  partnerSignals: string[];
  followUpTopics: string[];
};

const WEEK_IN_MS = 7 * 24 * 60 * 60 * 1000;

const actorLabels: Record<Actor, string> = {
  me: "我",
  partner: "TA"
};

const sensitiveWords = ["应该", "必须", "需要", "赶紧", "一定要"];

export function generateWeeklySummary(data: SpaceData): WeeklySummary {
  const weekStart = Date.now() - WEEK_IN_MS;
  const records = data.records.filter((record) => isWithinWeek(record.createdAt, weekStart)).sort(sortByCreatedAt);
  const memories = data.memories.filter((memory) => isWithinWeek(memory.createdAt, weekStart)).sort(sortByCreatedAt);
  const changedProposals = data.proposals
    .filter(
      (proposal) =>
        proposal.status !== "active" &&
        isWithinWeek(proposal.statusChangedAt, weekStart)
    )
    .sort((left, right) => dateValue(right.statusChangedAt) - dateValue(left.statusChangedAt))
    .filter(Boolean);

  return {
    generatedAt: new Date().toISOString(),
    records,
    memories,
    changedProposals,
    partnerSignals: buildPartnerSignals(data),
    followUpTopics: buildFollowUpTopics(records, memories, changedProposals)
  };
}

export function formatSummaryLine(line: string): string {
  return sensitiveWords.reduce((current, word) => current.replaceAll(word, "可以"), line);
}

function buildPartnerSignals(data: SpaceData): string[] {
  const recordLines = data.records
    .filter((record) => record.author === "partner")
    .flatMap((record) => pickSignalLines(record.content, actorLabels[record.author]));

  const memoryLines = data.memories.flatMap((memory) => {
    const joinedTags = memory.tags.join(" ");
    if (!/(偏好|喜欢|压力|计划|想去|纪念|梗)/.test(`${joinedTags} ${memory.content}`)) return [];
    return [`TA 相关：${trimText(memory.title, 22)} - ${trimText(memory.content, 34)}`];
  });

  return uniqueLines([...recordLines, ...memoryLines]).map(formatSummaryLine);
}

function pickSignalLines(content: string, actorLabel: string): string[] {
  const buckets: Array<[RegExp, string]> = [
    [/(喜欢|想去|想吃|偏好|不喜欢)/, "偏好"],
    [/(压力|累|忙|焦虑|评审|ddl|deadline)/i, "压力"],
    [/(计划|周末|下次|以后|旅行|约|见面)/, "计划"]
  ];

  return buckets
    .filter(([pattern]) => pattern.test(content))
    .map(([, label]) => `${actorLabel} 最近提到的${label}：${trimText(content, 42)}`);
}

function buildFollowUpTopics(records: SharedRecord[], memories: MemoryCard[], proposals: GameProposal[]): string[] {
  const topics: string[] = [];
  const recentPlans = memories.filter((memory) => /计划|支线|主线|约会|旅行|想去/.test(memory.tags.join(" ") + memory.content));
  const partnerRecords = records.filter((record) => record.author === "partner");
  const completedProposals = proposals.filter((proposal) => proposal.status === "completed");

  recentPlans.forEach((memory) => {
    topics.push(`可以把「${trimText(memory.title, 14)}」留给下一次慢慢聊。`);
  });

  completedProposals.forEach((proposal) => {
    topics.push(`「${trimText(proposal.title, 14)}」已经完成，可以回看当时的共同经历。`);
  });

  if (partnerRecords.length) {
    topics.push(`TA 留下的那条记录，可以当作一个轻话题入口。`);
  }

  if (!topics.length) {
    topics.push("这周可以先保留安静，等有新的小事再放进来。");
  }

  return uniqueLines(topics).slice(0, 8).map(formatSummaryLine);
}

function sortByCreatedAt(left: { createdAt?: string }, right: { createdAt?: string }) {
  return dateValue(right.createdAt) - dateValue(left.createdAt);
}

function dateValue(value?: string): number {
  return value ? new Date(value).getTime() : 0;
}

function isWithinWeek(value: string | undefined, weekStart: number): boolean {
  const time = dateValue(value);
  return time >= weekStart && time <= Date.now();
}

function trimText(value: string, maxLength: number): string {
  return value.length > maxLength ? `${value.slice(0, maxLength)}...` : value;
}

function uniqueLines(lines: string[]): string[] {
  return Array.from(new Set(lines.filter(Boolean)));
}
