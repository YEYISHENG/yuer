import type { V2Member, V2SharedRecord } from "./partnerSpaceContracts.js";
import { describeSharedRecord } from "./footprintVisit.js";

export const recordPageSize = 20;
export type RecordCursor = Pick<V2SharedRecord, "createdAt" | "id">;
export type RecordPage = { ids: string[]; total: number; next?: RecordCursor };
export type RecordDelta = { size: number; blocks: { start: number; records: V2SharedRecord[] }[] };

// 即使页尾不再匹配，仍能从原排序位置继续。
export function compareRecords(a: RecordCursor, b: RecordCursor) {
  return Date.parse(b.createdAt) - Date.parse(a.createdAt) || a.id.localeCompare(b.id);
}

export function matchesRecord(query: string, content: string, author = "成员") {
  const keyword = query.trim().toLowerCase();
  return !keyword || content.toLowerCase().includes(keyword) || author.toLowerCase().includes(keyword);
}

export function recordPage(records: V2SharedRecord[], members: V2Member[], query: string, cursor?: RecordCursor): RecordPage {
  const names = new Map(members.map(member => [member.id, member.displayName]));
  const matches = records.filter(record => matchesRecord(query, describeSharedRecord(record), names.get(record.authorId)));
  const remaining = cursor ? matches.filter(record => compareRecords(record, cursor) > 0) : matches;
  const page = remaining.sort(compareRecords).slice(0, recordPageSize);
  const last = page.at(-1);
  const next = last && remaining.length > page.length ? { createdAt: last.createdAt, id: last.id } : undefined;
  return { ids: page.map(record => record.id), total: matches.length, next };
}

// 按存储顺序分块，避免在首部添加新记录导致整条时间线失效。
export const syncBlockSize = 32;
export async function recordVersions(records: V2SharedRecord[]) {
  const encoder = new TextEncoder();
  return Promise.all(Array.from({length: Math.ceil(records.length / syncBlockSize)}, async (_, index) => {
    const start = index * syncBlockSize;
    const data = encoder.encode(JSON.stringify(records.slice(start, start + syncBlockSize)));
    const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", data));
    return Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
  }));
}
