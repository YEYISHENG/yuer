import * as api from "./partnerSpaceClient";
import { jobs, type Job, type Operation } from "./outboxDb";
import type { V2MediaAsset } from "../../shared/partnerSpaceContracts";

async function upload(job: Job, token: string) {
  const files = job.files ?? [],
    assets: V2MediaAsset[] = [];
  const space = job.op.value.spaceId;
  const localIds =
    job.op.type === "record" || job.op.type === "memory" || job.op.type === "visit" ? job.op.value.mediaAssetIds.slice(-files.length) : [];
  const checkpoint = async (i: number, asset: V2MediaAsset) => {
    assets[i] = asset;
    await jobs.update(job.seq!, (row) => {
      (row.uploaded ??= {})[i] = asset;
    });
  };
  for (let i = 0; i < files.length; i += 2) {
    const results = await Promise.allSettled(
      files.slice(i, i + 2).map(async (file, offset) => {
        const index = i + offset,
          saved = job.uploaded?.[index];
        if (saved) assets[index] = saved;
        else if (job.op.type === "record" && !file.type.startsWith("image/")) {
          await checkpoint(index, await api.uploadV2MediaAsset(space, {
            kind: file.type.startsWith("audio/") ? "audio" : "video", clientId: localIds[index],
            filename: file.name, mimeType: file.type, dataBase64: await api.readFileAsBase64(file)
          }, token));
        } else await checkpoint(index, await api.uploadSpacePhoto(space, file, token, file.name, localIds[index]));
      })
    );
    for (const result of results) if (result.status === "rejected") throw result.reason;
  }
  const op = job.op;
  if (op.type === "memory" && !op.toggle) {
    const journal = op.value.journal;
    if (journal?.work?.poster && !journal.posterId && op.value.mediaAssetIds.length < 8) {
      const i = files.length;
      if (job.uploaded?.[i]) assets[i] = job.uploaded[i];
      else {
        const poster = await api.getMemoryWorkPoster(space, token, journal.work.poster).catch(() => undefined);
        if (poster)
          await checkpoint(
            i,
            await api.uploadV2MediaAsset(
              space,
              {
                kind: "image",
                ...poster,
                filename: "cover." + (poster.mimeType === "image/jpeg" ? "jpg" : poster.mimeType.split("/")[1])
              },
              token
            )
          );
      }
      if (assets[i]) journal.posterId = assets[i].id;
    }
  }
  return assets;
}
export async function deliver(job: Job, token: string) {
  const assets = await upload(job, token);
  const op = job.op;
  const { id, spaceId: s } = op.value;
  const ids = (list: string[]) => [
    ...list.slice(0, list.length - (job.files?.length ?? 0)),
    ...assets.map((a) => a.id)
  ];
  const send = async (): Promise<Operation> => {
    switch (op.type) {
      case "memory": {
        const { title, content, visibility, journal, sheetId, mediaAssetIds } = op.value;
        const data = { title, content, visibility, journal, mediaAssetIds: ids(mediaAssetIds) };
        const value = op.expected
          ? await api.updateV2MemoryCard(
              s,
              id,
              {
                expectedUpdatedAt: op.expected,
                ...(op.toggle ? { journal } : { ...data, sheetId: sheetId ?? null, review: op.review })
              },
              token
            )
          : await api.createV2MemoryCard(
              s,
              { ...data, clientId: id, sheetId, review: op.review ?? undefined },
              token
            );
        if (op.oldPoster && !value.mediaAssetIds.includes(op.oldPoster))
          await api.deleteV2MediaAsset(s, op.oldPoster, token).catch(() => undefined);
        return { ...op, value };
      }
      case "favorite":
        if (op.remove) {
          await api.removeV3FootprintFavorite(s, id, token);
          return op;
        }
        return { ...op, value: await api.saveV3FootprintFavorite(s, op.value, token) };
      case "area": {
        if (op.action === "remove") {
          await api.deleteV3PrivateFootprintArea(s, id, token);
          if (op.value.coverMediaAssetId)
            await api.deleteV2MediaAsset(s, op.value.coverMediaAssetId, token).catch(() => undefined);
          return op;
        }
        const value =
          op.action === "add"
            ? await api.createV3FootprintArea(
                s,
                { ...op.value, clientId: id, confirmShared: op.value.visibility === "shared" || undefined },
                token
              )
            : op.action === "note"
              ? await api.updateV3FootprintAreaVisitNote(s, id, op.note!, token)
              : await api.lightV3PlannedFootprintArea(s, id, { confirmLight: true }, token);
        return { ...op, value };
      }
      case "record": {
        const draftId = op.value.sourceDraftId!;
        if (!job.draftSaved) {
          await api.createV2Draft(s, op.value.content, ids(op.value.mediaAssetIds), token, draftId);
          await jobs.update(job.seq!, { draftSaved: true });
        }
        return { ...op, value: (await api.publishV2Draft(s, draftId, [], token, id)).record };
      }
      case "visit": {
        const { revision, footprintAreaId, placeName, ratings, ...fields } = op.value.visit!;
        const data = { ...fields, rating: op.editorId ? ratings?.[op.editorId] : fields.rating, content: op.value.content, mediaAssetIds: ids(op.value.mediaAssetIds) };
        const value = op.destination
          ? await api.recordV3FootprintVisit(
              s,
              { ...data, id, destination: op.destination, confirmShared: true },
              token
            )
          : await api.updateV3FootprintVisit(s, id, { ...data, expectedRevision: op.expectedRevision! }, token);
        return {
          ...op,
          value,
          area: op.area && { ...op.area, id: value.visit!.footprintAreaId!, name: value.visit!.placeName }
        };
      }
      case "proposal": {
        const { kind, title, note, sourceMemoryId, stages } = op.value;
        return {
          ...op,
          value: op.expectedStages
            ? await api.updateV2ProposalStages(s, id, stages ?? [], token, op.expectedStages)
            : await api.createV2Proposal(s, { clientId: id, kind, title, note, sourceMemoryId, stages }, token)
        };
      }
      case "reminder":
        return {
          ...op,
          value: op.remove
            ? await api.updateV2Reminder(s, id, {status:"dismissed",onlyReminder:op.onlyReminder}, token)
            : op.edit ? await api.updateV2Reminder(s,id,{status:"active", title:op.value.title,note:op.value.note,remindAt:op.value.remindAt},token)
            : await api.createV2Reminder(s, { ...op.value, clientId: id }, token)
        };
    }
  };
  try {
    return { saved: await send(), assets };
  } catch (e) {
    if (
      e instanceof api.ApiResponseError &&
      e.status === 404 &&
      ((op.type === "area" && op.action === "remove") || (op.type === "favorite" && op.remove))
    )
      return { saved: op, assets };
    throw e;
  }
}
