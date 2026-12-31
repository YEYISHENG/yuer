import type { V2MediaAsset } from "../shared/partnerSpaceContracts.js";
import type express from "express";
import {
  acceptTodayInspirationSchema,
  createFootprintAreaSchema,
  createFootprintVisitSchema,
  lightPlannedFootprintAreaSchema,
  saveFootprintAreaAsMemorySchema,
  saveFootprintAreaAsRecordSchema,
  saveFootprintFavoriteSchema,
  saveTodayInspirationSchema,
  sharePrivateFootprintAreaSchema,
  updateFootprintAreaDeleteRequestSchema,
  updateFootprintVisitSchema,
  updateFootprintAreaCoverSchema,
  updateFootprintAreaVisitNoteSchema,
  updateFootprintModeSchema,
  updateFootprintLocationSchema,
  type InMemoryPartnerSpaceStore
} from "./partnerSpace.js";

type ResolveMemberId = (
  request: express.Request,
  partnerSpaceStore: InMemoryPartnerSpaceStore,
  spaceId: string
) => string;

type HandlePartnerSpaceError = (error: unknown, response: express.Response) => void;

export function registerV3JourneyRoutes(
  app: express.Express,
  options: {
    partnerSpaceStore: InMemoryPartnerSpaceStore;
    resolveMemberId: ResolveMemberId;
    removeUploadedMediaFile: (asset: V2MediaAsset) => Promise<void>;
    handlePartnerSpaceError: HandlePartnerSpaceError;
  }
) {
  const { partnerSpaceStore, resolveMemberId, removeUploadedMediaFile, handlePartnerSpaceError } = options;

  app.post("/api/v2/spaces/:spaceId/today-inspirations/:inspirationId/accept", (request, response) => {
    const parsed = acceptTodayInspirationSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "请输入接下后的提案内容。"
      });
      return;
    }

    try {
      const memberId = resolveMemberId(request, partnerSpaceStore, request.params.spaceId);
      response.status(201).json(
        partnerSpaceStore.acceptTodayInspiration({
          spaceId: request.params.spaceId,
          memberId,
          inspirationId: request.params.inspirationId,
          kind: parsed.data.kind,
          title: parsed.data.title,
          note: parsed.data.note,
          footprintPlan: parsed.data.footprintPlan
        })
      );
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  app.post("/api/v2/spaces/:spaceId/today-inspirations/:inspirationId/dismiss", (request, response) => {
    try {
      const memberId = resolveMemberId(request, partnerSpaceStore, request.params.spaceId);
      response.json({
        inspiration: partnerSpaceStore.dismissTodayInspiration({
          spaceId: request.params.spaceId,
          memberId,
          inspirationId: request.params.inspirationId
        })
      });
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  app.post("/api/v2/spaces/:spaceId/today-inspirations/:inspirationId/save", (request, response) => {
    const parsed = saveTodayInspirationSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "请输入保存后的记忆卡片内容。"
      });
      return;
    }

    try {
      const memberId = resolveMemberId(request, partnerSpaceStore, request.params.spaceId);
      response.status(201).json(
        partnerSpaceStore.saveTodayInspirationAsMemory({
          spaceId: request.params.spaceId,
          memberId,
          inspirationId: request.params.inspirationId,
          visibility: parsed.data.visibility,
          title: parsed.data.title,
          content: parsed.data.content,
          tags: parsed.data.tags,
          sheetId: parsed.data.sheetId,
          confirmShared: parsed.data.confirmShared
        })
      );
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  app.patch("/api/v2/spaces/:spaceId/footprint-mode", (request, response) => {
    const parsed = updateFootprintModeSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "请选择足迹模式。"
      });
      return;
    }

    try {
      const memberId = resolveMemberId(request, partnerSpaceStore, request.params.spaceId);
      response.json({
        footprintMode: partnerSpaceStore.updateFootprintMode({
          spaceId: request.params.spaceId,
          memberId,
          mode: parsed.data.mode,
          note: parsed.data.note,
          confirmRealtime: parsed.data.confirmRealtime
        })
      });
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  app.patch("/api/v2/spaces/:spaceId/footprint-location", (request, response) => {
    const parsed = updateFootprintLocationSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "当前位置数据无效。"
      });
      return;
    }

    try {
      const memberId = resolveMemberId(request, partnerSpaceStore, request.params.spaceId);
      response.json({
        footprintLocation: partnerSpaceStore.updateFootprintLocation({
          spaceId: request.params.spaceId,
          memberId,
          ...parsed.data
        })
      });
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  app.post("/api/v2/spaces/:spaceId/footprint-visits", (request, response) => {
    const parsed = createFootprintVisitSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ code: "INVALID_INPUT", message: "请检查到访日期、照片和共享确认。" });
      return;
    }

    const { spaceId } = request.params;
    try {
      const memberId = resolveMemberId(request, partnerSpaceStore, spaceId);
      const record = partnerSpaceStore.recordFootprintVisit({ ...parsed.data, spaceId, memberId });
      response.status(201).json({ record });
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  async function removeRecordFiles(photos: V2MediaAsset[]) {
    const results = await Promise.allSettled(photos.map(removeUploadedMediaFile));
    const failed = results.filter((result) => result.status === "rejected").length;
    if (failed) console.warn("有到访照片未能从磁盘移除。", { count: failed });
  }

  app.patch("/api/v2/spaces/:spaceId/footprint-visits/:recordId", async (request, response) => {
    const parsed = updateFootprintVisitSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ code: "INVALID_INPUT", message: "请检查到访日期、时间和填入的信息。" });
      return;
    }

    const { spaceId, recordId } = request.params;
    try {
      const memberId = resolveMemberId(request, partnerSpaceStore, spaceId);
      const { record, removedPhotos } = partnerSpaceStore.updateFootprintVisit({ ...parsed.data, spaceId, memberId, recordId });
      await removeRecordFiles(removedPhotos);
      response.json({ record });
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  app.delete("/api/v2/spaces/:spaceId/proposals/:proposalId", (request, response) => {
    const { spaceId, proposalId } = request.params;
    try {
      const memberId = resolveMemberId(request, partnerSpaceStore, spaceId);
      partnerSpaceStore.deleteCompletedProposal(spaceId, memberId, proposalId);
      response.status(204).end();
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  for (const resource of ["records", "footprint-visits"] as const) {
    app.delete(`/api/v2/spaces/:spaceId/${resource}/:recordId`, async (request, response) => {
    const { spaceId, recordId } = request.params;
    try {
      const memberId = resolveMemberId(request, partnerSpaceStore, spaceId);
      const photos = partnerSpaceStore.deleteRecord({ spaceId, memberId, recordId, visitOnly: resource === "footprint-visits" });
      await removeRecordFiles(photos);
      response.status(204).end();
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
    });
  }

  app.post("/api/v2/spaces/:spaceId/footprint-areas", (request, response) => {
    const parsed = createFootprintAreaSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "请输入足迹区域内容。"
      });
      return;
    }

    try {
      const memberId = resolveMemberId(request, partnerSpaceStore, request.params.spaceId);
      response.status(201).json({
        footprintArea: partnerSpaceStore.createFootprintArea({
          clientId: parsed.data.clientId,
          spaceId: request.params.spaceId,
          memberId,
          visibility: parsed.data.visibility,
          name: parsed.data.name,
          placeId: parsed.data.placeId,
          address: parsed.data.address,
          city: parsed.data.city,
          note: parsed.data.note,
          description: parsed.data.description,
          category: parsed.data.category,
          phoneNumber: parsed.data.phoneNumber,
          detailUrl: parsed.data.detailUrl,
          representativeImageUrl: parsed.data.representativeImageUrl,
          coverMediaAssetId: parsed.data.coverMediaAssetId,
          center: parsed.data.center,
          radiusMeters: parsed.data.radiusMeters,
          source: parsed.data.source,
          relatedRecordId: parsed.data.relatedRecordId,
          relatedMemoryCardId: parsed.data.relatedMemoryCardId,
          relatedProposalId: parsed.data.relatedProposalId,
          confirmShared: parsed.data.confirmShared
        })
      });
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  app.post("/api/v2/spaces/:spaceId/footprint-areas/:areaId/share", (request, response) => {
    const parsed = sharePrivateFootprintAreaSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({
        code: "INVALID_INPUT",
        message: "私密地点转共享前需要确认。"
      });
      return;
    }

    try {
      const memberId = resolveMemberId(request, partnerSpaceStore, request.params.spaceId);
      response.json({
        footprintArea: partnerSpaceStore.sharePrivateFootprintArea({
          spaceId: request.params.spaceId,
          memberId,
          areaId: request.params.areaId,
          confirmShared: parsed.data.confirmShared
        })
      });
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  app.patch("/api/v2/spaces/:spaceId/footprint-areas/:areaId/visit-note", (request, response) => {
    const parsed = updateFootprintAreaVisitNoteSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "游玩备注无效。"
      });
      return;
    }
    try {
      const memberId = resolveMemberId(request, partnerSpaceStore, request.params.spaceId);
      response.json({
        footprintArea: partnerSpaceStore.updateFootprintAreaVisitNote({
          spaceId: request.params.spaceId,
          memberId,
          areaId: request.params.areaId,
          content: parsed.data.content
        })
      });
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  app.patch("/api/v2/spaces/:spaceId/footprint-areas/:areaId/cover", (request, response) => {
    const parsed = updateFootprintAreaCoverSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "地点封面无效。"
      });
      return;
    }
    try {
      const memberId = resolveMemberId(request, partnerSpaceStore, request.params.spaceId);
      response.json({
        footprintArea: partnerSpaceStore.updateFootprintAreaCover({
          spaceId: request.params.spaceId,
          memberId,
          areaId: request.params.areaId,
          mediaAssetId: parsed.data.mediaAssetId,
          confirmShared: parsed.data.confirmShared
        })
      });
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  app.post("/api/v2/spaces/:spaceId/footprint-favorites", (request, response) => {
    const parsed = saveFootprintFavoriteSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "地点收藏信息无效。"
      });
      return;
    }
    try {
      const memberId = resolveMemberId(request, partnerSpaceStore, request.params.spaceId);
      const result = partnerSpaceStore.saveFootprintFavorite({
        spaceId: request.params.spaceId,
        memberId,
        ...parsed.data
      });
      response.status(result.created ? 201 : 200).json({ footprintFavorite: result.footprintFavorite });
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  app.delete("/api/v2/spaces/:spaceId/footprint-favorites/:favoriteId", (request, response) => {
    try {
      const memberId = resolveMemberId(request, partnerSpaceStore, request.params.spaceId);
      partnerSpaceStore.removeFootprintFavorite({
        spaceId: request.params.spaceId,
        memberId,
        favoriteId: request.params.favoriteId
      });
      response.status(204).end();
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  app.post("/api/v2/spaces/:spaceId/footprint-areas/:areaId/light", (request, response) => {
    const parsed = lightPlannedFootprintAreaSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "点亮待探索区域前需要确认。"
      });
      return;
    }

    try {
      const memberId = resolveMemberId(request, partnerSpaceStore, request.params.spaceId);
      const result = partnerSpaceStore.lightPlannedFootprintArea({
        spaceId: request.params.spaceId,
        memberId,
        areaId: request.params.areaId,
        note: parsed.data.note,
        confirmLight: parsed.data.confirmLight
      });
      response.json({
        footprintArea: result.footprintArea,
        record: result.record
      });
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  app.post("/api/v2/spaces/:spaceId/footprint-areas/:areaId/save-memory", (request, response) => {
    const parsed = saveFootprintAreaAsMemorySchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "请输入足迹记忆卡片内容。"
      });
      return;
    }

    try {
      const memberId = resolveMemberId(request, partnerSpaceStore, request.params.spaceId);
      response.status(201).json(
        partnerSpaceStore.saveFootprintAreaAsMemory({
          spaceId: request.params.spaceId,
          memberId,
          areaId: request.params.areaId,
          visibility: parsed.data.visibility,
          title: parsed.data.title,
          content: parsed.data.content,
          tags: parsed.data.tags,
          sheetId: parsed.data.sheetId,
          confirmShared: parsed.data.confirmShared
        })
      );
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  app.post("/api/v2/spaces/:spaceId/footprint-areas/:areaId/save-record", (request, response) => {
    const parsed = saveFootprintAreaAsRecordSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "请输入足迹共享记录内容。"
      });
      return;
    }

    try {
      const memberId = resolveMemberId(request, partnerSpaceStore, request.params.spaceId);
      response.status(201).json(
        partnerSpaceStore.saveFootprintAreaAsRecord({
          spaceId: request.params.spaceId,
          memberId,
          areaId: request.params.areaId,
          content: parsed.data.content,
          confirmShared: parsed.data.confirmShared
        })
      );
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  app.post("/api/v2/spaces/:spaceId/footprint-areas/:areaId/generate-inspiration", (request, response) => {
    try {
      const memberId = resolveMemberId(request, partnerSpaceStore, request.params.spaceId);
      const result = partnerSpaceStore.generateFootprintAreaInspiration({
        spaceId: request.params.spaceId,
        memberId,
        areaId: request.params.areaId
      });
      response.status(result.existing ? 200 : 201).json(result);
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  app.delete("/api/v2/spaces/:spaceId/footprint-areas/:areaId", (request, response) => {
    try {
      const memberId = resolveMemberId(request, partnerSpaceStore, request.params.spaceId);
      partnerSpaceStore.deletePrivateFootprintArea({
        spaceId: request.params.spaceId,
        memberId,
        areaId: request.params.areaId
      });
      response.status(204).end();
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  app.post("/api/v2/spaces/:spaceId/footprint-areas/:areaId/delete-request", (request, response) => {
    const parsed = updateFootprintAreaDeleteRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "请选择共享足迹删除操作。"
      });
      return;
    }

    try {
      const memberId = resolveMemberId(request, partnerSpaceStore, request.params.spaceId);
      const footprintArea = partnerSpaceStore.updateSharedFootprintAreaDeleteRequest({
        spaceId: request.params.spaceId,
        memberId,
        areaId: request.params.areaId,
        action: parsed.data.action
      });
      response.json({ footprintArea, deleted: !footprintArea });
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });
}
