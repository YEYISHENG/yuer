import { calendarWeek } from "./calendar";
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
  const resolveRegion = grouping === "region" ? createVisitRegionResolver(places) : undefined;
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

    const descriptor = describeVisitGroup(visit, place, grouping, resolveRegion);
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
  grouping: FootprintVisitGrouping | "day",
  resolveRegion?: (place: Pick<FootprintVisitPlace, "city" | "address"> | undefined) => ResolvedVisitRegion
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
      const region = resolveRegion ? resolveRegion(place).key : identifyVisitRegion(place);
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

export type ResolvedVisitRegion = {
  key: string;
  city?: string;
  district?: string;
};

const DISTRICT_SUFFIX = /(?:自治县|自治旗|新区|区|县|旗)$/;
const INVALID_DISTRICT_NAMES = new Set(["城区", "市辖区", "直辖区", "省直辖县", "市辖县", "郊区", "区", "县", "旗"]);
const MUNICIPALITY_ONLY = /^(北京|上海|天津|重庆)(?:市|城区)?$/;
const MUNICIPALITY_LEADING = /^(北京|上海|天津|重庆)(?:市|城区)?[\s，,·]*/;
const PROVINCE_LEADING = /^(?:中国[\s，,·]*)?(?:[\p{Script=Han}]{2,6}(?:省|自治区|特别行政区))[\s，,·]*/u;
const CITY_LEADING = /^([\p{Script=Han}]{2,8}?(?:市|自治州|地区|盟))[\s，,·]*/u;
const DISTRICT_LEADING = /^([\p{Script=Han}]{2,8}?(?:自治县|自治旗|新区|区|县|旗))/u;
const PLACEHOLDER_DISTRICT_LEADING = /^(?:(?:北京|上海|天津|重庆)城区|城区|市辖区|直辖区|省直辖县|市辖县)[\s，,·]*/;

function sanitizeDistrict(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed || INVALID_DISTRICT_NAMES.has(trimmed)) return undefined;
  if (/^(?:北京|上海|天津|重庆)城区$/.test(trimmed)) return undefined;
  return trimmed;
}

function normalizeCityAndDistrict(rawCity: string | undefined): { city?: string; district?: string } {
  let value = rawCity?.trim().replace(PROVINCE_LEADING, "").trim() ?? "";
  if (!value) return {};

  const municipality = value.match(MUNICIPALITY_ONLY);
  if (municipality) return { city: `${municipality[1]}市` };

  const cityPrefix = value.match(CITY_LEADING);
  if (cityPrefix) {
    const city = cityPrefix[1];
    let rest = value.slice(cityPrefix[0].length).trim();
    rest = rest.replace(PLACEHOLDER_DISTRICT_LEADING, "").trim();
    const district = sanitizeDistrict(rest.match(DISTRICT_LEADING)?.[1]);
    return { city, district };
  }

  const municipalityPrefix = value.match(MUNICIPALITY_LEADING);
  if (municipalityPrefix) {
    const city = `${municipalityPrefix[1]}市`;
    let rest = value.slice(municipalityPrefix[0].length).trim();
    rest = rest.replace(PLACEHOLDER_DISTRICT_LEADING, "").trim();
    const district = sanitizeDistrict(rest.match(DISTRICT_LEADING)?.[1]);
    return { city, district };
  }

  if (DISTRICT_SUFFIX.test(value)) {
    return { district: sanitizeDistrict(value) };
  }

  return { city: value };
}

export function parseVisitRegion(place: Pick<FootprintVisitPlace, "city" | "address"> | undefined): {
  city?: string;
  district?: string;
} {
  let { city, district } = normalizeCityAndDistrict(place?.city);
  let address = place?.address?.trim().replace(PROVINCE_LEADING, "").trim() ?? "";

  if (city) {
    const bareCity = city.replace(/市$/, "");
    const cityAt = address.indexOf(bareCity);
    if (cityAt >= 0) {
      address = address.slice(cityAt + bareCity.length).replace(/^(?:市|城区)?[\s，,·]*/, "");
    }
  } else if (address) {
    const cityPrefix = address.match(CITY_LEADING);
    if (cityPrefix) {
      city = cityPrefix[1];
      address = address.slice(cityPrefix[0].length).trim();
    } else {
      const municipalityPrefix = address.match(MUNICIPALITY_LEADING);
      if (municipalityPrefix) {
        city = `${municipalityPrefix[1]}市`;
        address = address.slice(municipalityPrefix[0].length).trim();
      } else {
        // 兼容倒序地址（如 "海淀区, 北京市, 中国"）
        const embeddedCity = address.match(/(?:^|[\s，,·])([\p{Script=Han}]{2,6}市)(?:$|[\s，,·])/u);
        if (embeddedCity) city = embeddedCity[1];
      }
    }
  }

  if (!district && address) {
    while (PLACEHOLDER_DISTRICT_LEADING.test(address)) {
      address = address.replace(PLACEHOLDER_DISTRICT_LEADING, "").trim();
    }
    district = sanitizeDistrict(address.match(DISTRICT_LEADING)?.[1]);
  }

  return { city, district };
}

function formatVisitRegionKey(parsed: { city?: string; district?: string }): string {
  const { city, district } = parsed;
  return district ? (city ? `${city} · ${district}` : district) : city || UNSPECIFIED_VISIT_REGION;
}

export function createVisitRegionResolver(
  places: readonly Pick<FootprintVisitPlace, "city" | "address">[]
): (place: Pick<FootprintVisitPlace, "city" | "address"> | undefined) => ResolvedVisitRegion {
  const districtToCities = new Map<string, Set<string>>();
  for (const place of places) {
    const { city, district } = parseVisitRegion(place);
    if (!city || !district) continue;
    const cities = districtToCities.get(district) ?? new Set<string>();
    cities.add(city);
    districtToCities.set(district, cities);
  }

  return (place) => {
    const parsed = parseVisitRegion(place);
    let { city, district } = parsed;
    if (!city && district) {
      const knownCities = districtToCities.get(district);
      if (knownCities?.size === 1) city = [...knownCities][0];
    }
    return {
      key: formatVisitRegionKey({ city, district }),
      city,
      district
    };
  };
}

export function identifyVisitRegion(place: Pick<FootprintVisitPlace, "city" | "address"> | undefined): string {
  return formatVisitRegionKey(parseVisitRegion(place));
}

export function summarizeFootprintVisits<Entry extends VisitReviewEntry>(
  entries: readonly Entry[],
  places: readonly FootprintVisitPlace[],
  today = new Date(),
  monthWindow: "recent12" | string = "recent12"
) {
  const { groups, ...totals } = reviewFootprintVisits(entries, places, "month", "recent");
  const monthlyEntries = new Map(groups.map(group => [group.key, group.entries]));
  const availableYears = [...new Set(
    entries
      .map(({ visit }) => visit.visitedOn.slice(0, 4))
      .filter((year) => /^\d{4}$/.test(year))
  )].sort((left, right) => right.localeCompare(left));
  const selectedYear = monthWindow !== "recent12" && availableYears.includes(monthWindow)
    ? Number(monthWindow)
    : undefined;
  const months = Array.from({ length: 12 }, (_, index) => {
    const month = selectedYear !== undefined
      ? new Date(Date.UTC(selectedYear, index, 1))
      : new Date(Date.UTC(today.getFullYear(), today.getMonth() - 11 + index, 1));
    const key = month.toISOString().slice(0, 7);
    const visits = monthlyEntries.get(key) ?? [];
    const rated = visits.flatMap(({ visit }) => visit.rating === undefined ? [] : [visit.rating]);
    const priced = visits.flatMap(({ visit }) => visit.pricePerPerson === undefined ? [] : [visit.pricePerPerson]);
    return {
      key, label: monthFormat.format(month), count: visits.length,
      averageRating: rated.length ? rated.reduce((total, value) => total + value, 0) / rated.length : undefined,
      averagePrice: priced.length ? priced.reduce((total, value) => total + value, 0) / priced.length : undefined
    };
  });
  const weekDays = calendarWeek(today);
  const weekKeys = new Set(weekDays.map(({ key }) => key));
  const weeklyGroups = reviewFootprintVisits(entries.filter(({ visit }) => weekKeys.has(visit.visitedOn)), places, "day", "recent").groups;
  const weeklyEntries = new Map(weeklyGroups.map(group => [group.key, group.entries]));
  const week = weekDays.map(day => ({ ...day, entries: weeklyEntries.get(day.key) ?? [] }));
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
    ...totals, week, months, availableYears, regions: topGroups("region"), categories: topGroups("category"), bestRated,
    averagePrice: prices.length ? prices.reduce((total, price) => total + price, 0) / prices.length : undefined
  };
}
