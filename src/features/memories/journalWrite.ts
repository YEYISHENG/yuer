import type { MemoryJournal, MemoryReview } from "../../../shared/memoryJournal";
import {
  createV2MemoryCard, deleteV2MediaAsset, getMemoryWorkPoster, readFileAsBase64,
  updateV2MemoryCard, uploadV2MediaAsset, type V2MemoryCard, type V2MemoryVisibility, type V2SheetId
} from "../../services/partnerSpaceClient";

export type JournalWrite = {
  title: string;
  content: string;
  visibility: V2MemoryVisibility;
  sheetId?: V2SheetId;
  journal: MemoryJournal;
  review?: MemoryReview | null;
  mediaAssetIds: string[];
  files?: File[];
};

export async function saveJournal(spaceId: string, token: string, input: JournalWrite, original?: V2MemoryCard) {
  const { files, journal, review, sheetId, ...fields } = input;
  const uploaded: string[] = [];
  const mediaAssetIds = [...fields.mediaAssetIds];
  const nextJournal = { ...journal };
  const oldPoster = original?.journal?.posterId;
  let saved = false;
  try {
    for (const file of files ?? []) {
      const asset = await uploadV2MediaAsset(spaceId, { kind: "image", filename: file.name,
        mimeType: file.type, dataBase64: await readFileAsBase64(file) }, token);
      uploaded.push(asset.id);
      mediaAssetIds.push(asset.id);
    }
    if (journal.work?.poster && !journal.posterId && mediaAssetIds.length < 8) {
      // 源站异常时仍保存作品和链接，也保留用户添加的照片。
      const poster = await getMemoryWorkPoster(spaceId, token, journal.work.poster).catch(() => undefined);
      if (poster) {
        const asset = await uploadV2MediaAsset(spaceId, { kind: "image", ...poster,
          filename: "cover." + (poster.mimeType === "image/jpeg" ? "jpg" : poster.mimeType.split("/")[1]) }, token);
        uploaded.push(asset.id);
        mediaAssetIds.push(asset.id);
        nextJournal.posterId = asset.id;
      }
    }
    const body = { ...fields, mediaAssetIds, journal: nextJournal };
    const card = original
      ? await updateV2MemoryCard(spaceId, original.id, { ...body, review, sheetId: sheetId ?? null }, token)
      : await createV2MemoryCard(spaceId, { ...body, review: review ?? undefined, sheetId }, token);
    saved = true;
    return card;
  } finally {
    const cleanup = saved ? (oldPoster && !mediaAssetIds.includes(oldPoster) ? [oldPoster] : []) : uploaded;
    await Promise.allSettled(cleanup.map(id => deleteV2MediaAsset(spaceId, id, token)));
  }
}
