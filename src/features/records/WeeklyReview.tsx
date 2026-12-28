import { TimeBars } from "../../ui/TimeBars";
import { calendarWeek, localDateKey, monthDay, weekday } from "../../services/calendar";
import { type ReactNode } from "react";
import {
  type V2ExplicitReminder,
  type V2Member,
  type V2MemoryCard,
  type V2SummaryCadence,
  type V2SummaryPreference,
  type V2WeeklySummary,
} from "../../services/partnerSpaceClient";
import { proposalLabels, statusLabels, trimText } from "../shared/presentation";
import { describeSharedRecord } from "../../../shared/footprintVisit";
import { sheetLabels } from "../../components/SheetCategoryPicker";
import { type ProposalKind, type SheetId } from "../../domain";
import { OptionPicker } from "../../components/OptionPicker";
import { Check, Save } from "lucide-react";

export function SummaryBlock({ title, empty, children }: { title: string; empty: string; children: ReactNode }) {
  const list = Array.isArray(children) ? children.filter(Boolean) : children;
  return (
    <div className="summary-block">
      <h3>{title}</h3>
      <ul className="summary-scroll-list">
        {Array.isArray(list) && list.length === 0 ? <li className="muted-line">{empty}</li> : children}
      </ul>
    </div>
  );
}

export function HomeV2WeeklySummary({
  summary,
  members,
  activeMember,
  preference,
  isGenerating,
  onUpdatePreference
}: {
  summary: V2WeeklySummary | null;
  members: V2Member[];
  activeMember: V2Member;
  preference: V2SummaryPreference | null;
  isGenerating: boolean;
  onUpdatePreference: (options: { cadence?: V2SummaryCadence; paused?: boolean }) => void;
}) {
  const memberName = (memberId: string) => members.find((member) => member.id === memberId)?.displayName ?? "成员";

  return (
    <div className="home-v2-summary" aria-label="首页 V2 本周回看">
      <div>
        <p className="home-v2-summary-kicker">V2 账号会话 · {activeMember.displayName}</p>
        <h3>真实双人空间的安静回看</h3>
      </div>
      <SummaryPreferenceControls
        preference={preference}
        disabled={isGenerating}
        onUpdate={onUpdatePreference}
      />
      {summary ? (
        <>
          <SummaryBlock title="V2 新增共享记录" empty="账号会话这周还没有新的共享记录。">
            {summary.records.map((record) => (
              <li key={record.id}>
                <strong>{memberName(record.authorId)}</strong>：{trimText(describeSharedRecord(record), 56)}
              </li>
            ))}
          </SummaryBlock>

          <SummaryBlock title="V2 新确认的共享卡片" empty="账号会话还没有新的共享卡片。">
            {summary.memories.map((memory) => (
              <li key={memory.id}>
                {memory.title}
                {memory.sheetId ? <span>归入 {sheetLabels[memory.sheetId as SheetId]}</span> : null}
              </li>
            ))}
          </SummaryBlock>

          <SummaryBlock title="提案状态变化" empty="账号会话里的主线、支线、DLC 还很安静。">
            {summary.changedProposals.map((proposal) => (
              <li key={proposal.id}>
                {proposalLabels[proposal.kind as ProposalKind]}「{proposal.title}」{statusLabels[proposal.status]}
                {proposal.statusChangedBy ? <span>最近由 {memberName(proposal.statusChangedBy)} 操作</span> : null}
              </li>
            ))}
          </SummaryBlock>

          <SummaryBlock title="V2 可以继续聊的小话题" empty="没有新的小话题也没关系。">
            {summary.followUpTopics.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </SummaryBlock>

          {summary.partnerSignals.length ? (
            <SummaryBlock title="V2 TA 最近提到的线索" empty="还没有捕捉到相关线索。">
              {summary.partnerSignals.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </SummaryBlock>
          ) : null}

          <p className="summary-time">
            V2 最近生成：{new Date(summary.generatedAt).toLocaleString("zh-CN", { hour12: false })}
          </p>
        </>
      ) : (
        <p className="home-v2-summary-empty">
          {isGenerating ? "正在轻轻整理账号会话。" : "账号会话摘要不会自动打扰对方，想回看时再生成。"}
        </p>
      )}
    </div>
  );
}

export function HomeV2ReminderPanel({
  activeMember,
  reminders,
  memories,
  reminderTitle,
  reminderDate,
  reminderNote,
  reminderSourceMemoryId,
  disabled,
  onReminderTitleChange,
  onReminderDateChange,
  onReminderNoteChange,
  onReminderSourceMemoryChange,
  onCreateReminder,
  onDismissReminder
}: {
  activeMember: V2Member;
  reminders: V2ExplicitReminder[];
  memories: V2MemoryCard[];
  reminderTitle: string;
  reminderDate: string;
  reminderNote: string;
  reminderSourceMemoryId: string;
  disabled: boolean;
  onReminderTitleChange: (title: string) => void;
  onReminderDateChange: (date: string) => void;
  onReminderNoteChange: (note: string) => void;
  onReminderSourceMemoryChange: (memoryId: string) => void;
  onCreateReminder: () => void;
  onDismissReminder: (reminderId: string) => void;
}) {
  const memoryById = new Map(memories.map((memory) => [memory.id, memory]));

  return (
    <div className="home-v2-reminders" aria-label="首页 V2 安静提醒">
      <div>
        <p className="home-v2-summary-kicker">V2 账号会话 · {activeMember.displayName}</p>
        <h3>只提醒自己的小回看</h3>
        <p>不推送给 TA，也不会变成红点或待办。</p>
      </div>

      <div className="home-v2-reminder-form" aria-label="首页 V2 安静提醒表单">
        <input
          value={reminderTitle}
          onChange={(event) => onReminderTitleChange(event.target.value)}
          placeholder="比如：周末看看照片"
          aria-label="首页 V2 安静提醒标题"
        />
        <input
          value={reminderDate}
          onChange={(event) => onReminderDateChange(event.target.value)}
          type="date"
          aria-label="首页 V2 安静提醒日期"
        />
        <textarea
          value={reminderNote}
          onChange={(event) => onReminderNoteChange(event.target.value)}
          placeholder="给自己留一句很短的说明，可选。"
          aria-label="首页 V2 安静提醒说明"
        />
        <div className="select-label">
          <span>关联记忆，可选</span>
          <OptionPicker
            eyebrow="安静提醒"
            title="选择关联记忆"
            ariaLabel="首页 V2 安静提醒关联记忆"
            value={reminderSourceMemoryId}
            searchable={memories.length > 4}
            searchPlaceholder="搜索记忆标题或内容"
            disabled={disabled}
            options={[
              { value: "", label: "不关联卡片", description: "仅保留一条独立的安静提醒" },
              ...memories.map((memory) => ({
                value: memory.id,
                label: memory.title,
                description: trimText(memory.content, 48),
                meta: memory.sheetId ? sheetLabels[memory.sheetId] : undefined
              }))
            ]}
            onChange={(nextValue) => onReminderSourceMemoryChange(nextValue)}
          />
        </div>
        <button
          className="secondary-button full-width-button"
          type="button"
          onClick={onCreateReminder}
          disabled={disabled || !reminderTitle.trim() || !reminderDate}
        >
          <Save size={16} />
          保存安静提醒
        </button>
      </div>

      <div className="home-v2-reminder-list">
        {reminders.length ? (
          reminders.map((reminder) => {
            const sourceMemory = reminder.sourceMemoryId ? memoryById.get(reminder.sourceMemoryId) : null;
            return (
              <article className="home-v2-reminder-item" key={reminder.id}>
                <time>{new Date(reminder.remindAt).toLocaleDateString("zh-CN")}</time>
                <strong>{reminder.title}</strong>
                {reminder.note ? <p>{reminder.note}</p> : null}
                {sourceMemory ? <small>关联：{sourceMemory.title}</small> : null}
                <button className="ghost-button" type="button" onClick={() => onDismissReminder(reminder.id)} disabled={disabled}>
                  <Check size={14} />
                  先收起
                </button>
              </article>
            );
          })
        ) : (
          <p className="home-v2-summary-empty">当前视角没有主动设置的提醒。</p>
        )}
      </div>
    </div>
  );
}

function SummaryPreferenceControls({
  preference,
  disabled,
  onUpdate
}: {
  preference: V2SummaryPreference | null;
  disabled: boolean;
  onUpdate: (options: { cadence?: V2SummaryCadence; paused?: boolean }) => void;
}) {
  const cadence = preference?.cadence ?? "weekly";
  const paused = preference?.paused ?? false;
  const statusText = paused
    ? "已暂停自动节奏，仍可手动生成。"
    : cadence === "manual"
      ? "只在主动点击时生成。"
      : "每周轻回看，不推送、不红点。";

  return (
    <div className="summary-preference-controls" aria-label="低打扰摘要偏好">
      <span>{statusText}</span>
      <div>
        <button
          className={cadence === "weekly" && !paused ? "active" : ""}
          type="button"
          disabled={disabled}
          onClick={() => onUpdate({ cadence: "weekly", paused: false })}
        >
          每周回看
        </button>
        <button
          className={cadence === "manual" && !paused ? "active" : ""}
          type="button"
          disabled={disabled}
          onClick={() => onUpdate({ cadence: "manual", paused: false })}
        >
          只在我点时生成
        </button>
        <button
          className={paused ? "active" : ""}
          type="button"
          disabled={disabled}
          onClick={() => onUpdate({ paused: true })}
        >
          先暂停
        </button>
      </div>
    </div>
  );
}

export function RecordWeekChart({ records }: { records: readonly { createdAt: string }[] }) {
  const counts = new Map<string, number>();
  for (const { createdAt } of records) {
    const date = new Date(createdAt);
    if (Number.isNaN(date.getTime())) continue;
    const day = localDateKey(date);
    counts.set(day, (counts.get(day) ?? 0) + 1);
  }
  return (
    <section className="record-week-chart" aria-label="本周共享记录">
      <TimeBars bars={calendarWeek(new Date()).map(({ key, date, isToday, isFuture }) => {
        const count = counts.get(key) ?? 0;
        return {
          key, label: weekday.format(date), current: isToday, count: isFuture ? undefined : count,
          description: `${monthDay.format(date)}${isToday ? "，今天" : ""}，${isFuture ? "未到" : `${count} 条共享记录`}`
        };
      })} />
    </section>
  );
}
