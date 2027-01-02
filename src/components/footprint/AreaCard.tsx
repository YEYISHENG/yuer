import type { FootprintArea } from "../../domain";
import type { V2MediaAsset, V3FootprintArea } from "../../../shared/partnerSpaceContracts";
import { StarGlyph } from "../../ui/GlassRating";
import type { FootprintVisitEntry } from "./FootprintVisits";
import { FootprintCoverImage } from "./FootprintPlaceDetails";

export function AreaCard({ area, visits, mediaAssets, onOpen }: {
  area: FootprintArea | V3FootprintArea;
  visits: FootprintVisitEntry[];
  mediaAssets: V2MediaAsset[];
  onOpen: (triggerNode?: HTMLElement) => void;
}) {
  const ownVisits = visits.filter(entry => entry.visit.footprintAreaId === area.id);
  const ratings = ownVisits.flatMap(({visit}) => visit.rating === undefined ? [] : [visit.rating]);
  const average = ratings.length ? ratings.reduce((total, value) => total + value, 0) / ratings.length : undefined;
  const last = ownVisits.map(entry => entry.visit.visitedOn).sort().at(-1);
  const server = "spaceId" in area;
  return <button className="area-card" type="button" aria-label={`查看足迹详情：${area.name}`} onClick={(event) => onOpen(event.currentTarget)}>
    <FootprintCoverImage
      serverMediaAssetId={server ? area.coverMediaAssetId : undefined}
      localMediaId={server ? undefined : area.coverMediaId}
      representativeImageUrl={area.representativeImageUrl}
      category={area.category} mediaAssets={mediaAssets} alt={area.name + "代表图片"}
    />
    <strong>{area.name}</strong>
    <small>{area.source === "proposal" ? "待探索" : <>
      {average !== undefined && (
        <b className="area-card-score">
          <StarGlyph size={11} filled className="glass-score-pill-star" /> {average.toFixed(1)} ·{" "}
        </b>
      )}
      {last ? `${ownVisits.length} 次 · ${last.slice(5).replace("-", "/")} 到访` : "未记录到访"}
    </>}</small>
    {area.deleteRequestedBy && <small>等待确认删除</small>}
  </button>;
}

export type ServerFootprintDeleteAction = "request" | "withdraw" | "approve";
export function AreaActions({ area, memberId, busy, remember, inspire, share, remove, request }: {
  area: V3FootprintArea; memberId: string | null; busy: boolean;
  remember: (area: V3FootprintArea) => void;
  inspire: (area: V3FootprintArea) => void;
  share: (area: V3FootprintArea) => void;
  remove: (area: V3FootprintArea) => void;
  request: (area: V3FootprintArea, action: ServerFootprintDeleteAction) => void;
}) {
  const action = !area.deleteRequestedBy ? "request" : area.deleteRequestedBy === memberId ? "withdraw" : "approve";
  const labels = {request: "请求删除地点", withdraw: "撤回删除请求", approve: "同意删除地点"};
  return <div className="footprint-dialog-extra-actions">
    {!area.relatedMemoryCardId && <button className="ghost-button" type="button" disabled={busy} onClick={() => remember(area)}>存入记忆</button>}
    {area.visibility === "shared" ? <>
      <button className="ghost-button" type="button" disabled={busy} onClick={() => inspire(area)}>附近灵感</button>
      <button className="ghost-button danger" type="button" disabled={busy} onClick={() => request(area, action)}>{labels[action]}</button>
    </> : area.creatorId === memberId && <>
      <button className="ghost-button" type="button" disabled={busy} onClick={() => share(area)}>转为共享</button>
      <button className="ghost-button danger" type="button" disabled={busy} onClick={() => remove(area)}>删除私密地点</button>
    </>}
  </div>;
}
