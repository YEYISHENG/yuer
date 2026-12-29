import type { RecordComment, SharedRecord } from "../../domain";
import type { V2Member, V2SharedRecord, V2MediaAsset, V3FootprintVisit } from "../../../shared/partnerSpaceContracts";
import { describeSharedRecord } from "../../../shared/footprintVisit";
import { compareRecords } from "../../../shared/recordBrowsing";
import { actorLabels, type RelationshipSide } from "../shared/presentation";

export type FeedItem = {
  comments: RecordComment[];
  source: "local" | "v2";
  id: string;
  recordKey: string;
  authorId: string;
  authorLabel: string;
  authorSide: RelationshipSide;
  content: string;
  createdAt: string;
  memoryCount: number;
  mediaAssets: V2MediaAsset[];
  visit?: V3FootprintVisit;
  localPhotoIds?: string[];
};

export function buildRecordFeed(records: readonly (SharedRecord | V2SharedRecord)[], members: V2Member[],
  assets: V2MediaAsset[], localComments: RecordComment[]) {
  const memberById = new Map(members.map(member => [member.id, member]));
  const mediaById = new Map(assets.map(asset => [asset.id, asset]));
  const threads = new Map<string, RecordComment[]>();
  for (const comment of localComments) {
    const thread = threads.get(comment.recordId);
    if (thread) thread.push(comment);
    else threads.set(comment.recordId, [comment]);
  }
  const items = records.map((record): FeedItem => {
    const shared = "authorId" in record;
    const source = shared ? "v2" : "local";
    const recordKey = source + ":" + record.id;
    const member = shared ? memberById.get(record.authorId) : undefined;
    const inviter = shared ? member?.role === "owner" : record.author === "me";
    return {
      id: record.id, source, recordKey,
      authorId: shared ? record.authorId : record.author,
      authorLabel: shared ? member?.displayName ?? "成员" : actorLabels[record.author],
      authorSide: inviter ? "inviter" : "invitee",
      content: describeSharedRecord(record),
      createdAt: record.createdAt,
      visit: record.visit,
      memoryCount: record.memoryCardIds.length,
      comments: (shared ? record.comments : threads.get(recordKey)) ?? [],
      localPhotoIds: !shared && record.visit ? record.mediaAssetIds : undefined,
      mediaAssets: shared ? record.mediaAssetIds.flatMap(id => mediaById.get(id) ?? []) : []
    };
  }).sort(compareRecords);
  return { items, members, memberById, mediaById, byKey: new Map(items.map(item => [item.recordKey, item])) };
}

export type RecordFeedModel = ReturnType<typeof buildRecordFeed>;
