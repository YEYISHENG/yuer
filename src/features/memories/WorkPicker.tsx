import { useEffect, useRef, useState } from "react";
import { BookOpen, Clapperboard, Music2 } from "lucide-react";
import { workLabels, type CatalogWork, type WorkKind } from "../../../shared/memoryJournal";
import { searchMemoryWorks, type V2MediaAsset } from "../../services/partnerSpaceClient";
import { useV2MediaHref } from "../../services/mediaAssetUrl";

export function WorkCover({ work, asset }: { work: CatalogWork; asset?: V2MediaAsset }) {
  const cover = useRef<HTMLSpanElement>(null);
  const [nearby, setNearby] = useState(false);
  useEffect(() => {
    if (!cover.current || !asset || nearby) return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) setNearby(true);
    }, { rootMargin: "300px" });
    observer.observe(cover.current);
    return () => observer.disconnect();
  }, [asset, nearby]);
  const local = useV2MediaHref(nearby ? asset : undefined);
  const src = local || work.poster;
  const [failed, setFailed] = useState<string>();
  const Icon = work.kind === "book" ? BookOpen : work.kind === "music" ? Music2 : Clapperboard;
  return (
    <span ref={cover} className="journal-cover" data-work-kind={work.kind}>
      {src && src !== failed ? (
        <img alt="" src={src} referrerPolicy="no-referrer" loading="lazy" onError={() => setFailed(src)} />
      ) : (
        <span>
          <Icon size={17} />
          <span>{work.title}</span>
        </span>
      )}
    </span>
  );
}

type SearchState = { key: string; works?: CatalogWork[]; error?: string };

export function WorkPicker({
  spaceId,
  token,
  selected,
  asset,
  kind,
  onKindChange,
  onChange
}: {
  spaceId: string;
  token: string;
  selected?: CatalogWork;
  kind: WorkKind;
  onKindChange: (kind: WorkKind) => void;
  asset?: V2MediaAsset;
  onChange: (work?: CatalogWork) => void;
}) {
  const [query, setQuery] = useState("");
  const [composing, setComposing] = useState(false);
  const [search, setSearch] = useState<SearchState>();
  const [retry, setRetry] = useState(0);
  const text = query.trim();
  const key = `${kind}:${text}:${retry}`;
  const current = search?.key === key ? search : undefined;

  useEffect(() => {
    if (!text || selected || composing) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void searchMemoryWorks(spaceId, token, kind, text, controller.signal)
        .then(({ works }) => {
          if (!controller.signal.aborted) setSearch({ key, works });
        })
        .catch((error) => {
          if (!controller.signal.aborted) setSearch({ key, error: error.message });
        });
    }, 320);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [spaceId, token, kind, text, key, selected, composing]);

  if (selected) {
    const primaryLink = selected.links[0]?.label;
    const metaParts = [
      workLabels[selected.kind],
      selected.released,
      selected.creators,
      primaryLink ? `已自动匹配${primaryLink}` : undefined
    ].filter(Boolean);

    return (
      <div className="journal-selected-field">
        <span className="journal-field-caption">已关联作品</span>
        <div className="journal-match is-selected">
          <WorkCover work={selected} asset={asset} />
          <div className="journal-match-body">
            <strong>{selected.title}</strong>
            <small>{metaParts.join(" · ")}</small>
          </div>
          <button
            type="button"
            className="ghost-button"
            onClick={() => {
              setQuery("");
              setSearch(undefined);
              onChange(undefined);
            }}
          >
            更换
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="journal-search">
      <div className="journal-filter" role="group" aria-label="书影音类别">
        {(Object.keys(workLabels) as WorkKind[]).map((value) => (
          <button type="button" key={value} aria-pressed={value === kind} onClick={() => onKindChange(value)}>
            {workLabels[value]}
          </button>
        ))}
      </div>
      <label>
        搜索作品
        <input
          type="search"
          value={query}
          maxLength={100}
          placeholder="输入片名、番剧、书名或专辑自动联想…"
          autoComplete="off"
          onChange={(event) => setQuery(event.target.value)}
          onCompositionStart={() => setComposing(true)}
          onCompositionEnd={(event) => {
            setComposing(false);
            setQuery(event.currentTarget.value);
          }}
        />
      </label>
      {!!text && !composing && (
        <div className="journal-results" aria-live="polite">
          {!current && <small>正在搜索…</small>}
          {current?.error && (
            <div className="journal-actions">
              <small>{current.error}</small>
              <button type="button" className="ghost-button" onClick={() => setRetry((value) => value + 1)}>
                重试
              </button>
            </div>
          )}
          {current?.works?.length === 0 && <small>没有找到匹配条目，可直接用当前名称保存。</small>}
          {current?.works?.map((work) => {
            const primary = work.links[0]?.label;
            const sub = [workLabels[work.kind], work.released, work.creators, primary ? `自动关联${primary}` : undefined]
              .filter(Boolean)
              .join(" · ");
            return (
              <button
                type="button"
                className="journal-match"
                key={`${work.links[0]?.url ?? ""}|${work.title}`}
                onClick={() => onChange(work)}
              >
                <WorkCover work={work} />
                <span className="journal-match-body">
                  <strong>{work.title}</strong>
                  <small>{sub}</small>
                </span>
                <span className="journal-match-pick">选择</span>
              </button>
            );
          })}
          <button type="button" className="ghost-button" onClick={() => onChange({ kind, title: text, links: [] })}>
            用这个名称记录
          </button>
        </div>
      )}
    </div>
  );
}
