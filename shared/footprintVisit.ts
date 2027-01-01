import type { V3FootprintVisit } from "./partnerSpaceContracts.js";

export function describeSharedRecord(record: {
  content: string;
  visit?: V3FootprintVisit;
}): string {
  if (!record.visit) return record.content;
  const place = `到访「${record.visit.placeName}」`;
  return record.content ? `${place} · ${record.content}` : place;
}

export function describeSharedRecordForInspiration(record: {
  content: string;
  visit?: V3FootprintVisit;
}): string {
  const description = describeSharedRecord(record);
  if (!record.visit) return description;
  return [
    description,
    record.visit.rating !== undefined
      ? `评分 ${record.visit.rating}/5`
      : undefined,
    record.visit.highlights ? `推荐 ${record.visit.highlights}` : undefined,
  ]
    .filter(Boolean)
    .join("；");
}

export function visitRatings(
  visit: V3FootprintVisit,
  authorId: string,
): Record<string, number> {
  return (
    visit.ratings ??
    (visit.rating === undefined ? {} : { [authorId]: visit.rating })
  );
}

export function rateVisit(
  previous: Record<string, number>,
  memberId: string,
  score?: number,
) {
  const ratings = { ...previous };
  if (score === undefined) delete ratings[memberId];
  else ratings[memberId] = score;
  return { ratings, rating: averageVisitRating(ratings) };
}

export function averageVisitRating(ratings: Record<string, number>) {
  const values = Object.values(ratings);
  const sum = values.reduce(
    (total, value) => total + Math.round(value * 10),
    0,
  );
  return values.length ? Math.round(sum / values.length) / 10 : undefined;
}
