import { BarChart3, ChevronRight, Star } from "lucide-react";
import { summarizeFootprintVisits, type FootprintVisitPlace } from "../../services/footprintVisitReview";
import type { V2MediaAsset } from "../../../shared/partnerSpaceContracts";
import { VisitCover, type FootprintVisitEntry } from "./FootprintVisits";

const priceFormat = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 2 });

export function FootprintReview({ entries, places, onOpenVisit, local, mediaAssets }: {
  local: boolean;
  mediaAssets: V2MediaAsset[];
  entries: FootprintVisitEntry[];
  places: FootprintVisitPlace[];
  onOpenVisit: (recordId: string) => void;
}) {
  const summary = summarizeFootprintVisits(entries, places);
  const highestMonth = Math.max(1, ...summary.months.map(({ count }) => count));
  return (
    <section className="footprint-visit-panel" role="tabpanel" aria-label="足迹回顾">
      <div className="section-heading"><BarChart3 size={18} /><h2>足迹回顾</h2></div>
      {!summary.visitCount ? <p className="footprint-visit-empty">记下第一次到访后，就能在这里回顾常去的地方。</p> : (
        <>
          <dl className="footprint-review-totals">
            <div><dt>去过的地点</dt><dd>{summary.placeCount}</dd></div>
            <div><dt>到访次数</dt><dd>{summary.visitCount}</dd></div>
            <div><dt>平均评分</dt><dd>{summary.averageRating?.toFixed(1) ?? "—"}</dd></div>
            <div><dt>平均人均</dt><dd>{summary.averagePrice === undefined ? "—" : `¥${priceFormat.format(summary.averagePrice)}`}</dd></div>
          </dl>
          <section className="footprint-visit-card" aria-label="最近十二个月到访">
            <h3>每月到访</h3>
            <ol className="footprint-review-chart">
              {summary.months.map(({ key, label, count }) => (
                <li key={key} aria-label={`${label}，${count} 次`}>
                  <span aria-hidden="true" style={{ height: `${Math.round(count / highestMonth * 100)}%` }}>{count || ""}</span>
                  <small aria-hidden="true">{Number(key.slice(-2))}月</small>
                </li>
              ))}
            </ol>
          </section>
          {([["常去区域", summary.regions], ["常去类型", summary.categories]] as const).filter(([, rows]) => rows.length).map(([label, rows]) => (
            <section className="footprint-visit-card" key={label}>
              <h3>{label}</h3>
              <ol className="footprint-review-rank">
                {rows.map((row) => <li key={row.label}><span>{row.label}</span><small>{row.count} 次</small></li>)}
              </ol>
            </section>
          ))}
          {summary.bestRated.length ? (
            <section className="footprint-visit-card" aria-label="高分地点">
              <h3>高分地点</h3>
              {summary.bestRated.map(entry => (
                <button className="ghost-button footprint-review-place" key={entry.id} type="button" onClick={() => onOpenVisit(entry.id)}>
                  <VisitCover entry={entry} local={local} mediaAssets={mediaAssets} />
                  <strong>{entry.visit.placeName}</strong><span><Star size={13} />{entry.visit.rating} 分<ChevronRight size={14} /></span>
                </button>
              ))}
            </section>
          ) : null}
        </>
      )}
    </section>
  );
}
