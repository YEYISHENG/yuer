import { GlassProgress } from "../../ui/GlassProgress";
import { GlassDualRatingCard } from "../../ui/GlassRating";
import { RollingCount } from "../../ui/RollingCount";
import { captureExpandOrigin, type SharedExpandOrigin } from "../../ui/sharedExpand";
import { spotlightHandlers } from "../../ui/useSpotlight";
import { Fragment, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronRight,
  Lock,
  MapPin,
  Plus,
  Search,
  Swords,
  X
} from "lucide-react";
import { OptionPicker } from "../../components/OptionPicker";
import { FilterRow, useBatch } from "../../ui/Collection";
import { anniversaryClock, localDate, daysUntil, workActions, workLabels, workStatusLabels, type WorkKind } from "../../../shared/memoryJournal";
import type {
  V2GameProposal,
  V2MediaAsset,
  V2Member,
  V2MemoryCard,
  V2MemoryVisibility,
  V2SharedCardNotice,
  V3FootprintArea
} from "../../services/partnerSpaceClient";
import { AppModal, type ClosePolicy } from "../../components/AppModal";
import { V2MediaLink } from "../shared/SpaceMedia";
import {
  categoryOf,
  journalCategories,
  journalDescriptions,
  journalLabels,
  planUpcoming,
  progressInfo,
  type JournalFilter
} from "./journalPresentation";
import { MemoryJournalEditor, MemoryPhoto } from "./MemoryJournalEditor";
import { MediaPosterShelf } from "./MediaPosterShelf";
import { type JournalWrite } from "./journalWrite";
import { WorkCover } from "./WorkPicker";
import "./memoryJournal.css";

export type JournalWorkspace = {
  spaceId: string;
  token: string;
  areas: V3FootprintArea[];
  error: string | null;
  save: (data: JournalWrite, original?: V2MemoryCard) => Promise<V2MemoryCard>;
  togglePlan: (card: V2MemoryCard) => Promise<void>;
  onOpenArea: (id: string) => void;
};

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"] as const;

function calendarDate(card: V2MemoryCard) {
  if (card.journal?.date) return card.journal.date;
  const recorded = new Date(card.createdAt);
  return Number.isNaN(recorded.getTime()) ? undefined : localDate(recorded);
}

function calendarClock(card: V2MemoryCard) {
  const date = calendarDate(card);
  return date ? anniversaryClock(date, !!card.journal?.date && (card.journal.yearly ?? true)) : undefined;
}

function CalendarStamp({ card }: { card: V2MemoryCard }) {
  const date = calendarDate(card);
  const clock = calendarClock(card);
  if (!date || !clock) return <span className="journal-stamp-name">{card.title}</span>;
  const [, monthRaw, dayRaw] = date.split("-");
  const monthNum = Math.max(1, Math.min(12, Number(monthRaw) || 1));
  const dayNum = Number(dayRaw) || 1;
  const { days, mode } = clock;
  const isToday = !!card.journal?.date && mode === "countdown" && days === 0;

  return (
    <>
      <time dateTime={date} className={`journal-calendar-leaf ${mode}`}>
        <small>{MONTHS[monthNum - 1]}</small>
        <strong>{String(dayNum).padStart(2, "0")}</strong>
      </time>
      <span className="journal-stamp-text">
        <span className="journal-stamp-name">{card.title}</span>
        <small className={`journal-stamp-sub ${mode}`}>
          {!card.journal?.date ? "自记录日起" : mode === "countdown" ? `${monthNum}月${dayNum}日 · ${isToday ? "今天" : "倒计时"}` : "已累计"}
        </small>
      </span>
      <span className={`journal-clock ${mode}`}>
        {isToday ? (
          <strong>今天</strong>
        ) : (
          <>
            <strong><RollingCount value={days} animateOnMount /></strong>
            <small>{card.journal?.date && mode === "countdown" ? "天后" : "天"}</small>
          </>
        )}
      </span>
    </>
  );
}

export function MemoryJournal({
  workspace,
  cards,
  proposals = [],
  activeMember,
  members,
  assets,
  notices,
  selectedId,
  busy,
  organize,
  onSelect,
  onDismiss,
  onSource,
  onDeletePrivate,
  onDeleteShared,
  onPublishPlan,
  onOpenProposal
}: {
  workspace: JournalWorkspace;
  cards: V2MemoryCard[];
  proposals?: V2GameProposal[];
  activeMember: V2Member;
  members: V2Member[];
  assets: V2MediaAsset[];
  notices: V2SharedCardNotice[];
  selectedId: string | null;
  busy: boolean;
  organize: React.ReactNode;
  onSelect: (id: string | null) => void;
  onDismiss: (id: string) => void;
  onSource: (id: string) => void;
  onDeletePrivate: (card: V2MemoryCard) => void;
  onDeleteShared: (card: V2MemoryCard, action: "request" | "withdraw" | "approve") => void;
  onPublishPlan?: (card: V2MemoryCard) => void;
  onOpenProposal?: (proposalId: string) => void;
}) {
  const [search, setSearch] = useState<string | null>(null);
  const [scope, setScope] = useState<V2MemoryVisibility>("shared");
  const [filter, setFilter] = useState<JournalFilter>("all");
  const [mode, setMode] = useState("all");
  const [sort, setSort] = useState("updated");
  const [tag, setTag] = useState("全部标签");
  const [narrow, setNarrow] = useState(() => matchMedia("(max-width: 380px)").matches);
  const overviewTop = useRef(0);
  useEffect(() => {
    const media = matchMedia("(max-width: 380px)");
    const update = () => setNarrow(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  const [kind, setKind] = useState<WorkKind | "all">("all");
  const [creating, setCreating] = useState(false);
  const [closePolicy, setClosePolicy] = useState<ClosePolicy>("allow");
  const [editing, setEditing] = useState(false);
  const [stamp, setStamp] = useState("");
  const [error, setError] = useState("");
  const timer = useRef<number | undefined>(undefined);
  const listRef = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLElement | undefined>(undefined);
  const expandOriginRef = useRef<SharedExpandOrigin | undefined>(undefined);
  const active = cards.find((card) => card.id === selectedId);
  const media = new Map(assets.map((asset) => [asset.id, asset]));
  const fresh = new Map(notices.map(item => [item.memoryCardId, item.id]));
  const scoped = cards.filter(card => card.visibility === scope);
  const query = search?.trim().toLowerCase();
  const places = new Map(workspace.areas.map(area => [area.id, area.name]));
  const shown = query ? scoped.filter(({ title, content, journal }) =>
    [title, content, journal?.place, journal?.work?.title, journal?.areaId && places.get(journal.areaId)]
      .some(value => value?.toLowerCase().includes(query))
  ) : scoped;
  const full = filter !== "all";
  const tags = [...new Set(shown.filter(c => categoryOf(c) === "preferences").flatMap(c => c.tags))];
  const selected = full ? shown.filter(card => {
    if (categoryOf(card) !== filter) return false;
    if (filter === "media") return (kind === "all" || card.journal?.work?.kind === kind) &&
      (mode === "all" || (card.journal?.status ?? "doing") === mode);
    if (filter === "plans") return mode === "all" || Boolean(card.journal?.done) === (mode === "done");
    if (filter === "preferences") return (mode === "all" || card.ownerId === mode) &&
      (tag === "全部标签" || card.tags.includes(tag));
    return true;
  }) : shown;
  const batch = useBatch(selected.length, JSON.stringify([scope, filter, query, kind, mode, sort, tag]), filter === "insideJokes" ? 15 : 12);
  function browse(value: JournalFilter) {
    const scroller = listRef.current?.closest(".phone-content");
    if (scroller && !full) overviewTop.current = scroller.scrollTop;
    setFilter(value);
    setKind("all");
    setMode("all");
    setSort("updated");
    setTag("全部标签");
    requestAnimationFrame(() => { if (scroller) scroller.scrollTop = value === "all" ? overviewTop.current : 0; });
  }
  const filters: JournalFilter[] = ["all", ...journalCategories];
  if (scoped.some((card) => categoryOf(card) === "other")) filters.push("other");

  useEffect(() => () => window.clearTimeout(timer.current), []);

  function close() {
    setCreating(false);
    setEditing(false);
    setError("");
    expandOriginRef.current = undefined;
    onSelect(null);
    requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }));
  }

  function open(card: V2MemoryCard, node: HTMLElement) {
    trigger.current = node;
    let sourceNode = node;
    if (node.classList.contains("journal-spotlight-bar")) {
      const focusedPoster = node
        .closest(".journal-shelf-stage")
        ?.querySelector<HTMLElement>(".journal-posters > button.is-focused");
      if (focusedPoster) sourceNode = focusedPoster;
    }
    expandOriginRef.current = captureExpandOrigin(sourceNode, ".journal-cover");
    setStamp("");
    setError("");
    setEditing(false);
    const notice = fresh.get(card.id);
    if (notice) onDismiss(notice);
    onSelect(card.id);
  }

  async function save(data: JournalWrite) {
    const wasCreating = creating;
    const card = await workspace.save(data, wasCreating ? undefined : active);
    setSearch(null);
    setScope(card.visibility);
    setError("");
    setEditing(false);
    if (wasCreating) {
      const savedCategory = categoryOf(card);
      if (full) browse(savedCategory);
      close();
      window.clearTimeout(timer.current);
      setStamp(journalLabels[savedCategory]);
      timer.current = window.setTimeout(() => setStamp(""), 1450);
      requestAnimationFrame(() =>
        listRef.current?.querySelector(`[data-memory-id="${CSS.escape(card.id)}"]`)?.scrollIntoView({ block: "nearest" })
      );
    }
  }

  function switchScope(value: V2MemoryVisibility) {
    setSearch(null);
    setScope(value);
    browse(filter === "other" ? "all" : filter);
  }

  function togglePlan(card: V2MemoryCard) {
    setError("");
    void workspace.togglePlan(card).catch((cause) => setError(cause instanceof Error ? cause.message : "状态暂时无法更新。"));
  }

  function renderGroup(category: JournalFilter) {
    const group = selected.filter((card) => categoryOf(card) === category);
    if (!group.length && (!full || !shown.some(card => categoryOf(card) === category))) return null;
    const limit = category === "media" ? 8 : category === "plans" ? 3 : 2;
    const moreThreshold = category === "media" ? (narrow ? 3 : 4) : limit;
    const hideCompleted = category === "plans" && !query && group.some(card => card.journal?.done);
    const more = !full && (group.length > moreThreshold || hideCompleted) && (
      <button type="button" className="journal-expand" aria-label={`全部${journalLabels[category]} ${group.length}`} onClick={() => browse(category)}>
        全部 {group.length}<ChevronRight size={14} />
      </button>
    );

    if (category === "anniversaries") {
      group.sort((a, b) => {
        const left = calendarClock(a);
        const right = calendarClock(b);
        const rank = (value: typeof left) => (!value ? 2 : value.mode === "elapsed" ? 0 : 1);
        return (
          rank(left) - rank(right) ||
          (left?.mode === "elapsed" ? (right?.days ?? 0) - left.days : (left?.days ?? 0) - (right?.days ?? 0))
        );
      });
      const ongoing = group.find(
        (card) => calendarClock(card)?.mode === "elapsed"
      );
      const soon = group.find(
        (card) => calendarClock(card)?.mode === "countdown"
      );
      const compact = ongoing && soon ? [ongoing, soon] : group.slice(0, 2);
      const items = full ? group.slice(0, batch.limit) : compact;
      const strip = (
        <div key={category} className={`journal-calendars ${items.length === 1 ? "is-single" : ""}`} aria-label="纪念日">
          {items.map((card) => {
            const mode = calendarClock(card)?.mode;
            return (
              <button
                key={card.id}
                type="button"
                className={mode === "countdown" ? "is-upcoming" : undefined}
                data-memory-id={card.id} data-fresh={fresh.has(card.id)}
                onClick={(event) => open(card, event.currentTarget)}
              >
                <CalendarStamp card={card} />
              </button>
            );
          })}
        </div>
      );

      if (filter === "anniversaries") {
        return (
          <section className="journal-group" data-category="anniversaries" key={category}>
            <header className="journal-group-heading">
              <h2>{journalLabels.anniversaries}</h2>
              <small>{journalDescriptions.anniversaries}</small>
            </header>
            {strip}
          </section>
        );
      }
      return <div key={category} className="calendar-preview">{strip}</div>;
    }

    const isMedia = category === "media";
    const isPlan = category === "plans";


    if (isPlan) {
      group.sort(
        (a, b) =>
          Number(!!a.journal?.done) - Number(!!b.journal?.done) ||
          (a.journal?.done && b.journal?.done ? b.updatedAt.localeCompare(a.updatedAt) : 0) ||
          (a.journal?.date ?? "9999").localeCompare(b.journal?.date ?? "9999")
      );
    }
    if (isMedia && !full) {
      const ranks = { doing: 0, done: 1, wish: 2 };
      group.sort(
        (a, b) =>
          ranks[a.journal?.status ?? "doing"] - ranks[b.journal?.status ?? "doing"] ||
          b.updatedAt.localeCompare(a.updatedAt)
      );
    }
    if (isMedia && full) {
      const score = (card: V2MemoryCard) => card.reviews?.[activeMember.id]?.score ?? 0;
      group.sort((a, b) => sort === "name" ? a.title.localeCompare(b.title, "zh-CN")
        : sort === "score" ? score(b) - score(a)
        : sort === "created" ? b.createdAt.localeCompare(a.createdAt) : b.updatedAt.localeCompare(a.updatedAt));
    }
    const entries = full ? group.slice(0, batch.limit) : (hideCompleted ? group.filter(card => !card.journal?.done) : group).slice(0, limit);
    const planGroup = (card: V2MemoryCard) => card.journal?.done ? "已完成 · " + card.updatedAt.slice(0, 7)
      : !card.journal?.date ? "未安排日期" : card.journal.date < localDate() ? "已过期" : planUpcoming(card) ? "即将到来" : "以后";

    return (
      <section className="journal-group" data-category={category} key={category}>
        <header className="journal-group-heading">
          <h2>{journalLabels[category]}</h2>
          <small>{journalDescriptions[category]}</small>
          {more}
          {full && <small>{group.length} 条</small>}
        </header>
        {full && isPlan && <FilterRow label="计划状态" options={{ all: "全部", pending: "待完成", done: "已完成" }} value={mode} change={setMode} />}
        {full && category === "preferences" && <>
          {scope === "shared" && <FilterRow label="按记录人筛选" options={{ all: "全部", ...Object.fromEntries(members.map(m => [m.id, m.displayName + "记录"])) }} value={mode} change={setMode} />}
          {tags.length > 0 && <OptionPicker title="按标签筛选" value={tag} onChange={setTag} options={["全部标签", ...tags].map(label => ({label, value: label}))} />}
        </>}
        {full && category === "insideJokes" && group.length > 1 && <button type="button" className="ghost-button"
          onClick={event => open(group[Math.floor(Math.random() * group.length)], event.currentTarget)}>随机回看</button>}
        {isMedia ? (
          <>
            {full && (
              <div className="journal-filter" aria-label="票夹类别">
                {(["all", ...Object.keys(workLabels)] as (WorkKind | "all")[]).map((value) => (
                  <button type="button" key={value} aria-pressed={kind === value} onClick={() => setKind(value)}>
                    {value === "all" ? "全部" : workLabels[value]}
                  </button>
                ))}
              </div>
            )}
            {full && <>
              <FilterRow label="作品状态" value={mode} change={setMode} options={kind === "all"
                ? { all: "全部状态", wish: "想体验", doing: "进行中", done: "已完成" }
                : { all: "全部状态", ...workStatusLabels(kind) }} />
              <FilterRow label="作品排序" value={sort} change={setSort} options={{updated:"最近更新", created:"最近添加", score:"我的评分", name:"名称"}} />
            </>}
            {entries.length > 0 ? (
              full ? (
                <div className="journal-posters" data-library={full}>
                  {entries.map((card) => {
                    const work = card.journal?.work;
                    return (
                      work && (
                        <button
                          type="button"
                          key={card.id}
                          data-memory-id={card.id} data-fresh={fresh.has(card.id)}
                          data-work-kind={work.kind}
                          onClick={(event) => open(card, event.currentTarget)}
                        >
                          <WorkCover work={work} asset={media.get(card.journal?.posterId ?? "")} />
                          <span>{work.title}</span>
                          <small>{card.reviews?.[activeMember.id]?.score ? "★ " + card.reviews[activeMember.id].score : workStatusLabels(work.kind)[card.journal?.status ?? "doing"]}</small>
                        </button>
                      )
                    );
                  })}
                </div>
              ) : (
                <MediaPosterShelf
                  entries={entries}
                  activeMember={activeMember}
                  members={members}
                  media={media}
                  fresh={fresh} onOpen={open}
                />
              )
            ) : (
              <p className="journal-empty">这里还没有记录。</p>
            )}
          </>
        ) : (
          <div className="journal-rows">
            {!entries.length && <p className="journal-empty">{full ? "没有匹配的内容" : "计划都完成了"}</p>}
            {entries.map((card, index) => {
              const hasDistinctTitle = !isPlan && Boolean(card.content) && card.title !== card.content;
              return (
                <Fragment key={card.id}>
                {full && isPlan && (!index || planGroup(entries[index - 1]) !== planGroup(card)) && <small className="journal-plan-heading">{planGroup(card)}</small>}
                <div className="journal-row" data-done={!!card.journal?.done}>
                  {isPlan && (
                    <button
                      type="button"
                      className="journal-plan-check"
                      disabled={busy}
                      aria-label={card.journal?.done ? `恢复计划 ${card.title}` : `实现计划 ${card.title}`}
                      aria-pressed={!!card.journal?.done}
                      onClick={() => togglePlan(card)}
                    >
                      {card.journal?.done && <Check size={11} strokeWidth={2.6} />}
                    </button>
                  )}
                  <button
                    type="button"
                    className="journal-row-open"
                    data-memory-id={card.id} data-fresh={fresh.has(card.id)}
                    onClick={(event) => open(card, event.currentTarget)}
                  >
                    {category === "insideJokes" && (
                      <span className="journal-quote-mark" aria-hidden="true">
                        “
                      </span>
                    )}
                    <span className="journal-line">
                      {isPlan ? (
                        card.title
                      ) : hasDistinctTitle ? (
                        <>
                          <strong>{card.title}</strong>
                          <span className="journal-line-note">{card.content}</span>
                        </>
                      ) : (
                        card.content || card.title
                      )}
                    </span>
                    {isPlan && planUpcoming(card) && (
                      <small className="journal-row-tag">
                        {card.journal?.date
                          ? `${card.journal.date.slice(5).replace("-", "/")}${daysUntil(card.journal.date) === 0 ? " · 今天" : ""}`
                          : "近期"}
                      </small>
                    )}
                    {card.deleteRequestedBy && <small className="journal-row-tag is-danger">待删除确认</small>}
                    {card.mediaAssetIds.some((id) => media.get(id)?.kind === "image") && (
                      <span className="journal-row-photo">
                        <MemoryPhoto
                          asset={card.mediaAssetIds.map((id) => media.get(id)).find((asset) => asset?.kind === "image")}
                        />
                      </span>
                    )}
                    {fresh.has(card.id) && <span className="journal-fresh-dot" aria-hidden="true" />}
                    <ChevronRight size={14} className="journal-row-chevron" />
                  </button>
                </div>
                </Fragment>
              );
            })}
          </div>
        )}
      </section>
    );
  }

  const activeGroups = (filter === "all" ? filters.slice(1) : [filter]).map(renderGroup).filter(Boolean);
  const canCreateIn = filter === "all" || filter === "other" ? "preferences" : filter;

  return (
    <div className="memory-journal" ref={listRef} data-sheet-open={creating || Boolean(active) ? "true" : undefined}>
      <header className="journal-header">
        <h1 className="page-heading">记忆</h1>
        <div className="journal-actions">
          <button className="icon-button journal-search" type="button" aria-label={search === null ? "搜索记忆" : "关闭搜索"}
            aria-expanded={search !== null} onClick={() => setSearch(search === null ? "" : null)}>
            {search === null ? <Search size={18} /> : <X size={18} />}
          </button>
          {organize}
          <button
            type="button"
            className="primary-button journal-create"
            aria-label="新建记忆"
            onClick={(event) => {
              trigger.current = event.currentTarget;
              setError("");
              setCreating(true);
              setEditing(false);
            }}
          >
            <Plus size={15} aria-hidden="true" />
            新建
          </button>
        </div>
      </header>

      <div className="journal-filter-tabs-wrap">
        <div className="journal-filter journal-filter-tabs" role="group" aria-label="记忆分类">
          {filters.map((value) => (
            <button
              type="button"
              key={value}
              data-fresh={value !== "all" && scoped.some(card => categoryOf(card) === value && fresh.has(card.id))}
              aria-pressed={filter === value}
              onClick={() => browse(value)}
            >
              {value === "insideJokes" ? "梗" : journalLabels[value]}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="journal-eye-scope"
          role="switch"
          aria-checked={scope === "private"}
          aria-label="私密记忆"
          data-scope={scope}
          title={scope === "private" ? "当前仅自己可见，点击切回共享" : "当前双方共享，点击切到私密"}
          onClick={() => switchScope(scope === "shared" ? "private" : "shared")}
        >
          <svg
            className="journal-eye-svg"
            width="17"
            height="17"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <g className="journal-eye-open-group">
              <path d="M2.5 12C5.2 7.2 8.7 5.5 12 5.5s6.8 1.7 9.5 6.5c-2.7 4.8-6.2 6.5-9.5 6.5S5.2 16.8 2.5 12Z" />
              <circle className="journal-eye-pupil" cx="12" cy="12" r="2.6" />
            </g>
            <g className="journal-eye-closed-group">
              <path d="M3 11.2c2.5 3.6 5.6 5.1 9 5.1s6.5-1.5 9-5.1" />
              <path className="journal-eye-lash" d="M7.2 15.1 5.6 17.8" />
              <path className="journal-eye-lash" d="M12 16.3v3" />
              <path className="journal-eye-lash" d="M16.8 15.1 18.4 17.8" />
            </g>
            <path className="journal-eye-veil" d="M4.5 4.5 19.5 19.5" pathLength={1} />
          </svg>
          <span className="journal-eye-label">{scope === "private" ? "私密" : "共享"}</span>
        </button>
      </div>

      {search !== null && (
        <input autoFocus type="search" aria-label="搜索记忆" placeholder="搜索标题、内容、地点或作品"
          value={search} onChange={event => setSearch(event.target.value)} />
      )}
      <div className="journal-stream" aria-label="记忆卡片列表">
        {!activeGroups.length ? (
          <p className="journal-empty">{query ? "当前范围内没有匹配的记忆。" :
            filter === "all" ? "有些小事，值得被好好记住。" : `这里还没有${journalLabels[filter]}。`}</p>
        ) : (
          <>{activeGroups}{full && batch.more}</>
        )}
        {!active && (error || workspace.error) && (
          <p className="journal-error" role="alert">
            {error || workspace.error}
          </p>
        )}
      </div>

      {stamp && (
        <div className="journal-saved" role="status">
          <Check size={14} />
          已保存{stamp}
        </div>
      )}

      {(creating || active) && (
        <AppModal
          label={creating ? "新建记忆" : "记忆卡片详情"}
          className="journal-modal"
          closePolicy={closePolicy}
          expandOrigin={creating ? undefined : expandOriginRef.current}
          expandHeroSelector=".journal-hero .journal-cover"
          onClose={editing ? () => setEditing(false) : close}
        >
          {(dismiss) =>
            creating || editing ? (
              <MemoryJournalEditor
                key={creating ? "create" : active?.id}
                card={creating ? undefined : active}
                initialCategory={canCreateIn}
                scope={scope}
                memberId={activeMember.id}
                spaceId={workspace.spaceId}
                token={workspace.token}
                initialWorkKind={kind === "all" ? undefined : kind}
                areas={workspace.areas}
                media={media}
                busy={busy}
                onClosePolicy={setClosePolicy}
                onCancel={dismiss}
                onSave={save}
              />
            ) : (
              active && (
                <MemoryJournalDetail
                  card={active}
                  member={activeMember}
                  members={members}
                  media={media}
                  areas={workspace.areas}
                  busy={busy}
                  error={error || workspace.error}
                  onBack={dismiss}
                  onEdit={() => setEditing(true)}
                  onSource={onSource}
                  onArea={workspace.onOpenArea}
                  onPlan={() => togglePlan(active)}
                  onQuickRate={async (nextScore) => {
                    setError("");
                    const existing = active.reviews?.[activeMember.id];
                    const nextText = existing?.text?.trim() ?? "";
                    const review =
                      nextScore === undefined && !nextText
                        ? null
                        : {
                            text: nextText,
                            ...(nextScore !== undefined ? { score: nextScore } : {})
                          };
                    await save({
                      visibility: active.visibility,
                      journal: { ...active.journal },
                      title: active.title,
                      content: active.content,
                      sheetId: active.sheetId,
                      mediaAssetIds: active.mediaAssetIds,
                      review
                    }).catch((cause) => setError(cause instanceof Error ? cause.message : "评分暂时无法保存。"));
                  }}
                  onQuickProgress={async (nextValue) => {
                    setError("");
                    await save({
                      visibility: active.visibility,
                      journal: { ...active.journal, progress: nextValue },
                      title: active.title,
                      content: active.content,
                      sheetId: active.sheetId,
                      mediaAssetIds: active.mediaAssetIds
                    }).catch((cause) => setError(cause instanceof Error ? cause.message : "进度暂时无法保存。"));
                  }}
                  linkedProposal={proposals.find((proposal) => proposal.sourceMemoryId === active.id)}
                  onPublishPlan={onPublishPlan ? () => onPublishPlan(active) : undefined}
                  onOpenProposal={onOpenProposal}
                  onDelete={() =>
                    active.visibility === "private"
                      ? onDeletePrivate(active)
                      : onDeleteShared(
                          active,
                          active.deleteRequestedBy === activeMember.id
                            ? "withdraw"
                            : active.deleteRequestedBy
                              ? "approve"
                              : "request"
                        )
                  }
                  onConvert={() => {
                    setError("");
                    const visibility = active.visibility === "private" ? "shared" : "private";
                    const journal = { ...active.journal };
                    if (
                      visibility === "shared" &&
                      !workspace.areas.some((area) => area.id === journal.areaId && area.visibility === "shared")
                    ) {
                      delete journal.areaId;
                    }
                    void save({
                      visibility,
                      journal,
                      title: active.title,
                      content: active.content,
                      sheetId: active.sheetId,
                      mediaAssetIds: active.mediaAssetIds
                    }).catch((cause) => setError(cause.message));
                  }}
                />
              )
            )
          }
        </AppModal>
      )}
    </div>
  );
}

function MemoryJournalDetail({
  card,
  member,
  members,
  media,
  areas,
  busy,
  error,
  onBack,
  onEdit,
  onSource,
  onArea,
  onPlan,
  onQuickRate,
  onQuickProgress,
  linkedProposal,
  onPublishPlan,
  onOpenProposal,
  onDelete,
  onConvert
}: {
  card: V2MemoryCard;
  member: V2Member;
  members: V2Member[];
  media: Map<string, V2MediaAsset>;
  areas: V3FootprintArea[];
  busy: boolean;
  error: string | null;
  onBack: () => void;
  onEdit: () => void;
  onSource: (id: string) => void;
  onArea: (id: string) => void;
  onPlan: () => void;
  onQuickRate: (score: number | undefined) => Promise<void>;
  onQuickProgress: (value: number) => Promise<void>;
  linkedProposal?: V2GameProposal;
  onPublishPlan?: () => void;
  onOpenProposal?: (proposalId: string) => void;
  onDelete: () => void;
  onConvert: () => void;
}) {
  const cat = categoryOf(card);
  const journal = card.journal;
  const work = journal?.work;
  const scopeLabel = card.visibility === "shared" ? "共享" : "私密";
  const area = areas.find((item) => item.id === journal?.areaId);
  const actions = work && workActions(work);
  const progress = work ? progressInfo(work) : undefined;
  const photos = card.mediaAssetIds.flatMap((id) => {
    const asset = media.get(id);
    return asset && id !== journal?.posterId ? [asset] : [];
  });
  const partner = members.find((person) => person.id !== member.id);
  const participants = card.visibility === "shared" ? [member, ...(partner ? [partner] : [])] : [member];
  const reviewKind = work?.kind === "book" ? "书评" : work?.kind === "music" ? "乐评" : "影评";
  const myScore = card.reviews?.[member.id]?.score;
  const partnerScore = partner ? card.reviews?.[partner.id]?.score : undefined;
  const [doubanLoggedIn, setDoubanLoggedIn] = useState(() => {
    try {
      return localStorage.getItem("yuer:douban-login-visited") === "1";
    } catch {
      return false;
    }
  });

  function markDoubanLoggedIn() {
    if (doubanLoggedIn) return;
    setDoubanLoggedIn(true);
    try {
      localStorage.setItem("yuer:douban-login-visited", "1");
    } catch {
      // 忽略隐私模式等存储受限情况
    }
  }

  return (
    <>
      <header className="journal-sheet-head">
        <button type="button" className="ghost-button" onClick={onBack}>
          <ArrowLeft size={14} />
          返回
        </button>
        <h2>{work ? `${workLabels[work.kind]}详情` : cat === "other" ? "记忆" : journalLabels[cat]}</h2>
        <button type="button" className="secondary-button" onClick={onEdit} disabled={busy}>
          编辑
        </button>
      </header>

      <div className="journal-sheet-body journal-detail-body">
        {work ? (
          <>
            <div className="journal-hero glass-panel glass-spotlight" {...spotlightHandlers()}>
              <WorkCover work={work} asset={media.get(journal?.posterId ?? "")} />
              <div className="journal-hero-info">
                <small className="journal-hero-kicker">
                  {workLabels[work.kind]}
                  {journal?.status ? ` · ${workStatusLabels(work.kind)[journal.status]}` : ""}
                </small>
                <h3>
                  <a
                    className="journal-work-title"
                    href={doubanLoggedIn ? actions?.douban : actions?.doubanLogin}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${work.title} · 在豆瓣查看`}
                    onClick={markDoubanLoggedIn}
                  >
                    {work.title} <ArrowUpRight size={14} />
                  </a>
                </h3>
                {(work.released || work.creators) && (
                  <small className="journal-hero-meta">{[work.released, work.creators].filter(Boolean).join(" · ")}</small>
                )}
                {actions?.primary && (
                  <div className="journal-links">
                    <a href={actions.primary.url} target="_blank" rel="noopener noreferrer">
                      {work.kind === "book" ? "阅读" : "播放"} <ArrowUpRight size={12} />
                    </a>
                  </div>
                )}
              </div>
            </div>

            <GlassDualRatingCard
              disabled={busy}
              unit="星"
              items={[
                {
                  label: "我的评分",
                  score: myScore,
                  editable: true,
                  onRate: onQuickRate
                },
                ...(card.visibility === "shared"
                  ? [
                      {
                        label: partner ? `${partner.displayName} 的评分` : "TA 的评分",
                        score: partnerScore
                      }
                    ]
                  : [])
              ]}
            />

            <article className="journal-letter journal-reviews-letter glass-panel glass-spotlight" {...spotlightHandlers()}>
              {participants.map((person, index) => {
                const review = card.reviews?.[person.id];
                const own = person.id === member.id;
                return (
                  <div className="journal-review-section" key={person.id}>
                    {index > 0 && <hr className="journal-review-divider" />}
                    <span className="journal-review-author">
                      {own ? "我" : person.displayName}的{reviewKind}与回忆
                    </span>
                    <p className={review?.text ? undefined : "journal-letter-empty"}>
                      {review?.text || (own ? "暂未填写" : "还没有留下评论")}
                    </p>
                  </div>
                );
              })}
            </article>
          </>
        ) : (
          <>
            {!!photos.length && (
              <figure className="journal-gallery">
                <div>
                  {photos.map((asset) =>
                    asset.kind === "image" ? (
                      <MemoryPhoto key={asset.id} asset={asset} />
                    ) : (
                      <V2MediaLink key={asset.id} asset={asset}>
                        {asset.title || asset.filename || "附件"}
                      </V2MediaLink>
                    )
                  )}
                </div>
                {journal?.caption && <figcaption>{journal.caption}</figcaption>}
              </figure>
            )}

            {cat === "anniversaries" ? (
              <div className="journal-calendars is-single">
                <div className={calendarClock(card)?.mode === "countdown" ? "is-upcoming" : undefined}>
                  <CalendarStamp card={card} />
                </div>
              </div>
            ) : (
              card.title !== card.content && <h3 className="journal-detail-title">{card.title}</h3>
            )}

            {cat === "plans" && (
              <div className="journal-plan-actions-row">
                <button type="button" className="ghost-button journal-plan-action" onClick={onPlan} disabled={busy}>
                  {journal?.done ? "已实现 · 恢复计划" : "标为已实现"}
                </button>
                {linkedProposal && onOpenProposal ? (
                  <button
                    type="button"
                    className="secondary-button journal-plan-action"
                    onClick={() => onOpenProposal(linkedProposal.id)}
                    disabled={busy}
                  >
                    <Swords size={14} aria-hidden="true" />
                    查看已发布副本
                  </button>
                ) : onPublishPlan ? (
                  <button
                    type="button"
                    className="secondary-button journal-plan-action"
                    onClick={onPublishPlan}
                    disabled={busy}
                  >
                    <Swords size={14} aria-hidden="true" />
                    发布为主线 / 支线 / DLC
                  </button>
                ) : null}
              </div>
            )}

            {(card.content || card.title) && (
              <div className="journal-letter">
                <p>{card.content || card.title}</p>
                {journal?.steps && (
                  <div className="journal-inline-checklist">
                    <strong>准备清单</strong>
                    <ul>
                      {journal.steps
                        .split("\n")
                        .filter(Boolean)
                        .map((step, index) => (
                          <li key={index}>{step}</li>
                        ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {work && !!photos.length && (
          <figure className="journal-gallery">
            <div>
              {photos.map((asset) =>
                asset.kind === "image" ? (
                  <MemoryPhoto key={asset.id} asset={asset} />
                ) : (
                  <V2MediaLink key={asset.id} asset={asset}>
                    {asset.title || asset.filename || "附件"}
                  </V2MediaLink>
                )
              )}
            </div>
            {journal?.caption && <figcaption>{journal.caption}</figcaption>}
          </figure>
        )}

        {progress && journal?.progress !== undefined && (
          <GlassProgress
            label={progress.label}
            value={journal.progress}
            max={progress.total ?? Math.max(journal.progress, 100)}
            unit={progress.unit === "%" ? "%" : "集"}
            step={progress.unit === "%" ? 5 : 1}
            disabled={busy}
            onStep={onQuickProgress}
          />
        )}

        {(journal?.date || journal?.place || area) && (
          <div className="journal-tags">
            {journal?.date && (
              <span>
                <CalendarDays size={12} />
                {journal.date}
              </span>
            )}
            {journal?.place && (
              <span>
                <MapPin size={12} />
                {journal.place}
              </span>
            )}
            {area && (
              <button type="button" onClick={() => onArea(area.id)}>
                <MapPin size={12} />
                {area.name}
                <ArrowUpRight size={12} />
              </button>
            )}
          </div>
        )}

        {card.sourceRecordId && (
          <button
            type="button"
            className="ghost-button journal-plan-action"
            onClick={() => onSource(card.sourceRecordId!)}
          >
            查看原始记录
            <ArrowUpRight size={13} />
          </button>
        )}

        {card.deleteRequestedBy && (
          <p className="journal-delete-hint">
            {members.find((person) => person.id === card.deleteRequestedBy)?.displayName ?? "TA"} 已发起删除请求，需另一方同意后才会移除
          </p>
        )}

        {error && (
          <p role="alert" className="journal-error">
            {error}
          </p>
        )}

        <footer className="journal-sheet-footer">
          {card.ownerId === member.id && !card.deleteRequestedBy ? (
            <button type="button" className="ghost-button" onClick={onConvert} disabled={busy}>
              转为{scopeLabel === "共享" ? "私密" : "共享"}
            </button>
          ) : (
            <span>
              {scopeLabel === "私密" && <Lock size={12} />}
              {scopeLabel}
            </span>
          )}
          <button type="button" className="danger-button" onClick={onDelete} disabled={busy}>
            {card.visibility === "private"
              ? "删除私密"
              : card.deleteRequestedBy === member.id
                ? "撤回删除请求"
                : card.deleteRequestedBy
                  ? "同意删除"
                  : "请求删除"}
          </button>
        </footer>
      </div>
    </>
  );
}
