import type { V2Member, V2SharedRecord } from "./partnerSpaceContracts.js";
import { describeSharedRecord } from "./footprintVisit.js";

export const recordPageSize = 20;
export type RecordPage = { ids: string[]; total: number; next?: string };
export type RecordDelta = { size: number; blocks: { start: number; records: V2SharedRecord[] }[] };

export function recordPage(records: V2SharedRecord[], members: V2Member[], query: string, cursor?: string): RecordPage {
  const names = new Map(members.map(member => [member.id, member.displayName]));
  const keyword = query.trim().toLowerCase();
  const matches = records.filter(record => !keyword || [describeSharedRecord(record), names.get(record.authorId)]
    .some(text => text?.toLowerCase().includes(keyword)))
    .sort((a,b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id));
  const offset = cursor ? matches.findIndex(record => record.id === cursor) + 1 : 0;
  const ids = matches.slice(offset, offset + recordPageSize).map(record => record.id);
  return { ids, total: matches.length, next: offset + ids.length < matches.length ? ids.at(-1) : undefined };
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
