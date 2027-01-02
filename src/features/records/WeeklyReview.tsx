import { ReminderRow } from "./ReminderRow";
import type { useReminderActions } from "./useReminderActions";
import { Collection, useBatch } from "../../ui/Collection";
import { RollingCount } from "../../ui/RollingCount";
import { captureExpandOrigin, type SharedExpandOrigin } from "../../ui/sharedExpand";
import { spotlightHandlers } from "../../ui/useSpotlight";
import { TimeBars } from "../../ui/TimeBars";
import { GlassActivePill, useGlidingPill } from "../../ui/GlassPillBar";
import { calendarWeek, localDateKey, monthDay, weekday } from "../../services/calendar";
import { useRef, useState, type ReactNode } from "react";
import {
  type V2ExplicitReminder,
  type V2GameProposal,
  type V2Member,
  type V2MemoryCard,
  type V2SummaryCadence,
  type V2SummaryPreference,
  type V2WeeklySummary,
} from "../../services/partnerSpaceClient";
import type { WeeklySummary } from "../../services/weeklySummary";
import { actorLabels, proposalLabels, statusLabels, trimText } from "../shared/presentation";
import { describeSharedRecord } from "../../../shared/footprintVisit";
import { sheetLabels } from "../../components/SheetCategoryPicker";
import { type SheetId } from "../../domain";
import { OptionPicker } from "../../components/OptionPicker";
import { DatePicker } from "../../components/DatePicker";
import { AppModal } from "../../components/AppModal";
import { Bookmark, Calendar, Check, Plus, Save, Swords } from "lucide-react";
import type { NextQuestGuide, ProposalLike } from "../ideas/proposalStages";

function SummaryBlock({ title, children }: { title: string; children: ReactNode[] }) {
  const [expanded, setExpanded] = useState(false);
  const batch = useBatch(children.length, String(expanded));
  if (!children.length) return null;
  const previewCount = 3;
  return (
    <div className="summary-block">
      <h3>{title}</h3>
      <ul>{children.slice(0, expanded ? batch.limit : previewCount)}</ul>
      {expanded && batch.more}
      {children.length > previewCount && (
        <button type="button" className="summary-expand" aria-expanded={expanded}
          onClick={() => setExpanded(value => !value)}>
          {expanded ? "收起" : `查看全部 ${children.length} 条`}
        </button>
      )}
    </div>
  );
}

export function WeeklyReview({
  onArchive, records, summary, members, isGenerating, onGenerate, error
}: {
  onArchive: (day?:string) => void;
  records: readonly { createdAt: string }[];
  summary: WeeklySummary | V2WeeklySummary | null;
  members?: V2Member[];
  isGenerating: boolean;
  onGenerate: () => void;
  error: string | null;
}) {
  const [open, setOpen] = useState(false);
  const summaryExpandOriginRef = useRef<SharedExpandOrigin | undefined>(undefined);
  const memberName = (id: string) => members?.find(member => member.id === id)?.displayName ?? "成员";
  const hasActivity = summary && (summary.records.length || summary.memories.length || summary.changedProposals.length);

  return (
    <section className="summary-card glass-spotlight" aria-label="本周值得回看" {...spotlightHandlers()}>
      <div className="summary-title-row">
        <h2 className="section-title">共同记录</h2>
        <div className="summary-actions">
          <button type="button" className="ghost-button summary-archive-btn" aria-label="全部记录" aria-description={`共 ${records.length} 条共享记录`} onClick={()=>onArchive()}>
            <span>全部记录</span>
            <span className="glass-count-chip"><RollingCount value={records.length} /></span>
          </button>
          <button
            className="ghost-button"
            type="button"
            onClick={(event) => {
              summaryExpandOriginRef.current = captureExpandOrigin(event.currentTarget);
              setOpen(true);
            }}
            aria-haspopup="dialog"
          >
            本周摘要
          </button>
        </div>
      </div>
      <RecordWeekChart onArchive={onArchive} records={records} />
      {open && (
        <AppModal
          className="weekly-modal"
          label="本周摘要"
          title="本周摘要"
          expandOrigin={summaryExpandOriginRef.current}
          onClose={() => {
            summaryExpandOriginRef.current = undefined;
            setOpen(false);
          }}
        >
      {error && <p role="alert" className="v2-error">{error}</p>}
      {!summary ? (
        <p className="summary-empty">{isGenerating ? "正在整理近七天的动态…" : "生成摘要后，可回看近七天的共同动态。"}</p>
      ) : (
        <div className="summary-editorial-sections">
          {hasActivity ? (
            <>
              <div className="summary-time">
                <strong>近七天</strong>
                <time dateTime={summary.generatedAt}>
                  {new Date(summary.generatedAt).toLocaleString("zh-CN", {
                    month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false
                  })} 整理
                </time>
              </div>
              <SummaryBlock title="新增共享记录">
                {summary.records.map(record => (
                  <li key={record.id}>
                    <strong>{"authorId" in record ? memberName(record.authorId) : actorLabels[record.author]}</strong>
                    ：{trimText(describeSharedRecord(record), 72)}
                  </li>
                ))}
              </SummaryBlock>
              <SummaryBlock title={members ? "新确认的共享卡片" : "新确认的记忆卡片"}>
                {summary.memories.map(memory => (
                  <li key={memory.id}>
                    {memory.title}
                    {memory.sheetId && <span>归入 {sheetLabels[memory.sheetId as SheetId]}</span>}
                  </li>
                ))}
              </SummaryBlock>
              <SummaryBlock title="提案状态变化">
                {summary.changedProposals.map(proposal => (
                  <li key={proposal.id}>
                    {proposalLabels[proposal.kind]}「{proposal.title}」{statusLabels[proposal.status]}
                    {proposal.statusChangedBy && (
                      <span>最近由 {"spaceId" in proposal ? memberName(proposal.statusChangedBy) : actorLabels[proposal.statusChangedBy]} 操作</span>
                    )}
                  </li>
                ))}
              </SummaryBlock>
            </>
          ) : <p className="summary-empty">近七天还没有新动态。</p>}
          <SummaryBlock title="TA 提到的线索">
            {summary.partnerSignals.map(line => <li key={line}>{line}</li>)}
          </SummaryBlock>
          {hasActivity ? (
            <SummaryBlock title="可以继续聊的小话题">
              {summary.followUpTopics.map(line => <li key={line}>{line}</li>)}
            </SummaryBlock>
          ) : null}
        </div>
      )}
      <footer className="modal-footer">
        <button className="primary-button" type="button" onClick={onGenerate} disabled={isGenerating}>
          {isGenerating ? "生成中…" : "生成本周摘要"}
        </button>
      </footer>
      </AppModal>
      )}
    </section>
  );
}

export function QuestGuideBanner({
  guide,
  disabled = false,
  onOpenProposal,
  onCompleteStep
}: {
  guide: NextQuestGuide<ProposalLike>;
  disabled?: boolean;
  onOpenProposal: (proposalId: string) => void;
  onCompleteStep: (proposalId: string, stageId: string, stepId: string, element:HTMLElement) => void;
}) {
  return (
    <article className="quest-guide-card" aria-label="当前副本下一步引导">
      <div className="quest-guide-copy">
        <div className="quest-guide-meta">
          <span className="proposal-kind-pill" data-kind={guide.proposal.kind}>
            {proposalLabels[guide.proposal.kind]}引导
          </span>
          <button
            type="button"
            className="quest-guide-source-link"
            onClick={() => onOpenProposal(guide.proposal.id)}
          >
            <Swords size={12} aria-hidden="true" />
            {guide.proposal.title}
          </button>
          <small>
            {guide.stage.title} · {guide.done}/{guide.total}
          </small>
        </div>
        <strong>{guide.step.title}</strong>
      </div>
      <button
        type="button"
        className="secondary-button reminder-dismiss-btn"
        disabled={disabled}
        onClick={event => onCompleteStep(guide.proposal.id, guide.stage.id, guide.step.id,event.currentTarget)}
      >
        <Check size={14} />
        完成
      </button>
    </article>
  );
}

export function HomeV2ReminderPanel({
  reminders,
  memories,
  proposals = [],
  nextQuestGuide = null,
  actions,
  disabled,
  onOpenProposal,
  onCompleteQuestStep
}: {
  reminders: V2ExplicitReminder[];
  memories: V2MemoryCard[];
  proposals?: V2GameProposal[];
  nextQuestGuide?: NextQuestGuide<ProposalLike> | null;
  actions: ReturnType<typeof useReminderActions>;
  disabled: boolean;
  onOpenProposal?: (proposalId: string) => void;
  onCompleteQuestStep?: (proposalId: string, stageId: string, stepId: string, element:HTMLElement) => void;
}) {
  const [editing,setEditing]=useState<{item:V2ExplicitReminder;row:HTMLElement;draft:typeof actions.draft}>();
  const draft=editing?.draft??actions.draft;
  function setDraft(next:typeof draft){
    if(editing)setEditing({...editing,draft:next});else actions.setDraft(next);
  }
  function closeComposer(){setEditing(undefined);setComposerOpen(false);}
  const [composerOpen, setComposerOpen] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const memoryById = new Map(memories.map((memory) => [memory.id, memory]));
  const proposalById = new Map(proposals.map((proposal) => [proposal.id, proposal]));

  function formatReminderDate(value: string) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return date.toLocaleString("zh-CN", { month: "short", day: "numeric", weekday: "short", ...(value.includes("T") ? {hour:"2-digit",minute:"2-digit"} : {}) });
  }

  return (
    <section className="reminder-card home-v2-reminders glass-spotlight" aria-label="安静提醒" {...spotlightHandlers()}>
      <div className="reminder-card-head">
        <div>
          <h2 className="section-title">安静提醒</h2>
          <p>仅自己可见，不推送给 TA。</p>
        </div>
        <button
          type="button"
          className="secondary-button"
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
        {nextQuestGuide && onOpenProposal && onCompleteQuestStep ? (
          <QuestGuideBanner
            guide={nextQuestGuide}
            disabled={disabled}
            onOpenProposal={onOpenProposal}
            onCompleteStep={onCompleteQuestStep}
          />
        ) : null}
        {actions.undoable.map(row=><div key={row.seq} role="status">
          {row.op.type==="reminder" && row.op.remove?"已移出提醒":"已延后"}
          <button type="button" className="ghost-button" onClick={()=>void actions.undo(row.seq!)}>撤销</button>
        </div>)}
        {actions.error && <p role="alert" className="v2-error">{actions.error}</p>}
        {actions.pending.map(row=>(
          <article key={row.id} className="home-v2-reminder-item">
            <div className="reminder-item-copy">
              <strong>{row.draft.title}</strong>
              <small role={row.error?"alert":"status"}>{row.error || "同步中…"}</small>
            </div>
            {row.error && <button type="button" className="ghost-button" onClick={()=>{
              actions.restore(row);
              setSaveError(null);
              setComposerOpen(true);
            }}>恢复编辑</button>}
          </article>
        ))}
        {reminders.length ? (
          <Collection items={[...reminders].sort((a,b) => a.remindAt.localeCompare(b.remindAt))} initial={3} step={12}>{(reminder) => {
            const sourceMemory = reminder.sourceMemoryId ? memoryById.get(reminder.sourceMemoryId) : null;
            const sourceProposal = reminder.sourceProposalId ? proposalById.get(reminder.sourceProposalId) : null;
            return (
              <ReminderRow key={reminder.id} disabled={disabled} label={sourceProposal && reminder.sourceStepId?"完成":"收起"}
                defer={()=>void actions.defer(reminder)} complete={element=>void actions.dismiss(reminder,element,"swipe")}
                edit={row=>{
                  setEditing({row,item:reminder,draft:{title:reminder.title,note:reminder.note,date:reminder.remindAt.length===10?reminder.remindAt:localDateKey(new Date(reminder.remindAt)),memoryId:reminder.sourceMemoryId??""}});
                  setSaveError(null);setComposerOpen(true);
                }}>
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
                    {sourceProposal ? (
                      <span className="reminder-memory-chip">
                        <Swords size={11} aria-hidden="true" />
                        {sourceProposal.title}
                      </span>
                    ) : null}
                  </div>
                  <strong>{reminder.title}</strong>
                  {reminder.note ? <p>{reminder.note}</p> : null}
                  {reminder.adjustment && <small>{reminder.adjustment}</small>}
                </div>
                <button
                  className="ghost-button reminder-dismiss-btn"
                  type="button"
                  onClick={event => actions.dismiss(reminder,event.currentTarget)}
                  disabled={disabled}
                >
                  <Check size={14} />
                  {sourceProposal && reminder.sourceStepId ? "完成" : "收起"}
                </button>
              </ReminderRow>
            );
          }}</Collection>
        ) : nextQuestGuide || actions.pending.length ? null : (
          <p className="reminder-empty-line">还没有待办提醒。</p>
        )}
      </div>

      {composerOpen ? (
        <AppModal
          label={editing?"编辑安静提醒":"新建安静提醒"}
          title={editing?"编辑安静提醒":"新建安静提醒"}
          eyebrow="仅自己可见"
          onClose={closeComposer}
        >
          {(close) => (
            <div className="home-v2-reminder-form" aria-label="安静提醒表单">
              <label className="reminder-field">
                <span>提醒内容</span>
                <input
                  value={draft.title}
                  onChange={(event) => setDraft({...draft,title:event.target.value})}
                  placeholder="比如：周末看看照片"
                  aria-label="安静提醒标题"
                  disabled={disabled}
                />
              </label>

              <div className="reminder-field">
                <span>提醒日期</span>
                <DatePicker
                  value={draft.date}
                  onChange={(date)=>setDraft({...draft,date})}

                  title="选择提醒日期"
                  ariaLabel="安静提醒日期"
                  placeholder="选择提醒日期"
                  disabled={disabled}
                />
              </div>

              <label className="reminder-field">
                <span>补充说明，可选</span>
                <textarea
                  value={draft.note}
                  onChange={(event) => setDraft({...draft,note:event.target.value})}
                  placeholder="给自己留一句很短的说明"
                  aria-label="安静提醒说明"
                  disabled={disabled}
                />
              </label>

              {!editing && <div className="reminder-field">
                <span>关联记忆，可选</span>
                <OptionPicker
                  eyebrow="安静提醒"
                  title="选择关联记忆"
                  ariaLabel="安静提醒关联记忆"
                  value={draft.memoryId}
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
                  onChange={(nextValue) => setDraft({...draft,memoryId:nextValue})}
                />
              </div>}
              {editing && <button type="button" className="danger-button" onClick={()=>{
                void actions.dismiss(editing.item,editing.row,"delete");
                closeComposer();
              }}>仅删除提醒</button>}

              {saveError ? <p className="v2-error" role="alert">{saveError}</p> : null}
              <footer className="modal-footer">
                <button className="ghost-button" type="button" onClick={close}>
                  取消
                </button>
                <button
                  className="primary-button"
                  type="button"
                  onClick={async () => {
                    const error=editing?await actions.update(editing.item,draft):await actions.create();
                    setSaveError(error);
                    if(!error)closeComposer();
                  }}
                  disabled={disabled || !draft.title.trim() || !draft.date}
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

export function summaryPreferenceLabel(preference: V2SummaryPreference | null) {
  return PREFERENCE_OPTIONS.find(option => option.key === (preference?.paused ? "paused" : preference?.cadence))?.label ?? PREFERENCE_OPTIONS[0].label;
}

export function SummaryPreferenceControls({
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

function RecordWeekChart({ records,onArchive }: { onArchive:(day:string)=>void; records: readonly { createdAt: string }[] }) {
  const counts = new Map<string, number>();
  for (const { createdAt } of records) {
    const date = new Date(createdAt);
    if (Number.isNaN(date.getTime())) continue;
    const day = localDateKey(date);
    counts.set(day, (counts.get(day) ?? 0) + 1);
  }
  const week = calendarWeek(new Date());
  const bars = week.map(({ key, date, isToday, isFuture }) => {
    const count = isFuture ? undefined : counts.get(key) ?? 0;
    return {
      key, onOpen:count ? ()=>onArchive(key) : undefined, label: weekday.format(date), current: isToday, count,
      description: `${monthDay.format(date)}${isToday ? "，今天" : ""}，${isFuture ? "未到" : `${count} 条共享记录`}`
    };
  });
  const total = bars.reduce((sum, bar) => sum + (bar.count ?? 0), 0);
  return (
    <section className="record-week-chart" aria-label="本周共享记录">
      <div className="week-caption">
        <span>{monthDay.format(week[0].date)} – {monthDay.format(week[6].date)}</span>
        <strong>本周共 <RollingCount value={total}/> 条</strong>
      </div>
      <TimeBars bars={bars} />
    </section>
  );
}
