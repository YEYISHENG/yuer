import type { V3FootprintVisit } from "./partnerSpaceContracts.js";

export function describeSharedRecord(record: { content: string; visit?: V3FootprintVisit }): string {
  if (!record.visit) return record.content;
  const place = `到访「${record.visit.placeName}」`;
  return record.content ? `${place} · ${record.content}` : place;
}

export function describeSharedRecordForInspiration(record: { content: string; visit?: V3FootprintVisit }): string {
  const description = describeSharedRecord(record);
  if (!record.visit) return description;
  return [
    description,
    record.visit.rating !== undefined ? `评分 ${record.visit.rating}/5` : undefined,
    record.visit.highlights ? `推荐 ${record.visit.highlights}` : undefined
  ].filter(Boolean).join("；");
}
