import { useId } from "react";
import { ChevronRight, Star } from "lucide-react";
import { summarizeFootprintVisits, type FootprintVisitPlace } from "../../services/footprintVisitReview";
import type { V2MediaAsset } from "../../../shared/partnerSpaceContracts";
import { VisitCover, type FootprintVisitEntry } from "./FootprintVisits";
import "./footprintReview.css";

const priceFormat = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 2 });
const shortDate = new Intl.DateTimeFormat("zh-CN", { month: "long", day: "numeric", timeZone: "UTC" });
const weekdays = ["周一", "周二", "周三", "周四", "周五", "周六", "周日"];

function VisitBar({ label, count, max, today = false }: {
  label: string;
  count?: number;
  max: number;
  today?: boolean;
}) {
  return (
    <>
      <span aria-hidden="true">{count ?? "—"}</span>
      <span className="footprint-review-track" aria-hidden="true">
        {!!count && <span style={{ height: `${count / max * 100}%` }} />}
      </span>
      <span className="footprint-review-period" aria-hidden="true">{label}</span>
      <span className="footprint-review-marker" aria-hidden="true">{today && <span />}</span>
    </>
  );
}

export function FootprintReview({ entries, places, selectedDay, onSelectDay, onOpenVisit, local, mediaAssets }: {
  local: boolean;
  mediaAssets: V2MediaAsset[];
  entries: FootprintVisitEntry[];
  places: FootprintVisitPlace[];
  selectedDay?: string;
  onSelectDay: (day: string | undefined) => void;
  onOpenVisit: (recordId: string) => void;
}) {
  const dayDetailsId = useId();
  const summary = summarizeFootprintVisits(entries, places);
  const weekTotal = summary.week.reduce((total, day) => total + day.entries.length, 0);
  const highestDay = Math.max(1, ...summary.week.map(day => day.entries.length));
  const highestMonth = Math.max(1, ...summary.months.map(({ count }) => count));
  const activeDay = summary.week.find(day => day.key === selectedDay && day.entries.length > 0);
  const weekStart = summary.week[0].date;
  const weekEnd = summary.week[6].date;

  return (
    <section className="footprint-visit-panel footprint-review" role="tabpanel" aria-label="足迹回顾">
      <h2>足迹回顾</h2>
      {!summary.visitCount ? <p className="footprint-visit-empty">记下第一次到访后，就能在这里回顾常去的地方。</p> : (
        <>
          <section className="footprint-review-sheet" aria-label="本周到访">
            <div className="footprint-review-heading">
              <div><h3>本周到访</h3><p>{shortDate.format(weekStart)}–{shortDate.format(weekEnd)}</p></div>
              <p className="footprint-review-total"><strong>{weekTotal}</strong> 次</p>
            </div>
            <ol className="footprint-review-bars" role="list">
              {summary.week.map(({ key, date, entries: visits, isToday, isFuture }, index) => {
                const count = visits.length;
                const dayName = `${shortDate.format(date)}${isToday ? "，今天" : ""}`;
                const label = `${dayName}，${!count && isFuture ? "未到" : `${count} 次到访`}`;
                const bar = <VisitBar label={weekdays[index]} count={isFuture && !count ? undefined : count} max={highestDay} today={isToday} />;
                const expanded = activeDay?.key === key;
                return (
                  <li key={key}>
                    {count ? (
                      <button type="button" aria-label={label} aria-expanded={expanded} aria-controls={dayDetailsId}
                        onClick={() => onSelectDay(expanded ? undefined : key)}>{bar}</button>
                    ) : <div><span className="sr-only">{label}</span>{bar}</div>}
                  </li>
                );
              })}
            </ol>
            <div id={dayDetailsId} hidden={!activeDay}>
              {activeDay && (
                <div className="footprint-review-day">
                  <h4>{shortDate.format(activeDay.date)}的到访</h4>
                  {activeDay.entries.map(entry => (
                    <button className="footprint-review-place" key={entry.id} type="button" onClick={() => onOpenVisit(entry.id)}>
                      <strong>{entry.visit.placeName}</strong>
                      {entry.visit.visitedTime && <time>{entry.visit.visitedTime}</time>}
                      <ChevronRight size={16} aria-hidden="true" />
                    </button>
                  ))}
                </div>
              )}
            </div>
            {!weekTotal && <p>本周还没有到访记录。</p>}
          </section>

          <section className="footprint-review-sheet" aria-label="最近十二个月到访">
            <div className="footprint-review-heading"><h3>每月到访</h3><p>近 12 个月</p></div>
            <ol className="footprint-review-bars footprint-review-months" role="list">
              {summary.months.map(({ key, label, count }) => (
                <li key={key}>
                  <div>
                    <span className="sr-only">{label}，{count} 次</span>
                    <VisitBar label={String(Number(key.slice(-2)))} count={count} max={highestMonth} />
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <dl className="footprint-review-sheet footprint-review-totals">
            <div><dt>去过的地点</dt><dd>{summary.placeCount}</dd></div>
            <div><dt>到访次数</dt><dd>{summary.visitCount}</dd></div>
            <div><dt>平均评分</dt><dd>{summary.averageRating?.toFixed(1) ?? "—"}</dd></div>
            <div><dt>平均人均</dt><dd>{summary.averagePrice === undefined ? "—" : `¥${priceFormat.format(summary.averagePrice)}`}</dd></div>
          </dl>
          {([["常去区域", summary.regions], ["常去类型", summary.categories]] as const).filter(([, rows]) => rows.length).map(([label, rows]) => (
            <section className="footprint-review-sheet" key={label}>
              <h3>{label}</h3>
              <ol className="footprint-review-rank">
                {rows.map(row => <li key={row.label}><span>{row.label}</span><small>{row.count} 次</small></li>)}
              </ol>
            </section>
          ))}
          {!!summary.bestRated.length && (
            <section className="footprint-review-sheet" aria-label="高分地点">
              <h3>高分地点</h3>
              {summary.bestRated.map(entry => (
                <button className="footprint-review-place" key={entry.id} type="button" onClick={() => onOpenVisit(entry.id)}>
                  <VisitCover entry={entry} local={local} mediaAssets={mediaAssets} />
                  <strong>{entry.visit.placeName}</strong><span><Star size={13} aria-hidden="true" />{entry.visit.rating} 分</span>
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              ))}
            </section>
          )}
        </>
      )}
    </section>
  );
}
