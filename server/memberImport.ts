import { createHash } from "node:crypto";
import { z } from "zod";
import { importLabels, type ImportSummary, type V2MediaAsset } from "../shared/partnerSpaceContracts.js";
import {
  footprintFavoriteKey, type InMemoryPartnerSpaceStore, PartnerSpaceError,
  v2StoreSnapshotSchema, validateV2StoreSnapshot
} from "./partnerSpace.js";

const requestSchema = z.object({
  exported: z.object({
    version: z.literal(1), scope: z.literal("memberVisible"),
    space: z.object({ id: z.string() }), currentMemberId: z.string(),
    content: v2StoreSnapshotSchema.pick({
      drafts: true, records: true, memories: true, proposals: true, footprintAreas: true,
      footprintFavorites: true, todayInspirations: true, suggestions: true, reminders: true
    })
  }),
  photoIds: z.array(z.uuid()).default([]),
  uploads: z.record(z.uuid(), z.uuid()).default({}),
  previewId: z.string().optional(),
  confirm: z.boolean().default(false)
});

export function mergeMemberData(store: InMemoryPartnerSpaceStore, spaceId: string, memberId: string, body: unknown): ImportSummary {
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) throw new PartnerSpaceError("INVALID_OPERATION", "备份格式不正确，请选择与尔导出的个人数据或本机备份。");
  const { exported, photoIds, uploads, confirm } = parsed.data;
  if (exported.space.id !== spaceId || exported.currentMemberId !== memberId) {
    throw new PartnerSpaceError("FORBIDDEN", "请使用当前空间中自己导出的个人备份。");
  }
  const member = store.getSpace(spaceId, memberId).members.find(item => item.id === memberId)!;
  const snapshot = store.exportSnapshot();
  const content = exported.content;
  const counts = Object.fromEntries(Object.keys(importLabels).map(key =>
    [key, { added: 0, duplicates: 0, skipped: 0 }])) as ImportSummary["counts"];
  const summary: ImportSummary = { counts, photoIds: [], shared: 0, previewId: "" };
  const plan = createHash("sha256").update(JSON.stringify(exported));
  const available = new Set(photoIds);
  const used = new Set<string>();
  const staged = new Map(snapshot.mediaAssets.map(asset => [asset.id, asset]));
  const favorites = new Set(snapshot.footprintFavorites.map(footprintFavoriteKey));

  // 仅绑定本次上传且尚未附加的本人照片。文件路径、作者和共享范围均由服务端确定。
  function attach(ids: string[], parentType: V2MediaAsset["parentType"], parentId: string, shared: boolean) {
    return ids.map(id => {
      if (used.has(id)) throw new PartnerSpaceError("INVALID_OPERATION", "照片重复关联，无法导入。");
      used.add(id);
      summary.photoIds.push(id);
      counts.photos.added++;
      if (!confirm) {
        const previewId = crypto.randomUUID();
        snapshot.mediaAssets.push({ id: previewId, spaceId, ownerId: memberId, parentType, parentId,
          visibility: shared ? "shared" : "private", kind: "image", url: "preview", createdAt: new Date().toISOString() });
        return previewId;
      }
      const asset = staged.get(uploads[id]);
      if (!asset || asset.spaceId !== spaceId || asset.ownerId !== memberId || asset.parentType ||
        asset.visibility !== "private" || asset.kind !== "image" || asset.storage !== "local") {
        throw new PartnerSpaceError("INVALID_OPERATION", "照片上传未完成，请重新选择备份。");
      }
      asset.parentType = parentType;
      asset.parentId = parentId;
      asset.visibility = shared ? "shared" : "private";
      return asset.id;
    });
  }

  function additions<T extends { id: string; spaceId: string }>(
    key: keyof typeof content, incoming: T[], current: T[], owner: (row: T) => string,
    photos: (row: T) => string[] = () => [], samePlace?: (row: T) => boolean
  ) {
    const existing = new Map(current.map(row => [row.id, row]));
    return incoming.filter(row => {
      if (row.spaceId !== spaceId || !/^[a-zA-Z0-9_-]{1,128}$/.test(row.id)) {
        throw new PartnerSpaceError("INVALID_OPERATION", "备份中有无效标识或其他空间的数据。");
      }
      const images = photos(row);
      const match = existing.get(row.id);
      if (owner(row) !== memberId || (match && (match.spaceId !== spaceId || owner(match) !== memberId))) {
        counts[key].skipped++;
        counts.photos.skipped += images.length;
        return false;
      }
      if (match || samePlace?.(row)) {
        counts[key].duplicates++;
        counts.photos.duplicates += images.length;
        return false;
      }
      if (images.some(id => !available.has(id))) {
        counts[key].skipped++;
        counts.photos.skipped += images.length;
        return false;
      }
      existing.set(row.id, row);
      plan.update(JSON.stringify([key, row.id]));
      counts[key].added++;
      return true;
    });
  }

  for (const row of additions("drafts", content.drafts, snapshot.drafts, r => r.authorId, r => r.mediaAssetIds)) {
    snapshot.drafts.push({ ...row, mediaAssetIds: attach(row.mediaAssetIds, "draft", row.id, false) });
  }
  const records = additions("records", content.records, snapshot.records, r => r.authorId, r => r.mediaAssetIds);
  const recordIds = new Set([...snapshot.records.filter(r => r.spaceId === spaceId), ...records].map(r => r.id));
  const addedMemories = [];
  for (const row of additions("memories", content.memories, snapshot.memories, r => r.ownerId, r => r.mediaAssetIds)) {
    const shared = row.visibility === "shared";
    if (shared) summary.shared++;
    const mediaAssetIds = attach(row.mediaAssetIds, "memory", row.id, shared);
    const posterIndex = row.mediaAssetIds.indexOf(row.journal?.posterId ?? "");
    const ownReview = row.reviews?.[memberId];
    const memory = { ...row, deleteRequestedBy: undefined, deleteRequestedAt: undefined,
      journal: row.journal ? { ...row.journal, posterId: mediaAssetIds[posterIndex] } : undefined,
      reviews: ownReview ? { [memberId]: ownReview } : undefined,
      sourceRecordId: recordIds.has(row.sourceRecordId ?? "") ? row.sourceRecordId : undefined, mediaAssetIds };
    snapshot.memories.push(memory);
    addedMemories.push(memory);
  }
  for (const row of additions("proposals", content.proposals, snapshot.proposals, r => r.createdBy)) {
    summary.shared++;
    snapshot.proposals.push({ ...row, statusChangedBy: row.statusChangedBy === memberId ? memberId : undefined });
  }
  const sharedMemories = new Set(snapshot.memories.filter(m => m.spaceId === spaceId && m.visibility === "shared").map(m => m.id));
  for (const row of additions("footprintAreas", content.footprintAreas, snapshot.footprintAreas, r => r.creatorId,
    r => r.coverMediaAssetId ? [r.coverMediaAssetId] : [])) {
    const shared = row.visibility === "shared";
    if (shared) summary.shared++;
    snapshot.footprintAreas.push({ ...row, deleteRequestedBy: undefined, deleteRequestedAt: undefined,
      relatedRecordId: recordIds.has(row.relatedRecordId ?? "") ? row.relatedRecordId : undefined,
      relatedMemoryCardId: snapshot.memories.some(m => m.id === row.relatedMemoryCardId && m.spaceId === spaceId &&
        (m.visibility === "shared" || (!shared && m.ownerId === memberId))) ? row.relatedMemoryCardId : undefined,
      relatedProposalId: snapshot.proposals.some(p => p.id === row.relatedProposalId && p.spaceId === spaceId) ? row.relatedProposalId : undefined,
      visitNotes: (row.visitNotes ?? []).filter(note => note.memberId === memberId),
      coverMediaAssetId: row.coverMediaAssetId ? attach([row.coverMediaAssetId], "footprint", row.id, shared)[0] : undefined });
  }
  for (const memory of addedMemories) {
    const journal = memory.journal;
    if (journal?.areaId && !snapshot.footprintAreas.some(area => area.id === journal.areaId && area.spaceId === spaceId
        && (area.visibility === "shared" || (memory.visibility === "private" && area.creatorId === memberId)))) {
      delete journal.areaId;
    }
  }
  for (const row of records) {
    summary.shared++;
    if (row.visit && !snapshot.footprintAreas.some(a => a.spaceId === spaceId && a.visibility === "shared" && a.id === row.visit?.footprintAreaId)) {
      delete row.visit.footprintAreaId;
    }
    snapshot.records.push({ ...row, mediaAssetIds: attach(row.mediaAssetIds, "record", row.id, true),
      memoryCardIds: row.memoryCardIds.filter(id => sharedMemories.has(id)),
      comments: row.comments?.filter(c => c.authorId === memberId).map(c => ({ ...c, recordId: row.id, authorLabel: member.displayName })) });
  }
  for (const row of additions("footprintFavorites", content.footprintFavorites, snapshot.footprintFavorites,
    r => r.memberId, undefined, r => {
      const key = footprintFavoriteKey(r);
      if (favorites.has(key)) return true;
      if (r.memberId === memberId) favorites.add(key);
      return false;
    })) {
    if (row.wishlistPriority) summary.shared++;
    snapshot.footprintFavorites.push(row);
  }
  const ownedCards = new Set(snapshot.memories.filter(m => m.spaceId === spaceId && m.ownerId === memberId).map(m => m.id));
  const ownedPlans = new Set(snapshot.proposals.filter(p => p.spaceId === spaceId && p.createdBy === memberId).map(p => p.id));
  for (const row of additions("reminders", content.reminders, snapshot.reminders, r => r.ownerId)) {
    if (row.sourceMemoryId && !ownedCards.has(row.sourceMemoryId) && !sharedMemories.has(row.sourceMemoryId)) delete row.sourceMemoryId;
    snapshot.reminders.push(row);
  }
  for (const row of additions("suggestions", content.suggestions, snapshot.suggestions, r => r.ownerId)) {
    if (row.savedAsMemoryId && !ownedCards.has(row.savedAsMemoryId)) delete row.savedAsMemoryId;
    snapshot.suggestions.push(row);
  }
  for (const row of additions("todayInspirations", content.todayInspirations, snapshot.todayInspirations, r => r.ownerId)) {
    if (((row.status === "accepted" || row.linkedProposalId) && !ownedPlans.has(row.linkedProposalId ?? "")) ||
        ((row.status === "saved" || row.savedAsMemoryId) && !ownedCards.has(row.savedAsMemoryId ?? ""))) {
      counts.todayInspirations.added--;
      counts.todayInspirations.skipped++;
    } else snapshot.todayInspirations.push(row);
  }

  // 确认前重新计算合并范围，避免另一端删除的内容未经预览就被恢复。
  summary.previewId = plan.update(JSON.stringify(summary)).digest("hex");
  if (confirm && parsed.data.previewId !== summary.previewId) {
    throw new PartnerSpaceError("INVALID_OPERATION", "空间内容已变化，请重新选择文件预览。");
  }
  if (Object.values(counts).some(c => c.added)) {
    if (validateV2StoreSnapshot(snapshot).issues.length) {
      throw new PartnerSpaceError("INVALID_OPERATION", "数据关联校验未通过，未合并。请检查备份。");
    }
    if (confirm) store.importSnapshot(snapshot);
  }
  return summary;
}
