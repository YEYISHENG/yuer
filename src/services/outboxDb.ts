import Dexie, { type Table } from "dexie";
import type {
  V2PartnerSpace,
  V2Member,
  V2SpaceContent,
  V2MemoryCard,
  V3FootprintArea,
  V3FootprintFavorite,
  V2SharedRecord,
  V2GameProposal,
  V3FootprintVisitDestination,
  V2MediaAsset,
  V2ExplicitReminder,
  ProposalStageDraft
} from "../../shared/partnerSpaceContracts";
import type { MemoryReview } from "../../shared/memoryJournal";

export type Operation =
  | {
      type: "memory";
      value: V2MemoryCard;
      expected?: string;
      review?: MemoryReview | null;
      oldPoster?: string;
      toggle?: boolean;
    }
  | { type: "area"; value: V3FootprintArea; action: "add" | "remove" | "light" | "note"; note?: string }
  | { type: "favorite"; value: V3FootprintFavorite; remove: boolean }
  | {
      type: "visit";
      editorId?: string;
      value: V2SharedRecord;
      area?: V3FootprintArea;
      destination?: V3FootprintVisitDestination;
      expectedRevision?: number;
    }
  | { type: "record"; value: V2SharedRecord }
  | { type: "proposal"; value: V2GameProposal; expectedStages?: ProposalStageDraft[] }
  | { type: "reminder"; value: V2ExplicitReminder; remove: boolean; edit?: boolean; onlyReminder?: boolean };

export type Job = {
  seq?: number;
  scope: string;
  op: Operation;
  files?: File[];
  uploaded?: Record<number, V2MediaAsset>;
  undoUntil?: number;
  draftSaved?: boolean;
  error?: string;
};
type Snapshot = { space: V2PartnerSpace; member: V2Member; content: V2SpaceContent };
const db = new Dexie("yuer-offline");
db.version(1).stores({ jobs: "++seq,scope", snapshots: "" });
export const jobs: Table<Job, number> = db.table("jobs");
export const snapshots: Table<Snapshot, string> = db.table("snapshots");
export async function sessionKey(token: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest)).join(".");
}
export const loadJobs = (scope: string) => jobs.where("scope").equals(scope).toArray();
export function favoriteKey(v: V3FootprintFavorite) {
  return JSON.stringify([v.placeId, !!v.wishlistPriority]);
}
export function resource(op: Operation) {
  return op.type + ":" + (op.type === "favorite" ? favoriteKey(op.value) : op.value.id);
}
export function complete(job: Job, saved: Operation, assets: V2MediaAsset[]) {
  return db.transaction("rw", jobs, async () => {
    await jobs.delete(job.seq!);
    // 只传递本次被确认的本地版本，不能用一次刷新覆盖冲突检查的基准。
    const before = job.op;
    const aliases = new Map<string, string>();
    if (before.type === "memory" || before.type === "visit") {
      const ids = before.value.mediaAssetIds.slice(before.value.mediaAssetIds.length - (job.files?.length ?? 0));
      ids.forEach((id, i) => {
        if (assets[i]) aliases.set(id, assets[i].id);
      });
    }
    await jobs
      .where("scope")
      .equals(job.scope)
      .and((r) => r.seq! > job.seq!)
      .modify((row) => {
        const op = row.op;
        if (op.type === "memory" || op.type === "visit")
          op.value.mediaAssetIds = op.value.mediaAssetIds.map((id) => aliases.get(id) ?? id);
        if (
          op.type === "visit" &&
          before.type === "visit" &&
          saved.type === "visit" &&
          before.area &&
          saved.area &&
          op.destination &&
          "areaId" in op.destination &&
          op.destination.areaId === before.area.id
        ) {
          op.destination.areaId = saved.area.id;
          if (op.area) op.area.id = saved.area.id;
          if (op.value.visit) op.value.visit.footprintAreaId = saved.area.id;
        }
        if (resource(op) !== resource(saved)) return;
        if (op.type === "favorite" && saved.type === "favorite" && op.remove) op.value.id = saved.value.id;
        if (
          op.type === "memory" &&
          before.type === "memory" &&
          saved.type === "memory" &&
          op.expected === before.value.updatedAt
        )
          op.expected = saved.value.updatedAt;
      });
  });
}
