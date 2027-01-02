import { ChevronRight, Search, X } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import type { FootprintArea } from "../../domain";
import type { V2MediaAsset, V3FootprintArea } from "../../../shared/partnerSpaceContracts";
import {
  ALL_FOOTPRINT_REGIONS,
  FOOTPRINT_AREA_ALL_BATCH_SIZE,
  FOOTPRINT_AREA_PREVIEW_LIMIT,
  extractFootprintAreaRegions,
  filterFootprintAreas,
  sortFootprintAreasByRecency
} from "../../services/footprintListModel";
import { AppModal } from "../AppModal";
import { AreaCard } from "./AreaCard";
import type { FootprintVisitEntry } from "./FootprintVisits";
import "./footprintLongLists.css";

export function FootprintAreaSection<Area extends FootprintArea | V3FootprintArea>({
  title,
  areas,
  visits,
  mediaAssets,
  empty,
  onOpenArea,
  onViewAll
}: {
  title: string;
  areas: readonly Area[];
  visits: FootprintVisitEntry[];
  mediaAssets: V2MediaAsset[];
  empty: ReactNode;
  onOpenArea: (area: Area, triggerNode?: HTMLElement) => void;
  onViewAll: () => void;
}) {
  const sortedAreas = useMemo(() => sortFootprintAreasByRecency(areas, visits), [areas, visits]);
  const previewAreas = sortedAreas.slice(0, FOOTPRINT_AREA_PREVIEW_LIMIT);
  const hasMore = sortedAreas.length > FOOTPRINT_AREA_PREVIEW_LIMIT;

  return (
    <section className="footprint-area-group" aria-label={title}>
      <div className="footprint-area-group-head">
        <h3>{title}</h3>
        <span>{sortedAreas.length}</span>
      </div>
      <div className="footprint-area-list">
        {previewAreas.length ? (
          previewAreas.map((area) => (
            <AreaCard
              key={area.id}
              area={area}
              visits={visits}
              mediaAssets={mediaAssets}
              onOpen={(node) => onOpenArea(area, node)}
            />
          ))
        ) : (
          empty
        )}
      </div>
      {hasMore ? (
        <button
          type="button"
          className="footprint-list-more-button"
          onClick={onViewAll}
        >
          <span>查看全部（共 {sortedAreas.length} 个）</span>
          <ChevronRight size={15} aria-hidden="true" />
        </button>
      ) : null}
    </section>
  );
}

export function FootprintAllAreasModal<Area extends FootprintArea | V3FootprintArea>({
  title,
  areas,
  visits,
  mediaAssets,
  onOpenArea,
  onClose
}: {
  title: string;
  areas: readonly Area[];
  visits: FootprintVisitEntry[];
  mediaAssets: V2MediaAsset[];
  onOpenArea: (area: Area, triggerNode?: HTMLElement) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [region, setRegion] = useState<string>(ALL_FOOTPRINT_REGIONS);
  const [visibleCount, setVisibleCount] = useState(FOOTPRINT_AREA_ALL_BATCH_SIZE);

  const sortedAreas = useMemo(() => sortFootprintAreasByRecency(areas, visits), [areas, visits]);
  const regionOptions = useMemo(() => extractFootprintAreaRegions(sortedAreas), [sortedAreas]);
  const activeRegion = region === ALL_FOOTPRINT_REGIONS || regionOptions.some((item) => item.key === region)
    ? region
    : ALL_FOOTPRINT_REGIONS;
  const filteredAreas = useMemo(
    () => filterFootprintAreas(sortedAreas, { query, region: activeRegion }),
    [activeRegion, query, sortedAreas]
  );

  function updateQuery(nextQuery: string) {
    setQuery(nextQuery);
    setVisibleCount(FOOTPRINT_AREA_ALL_BATCH_SIZE);
  }

  function updateRegion(nextRegion: string) {
    setRegion(nextRegion);
    setVisibleCount(FOOTPRINT_AREA_ALL_BATCH_SIZE);
  }

  const visibleAreas = filteredAreas.slice(0, visibleCount);
  const remainingCount = filteredAreas.length - visibleAreas.length;
  const hasActiveFilter = Boolean(query.trim()) || activeRegion !== ALL_FOOTPRINT_REGIONS;

  return (
    <AppModal
      label={title}
      title={title}
      eyebrow={`共 ${sortedAreas.length} 个地点`}
      closeLabel="关闭弹窗"
      className="footprint-dialog footprint-all-areas-modal"
      onClose={onClose}
    >
      <div className="footprint-all-areas-body">
        <div className="footprint-all-areas-controls">
          <div className="footprint-all-areas-search">
            <Search size={15} aria-hidden="true" />
            <input
              type="search"
              aria-label="搜索地点名称"
              placeholder="搜店名、地址或分类"
              value={query}
              onChange={(event) => updateQuery(event.currentTarget.value)}
            />
            {query ? (
              <button
                type="button"
                className="footprint-search-clear"
                aria-label="清空搜索"
                onClick={() => updateQuery("")}
              >
                <X size={14} aria-hidden="true" />
              </button>
            ) : null}
          </div>

          {regionOptions.length > 0 ? (
            <div className="footprint-all-areas-regions" role="group" aria-label="按区域筛选">
              <button
                type="button"
                aria-pressed={activeRegion === ALL_FOOTPRINT_REGIONS}
                onClick={() => updateRegion(ALL_FOOTPRINT_REGIONS)}
              >
                全部 {sortedAreas.length}
              </button>
              {regionOptions.map((option) => (
                <button
                  key={option.key}
                  type="button"
                  aria-pressed={activeRegion === option.key}
                  onClick={() => updateRegion(option.key)}
                >
                  {option.label} · {option.count}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {hasActiveFilter ? (
          <p className="footprint-all-areas-count">已筛出 {filteredAreas.length} 个地点</p>
        ) : null}

        {visibleAreas.length ? (
          <div className="footprint-area-list">
            {visibleAreas.map((area) => (
              <AreaCard
                key={area.id}
                area={area}
                visits={visits}
                mediaAssets={mediaAssets}
                onOpen={(node) => onOpenArea(area, node)}
              />
            ))}
          </div>
        ) : (
          <div className="footprint-all-areas-empty">
            <p className="footprint-empty">没有找到符合条件的地点。</p>
            {hasActiveFilter ? (
              <button
                type="button"
                className="ghost-button"
                onClick={() => {
                  updateQuery("");
                  updateRegion(ALL_FOOTPRINT_REGIONS);
                }}
              >
                重置筛选
              </button>
            ) : null}
          </div>
        )}

        {remainingCount > 0 ? (
          <button
            type="button"
            className="footprint-list-more-button"
            onClick={() => setVisibleCount((current) => current + FOOTPRINT_AREA_ALL_BATCH_SIZE)}
          >
            加载更多（剩余 {remainingCount} 个）
          </button>
        ) : null}
      </div>
    </AppModal>
  );
}
