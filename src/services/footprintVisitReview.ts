import type { V3FootprintArea, V3FootprintVisit } from "../../shared/partnerSpaceContracts";

export const visitGroupOptions = [
  { value: "month", label: "按时间" },
  { value: "region", label: "按区域" },
  { value: "category", label: "按分类" },
  { value: "subcategory", label: "按细分" },
  { value: "rating", label: "按评分" },
  { value: "outing", label: "按出行" }
] as const;

export const visitSortOptions = [
  { value: "recent", label: "最近到访" },
  { value: "rating", label: "评分最高" },
  { value: "price", label: "人均最高" }
] as const;

export type FootprintVisitGrouping = typeof visitGroupOptions[number]["value"];
export type FootprintVisitSorting = typeof visitSortOptions[number]["value"];
export type FootprintVisitPlace = Pick<V3FootprintArea, "id" | "placeId" | "city" | "address" | "category" | "coverMediaAssetId" | "representativeImageUrl"> & { coverMediaId?: string };

type VisitReviewEntry = {
  visit: V3FootprintVisit;
  createdAt: string;
};

type VisitGroup = {
  key: string;
  label: string;
  dateTime?: string;
};

export const UNSPECIFIED_VISIT_REGION = "未标区域";

const monthFormat = new Intl.DateTimeFormat("zh-CN", { year: "numeric", month: "long", timeZone: "UTC" });
const dayFormat = new Intl.DateTimeFormat("zh-CN", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });

export function formatFootprintVisitDay(day: string): string {
  return dayFormat.format(new Date(`${day}T00:00:00Z`));
}

export function footprintCategoryLevels(value?: string): { category?: string; subcategory?: string } {
  const levels = value?.split(/[;；>＞|｜/／]/).map((label) => label.trim()).filter(Boolean) ?? [];
  return { category: levels[0], subcategory: levels.slice(1).at(-1) };
}

export function resolveFootprintVisitCategory(visit: V3FootprintVisit, placeCategory?: string) {
  const inherited = footprintCategoryLevels(placeCategory);
  return {
    category: visit.category ?? inherited.category,
    subcategory: visit.subcategory ?? (visit.category ? undefined : inherited.subcategory)
  };
}

export function reviewFootprintVisits<Entry extends VisitReviewEntry>(
  entries: readonly Entry[],
  places: readonly FootprintVisitPlace[],
  grouping: FootprintVisitGrouping | "day",
  sorting: FootprintVisitSorting
) {
  const placesById = new Map(places.map((place) => [place.id, place]));
  const uniquePlaces = new Set<string>();
  const groups = new Map<string, VisitGroup & { entries: Entry[]; latestDay: string }>();
  let ratingTotal = 0;
  let ratedVisits = 0;

  for (const entry of [...entries].sort((left, right) => compareVisits(left, right, sorting))) {
    const { visit } = entry;
    const place = visit.footprintAreaId ? placesById.get(visit.footprintAreaId) : undefined;
    if (place?.placeId) uniquePlaces.add(`poi:${place.placeId}`);
    else if (visit.footprintAreaId) uniquePlaces.add(`area:${visit.footprintAreaId}`);
    else uniquePlaces.add(`name:${visit.placeName.trim().toLocaleLowerCase()}`);

    if (visit.rating !== undefined) {
      ratingTotal += visit.rating;
      ratedVisits += 1;
    }

    const descriptor = describeVisitGroup(visit, place, grouping);
    const group = groups.get(descriptor.key);
    if (group) {
      group.entries.push(entry);
      if (group.latestDay < visit.visitedOn) group.latestDay = visit.visitedOn;
    } else {
      groups.set(descriptor.key, { ...descriptor, entries: [entry], latestDay: visit.visitedOn });
    }
  }

  const orderedGroups = [...groups.values()];
  // 日期和评分本身有固定顺序，排序选项只改变其中卡片的顺序。
  if (grouping === "outing") {
    orderedGroups.sort((left, right) =>
      right.latestDay.localeCompare(left.latestDay)
      || Number(right.key.startsWith("outing:")) - Number(left.key.startsWith("outing:"))
    );
  } else if (grouping === "month" || grouping === "day") {
    orderedGroups.sort((left, right) => right.key.localeCompare(left.key));
  } else if (grouping === "rating") {
    const score = (key: string) => key === "unrated" ? -1 : Number(key);
    orderedGroups.sort((left, right) => score(right.key) - score(left.key));
  }

  return {
    groups: orderedGroups,
    placeCount: uniquePlaces.size,
    visitCount: entries.length,
    averageRating: ratedVisits ? ratingTotal / ratedVisits : undefined
  };
}

export function compareVisitsByRecent(
  left: { visit: Pick<V3FootprintVisit, "visitedOn" | "visitedTime">; createdAt: string },
  right: { visit: Pick<V3FootprintVisit, "visitedOn" | "visitedTime">; createdAt: string }
): number {
  return right.visit.visitedOn.localeCompare(left.visit.visitedOn) ||
    (right.visit.visitedTime ?? "").localeCompare(left.visit.visitedTime ?? "") ||
    right.createdAt.localeCompare(left.createdAt);
}

function compareVisits(left: VisitReviewEntry, right: VisitReviewEntry, sorting: FootprintVisitSorting): number {
  const recent = compareVisitsByRecent(left, right);
  if (sorting === "rating") return (right.visit.rating ?? -1) - (left.visit.rating ?? -1) || recent;
  if (sorting === "price") return (right.visit.pricePerPerson ?? -1) - (left.visit.pricePerPerson ?? -1) || recent;
  return recent;
}

function describeVisitGroup(
  visit: V3FootprintVisit,
  place: FootprintVisitPlace | undefined,
  grouping: FootprintVisitGrouping | "day"
): VisitGroup {
  switch (grouping) {
    case "outing":
      if (visit.outingName) return { key: `outing:${visit.outingName.toLowerCase()}`, label: visit.outingName };
      return { key: visit.visitedOn, label: formatFootprintVisitDay(visit.visitedOn), dateTime: visit.visitedOn };
    case "day":
      return { key: visit.visitedOn, label: formatFootprintVisitDay(visit.visitedOn), dateTime: visit.visitedOn };
    case "month": {
      const month = visit.visitedOn.slice(0, 7);
      return { key: month, label: monthFormat.format(new Date(`${month}-01T00:00:00Z`)), dateTime: month };
    }
    case "rating":
      return visit.rating === undefined
        ? { key: "unrated", label: "未评分" }
        : { key: String(visit.rating), label: `${visit.rating} 分` };
    case "region": {
      const region = identifyVisitRegion(place);
      return { key: region, label: region };
    }
    case "category":
    case "subcategory": {
      const { category, subcategory } = resolveFootprintVisitCategory(visit, place?.category);
      const label = grouping === "category" ? category ?? "未分类" : subcategory ?? "未标细分";
      return { key: label, label };
    }
  }
}

export function identifyVisitRegion(place: Pick<FootprintVisitPlace, "city" | "address"> | undefined): string {
  const city = place?.city?.trim();
  let address = place?.address?.trim() ?? "";
  if (city) {
    const cityName = city.replace(/市$/, "");
    const cityAt = address.indexOf(cityName);
    if (cityAt >= 0) address = address.slice(cityAt + cityName.length).replace(/^市?[\s，,·]*/, "");
  }

  const district = address.match(/^[\p{Script=Han}]{1,8}?(?:自治县|自治旗|新区|区|县|旗)/u)?.[0];
  return district ? (city ? `${city} · ${district}` : district) : city || UNSPECIFIED_VISIT_REGION;
}

export function summarizeFootprintVisits<Entry extends VisitReviewEntry>(
  entries: readonly Entry[], places: readonly FootprintVisitPlace[], today = new Date()
) {
  const { groups, ...totals } = reviewFootprintVisits(entries, places, "month", "recent");
  const counts = new Map(groups.map((group) => [group.key, group.entries.length]));
  const months = Array.from({ length: 12 }, (_, index) => {
    const month = new Date(Date.UTC(today.getFullYear(), today.getMonth() - 11 + index, 1));
    const key = month.toISOString().slice(0, 7);
    return { key, label: monthFormat.format(month), count: counts.get(key) ?? 0 };
  });
  const topGroups = (grouping: "region" | "category") => reviewFootprintVisits(entries, places, grouping, "recent")
    .groups.filter(({ key }) => key !== UNSPECIFIED_VISIT_REGION && key !== "未分类")
    .sort((left, right) => right.entries.length - left.entries.length || left.label.localeCompare(right.label, "zh-CN"))
    .slice(0, 5)
    .map(({ label, entries: grouped }) => ({ label, count: grouped.length }));
  const prices = entries.flatMap(({ visit }) => visit.pricePerPerson === undefined ? [] : [visit.pricePerPerson]);
  const registeredPlaces = new Map(places.map(({ id, placeId }) => [id, placeId ?? id]));
  const rankedPlaces = new Set<string>();
  const bestRated = [...entries].sort((left, right) => compareVisits(left, right, "rating")).filter(({ visit }) => {
    const place = visit.footprintAreaId ? registeredPlaces.get(visit.footprintAreaId) ?? visit.footprintAreaId : visit.placeName;
    if (visit.rating === undefined || rankedPlaces.has(place)) return false;
    rankedPlaces.add(place);
    return true;
  }).slice(0, 5);

  return {
    ...totals, months, regions: topGroups("region"), categories: topGroups("category"), bestRated,
    averagePrice: prices.length ? prices.reduce((total, price) => total + price, 0) / prices.length : undefined
  };
}
