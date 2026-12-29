import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  Lock,
  MapPin,
  Plus,
  Search,
  Users,
  X
} from "lucide-react";
import { GlassActivePill, useGlidingPill } from "../../ui/GlassPillBar";
import { anniversaryClock, localDate, daysUntil, workActions, workLabels, workStatusLabels, type WorkKind } from "../../../shared/memoryJournal";
import type {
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

function formatScore(score?: number) {
  if (!score) return null;
  return `${"★".repeat(Math.floor(score))}${score % 1 ? "½" : ""} ${score.toFixed(1)}`;
}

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
            <strong>{days}</strong>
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
  activeMember,
  members,
  assets,
  notice,
  selectedId,
  busy,
  organize,
  onSelect,
  onDismiss,
  onSource,
  onDeletePrivate,
  onDeleteShared
}: {
  workspace: JournalWorkspace;
  cards: V2MemoryCard[];
  activeMember: V2Member;
  members: V2Member[];
  assets: V2MediaAsset[];
  notice?: V2SharedCardNotice;
  selectedId: string | null;
  busy: boolean;
  organize: React.ReactNode;
  onSelect: (id: string | null) => void;
  onDismiss: (id: string) => void;
  onSource: (id: string) => void;
  onDeletePrivate: (card: V2MemoryCard) => void;
  onDeleteShared: (card: V2MemoryCard, action: "request" | "withdraw" | "approve") => void;
}) {
  const [search, setSearch] = useState<string | null>(null);
  const [scope, setScope] = useState<V2MemoryVisibility>("shared");
  const [filter, setFilter] = useState<JournalFilter>("all");
  const [expanded, setExpanded] = useState<Set<JournalFilter>>(new Set());
  const [kind, setKind] = useState<WorkKind | "all">("all");
  const [creating, setCreating] = useState(false);
  const [closePolicy, setClosePolicy] = useState<ClosePolicy>("allow");
  const [editing, setEditing] = useState(false);
  const [stamp, setStamp] = useState("");
  const [error, setError] = useState("");
  const timer = useRef<number | undefined>(undefined);
  const listRef = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLElement | undefined>(undefined);
  const active = cards.find((card) => card.id === selectedId);
  const media = new Map(assets.map((asset) => [asset.id, asset]));
  const names = new Map(members.map((member) => [member.id, member.displayName]));
  const scoped = cards.filter(card => card.visibility === scope);
  const query = search?.trim().toLowerCase();
  const places = new Map(workspace.areas.map(area => [area.id, area.name]));
  const shown = query ? scoped.filter(({ title, content, journal }) =>
    [title, content, journal?.place, journal?.work?.title, journal?.areaId && places.get(journal.areaId)]
      .some(value => value?.toLowerCase().includes(query))
  ) : scoped;
  const filters: JournalFilter[] = ["all", ...journalCategories];
  if (scoped.some((card) => categoryOf(card) === "other")) filters.push("other");

  useEffect(() => () => window.clearTimeout(timer.current), []);

  function close() {
    setCreating(false);
    setEditing(false);
    setError("");
    onSelect(null);
    requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }));
  }

  function open(card: V2MemoryCard, node: HTMLElement) {
    trigger.current = node;
    setStamp("");
    setError("");
    setEditing(false);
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
      if (filter !== "all") setFilter(savedCategory);
      setKind("all");
      setExpanded((current) => new Set(current).add(savedCategory));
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
    setKind("all");
    setExpanded(new Set());
    if (filter === "other") setFilter("all");
  }

  const scopePill = useGlidingPill<HTMLDivElement>({
    activeIndex: scope === "shared" ? 0 : 1,
    itemCount: 2,
    onSelectIndex: (index) => switchScope(index === 0 ? "shared" : "private")
  });

  function togglePlan(card: V2MemoryCard) {
    setError("");
    void workspace.togglePlan(card).catch((cause) => setError(cause instanceof Error ? cause.message : "状态暂时无法更新。"));
  }

  function renderGroup(category: JournalFilter) {
    const group = shown.filter((card) => categoryOf(card) === category);
    if (!group.length) return null;
    const openAll = Boolean(query) || filter === category || expanded.has(category);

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
      const items = openAll ? group : compact;
      const strip = (
        <div key={category} className={`journal-calendars ${items.length === 1 ? "is-single" : ""}`} aria-label="纪念日">
          {items.map((card) => {
            const mode = calendarClock(card)?.mode;
            return (
              <button
                key={card.id}
                type="button"
                className={mode === "countdown" ? "is-upcoming" : undefined}
                data-memory-id={card.id}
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
      return strip;
    }

    const isMedia = category === "media";
    const isPlan = category === "plans";
    const limit = isMedia ? 4 : 2;

    if (isPlan) {
      group.sort(
        (a, b) =>
          Number(!!a.journal?.done) - Number(!!b.journal?.done) ||
          Number(planUpcoming(b)) - Number(planUpcoming(a)) ||
          (a.journal?.date ?? "9999").localeCompare(b.journal?.date ?? "9999")
      );
    }
    if (isMedia) {
      const ranks = { doing: 0, done: 1, wish: 2 };
      group.sort(
        (a, b) =>
          ranks[a.journal?.status ?? "doing"] - ranks[b.journal?.status ?? "doing"] ||
          (b.journal?.date || b.createdAt).localeCompare(a.journal?.date || a.createdAt)
      );
    }
    const entries = openAll
      ? group.filter((card) => !isMedia || kind === "all" || card.journal?.work?.kind === kind)
      : group.slice(0, limit);

    return (
      <section className="journal-group" data-category={category} key={category}>
        <header className="journal-group-heading">
          <h2>{journalLabels[category]}</h2>
          <small>{journalDescriptions[category]}</small>
          {!query && filter === "all" && (isMedia ? group.length > 1 : group.length > limit) && (
            <button
              type="button"
              className="journal-expand"
              aria-label={`${openAll ? "收起" : "展开"}${journalLabels[category]}`}
              aria-expanded={openAll}
              onClick={() => {
                setExpanded((current) => {
                  const next = new Set(current);
                  if (next.has(category)) next.delete(category);
                  else next.add(category);
                  return next;
                });
                if (isMedia) setKind("all");
              }}
            >
              {openAll ? "收起" : "展开"}
              <ChevronDown size={12} />
            </button>
          )}
        </header>
        {isMedia ? (
          <>
            {openAll && (
              <div className="journal-filter" aria-label="票夹类别">
                {(["all", ...Object.keys(workLabels)] as (WorkKind | "all")[]).map((value) => (
                  <button type="button" key={value} aria-pressed={kind === value} onClick={() => setKind(value)}>
                    {value === "all" ? "全部" : workLabels[value]}
                  </button>
                ))}
              </div>
            )}
            {entries.length > 0 ? (
              <div className="journal-posters">
                {entries.map((card) => {
                  const work = card.journal?.work;
                  return (
                    work && (
                      <button
                        type="button"
                        key={card.id}
                        data-memory-id={card.id}
                        onClick={(event) => open(card, event.currentTarget)}
                      >
                        <WorkCover work={work} asset={media.get(card.journal?.posterId ?? "")} />
                        <span>{work.title}</span>
                      </button>
                    )
                  );
                })}
              </div>
            ) : (
              <p className="journal-empty">这里还没有记录。</p>
            )}
          </>
        ) : (
          <div className="journal-rows">
            {entries.map((card) => {
              const hasDistinctTitle = !isPlan && Boolean(card.content) && card.title !== card.content;
              return (
                <div className="journal-row" key={card.id} data-done={!!card.journal?.done}>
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
                    data-memory-id={card.id}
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
                    <ChevronRight size={14} className="journal-row-chevron" />
                  </button>
                </div>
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

      <div
        ref={scopePill.containerRef}
        className="journal-scope-glass glass-segment-track glass-pill-bar"
        role="group"
        aria-label="记忆可见范围"
        data-scope={scope}
        {...scopePill.pointerHandlers}
      >
        <GlassActivePill
          pillRef={scopePill.pillRef}
          style={scopePill.pillStyle}
          ready={scopePill.isReady}
          gliding={scopePill.isGliding}
          dragging={scopePill.isDragging}
          variant="segment"
        />
        <button type="button" aria-pressed={scope === "shared"} onClick={() => switchScope("shared")}>
          <Users size={14} aria-hidden="true" />
          共享
        </button>
        <button type="button" aria-pressed={scope === "private"} onClick={() => switchScope("private")}>
          <Lock size={14} aria-hidden="true" />
          私密
        </button>
      </div>

      <div className="journal-filter-tabs-wrap">
        <div className="journal-filter journal-filter-tabs" role="group" aria-label="记忆分类">
          {filters.map((value) => (
            <button
              type="button"
              key={value}
              aria-pressed={filter === value}
              onClick={() => {
                setFilter(value);
                setKind("all");
              }}
            >
              {value === "insideJokes" ? "梗" : journalLabels[value]}
            </button>
          ))}
        </div>
      </div>

      {search !== null && (
        <input autoFocus type="search" aria-label="搜索记忆" placeholder="搜索标题、内容、地点或作品"
          value={search} onChange={event => setSearch(event.target.value)} />
      )}
      <div className="journal-stream" aria-label="记忆卡片列表">
        {scope === "shared" && notice && (
          <div className="shared-card-notice" role="status">
            <span>{names.get(notice.createdBy) ?? "TA"}分享了一张记忆卡片</span>
            <button aria-label="关闭共享提醒" type="button" onClick={() => onDismiss(notice.id)}>
              <X size={14} />
            </button>
          </div>
        )}
        {!activeGroups.length ? (
          <p className="journal-empty">{query ? "当前范围内没有匹配的记忆。" :
            filter === "all" ? "有些小事，值得被好好记住。" : `这里还没有${journalLabels[filter]}。`}</p>
        ) : (
          activeGroups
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
          key={editing ? "edit" : "view"}
          label={creating ? "新建记忆" : "记忆卡片详情"}
          className="journal-modal"
          closePolicy={closePolicy}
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
  const myScoreText = formatScore(card.reviews?.[member.id]?.score);
  const partnerScoreText = partner ? formatScore(card.reviews?.[partner.id]?.score) : null;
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
            <div className="journal-hero">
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

            <div className={`journal-ratings-grid ${card.visibility === "shared" ? "" : "is-single"}`}>
              <div className="journal-rating-box">
                <small>我的评分</small>
                <strong className={myScoreText ? undefined : "is-empty"}>{myScoreText ?? "未评"}</strong>
              </div>
              {card.visibility === "shared" && (
                <div className="journal-rating-box">
                  <small>{partner ? `${partner.displayName} 的评分` : "TA 的评分"}</small>
                  <strong className={partnerScoreText ? undefined : "is-empty"}>{partnerScoreText ?? "未评"}</strong>
                </div>
              )}
            </div>

            <article className="journal-letter journal-reviews-letter">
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
              <button type="button" className="ghost-button journal-plan-action" onClick={onPlan} disabled={busy}>
                {journal?.done ? "已实现 · 恢复计划" : "标为已实现"}
              </button>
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
          <div className="journal-progress">
            <div>
              <span>{progress.label}</span>
              <strong>
                {journal.progress}
                {progress.unit === "%" ? "%" : progress.total ? ` / ${progress.total} 集` : " 集"}
              </strong>
            </div>
            <progress
              aria-label={progress.label}
              value={journal.progress}
              max={progress.total ?? Math.max(journal.progress, 100)}
            />
          </div>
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
