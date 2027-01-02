import { Collection } from "../../ui/Collection";
import { RollingCount } from "../../ui/RollingCount";
import { StarGlyph } from "../../ui/GlassRating";
import { spotlightHandlers } from "../../ui/useSpotlight";
import { useId, useState } from "react";
import { ChevronRight } from "lucide-react";
import { summarizeFootprintVisits, type FootprintVisitPlace } from "../../services/footprintVisitReview";
import type { V2MediaAsset } from "../../../shared/partnerSpaceContracts";
import { VisitCover, type FootprintVisitEntry } from "./FootprintVisits";
import { TimeBars } from "../../ui/TimeBars";
import { TimeTrend } from "../../ui/TimeTrend";
import { monthDay, weekday } from "../../services/calendar";
import "./footprintReview.css";

const priceFormat = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 2 });
/** 月份列的短标签，每月到访柱状图与两张趋势图共用 */
const monthTick = (monthKey: string) => String(Number(monthKey.slice(-2)));
export function FootprintReview({ entries, places, selectedDay, onSelectDay, onOpenVisit, local, mediaAssets }: {
  local: boolean;
  mediaAssets: V2MediaAsset[];
  entries: FootprintVisitEntry[];
  places: FootprintVisitPlace[];
  selectedDay?: string;
  onSelectDay: (day: string | undefined) => void;
  onOpenVisit: (recordId: string, triggerNode?: HTMLElement) => void;
}) {
  const dayDetailsId = useId();
  const [monthWindow, setMonthWindow] = useState<"recent12" | string>("recent12");
  const summary = summarizeFootprintVisits(entries, places, undefined, monthWindow);
  const activeWindow = monthWindow !== "recent12" && !summary.availableYears.includes(monthWindow)
    ? "recent12"
    : monthWindow;
  const periodLabel = activeWindow === "recent12" ? "近 12 个月" : `${activeWindow} 年`;
  const weekTotal = summary.week.reduce((total, day) => total + day.entries.length, 0);
  const activeDay = summary.week.find(day => day.key === selectedDay && day.entries.length > 0);
  const weekStart = summary.week[0].date;
  const weekEnd = summary.week[6].date;

  return (
    <section className="footprint-visit-panel footprint-review" role="tabpanel" aria-label="足迹回顾">
      {!summary.visitCount ? <p className="footprint-visit-empty">记下第一次到访后，就能在这里回顾常去的地方。</p> : (
        <>
          <section className="footprint-review-sheet glass-spotlight" aria-label="本周到访" {...spotlightHandlers()}>
            <div className="footprint-review-heading">
              <div><h3>本周到访</h3><p>{monthDay.format(weekStart)}–{monthDay.format(weekEnd)}</p></div>
              <p className="footprint-review-total"><strong><RollingCount value={weekTotal} animateOnMount /></strong> 次</p>
            </div>
            <TimeBars bars={summary.week.map(({ key, date, entries: visits, isToday, isFuture }) => {
              const count = visits.length;
              const elapsed = !isFuture || count > 0;
              const expanded = activeDay?.key === key;
              return {
                key, label: weekday.format(date), current: isToday, count: elapsed ? count : undefined,
                description: `${monthDay.format(date)}${isToday ? "，今天" : ""}，${elapsed ? `${count} 次到访` : "未到"}`,
                disclosure: count ? { expanded, controls: dayDetailsId, onToggle: () => onSelectDay(expanded ? undefined : key) } : undefined
              };
            })} />
            <div id={dayDetailsId} hidden={!activeDay}>
              {activeDay && (
                <div className="footprint-review-day">
                  <h4>{monthDay.format(activeDay.date)}的到访</h4>
                  <Collection items={activeDay.entries} scope={activeDay.key} initial={6}>{entry => (
                    <button className="footprint-review-place" key={entry.id} type="button" onClick={(event) => onOpenVisit(entry.id, event.currentTarget)}>
                      <strong>{entry.visit.placeName}</strong>
                      {entry.visit.visitedTime && <time>{entry.visit.visitedTime}</time>}
                      <ChevronRight size={16} aria-hidden="true" />
                    </button>
                  )}</Collection>
                </div>
              )}
            </div>
            {!weekTotal && <p>本周还没有到访记录。</p>}
          </section>

          {summary.availableYears.length > 1 ? (
            <div className="footprint-review-periods" role="group" aria-label="月度统计范围">
              <button
                type="button"
                className={activeWindow === "recent12" ? "active" : undefined}
                aria-pressed={activeWindow === "recent12"}
                onClick={() => setMonthWindow("recent12")}
              >
                近 12 个月
              </button>
              {summary.availableYears.map((year) => (
                <button
                  key={year}
                  type="button"
                  className={activeWindow === year ? "active" : undefined}
                  aria-pressed={activeWindow === year}
                  onClick={() => setMonthWindow(year)}
                >
                  {year} 年
                </button>
              ))}
            </div>
          ) : null}

          <section className="footprint-review-sheet" aria-label="最近十二个月到访">
            <div className="footprint-review-heading"><h3>每月到访</h3><p>{periodLabel}</p></div>
            <TimeBars dense bars={summary.months.map(({ key, label, count }) => ({
              key, label: monthTick(key), description: `${label}，${count} 次`, count
            }))} />
          </section>
          <TimeTrend
            key={`rating-${activeWindow}`}
            title="评分趋势"
            min={1}
            max={5}
            unit="分"
            format={value => `${value.toFixed(1)} 分`}
            formatTick={value => value.toFixed(1)}
            points={summary.months.map(({ key, label, averageRating }) => ({ key, label, tick: monthTick(key), value: averageRating }))}
          />
          <TimeTrend
            key={`price-${activeWindow}`}
            title="人均消费趋势"
            unit="元/人"
            format={value => `¥${priceFormat.format(value)}`}
            formatTick={value => `¥${priceFormat.format(value)}`}
            points={summary.months.map(({ key, label, averagePrice }) => ({ key, label, tick: monthTick(key), value: averagePrice }))}
          />

          <dl className="footprint-review-sheet footprint-review-totals glass-spotlight" {...spotlightHandlers()}>
            <div><dt>去过的地点</dt><dd><RollingCount value={summary.placeCount} animateOnMount /></dd></div>
            <div><dt>到访次数</dt><dd><RollingCount value={summary.visitCount} animateOnMount /></dd></div>
            <div><dt>平均评分</dt><dd>{summary.averageRating?.toFixed(1) ?? "—"}</dd></div>
            <div><dt>平均人均</dt><dd>{summary.averagePrice === undefined ? "—" : `¥${priceFormat.format(summary.averagePrice)}`}</dd></div>
          </dl>
          {([["常去区域", summary.regions], ["常去类型", summary.categories]] as const).filter(([, rows]) => rows.length).map(([label, rows]) => (
            <section className="footprint-review-sheet glass-spotlight" key={label} {...spotlightHandlers()}>
              <h3>{label}</h3>
              <ol className="footprint-review-rank">
                <Collection items={rows} initial={5}>{row => <li key={row.label}><span>{row.label}</span><small>{row.count} 次</small></li>}</Collection>
              </ol>
            </section>
          ))}
          {!!summary.bestRated.length && (
            <section className="footprint-review-sheet glass-spotlight" aria-label="高分地点" {...spotlightHandlers()}>
              <h3>高分地点</h3>
              <Collection items={summary.bestRated} initial={5}>{entry => (
                <button className="footprint-review-place" key={entry.id} type="button" onClick={(event) => onOpenVisit(entry.id, event.currentTarget)}>
                  <VisitCover entry={entry} local={local} mediaAssets={mediaAssets} />
                  <strong>{entry.visit.placeName}</strong>
                  <span className="glass-score-pill">
                    <StarGlyph size={11} filled className="glass-score-pill-star" />
                    <span className="glass-score-pill-val">{entry.visit.rating} 分</span>
                  </span>
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              )}</Collection>
            </section>
          )}
        </>
      )}
    </section>
  );
}
