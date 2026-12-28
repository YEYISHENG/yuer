import { TimeBars } from "../../ui/TimeBars";
import { GlassActivePill, useGlidingPill } from "../../ui/GlassPillBar";
import { calendarWeek, localDateKey, monthDay, weekday } from "../../services/calendar";
import { useState, type ReactNode } from "react";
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
import { DatePicker } from "../../components/DatePicker";
import { AppModal } from "../../components/AppModal";
import { Bookmark, Calendar, Check, Plus, Save } from "lucide-react";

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
  preference,
  isGenerating,
  preferenceDisabled,
  onUpdatePreference
}: {
  summary: V2WeeklySummary | null;
  members: V2Member[];
  preference: V2SummaryPreference | null;
  isGenerating: boolean;
  preferenceDisabled: boolean;
  onUpdatePreference: (options: { cadence?: V2SummaryCadence; paused?: boolean }) => void;
}) {
  const memberName = (memberId: string) => members.find((member) => member.id === memberId)?.displayName ?? "成员";

  return (
    <div className="home-v2-summary" aria-label="本周回看">
      <SummaryPreferenceControls
        preference={preference}
        disabled={isGenerating || preferenceDisabled}
        onUpdate={onUpdatePreference}
      />
      {summary ? (
        <div className="summary-editorial-sections">
          <SummaryBlock title="新增共享记录" empty="这周还没有新的共享记录。">
            {summary.records.map((record) => (
              <li key={record.id}>
                <strong>{memberName(record.authorId)}</strong>：{trimText(describeSharedRecord(record), 56)}
              </li>
            ))}
          </SummaryBlock>

          <SummaryBlock title="新确认的共享卡片" empty="还没有新的共享卡片。">
            {summary.memories.map((memory) => (
              <li key={memory.id}>
                {memory.title}
                {memory.sheetId ? <span>归入 {sheetLabels[memory.sheetId as SheetId]}</span> : null}
              </li>
            ))}
          </SummaryBlock>

          <SummaryBlock title="提案状态变化" empty="主线、支线、DLC 这周都很安静。">
            {summary.changedProposals.map((proposal) => (
              <li key={proposal.id}>
                {proposalLabels[proposal.kind as ProposalKind]}「{proposal.title}」{statusLabels[proposal.status]}
                {proposal.statusChangedBy ? <span>最近由 {memberName(proposal.statusChangedBy)} 操作</span> : null}
              </li>
            ))}
          </SummaryBlock>

          <SummaryBlock title="可以继续聊的小话题" empty="没有新的小话题也没关系。">
            {summary.followUpTopics.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </SummaryBlock>

          {summary.partnerSignals.length ? (
            <SummaryBlock title="TA 最近提到的线索" empty="还没有捕捉到相关线索。">
              {summary.partnerSignals.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </SummaryBlock>
          ) : null}

          <p className="summary-time">
            最近整理：{new Date(summary.generatedAt).toLocaleString("zh-CN", { hour12: false })}
          </p>
        </div>
      ) : (
        <p className="home-v2-summary-empty">
          {isGenerating ? "正在轻轻整理本周动态…" : "点右上角即可汇总这周的新记录与小话题。"}
        </p>
      )}
    </div>
  );
}

export function HomeV2ReminderPanel({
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
  onCreateReminder: () => Promise<boolean>;
  onDismissReminder: (reminderId: string) => void;
}) {
  const [composerOpen, setComposerOpen] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const memoryById = new Map(memories.map((memory) => [memory.id, memory]));

  function formatReminderDate(value: string) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return date.toLocaleDateString("zh-CN", { month: "short", day: "numeric", weekday: "short" });
  }

  return (
    <section className="reminder-card home-v2-reminders" aria-label="安静提醒">
      <div className="reminder-card-head">
        <div>
          <h2>安静提醒</h2>
          <p>仅自己可见，不推送给 TA。</p>
        </div>
        <button
          type="button"
          className="secondary-button compact-action-btn"
          disabled={disabled}
          onClick={() => {
            setSaveError(null);
            setComposerOpen(true);
          }}
        >
          <Plus size={15} />
          添一条
        </button>
      </div>

      <div className="home-v2-reminder-list">
        {reminders.length ? (
          reminders.map((reminder) => {
            const sourceMemory = reminder.sourceMemoryId ? memoryById.get(reminder.sourceMemoryId) : null;
            return (
              <article className="home-v2-reminder-item" key={reminder.id}>
                <div className="reminder-item-copy">
                  <div className="reminder-item-meta">
                    <time dateTime={reminder.remindAt}>
                      <Calendar size={12} aria-hidden="true" />
                      {formatReminderDate(reminder.remindAt)}
                    </time>
                    {sourceMemory ? (
                      <span className="reminder-memory-chip">
                        <Bookmark size={11} aria-hidden="true" />
                        {sourceMemory.title}
                      </span>
                    ) : null}
                  </div>
                  <strong>{reminder.title}</strong>
                  {reminder.note ? <p>{reminder.note}</p> : null}
                </div>
                <button
                  className="ghost-button compact-action-btn reminder-dismiss-btn"
                  type="button"
                  onClick={() => onDismissReminder(reminder.id)}
                  disabled={disabled}
                >
                  <Check size={14} />
                  收起
                </button>
              </article>
            );
          })
        ) : (
          <p className="reminder-empty-line">还没有留给自己的小提醒，需要时点右上角记一句。</p>
        )}
      </div>

      {composerOpen ? (
        <AppModal
          label="新建安静提醒"
          title="新建安静提醒"
          eyebrow="仅自己可见"
          onClose={() => setComposerOpen(false)}
        >
          {(close) => (
            <div className="home-v2-reminder-form" aria-label="安静提醒表单">
              <label className="reminder-field">
                <span>提醒内容</span>
                <input
                  value={reminderTitle}
                  onChange={(event) => onReminderTitleChange(event.target.value)}
                  placeholder="比如：周末看看照片"
                  aria-label="安静提醒标题"
                  disabled={disabled}
                />
              </label>

              <div className="reminder-field">
                <span>提醒日期</span>
                <DatePicker
                  value={reminderDate}
                  onChange={onReminderDateChange}
                  eyebrow="安静提醒"
                  title="选择提醒日期"
                  ariaLabel="安静提醒日期"
                  placeholder="选择提醒日期"
                  disabled={disabled}
                />
              </div>

              <label className="reminder-field">
                <span>补充说明，可选</span>
                <textarea
                  value={reminderNote}
                  onChange={(event) => onReminderNoteChange(event.target.value)}
                  placeholder="给自己留一句很短的说明"
                  aria-label="安静提醒说明"
                  disabled={disabled}
                />
              </label>

              <div className="reminder-field">
                <span>关联记忆，可选</span>
                <OptionPicker
                  eyebrow="安静提醒"
                  title="选择关联记忆"
                  ariaLabel="安静提醒关联记忆"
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

              {saveError ? <p className="v2-error" role="alert">{saveError}</p> : null}
              <footer className="modal-footer">
                <button className="ghost-button" type="button" onClick={close}>
                  取消
                </button>
                <button
                  className="primary-button"
                  type="button"
                  onClick={async () => {
                    setSaveError(null);
                    try {
                      if (await onCreateReminder()) close();
                    } catch (caught) {
                      setSaveError(caught instanceof Error ? caught.message : "创建安静提醒失败。");
                    }
                  }}
                  disabled={disabled || !reminderTitle.trim() || !reminderDate}
                >
                  <Save size={15} />
                  保存安静提醒
                </button>
              </footer>
            </div>
          )}
        </AppModal>
      ) : null}
    </section>
  );
}

const PREFERENCE_OPTIONS = [
  { key: "weekly", label: "每周回看", payload: { cadence: "weekly" as V2SummaryCadence, paused: false } },
  { key: "manual", label: "手动生成", payload: { cadence: "manual" as V2SummaryCadence, paused: false } },
  { key: "paused", label: "先暂停", payload: { paused: true } },
] as const;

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
  const activeIndex = paused ? 2 : cadence === "manual" ? 1 : 0;
  const statusText = paused
    ? "已暂停每周节奏，仍可随时手动生成。"
    : cadence === "manual"
      ? "只在主动点击时生成，不打扰对方。"
      : "每周轻回看，不推送、不红点。";

  const pill = useGlidingPill<HTMLDivElement>({
    activeIndex,
    itemCount: PREFERENCE_OPTIONS.length,
    onSelectIndex: (index) => {
      if (disabled) return;
      const option = PREFERENCE_OPTIONS[index];
      if (option && index !== activeIndex) onUpdate(option.payload);
    },
  });

  return (
    <div className="summary-preference-controls" aria-label="低打扰摘要偏好">
      <div
        ref={pill.containerRef}
        className="summary-cadence-segment glass-segment-track glass-pill-bar"
        role="group"
        aria-label="回看节奏"
        {...pill.pointerHandlers}
      >
        <GlassActivePill
          pillRef={pill.pillRef}
          style={pill.pillStyle}
          ready={pill.isReady}
          gliding={pill.isGliding}
          dragging={pill.isDragging}
          variant="segment"
        />
        {PREFERENCE_OPTIONS.map((option, index) => {
          const active = index === activeIndex;
          return (
            <button
              key={option.key}
              className={active ? "active" : ""}
              type="button"
              aria-pressed={active}
              disabled={disabled}
              onClick={() => {
                if (!active) onUpdate(option.payload);
              }}
            >
              {option.label}
            </button>
          );
        })}
      </div>
      <span className="summary-preference-caption">{statusText}</span>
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
