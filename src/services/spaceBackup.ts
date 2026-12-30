import { ratingSchema } from "../../shared/rating";
import { apiFetch } from "./emailAuth";
import { strFromU8, strToU8, unzip, zip, type Zippable } from "fflate";
import { z } from "zod";
import type { RecordComment, SpaceData } from "../domain";
import type { V2MemberDataExport } from "../../shared/partnerSpaceContracts";
import { clearLocalFootprintPhotos, deleteLocalFootprintCover, loadLocalFootprintCover, saveLocalFootprintPhotos } from "./localFootprintMedia";
import { saveSpaceData } from "./localRepository";

const contentsName = "data.json";
export const emptyLocalSpace = {
  drafts: [], records: [], memories: [], suggestions: [], proposals: [], inspirations: [],
  footprintAreas: [], footprintFavorites: []
} satisfies SpaceData;
const collections = Object.keys(emptyLocalSpace) as Array<keyof SpaceData>;

const id = z.string().min(1);
const actor = z.enum(["me", "partner"]);
const visibility = z.enum(["private", "shared"]);
const text = z.string();
const links = z.array(id);
const httpUrl = z.url({ protocol: /^https?$/i }).optional();
const center = z.looseObject({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) });
const visit = z.looseObject({
  visitedOn: z.iso.date(), placeName: text, footprintAreaId: id.optional(), visitedTime: text.optional(),
  rating: ratingSchema.optional(), pricePerPerson: z.number().nonnegative().optional(),
  category: text.optional(), subcategory: text.optional(), outingName: text.optional(), tags: z.array(text).optional(), shopUrl: httpUrl
});
const localDataShape = z.object({
  drafts: z.array(z.looseObject({ id, author: actor, content: text, createdAt: text, updatedAt: text })),
  records: z.array(z.looseObject({ id, author: actor, content: text, createdAt: text, memoryCardIds: links, mediaAssetIds: links.optional(), visit: visit.optional() })),
  memories: z.array(z.looseObject({ id, title: text, content: text, tags: z.array(text), visibility, owner: actor.optional(), createdAt: text, updatedAt: text })),
  suggestions: z.array(z.looseObject({ id, title: text, content: text, tags: z.array(text), owner: actor, status: z.enum(["pending", "ignored"]), createdAt: text, updatedAt: text })),
  proposals: z.array(z.looseObject({ id, title: text, note: text, kind: z.enum(["main", "side", "dlc"]), status: z.enum(["active", "completed", "abandoned"]) })),
  inspirations: z.array(z.looseObject({
    id, title: text, content: text, tags: z.array(text), owner: actor, status: z.enum(["candidate", "accepted", "dismissed", "saved"]),
    kindHint: z.enum(["main", "side", "dlc"]), reason: text, generatedAt: text, updatedAt: text
  })),
  footprintAreas: z.array(z.looseObject({ id, name: text, note: text, createdBy: actor, visibility, litAt: text, center: center.optional(), coverMediaId: id.optional(), detailUrl: httpUrl, representativeImageUrl: httpUrl })),
  footprintFavorites: z.array(z.looseObject({ id, name: text, placeId: id, address: text, city: text, createdBy: actor, center, detailUrl: httpUrl, representativeImageUrl: httpUrl }))
});
const localManifest = z.object({
  kind: z.literal("weixin-local-backup"),
  version: z.literal(1),
  data: z.custom<SpaceData>((value) => localDataShape.safeParse(value).success),
  comments: z.array(z.object({
    id, recordId: z.string().startsWith("local:"), authorId: text, authorLabel: text, content: text, createdAt: text
  })),
  images: z.record(z.uuid(), z.string().regex(/^image\/[\w.+-]+$/i))
});
type LocalBackup = {
  data: SpaceData;
  comments: RecordComment[];
  photos: Map<string, File>;
};

function localPhotoIds(data: Pick<SpaceData, "records" | "footprintAreas">) {
  return new Set([
    ...data.records.flatMap((record) => record.mediaAssetIds ?? []),
    ...data.footprintAreas.flatMap((area) => area.coverMediaId ? [area.coverMediaId] : [])
  ]);
}

function makeBackup(metadata: unknown, files: Zippable): Promise<Blob> {
  return new Promise((resolve, reject) => {
    zip({ ...files, [contentsName]: strToU8(JSON.stringify(metadata)) }, { level: 0 }, (error, bytes) => {
      if (error) reject(error);
      else resolve(new Blob([new Uint8Array(bytes)], { type: "application/zip" }));
    });
  });
}

export async function createLocalBackup(data: SpaceData, comments: RecordComment[]): Promise<Blob> {
  const files: Zippable = {};
  const images: Record<string, string> = {};
  for (const id of localPhotoIds(data)) {
    const photo = await loadLocalFootprintCover(id);
    if (!photo) throw new Error("有照片无法读取，备份尚未生成。");
    files[`media/${id}`] = new Uint8Array(await photo.arrayBuffer());
    images[id] = photo.type;
  }
  return makeBackup({ kind: "weixin-local-backup", version: 1, data, comments, images }, files);
}

export async function createMemberBackup(exported: V2MemberDataExport, sessionToken: string): Promise<Blob> {
  const files: Zippable = {};
  const images: Record<string, string> = {};
  for (const image of exported.content.mediaAssets) {
    if (image.storage !== "local" || image.kind !== "image") continue;
    const response = await apiFetch(`/api/v2/spaces/${encodeURIComponent(exported.space.id)}/media-assets/${encodeURIComponent(image.id)}/file`, {
      headers: { Authorization: `Bearer ${sessionToken}` }
    });
    if (!response.ok) throw new Error("有照片无法读取，备份尚未生成。");
    files[`media/${image.id}`] = new Uint8Array(await response.arrayBuffer());
    images[image.id] = image.mimeType ?? "application/octet-stream";
  }
  return makeBackup({ kind: "weixin-member-export", version: 1, exported, images }, files);
}

async function readArchive(file: File) {
  if (file.size > 256 * 1024 * 1024) throw new Error("备份超过 256 MB，请拆分导入。");
  const bytes = new Uint8Array(await file.arrayBuffer());
  let total = 0;
  let exceeded = false;
  const files = await new Promise<Record<string, Uint8Array>>((resolve, reject) => {
    unzip(bytes, { filter: ({ name, originalSize }) => {
      if (name !== contentsName && !/^media\/[0-9a-f-]{36}$/i.test(name)) return false;
      total += originalSize;
      if (total > 256 * 1024 * 1024 || (name === contentsName && originalSize > 5 * 1024 * 1024)) exceeded = true;
      return !exceeded;
    } }, (error, data) => error ? reject(error) : resolve(data));
  });
  if (exceeded) throw new Error("备份内容过大。");
  if (!files[contentsName]) throw new Error("找不到备份的数据文件。");
  return { files, manifest: JSON.parse(strFromU8(files[contentsName])) as unknown };
}

export async function readLocalBackup(file: File): Promise<LocalBackup> {
  return parseLocal(await readArchive(file));
}

function parseLocal({ files, manifest }: Awaited<ReturnType<typeof readArchive>>): LocalBackup {
  const parsed = localManifest.safeParse(manifest);
  if (!parsed.success) throw new Error("请选择共享记忆空间导出的本机备份。");
  const { data, comments, images } = parsed.data;
  for (const collection of collections) {
    const ids = new Set(data[collection].map((item) => item.id));
    if (ids.size !== data[collection].length) throw new Error("备份含重复记录，无法合并。");
  }
  const photos = new Map<string, File>();
  for (const id of localPhotoIds(data)) {
    if (!files[`media/${id}`] || !images[id]) throw new Error("备份缺少已关联的照片。");
    photos.set(id, new File([new Uint8Array(files[`media/${id}`])], id, { type: images[id] }));
  }
  return { data, comments, photos };
}

const memberManifest = z.object({
  kind: z.literal("weixin-member-export"), version: z.literal(1),
  images: localManifest.shape.images, exported: z.object({}).passthrough()
});

export async function readPersonalBackup(file: File, spaceId: string, memberId: string) {
  if (/\.json$/i.test(file.name)) {
    if (file.size > 5 * 1024 * 1024) throw new Error("数据文件超过 5 MB。");
    return { exported: JSON.parse(await file.text()) as unknown, photos: new Map<string, File>(), omitted: 0 };
  }
  const archive = await readArchive(file);
  const member = memberManifest.safeParse(archive.manifest);
  if (member.success) {
    const photos = new Map<string, File>();
    for (const [id, type] of Object.entries(member.data.images)) {
      const bytes = archive.files["media/" + id];
      if (!bytes) throw new Error("备份中缺少照片。");
      photos.set(id, new File([new Uint8Array(bytes)], id, { type }));
    }
    return { exported: member.data.exported, photos, omitted: 0 };
  }

  const { data, comments, photos } = parseLocal(archive);
  const now = new Date().toISOString();
  const areas = data.footprintAreas.filter(row => row.center && (row.visibility === "shared" || row.createdBy === "me"));
  // 本机的“我”对应当前账号，模拟伴侣的私密内容不迁入。
  const content = {
    drafts: data.drafts.filter(d => d.author === "me").map(d => ({ ...d, spaceId, authorId: memberId, mediaAssetIds: [] })),
    records: data.records.map(r => ({ ...r, spaceId, authorId: memberId, mediaAssetIds: r.mediaAssetIds ?? [],
      comments: comments.filter(c => c.recordId === "local:" + r.id && c.authorId === "me")
        .map(c => ({ ...c, authorId: memberId, recordId: r.id })) })),
    memories: data.memories.filter(m => m.visibility === "shared" || m.owner !== "partner").map(m => ({ ...m, spaceId, ownerId: memberId,
      mediaAssetIds: [], deleteRequestedBy: undefined, deleteRequestedAt: undefined })),
    suggestions: data.suggestions.filter(s => s.owner === "me").map(s => ({ ...s, spaceId, ownerId: memberId })),
    todayInspirations: data.inspirations.filter(i => i.owner === "me").map(i => ({ ...i, spaceId, ownerId: memberId, source: i.source ?? "localRule" })),
    proposals: data.proposals.map(p => ({ ...p, spaceId, createdBy: memberId, createdAt: p.createdAt ?? now, statusChangedBy: undefined })),
    footprintAreas: areas.map(a => ({ ...a, spaceId, creatorId: memberId,
      source: a.source === "seed" ? "manual" : a.source, radiusMeters: 120, createdAt: a.litAt, updatedAt: a.litAt,
      relatedMemoryCardId: a.relatedMemoryId, coverMediaAssetId: a.coverMediaId,
      visitNotes: a.visitNotes?.filter(note => note.memberId === "me").map(note => ({ ...note, memberId })),
      deleteRequestedBy: undefined, deleteRequestedAt: undefined })),
    footprintFavorites: data.footprintFavorites.filter(f => f.wishlistPriority || f.createdBy === "me").map(f => ({ ...f, spaceId, memberId,
      updatedAt: f.createdAt }))
  };
  const includedPhotos = localPhotoIds({ records: data.records, footprintAreas: areas });
  return { exported: { version: 1, scope: "memberVisible", currentMemberId: memberId, space: { id: spaceId }, content },
    photos: new Map([...photos].filter(([id]) => includedPhotos.has(id))),
    omitted: collections.reduce((sum, key) => sum + data[key].length, 0)
      - Object.values(content).reduce((sum, rows) => sum + rows.length, 0) };
}

export function previewLocalBackup(backup: LocalBackup, current: SpaceData, comments: RecordComment[]) {
  let added = 0;
  let duplicates = 0;
  for (const collection of collections) {
    const currentIds = new Set(current[collection].map(({ id }) => id));
    for (const { id } of backup.data[collection]) {
      if (currentIds.has(id)) duplicates++;
      else added++;
    }
  }
  const currentComments = new Set(comments.map(({ id }) => id));
  for (const { id } of backup.comments) {
    if (currentComments.has(id)) duplicates++;
    else added++;
  }
  return { added, duplicates };
}

export async function mergeLocalBackup(backup: LocalBackup, current: SpaceData, comments: RecordComment[]) {
  function added<T extends { id: string }>(existing: readonly T[], imported: readonly T[]) {
    const ids = new Set(existing.map(({ id }) => id));
    return imported.filter(({ id }) => !ids.has(id));
  }
  const records = added(current.records, backup.data.records);
  const footprintAreas = added(current.footprintAreas, backup.data.footprintAreas);
  const neededIds = [...localPhotoIds({ records, footprintAreas })];
  const newIds = await saveLocalFootprintPhotos(neededIds.map((id) => backup.photos.get(id)!));
  const newIdByOld = new Map(neededIds.map((id, index) => [id, newIds[index]]));
  const merged: SpaceData = {
    drafts: [...current.drafts, ...added(current.drafts, backup.data.drafts)],
    records: [...current.records, ...records.map((record) => ({
      ...record, mediaAssetIds: record.mediaAssetIds?.flatMap((id) => newIdByOld.get(id) ?? [])
    }))],
    memories: [...current.memories, ...added(current.memories, backup.data.memories)],
    suggestions: [...current.suggestions, ...added(current.suggestions, backup.data.suggestions)],
    proposals: [...current.proposals, ...added(current.proposals, backup.data.proposals)],
    inspirations: [...current.inspirations, ...added(current.inspirations, backup.data.inspirations)],
    footprintAreas: [...current.footprintAreas, ...footprintAreas.map((area) => ({
      ...area, coverMediaId: area.coverMediaId ? newIdByOld.get(area.coverMediaId) : undefined
    }))],
    footprintFavorites: [...current.footprintFavorites, ...added(current.footprintFavorites, backup.data.footprintFavorites)]
  };
  try {
    saveSpaceData(merged);
  } catch (error) {
    await Promise.allSettled(newIds.map(deleteLocalFootprintCover));
    throw error;
  }
  return { data: merged, comments: [...comments, ...added(comments, backup.comments)] };
}

export async function clearLocalBackupData(current: SpaceData) {
  saveSpaceData(emptyLocalSpace);
  try {
    await clearLocalFootprintPhotos();
  } catch (error) {
    saveSpaceData(current);
    throw error;
  }
  return emptyLocalSpace;
}

export function downloadDataFile(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
