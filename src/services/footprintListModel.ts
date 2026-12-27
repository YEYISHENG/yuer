import {
  UNSPECIFIED_VISIT_REGION,
  compareVisitsByRecent,
  createVisitRegionResolver,
  type FootprintVisitGrouping
} from "./footprintVisitReview";

export const FOOTPRINT_AREA_PREVIEW_LIMIT = 4;
export const FOOTPRINT_AREA_ALL_BATCH_SIZE = 12;
export const FOOTPRINT_VISIT_GROUP_BATCH_SIZE = 6;
export const ALL_FOOTPRINT_REGIONS = "all" as const;

export type FootprintSortableArea = {
  id: string;
  name: string;
  city?: string;
  address?: string;
  category?: string;
  updatedAt?: string;
  litAt?: string;
  createdAt?: string;
};

export type FootprintSortableVisit = {
  visit: {
    footprintAreaId?: string;
    visitedOn: string;
    visitedTime?: string;
  };
  createdAt: string;
};

export type FootprintAreaRegionOption = {
  key: string;
  label: string;
  count: number;
};

export type VisitGroupDisclosure = {
  expandedOverrides: Record<string, boolean>;
  visibleCounts: Record<string, number>;
};

export type VisitDisclosureByGrouping = Partial<Record<FootprintVisitGrouping, VisitGroupDisclosure>>;

export const emptyVisitGroupDisclosure: VisitGroupDisclosure = {
  expandedOverrides: {},
  visibleCounts: {}
};

function areaFallbackTimestamp(area: FootprintSortableArea): string {
  return area.updatedAt ?? area.litAt ?? area.createdAt ?? "";
}

export function sortFootprintAreasByRecency<Area extends FootprintSortableArea>(
  areas: readonly Area[],
  visits: readonly FootprintSortableVisit[]
): Area[] {
  const latestVisitByArea = new Map<string, FootprintSortableVisit>();
  for (const entry of visits) {
    const areaId = entry.visit.footprintAreaId;
    if (!areaId) continue;
    const current = latestVisitByArea.get(areaId);
    if (!current || compareVisitsByRecent(entry, current) < 0) {
      latestVisitByArea.set(areaId, entry);
    }
  }

  return [...areas].sort((left, right) => {
    const leftVisit = latestVisitByArea.get(left.id);
    const rightVisit = latestVisitByArea.get(right.id);
    if (leftVisit && rightVisit) {
      const visitDiff = compareVisitsByRecent(leftVisit, rightVisit);
      if (visitDiff !== 0) return visitDiff;
    } else if (leftVisit || rightVisit) {
      return leftVisit ? -1 : 1;
    }
    const timeDiff = areaFallbackTimestamp(right).localeCompare(areaFallbackTimestamp(left));
    if (timeDiff !== 0) return timeDiff;
    return left.name.localeCompare(right.name, "zh-CN");
  });
}

export function extractFootprintAreaRegions<Area extends Pick<FootprintSortableArea, "city" | "address">>(
  areas: readonly Area[]
): FootprintAreaRegionOption[] {
  const resolveRegion = createVisitRegionResolver(areas);
  const resolved = areas.map((area) => resolveRegion(area));
  const distinctCities = new Set(resolved.flatMap((item) => (item.city ? [item.city] : [])));
  const omitCityPrefix = distinctCities.size === 1;

  const grouped = new Map<string, FootprintAreaRegionOption & { rank: number }>();
  for (const item of resolved) {
    const existing = grouped.get(item.key);
    if (existing) {
      existing.count += 1;
      continue;
    }
    const label = omitCityPrefix && item.district ? item.district : item.key;
    const rank = item.key === UNSPECIFIED_VISIT_REGION ? 2 : (omitCityPrefix && !item.district ? 1 : 0);
    grouped.set(item.key, { key: item.key, label, count: 1, rank });
  }

  return [...grouped.values()]
    .sort((left, right) => left.rank - right.rank || right.count - left.count || left.label.localeCompare(right.label, "zh-CN"))
    .map(({ key, label, count }) => ({ key, label, count }));
}

export function filterFootprintAreas<Area extends FootprintSortableArea>(
  areas: readonly Area[],
  options: { query: string; region: string }
): Area[] {
  const keyword = options.query.trim().toLocaleLowerCase();
  const region = options.region && options.region !== ALL_FOOTPRINT_REGIONS ? options.region : "";
  const resolveRegion = region ? createVisitRegionResolver(areas) : undefined;

  return areas.filter((area) => {
    if (region && resolveRegion && resolveRegion(area).key !== region) return false;
    if (!keyword) return true;
    const searchable = [area.name, area.city, area.address, area.category]
      .filter(Boolean)
      .join(" ")
      .toLocaleLowerCase();
    return searchable.includes(keyword);
  });
}

export function isVisitGroupExpanded(
  disclosure: VisitGroupDisclosure | undefined,
  groupKey: string,
  isFirstGroup: boolean
): boolean {
  const override = disclosure?.expandedOverrides[groupKey];
  return override !== undefined ? override : isFirstGroup;
}

export function getVisitGroupVisibleCount(
  disclosure: VisitGroupDisclosure | undefined,
  groupKey: string,
  batchSize = FOOTPRINT_VISIT_GROUP_BATCH_SIZE
): number {
  return disclosure?.visibleCounts[groupKey] ?? batchSize;
}

export function toggleVisitGroup(
  disclosure: VisitGroupDisclosure | undefined,
  groupKey: string,
  isFirstGroup: boolean
): VisitGroupDisclosure {
  const current = disclosure ?? emptyVisitGroupDisclosure;
  const expanded = isVisitGroupExpanded(current, groupKey, isFirstGroup);
  return {
    expandedOverrides: { ...current.expandedOverrides, [groupKey]: !expanded },
    visibleCounts: current.visibleCounts
  };
}

export function expandMoreVisitsInGroup(
  disclosure: VisitGroupDisclosure | undefined,
  groupKey: string,
  batchSize = FOOTPRINT_VISIT_GROUP_BATCH_SIZE
): VisitGroupDisclosure {
  const current = disclosure ?? emptyVisitGroupDisclosure;
  const nextCount = getVisitGroupVisibleCount(current, groupKey, batchSize) + batchSize;
  return {
    expandedOverrides: current.expandedOverrides,
    visibleCounts: { ...current.visibleCounts, [groupKey]: nextCount }
  };
}
