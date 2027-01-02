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
const INVALID_DISTRICT_NAMES = new Set([
  "城区", "市辖区", "直辖区", "省直辖县", "市辖县", "郊区", "区", "县", "旗",
  "东区", "西区", "南区", "北区", "中区"
]);
const NON_ADMIN_DISTRICT_SUFFIX = /(?:小区|社区|园区|风景区|景区|校区|厂区|街区|商业区|商区|工业区|住宅区|生活区|教学区|办公区|服务区|休息区|保护区|功能区|示范区|实验区|游览区|观光区|活动区|步行区|广场区|[一二三四五六七八九十\d]+区)$/;
const MUNICIPALITY_ONLY = /^(北京|上海|天津|重庆)(?:市|城区)?$/;
const MUNICIPALITY_LEADING = /^(北京|上海|天津|重庆)(?:市|城区)?[\s，,·]*/;
const PROVINCE_LEADING = /^(?:中国[\s，,·]*)?(?:[\p{Script=Han}]{2,6}(?:省|自治区|特别行政区))[\s，,·]*/u;
const CITY_LEADING = /^([\p{Script=Han}]{2,8}?(?:市|自治州|地区|盟))[\s，,·]*/u;
const DISTRICT_LEADING = /^([\p{Script=Han}]{2,8}?(?:自治县|自治旗|新区|区|县|旗))/u;
const DISTRICT_TOKEN = /^([\p{Script=Han}]{2,8}?(?:自治县|自治旗|新区|区|县|旗))$/u;
const PLACEHOLDER_DISTRICT_LEADING = /^(?:(?:北京|上海|天津|重庆)城区|城区|市辖区|直辖区|省直辖县|市辖县)[\s，,·]*/;
const COORDINATE_ONLY_ADDRESS = /^\s*-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?\s*$/;

function sanitizeDistrict(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed || INVALID_DISTRICT_NAMES.has(trimmed)) return undefined;
  if (/^(?:北京|上海|天津|重庆)城区$/.test(trimmed)) return undefined;
  if (NON_ADMIN_DISTRICT_SUFFIX.test(trimmed)) return undefined;
  return trimmed;
}

function stripLeadingCityRepetitions(address: string, city: string): string {
  const bareCity = city.replace(/市$/, "");
  let current = address.trim();
  while (current) {
    const next = current.replace(PROVINCE_LEADING, "").trim();
    if (next !== current) {
      current = next;
      continue;
    }
    if (current.startsWith(city)) {
      current = current.slice(city.length).replace(/^(?:城区)?[\s，,·]*/, "");
      continue;
    }
    if (bareCity && current.startsWith(bareCity)) {
      const rest = current.slice(bareCity.length);
      if (/^(?:市|城区)?(?:$|[\s，,·]|[\p{Script=Han}])/u.test(rest)) {
        const afterCity = rest.replace(/^(?:市|城区)?[\s，,·]*/, "");
        if (afterCity !== current) {
          current = afterCity;
          continue;
        }
      }
    }
    if (PLACEHOLDER_DISTRICT_LEADING.test(current)) {
      current = current.replace(PLACEHOLDER_DISTRICT_LEADING, "").trim();
      continue;
    }
    break;
  }
  return current;
}

function extractDistrictFromSegments(rawAddress: string): string | undefined {
  const segments = rawAddress.split(/[\s，,·、/()（）]+/).filter(Boolean);
  for (const segment of segments) {
    const matched = segment.match(DISTRICT_TOKEN);
    const candidate = sanitizeDistrict(matched?.[1]);
    if (candidate) return candidate;
  }
  return undefined;
}

function normalizeCityAndDistrict(rawCity: string | undefined): { city?: string; district?: string } {
  let value = rawCity?.trim().replace(PROVINCE_LEADING, "").trim() ?? "";
  if (!value) return {};

  const municipality = value.match(MUNICIPALITY_ONLY);
  if (municipality) return { city: `${municipality[1]}市` };

  const cityPrefix = value.match(CITY_LEADING);
  if (cityPrefix) {
    const city = cityPrefix[1];
    const rest = stripLeadingCityRepetitions(value.slice(cityPrefix[0].length), city);
    const district = sanitizeDistrict(rest.match(DISTRICT_LEADING)?.[1]);
    return { city, district };
  }

  const municipalityPrefix = value.match(MUNICIPALITY_LEADING);
  if (municipalityPrefix) {
    const city = `${municipalityPrefix[1]}市`;
    const rest = stripLeadingCityRepetitions(value.slice(municipalityPrefix[0].length), city);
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
  const rawAddress = place?.address?.trim() ?? "";
  let address = rawAddress.replace(PROVINCE_LEADING, "").trim();

  if (city) {
    const bareCity = city.replace(/市$/, "");
    const cityAt = address.indexOf(bareCity);
    if (cityAt >= 0) {
      address = stripLeadingCityRepetitions(address.slice(cityAt), city);
    } else {
      address = stripLeadingCityRepetitions(address, city);
    }
  } else if (address) {
    const cityPrefix = address.match(CITY_LEADING);
    if (cityPrefix) {
      city = cityPrefix[1];
      address = stripLeadingCityRepetitions(address.slice(cityPrefix[0].length), city);
    } else {
      const municipalityPrefix = address.match(MUNICIPALITY_LEADING);
      if (municipalityPrefix) {
        city = `${municipalityPrefix[1]}市`;
        address = stripLeadingCityRepetitions(address.slice(municipalityPrefix[0].length), city);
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

  // 兜底兼容倒序或括号中出现的行政区（如 "海淀区, 北京市, 中国"、"北京市 三里屯(朝阳区)"）
  if (!district && rawAddress) {
    district = extractDistrictFromSegments(rawAddress);
  }

  return { city, district };
}

export function mergeRegionIntoPlace<Place extends { city?: string; address?: string }>(
  place: Place,
  region: { city?: string; district?: string } | undefined
): Place {
  if (!region?.city && !region?.district) return place;
  const current = parseVisitRegion(place);
  const incoming = normalizeCityAndDistrict(region.city);
  const resolvedCity = current.city ?? incoming.city;
  const resolvedDistrict = current.district ?? sanitizeDistrict(region.district) ?? incoming.district;
  if (resolvedCity === current.city && resolvedDistrict === current.district) return place;

  const nextCity = place.city?.trim() ? place.city : (resolvedCity ?? "");
  let nextAddress = place.address?.trim() ?? "";

  if (resolvedDistrict && !current.district) {
    if (!nextAddress || COORDINATE_ONLY_ADDRESS.test(nextAddress)) {
      nextAddress = [resolvedCity, resolvedDistrict].filter(Boolean).join(" ");
    } else if (!nextAddress.includes(resolvedDistrict)) {
      const remainder = resolvedCity ? stripLeadingCityRepetitions(nextAddress, resolvedCity) : nextAddress;
      nextAddress = [resolvedCity, resolvedDistrict, remainder].filter(Boolean).join(" ");
    }
  } else if (resolvedCity && !current.city && !nextAddress) {
    nextAddress = resolvedCity;
  }

  return {
    ...place,
    city: nextCity,
    address: nextAddress
  };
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
    .map(({ label, entries: grouped }) => ({ label, count: grouped.length }));
  const rawRegions = topGroups("region");
  // 若同城已有细分行政区，将缺区县的同城兜底项明确标为「城市 · 未标区」，避免误读为全市总计。
  const citiesWithDistricts = new Set(
    rawRegions
      .map(({ label }) => label.split(" · "))
      .filter((parts) => parts.length === 2 && parts[0] && parts[1])
      .map(([cityName]) => cityName)
  );
  const regions = rawRegions
    .map((row) => ({
      label: citiesWithDistricts.has(row.label) ? `${row.label} · 未标区` : row.label,
      count: row.count,
      unspecifiedDistrict: citiesWithDistricts.has(row.label)
    }))
    .sort((left, right) =>
      Number(left.unspecifiedDistrict) - Number(right.unspecifiedDistrict)
      || right.count - left.count
      || left.label.localeCompare(right.label, "zh-CN")
    )
    .map(({ label, count }) => ({ label, count }));
  const prices = entries.flatMap(({ visit }) => visit.pricePerPerson === undefined ? [] : [visit.pricePerPerson]);
  const registeredPlaces = new Map(places.map(({ id, placeId }) => [id, placeId ?? id]));
  const rankedPlaces = new Set<string>();
  const bestRated = [...entries].sort((left, right) => compareVisits(left, right, "rating")).filter(({ visit }) => {
    const place = visit.footprintAreaId ? registeredPlaces.get(visit.footprintAreaId) ?? visit.footprintAreaId : visit.placeName;
    if (visit.rating === undefined || rankedPlaces.has(place)) return false;
    rankedPlaces.add(place);
    return true;
  });

  return {
    ...totals, week, months, availableYears, regions, categories: topGroups("category"), bestRated,
    averagePrice: prices.length ? prices.reduce((total, price) => total + price, 0) / prices.length : undefined
  };
}
