import { previewFilename, previewMaxBytes } from "../shared/mediaPreview.js";
import { recordPage, recordVersions, syncBlockSize } from "../shared/recordBrowsing.js";
import { workKinds } from "../shared/memoryJournal.js";
import { fetchWorkPoster, searchWorks } from "./space/workCatalog.js";
import { registerAmap, type AmapRepository } from "./amap.js";
import { registerAiSettings, resolveModel, type AiRepository } from "./aiSettings.js";
import { completeModel, ApiError, type Connection } from "./modelClient.js";
import type { Feature } from "../shared/aiSettings.js";
import "dotenv/config";
import { catVariants } from "../shared/partnerSpaceContracts.js";
import { mergeMemberData } from "./memberImport.js";
import cors from "cors";
import express from "express";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { basename, extname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { z } from "zod";
import { FileBackedPartnerSpaceStore } from "./filePartnerSpaceStore.js";
import {
  buildProposalBreakdownMessages,
  buildWeeklyOrganizationMessages,
  parseCandidates,
  parseProposalBreakdown,
  parseWeeklyOrganizationSuggestions,
  type CandidatePayload,
  type ProposalBreakdownPayload,
  type WeeklyOrganizationContextItem,
  type WeeklyOrganizationPayload
} from "./aiMemory.js";
import {
  buildQuestionMessages,
  parseAiQuestionAnswer,
  type AiQuestionContextItem,
  type AiQuestionPayload
} from "./aiQuestion.js";
import {
  acceptInvitationSchema,
  breakdownProposalSchema,
  createAccountSchema,
  createDraftSchema,
  createInvitationSchema,
  createMediaAssetSchema,
  createMemoryCardSchema,
  createProposalSchema,
  createReminderSchema,
  createSpaceSchema,
  createSuggestionSchema,
  InMemoryPartnerSpaceStore,
  PartnerSpaceError,
  publishDraftSchema,
  runWeeklyOrganizationJobSchema,
  saveSuggestionSchema,
  updateSummaryPreferenceSchema,
  updateDraftSchema,
  updateMemoryCardSchema,
  updateMemoryDeleteRequestSchema,
  updateProposalStagesSchema,
  updateProposalStatusSchema,
  updateReminderSchema,
  updateSuggestionSchema,
  uploadMediaAssetSchema,
  type V2MediaAsset,
  type V2MemoryCard,
  type V2SharedRecord,
  type V2SheetId
} from "./partnerSpace.js";
import { registerTodayInspirationRoutes } from "./todayInspirationHttp.js";
import { generateOnlineInspirations } from "./todayInspirationProvider.js";
import { registerV3JourneyRoutes } from "./v3JourneyHttp.js";

const organizeRequestSchema = z.object({
  content: z.string().trim().min(1, "请输入需要整理的草稿内容。").max(4000, "草稿太长了，先拆成几段整理。")
});

const aiQuestionContextSchema = z.object({
  type: z.enum(["sharedRecord", "privateMemory", "sharedMemory"]),
  title: z.string().trim().max(80).optional(),
  content: z.string().trim().min(1).max(600),
  tags: z.array(z.string().trim().min(1).max(20)).max(6).optional()
});

const aiQuestionRequestSchema = z.object({
  question: z.string().trim().min(1, "请输入想让 AI 整理的问题。").max(800, "问题太长了，先拆成几次问。"),
  context: z.array(aiQuestionContextSchema).max(20).default([])
});

export const defaultPartnerSpaceStore = new InMemoryPartnerSpaceStore();
export const defaultFilePartnerSpaceStore =
  process.env.V2_STORE_FILE && process.env.V2_STORE_FILE.trim()
    ? new FileBackedPartnerSpaceStore(process.env.V2_STORE_FILE)
    : null;
const port = Number(process.env.API_PORT ?? 8787);
const defaultV2MediaUploadConfig = {
  directory: process.env.V2_MEDIA_UPLOAD_DIR ?? "data/v2-media",
  directoryConfigured: Boolean(process.env.V2_MEDIA_UPLOAD_DIR?.trim()),
  maxBytes: Number(process.env.V2_MEDIA_UPLOAD_MAX_BYTES ?? 2 * 1024 * 1024)
};
const organizeRequestCounts = new Map<string, { count: number; resetAt: number }>();
const aiQuestionRequestCounts = new Map<string, { count: number; resetAt: number }>();

// 仅由处理同一个 HTTP 请求的云端重试共用，不能跨请求、跨账号复用。
export type GenerationWork = {
  weekly?: Promise<WeeklyOrganizationPayload>;
  inspiration?: ReturnType<typeof generateOnlineInspirations>;
  plans?: Map<string,Promise<string>>;
};

export interface MediaFiles {
  write(name: string, data: Buffer, mimeType: string): Promise<void>;
  read(name: string): Promise<Buffer>;
  remove(name: string): Promise<void>;
}

export function createApp(
  options: {
    partnerSpaceStore?: InMemoryPartnerSpaceStore;
    webRoot?: string;
    files?: MediaFiles;
    amapRepository?: AmapRepository;
    aiRepository?: AiRepository;
    work?: GenerationWork;
    verifyUser?: (token: string) => Promise<string | null>;
    mediaUpload?: {
      directory?: string;
      directoryConfigured?: boolean;
      maxBytes?: number;
    };
  } = {}
) {
  const app = express();
  const partnerSpaceStore = options.partnerSpaceStore ?? defaultFilePartnerSpaceStore ?? defaultPartnerSpaceStore;
  const mediaUploadConfig = {
    ...defaultV2MediaUploadConfig,
    ...options.mediaUpload
  };

  const files: MediaFiles = options.files ?? {
    async write(name, data) {
      await mkdir(mediaUploadConfig.directory, { recursive: true });
      await writeFile(join(mediaUploadConfig.directory, name), data);
    },
    read: name => readFile(join(mediaUploadConfig.directory, name)),
    remove: name => rm(join(mediaUploadConfig.directory, name), { force: true })
  };

  async function removeUploadedMediaFile(mediaAsset: V2MediaAsset) {
    const { filename } = mediaAsset;
    if (mediaAsset.storage !== "local" || !filename) return;
    if (basename(filename) !== filename || filename === "." || filename === "..") throw new Error("媒体文件名无效。");
    await files.remove(filename);
    if (mediaAsset.hasPreview) await files.remove(previewFilename(filename));
  }

  app.use(cors());
  app.use(express.json({ limit: "5mb" }));

  const verifyUser = options.verifyUser ?? supabaseVerifier();
  if (verifyUser) {
    app.use("/api", async (request, response, next) => {
      if (request.path === "/health" && !options.aiRepository) return next();
      const token = getBearerToken(request);
      try {
        const id = token && await verifyUser(token);
        if (!id) {
          response.status(401).json({ code: "SESSION_NOT_FOUND", message: "请使用邮箱重新登录。" });
          return;
        }
        verifiedUsers.set(request, id);
        next();
      } catch {
        response.status(503).json({ code: "AUTH_UNAVAILABLE", message: "登录服务暂时不可用，请稍后重试。" });
      }
    });
  }

  if (options.amapRepository) registerAmap(app, options.amapRepository, req => verifiedUsers.get(req));
  const repo = options.aiRepository;
  if (repo) registerAiSettings(app, repo, req => verifiedUsers.get(req));

  async function modelFor(request: express.Request, feature: Feature): Promise<Connection | undefined> {
    if (repo) {
      const user = verifiedUsers.get(request);
      if (!user) return;
      return resolveModel(await repo.load(user), feature);
    }
    if (process.env.AI_API_KEY) return { apiKey: process.env.AI_API_KEY,
      baseUrl: process.env.AI_BASE_URL ?? "https://api.openai.com/v1",
      model: process.env.AI_MODEL ?? "gpt-4.1-mini", protocol: "chat" };
  }

  app.get("/api/health", async (request, response) => {
    const target = await modelFor(request, "weekly");
    response.json({
      ok: true,
      aiConfigured: Boolean(target),
      model: target?.model ?? "",
      ...(!verifyUser && { v2Store: buildStoreStatus(partnerSpaceStore) }),
      v2MediaUpload: verifyUser ? { maxBytes: mediaUploadConfig.maxBytes } : buildMediaUploadStatus(mediaUploadConfig)
    });
  });

  app.post("/api/v2/accounts", (request, response) => {
    const parsed = createAccountSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "请输入你的称呼。"
      });
      return;
    }

    if (verifiedUsers.has(request)) {
      response.status(201).json(requestSession(request, partnerSpaceStore, parsed.data.displayName));
    } else {
      response.status(201).json(partnerSpaceStore.createAccount(parsed.data));
    }
  });

  app.get("/api/v2/session", (request, response) => {
    try {
      response.json(requestSession(request, partnerSpaceStore));
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  app.post("/api/v2/spaces", (request, response) => {
    const parsed = createSpaceSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "请输入你的称呼。"
      });
      return;
    }

    try {
      const { account } = requestSession(request, partnerSpaceStore);
      const space = partnerSpaceStore.createSpace({
        creatorName: account.displayName,
        spaceName: parsed.data.spaceName,
        accountId: account.id
      });
      response.status(201).json({
        space,
        currentMember: space.members[0]
      });
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  const settings = createSpaceSchema.extend({
    ...createAccountSchema.partial().shape,
    cat: z.enum(catVariants).optional(),
    avatarMediaId: z.string().trim().min(1).max(120).nullable().optional()
  }).strict()
    .refine(value => value.spaceName || value.displayName || value.cat || value.avatarMediaId !== undefined);
  app.patch("/api/v2/spaces/:spaceId", async (request, response) => {
    const parsed = settings.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ message: "请输入有效的空间名称、称呼或头像。" });
      return;
    }
    try {
      const { spaceId } = request.params;
      const memberId = resolveMemberId(request, partnerSpaceStore, spaceId);
      const { space, removedMedia } = partnerSpaceStore.updateMemberSettingsWithMedia(spaceId, memberId, parsed.data);
      if (removedMedia) await removeUploadedMediaFile(removedMedia);
      response.json({ space });
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  app.get("/api/v2/spaces/:spaceId", (request, response) => {
    try {
      const memberId = resolveMemberId(request, partnerSpaceStore, request.params.spaceId);
      response.json({
        space: partnerSpaceStore.getSpace(request.params.spaceId, memberId)
      });
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  app.post("/api/v2/invitations", (request, response) => {
    const parsed = createInvitationSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "邀请参数不完整。"
      });
      return;
    }

    try {
      const memberId = resolveMemberId(request, partnerSpaceStore, parsed.data.spaceId);
      response.status(201).json({
        invitation: partnerSpaceStore.createInvitation({
          spaceId: parsed.data.spaceId,
          memberId
        })
      });
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  app.post("/api/v2/invitations/accept", (request, response) => {
    const parsed = acceptInvitationSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "请输入邀请信息。"
      });
      return;
    }

    try {
      const { account } = requestSession(request, partnerSpaceStore);
      response.status(200).json(
        partnerSpaceStore.acceptInvitation({
          code: parsed.data.code,
          displayName: account.displayName,
          accountId: account.id
        })
      );
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  app.get("/api/v2/spaces/:spaceId/presence", (request, response) => {
    try {
      const { spaceId } = request.params;
      const memberId = resolveMemberId(request, partnerSpaceStore, spaceId);
      response.json({
        space: partnerSpaceStore.getSpace(spaceId, memberId),
        footprintLocations: partnerSpaceStore.listVisibleFootprintLocations(spaceId, memberId)
      });
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  app.post("/api/v2/spaces/:spaceId/records/page", (request, response) => {
    const input = z.object({
      query: z.string().max(4000),
      cursor: z.object({ createdAt: z.iso.datetime({ offset: true }), id: z.string().min(1) }).optional()
    }).safeParse(request.body);
    if (!input.success) return response.status(400).json({ message: "检索条件无效。" });
    try {
      const { spaceId } = request.params;
      const member = resolveMemberId(request, partnerSpaceStore, spaceId);
      const { members } = partnerSpaceStore.getSpace(spaceId, member);
      response.json(recordPage(partnerSpaceStore.listRecords(spaceId, member), members, input.data.query, input.data.cursor));
    } catch (error) { handlePartnerSpaceError(error, response); }
  });

  app.post("/api/v2/spaces/:spaceId/records/sync", async (request, response) => {
    const versions = z.array(z.string().length(64)).safeParse(request.body?.versions);
    if (!versions.success) return response.status(400).json({ message: "同步参数无效。" });
    try {
      const { spaceId } = request.params;
      const member = resolveMemberId(request, partnerSpaceStore, spaceId);
      const records = partnerSpaceStore.listRecords(spaceId, member);
      const latest = await recordVersions(records);
      const blocks = latest.flatMap((version, index) => {
        if (versions.data[index] === version) return [];
        const start = index * syncBlockSize;
        return [{ start, records: records.slice(start, start + syncBlockSize) }];
      });
      response.json({ size: records.length, blocks });
    } catch (error) { handlePartnerSpaceError(error, response); }
  });

  app.get("/api/v2/spaces/:spaceId/content", (request, response) => {
    try {
      const memberId = resolveMemberId(request, partnerSpaceStore, request.params.spaceId);
      response.json({
        content: partnerSpaceStore.listContent(request.params.spaceId, memberId)
      });
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  app.post("/api/v2/spaces/:spaceId/import", (request, response) => {
    try {
      const { spaceId } = request.params;
      const memberId = resolveMemberId(request, partnerSpaceStore, spaceId);
      response.json(mergeMemberData(partnerSpaceStore, spaceId, memberId, request.body));
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  app.get("/api/v2/spaces/:spaceId/export", (request, response) => {
    try {
      const memberId = resolveMemberId(request, partnerSpaceStore, request.params.spaceId);
      const exported = partnerSpaceStore.exportMemberData(request.params.spaceId, memberId);
      response
        .status(200)
        .setHeader("Content-Disposition", `attachment; filename="v2-my-data-${exported.exportedAt.slice(0, 10)}.json"`)
        .json(exported);
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  app.get("/api/v2/spaces/:spaceId/summary", (request, response) => {
    try {
      const memberId = resolveMemberId(request, partnerSpaceStore, request.params.spaceId);
      response.json({
        summary: partnerSpaceStore.generateWeeklySummary(request.params.spaceId, memberId)
      });
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  app.patch("/api/v2/spaces/:spaceId/summary-preference", (request, response) => {
    const parsed = updateSummaryPreferenceSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      response.status(400).json({
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "摘要偏好参数不完整。"
      });
      return;
    }

    try {
      const memberId = resolveMemberId(request, partnerSpaceStore, request.params.spaceId);
      response.json({
        summaryPreference: partnerSpaceStore.updateSummaryPreference({
          spaceId: request.params.spaceId,
          memberId,
          cadence: parsed.data.cadence,
          paused: parsed.data.paused
        })
      });
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  app.post("/api/v2/spaces/:spaceId/reminders", (request, response) => {
    const parsed = createReminderSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "请输入提醒内容。"
      });
      return;
    }

    try {
      const memberId = resolveMemberId(request, partnerSpaceStore, request.params.spaceId);
      response.status(201).json({
        reminder: partnerSpaceStore.createReminder({
          clientId: parsed.data.clientId,
          spaceId: request.params.spaceId,
          memberId,
          title: parsed.data.title,
          note: parsed.data.note,
          remindAt: parsed.data.remindAt,
          sourceMemoryId: parsed.data.sourceMemoryId,
          sourceProposalId: parsed.data.sourceProposalId,
          sourceStepId: parsed.data.sourceStepId
        })
      });
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  app.patch("/api/v2/spaces/:spaceId/reminders/:reminderId", (request, response) => {
    const parsed = updateReminderSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "请选择提醒操作。"
      });
      return;
    }

    try {
      const memberId = resolveMemberId(request, partnerSpaceStore, request.params.spaceId);
      const reminder = partnerSpaceStore.updateReminder({
        change: parsed.data,
        spaceId: request.params.spaceId,
        memberId,
        reminderId: request.params.reminderId
      });
      const proposal = reminder.sourceProposalId
        ? partnerSpaceStore.getProposalForMember(request.params.spaceId, memberId, reminder.sourceProposalId)
        : undefined;
      response.json({
        reminder,
        ...(proposal ? { proposal } : {})
      });
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  app.post("/api/v2/spaces/:spaceId/media-assets", (request, response) => {
    const parsed = createMediaAssetSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "请输入媒体素材。"
      });
      return;
    }

    try {
      const memberId = resolveMemberId(request, partnerSpaceStore, request.params.spaceId);
      response.status(201).json({
        mediaAsset: partnerSpaceStore.createMediaAsset({
          spaceId: request.params.spaceId,
          memberId,
          kind: parsed.data.kind,
          url: parsed.data.url,
          title: parsed.data.title
        })
      });
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  app.post("/api/v2/spaces/:spaceId/media-assets/upload", async (request, response) => {
    const parsed = uploadMediaAssetSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "请选择要上传的素材。"
      });
      return;
    }

    try {
      const memberId = resolveMemberId(request, partnerSpaceStore, request.params.spaceId);
      const fileBuffer = decodeBase64File(parsed.data.dataBase64);
      if (!fileBuffer.length) {
        response.status(400).json({
          code: "INVALID_INPUT",
          message: "文件内容为空。"
        });
        return;
      }
      if (fileBuffer.byteLength > mediaUploadConfig.maxBytes) {
        response.status(413).json({
          code: "MEDIA_TOO_LARGE",
          message: "素材文件先控制在 2MB 以内。"
        });
        return;
      }

      const mediaAssetId = parsed.data.clientId ?? crypto.randomUUID();
      const previous = partnerSpaceStore.uploadedMedia(request.params.spaceId, memberId, mediaAssetId);
      if (previous) return response.status(201).json({ mediaAsset: previous });
      const storedFilename = `${crypto.randomUUID()}${safeFileExtension(parsed.data.filename, parsed.data.mimeType)}`;
      const preview = parsed.data.previewBase64 ? decodeBase64File(parsed.data.previewBase64) : null;
      if (preview && (parsed.data.kind !== "image" || preview.length > previewMaxBytes ||
        preview.toString("ascii", 0, 4) !== "RIFF" || preview.toString("ascii", 8, 12) !== "WEBP")) {
        return response.status(400).json({ message: "预览图片格式或大小无效。" });
      }
      await files.write(storedFilename, fileBuffer, parsed.data.mimeType);
      if (preview) {
        try { await files.write(previewFilename(storedFilename), preview, "image/webp"); }
        catch (error) { await files.remove(storedFilename); throw error; }
      }

      const mediaAsset = partnerSpaceStore.createMediaAsset({
        id: mediaAssetId,
        spaceId: request.params.spaceId,
        memberId,
        kind: parsed.data.kind,
        url: `/api/v2/spaces/${request.params.spaceId}/media-assets/${mediaAssetId}/file`,
        title: parsed.data.title || parsed.data.filename,
        storage: "local",
        filename: storedFilename,
        hasPreview: Boolean(preview),
        mimeType: parsed.data.mimeType,
        size: fileBuffer.byteLength
      });

      response.status(201).json({ mediaAsset });
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  app.get("/api/v2/spaces/:spaceId/media-assets/:mediaAssetId/file", async (request, response) => {
    try {
      const memberId = resolveMemberId(request, partnerSpaceStore, request.params.spaceId);
      const mediaAsset = partnerSpaceStore.getVisibleMediaAsset({
        spaceId: request.params.spaceId,
        memberId,
        mediaAssetId: request.params.mediaAssetId
      });
      if (mediaAsset.storage !== "local" || !mediaAsset.filename) {
        response.status(404).json({
          code: "MEDIA_NOT_FOUND",
          message: "媒体素材不存在或不可访问。"
        });
        return;
      }

      const preview = request.query.preview === "1" && mediaAsset.hasPreview;
      const file = await files.read(preview ? previewFilename(mediaAsset.filename) : mediaAsset.filename);
      response.setHeader("Content-Type", preview ? "image/webp" : mediaAsset.mimeType ?? "application/octet-stream");
      response.setHeader("Cache-Control", "private, no-store");
      response.send(file);
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  app.delete("/api/v2/spaces/:spaceId/media-assets/:mediaAssetId", async (request, response) => {
    try {
      const memberId = resolveMemberId(request, partnerSpaceStore, request.params.spaceId);
      const mediaAsset = partnerSpaceStore.deleteUnattachedMediaAsset({
        spaceId: request.params.spaceId,
        memberId,
        mediaAssetId: request.params.mediaAssetId
      });
      await removeUploadedMediaFile(mediaAsset);
      response.status(204).send();
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  app.post("/api/v2/spaces/:spaceId/drafts", (request, response) => {
    const parsed = createDraftSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "请输入草稿内容。"
      });
      return;
    }

    try {
      const memberId = resolveMemberId(request, partnerSpaceStore, request.params.spaceId);
      response.status(201).json({
        draft: partnerSpaceStore.createDraft({
          clientId: parsed.data.clientId,
          spaceId: request.params.spaceId,
          memberId,
          content: parsed.data.content,
          mediaAssetIds: parsed.data.mediaAssetIds
        })
      });
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  app.patch("/api/v2/spaces/:spaceId/drafts/:draftId", (request, response) => {
    const parsed = updateDraftSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "请输入草稿内容。"
      });
      return;
    }

    try {
      const memberId = resolveMemberId(request, partnerSpaceStore, request.params.spaceId);
      response.json({
        draft: partnerSpaceStore.updateDraft({
          spaceId: request.params.spaceId,
          memberId,
          draftId: request.params.draftId,
          content: parsed.data.content
        })
      });
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  app.delete("/api/v2/spaces/:spaceId/drafts/:draftId", (request, response) => {
    try {
      const memberId = resolveMemberId(request, partnerSpaceStore, request.params.spaceId);
      partnerSpaceStore.deleteDraft({
        spaceId: request.params.spaceId,
        memberId,
        draftId: request.params.draftId
      });
      response.status(204).end();
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  app.get("/api/v2/spaces/:spaceId/memories/work-search", async (request, response) => {
    const input = z.object({ q: z.string().trim().min(1).max(100), kind: z.enum(workKinds) }).safeParse(request.query);
    if (!input.success) {
      response.status(400).json({ message: "请输入名称并选择书影音类别。" });
      return;
    }
    try {
      resolveMemberId(request, partnerSpaceStore, request.params.spaceId);
    } catch (error) {
      handlePartnerSpaceError(error, response);
      return;
    }
    try {
      response.json({ works: await searchWorks(input.data.q, input.data.kind) });
    } catch {
      response.status(502).json({ message: "作品目录暂时不可用，可以手动记录。" });
    }
  });

  app.get("/api/v2/spaces/:spaceId/memories/work-poster", async (request, response) => {
    try {
      resolveMemberId(request, partnerSpaceStore, request.params.spaceId);
    } catch (error) {
      handlePartnerSpaceError(error, response);
      return;
    }
    const url = z.string().max(1024).safeParse(request.query.url);
    const poster = url.success ? await fetchWorkPoster(url.data).catch(() => undefined) : undefined;
    if (poster) response.json(poster);
    else response.status(404).json({ message: "暂时无法获取封面。" });
  });

  app.post("/api/v2/spaces/:spaceId/memories", (request, response) => {
    const parsed = createMemoryCardSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "请输入记忆卡片内容。"
      });
      return;
    }

    try {
      const memberId = resolveMemberId(request, partnerSpaceStore, request.params.spaceId);
      response.status(201).json({
        memory: partnerSpaceStore.createMemoryCard({
          spaceId: request.params.spaceId,
          memberId,
          ...parsed.data
        })
      });
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  app.patch("/api/v2/spaces/:spaceId/memories/:memoryId", (request, response) => {
    const parsed = updateMemoryCardSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "请输入记忆卡片内容。"
      });
      return;
    }

    try {
      const memberId = resolveMemberId(request, partnerSpaceStore, request.params.spaceId);
      response.json({
        memory: partnerSpaceStore.updateMemoryCard({
          spaceId: request.params.spaceId,
          memberId,
          memoryId: request.params.memoryId,
          ...parsed.data
        })
      });
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  app.delete("/api/v2/spaces/:spaceId/memories/:memoryId", (request, response) => {
    try {
      const memberId = resolveMemberId(request, partnerSpaceStore, request.params.spaceId);
      partnerSpaceStore.deletePrivateMemoryCard({
        spaceId: request.params.spaceId,
        memberId,
        memoryId: request.params.memoryId
      });
      response.status(204).end();
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  app.post("/api/v2/spaces/:spaceId/memories/:memoryId/delete-request", (request, response) => {
    const parsed = updateMemoryDeleteRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "请选择共享卡片删除操作。"
      });
      return;
    }

    try {
      const memberId = resolveMemberId(request, partnerSpaceStore, request.params.spaceId);
      const memory = partnerSpaceStore.updateSharedMemoryDeleteRequest({
        spaceId: request.params.spaceId,
        memberId,
        memoryId: request.params.memoryId,
        action: parsed.data.action
      });
      response.json({ memory, deleted: !memory });
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  app.post("/api/v2/spaces/:spaceId/shared-card-notices/:noticeId/dismiss", (request, response) => {
    try {
      const memberId = resolveMemberId(request, partnerSpaceStore, request.params.spaceId);
      response.json({
        notice: partnerSpaceStore.dismissSharedCardNotice({
          spaceId: request.params.spaceId,
          memberId,
          noticeId: request.params.noticeId
        })
      });
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  app.post("/api/v2/spaces/:spaceId/records/:recordId/read", (request, response) => {
    const ids = z.array(z.string().min(1)).min(1).max(100).safeParse(request.body?.ids);
    if (!ids.success) return response.status(400).json({ message: "请选择已读留言。" });
    try {
      const { spaceId, recordId } = request.params;
      const member = resolveMemberId(request, partnerSpaceStore, spaceId);
      partnerSpaceStore.markCommentsRead(spaceId, member, recordId, new Set(ids.data));
      response.json({ ok: true });
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  app.post("/api/v2/spaces/:spaceId/records/:recordId/comments", (request, response) => {
    const parsed = z.string().trim().min(1).max(2000).safeParse(request.body?.content);
    if (!parsed.success) {
      response.status(400).json({ code: "INVALID_INPUT", message: "留言需要 1 到 2000 个字。" });
      return;
    }
    try {
      const { spaceId, recordId } = request.params;
      const member = resolveMemberId(request, partnerSpaceStore, spaceId);
      response.status(201).json({ record: partnerSpaceStore.addRecordComment(spaceId, member, recordId, parsed.data) });
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  app.post("/api/v2/spaces/:spaceId/records", (request, response) => {
    const parsed = publishDraftSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "发布参数不完整。"
      });
      return;
    }

    try {
      const memberId = resolveMemberId(request, partnerSpaceStore, request.params.spaceId);
      response.status(201).json(
        partnerSpaceStore.publishDraft({
          clientId: parsed.data.clientId,
          spaceId: request.params.spaceId,
          memberId,
          draftId: parsed.data.draftId,
          memoryCardIds: parsed.data.memoryCardIds
        })
      );
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  app.post("/api/v2/spaces/:spaceId/suggestions", (request, response) => {
    const parsed = createSuggestionSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "请输入整理建议内容。"
      });
      return;
    }

    try {
      const memberId = resolveMemberId(request, partnerSpaceStore, request.params.spaceId);
      response.status(201).json({
        suggestion: partnerSpaceStore.createSuggestion({
          spaceId: request.params.spaceId,
          memberId,
          source: parsed.data.source,
          title: parsed.data.title,
          content: parsed.data.content,
          tags: parsed.data.tags,
          sheetId: parsed.data.sheetId
        })
      });
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  app.post("/api/v2/spaces/:spaceId/organization-jobs/weekly", async (request, response) => {
    const parsed = runWeeklyOrganizationJobSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      response.status(400).json({
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "整理任务参数不完整。"
      });
      return;
    }

    try {
      const memberId = resolveMemberId(request, partnerSpaceStore, request.params.spaceId);
      let engine: "rule" | "ai" | "ruleFallback" = "rule";
      let failureCode: string | undefined;
      let failureMessage: string | undefined;
      let suggestionSeeds:
        | Array<{
            title: string;
            content: string;
            tags: string[];
            sheetId?: V2SheetId;
          }>
        | undefined;

      if (parsed.data.useAi) {
        const organizationInput = partnerSpaceStore.getWeeklyOrganizationInput({
          spaceId: request.params.spaceId,
          memberId,
          authorizedPrivateMemoryIds: parsed.data.authorizedPrivateMemoryIds
        });
        const target = await modelFor(request, "weekly");
        if (!target) {
          engine = "ruleFallback";
          failureCode = "MISSING_API_KEY";
          failureMessage = "未配置模型，已使用内置整理完成本周回看。";
        } else {
          try {
            const work = options.work ?? {};
            const aiResult = await (work.weekly ??= organizeWeeklyWithRetries({
              target,
              suggestionLimit: parsed.data.batchMode === "more" ? 5 : 3,
              context: buildWeeklyOrganizationContext(organizationInput)
            }));
            engine = "ai";
            suggestionSeeds = aiResult.suggestions;
          } catch (error) {
            engine = "ruleFallback";
            failureCode = error instanceof ApiError ? error.code : "AI_ORGANIZATION_FAILED";
            failureMessage =
              error instanceof Error ? `AI 整理暂时不可用，已切换内置整理：${error.message}` : "AI 整理暂时不可用，已切换内置整理。";
          }
        }
      }

      response.status(201).json(
        partnerSpaceStore.runWeeklyOrganizationJob({
          spaceId: request.params.spaceId,
          memberId,
          authorizedPrivateMemoryIds: parsed.data.authorizedPrivateMemoryIds,
          batchMode: parsed.data.batchMode,
          engine,
          failureCode,
          failureMessage,
          suggestionSeeds
        })
      );
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  app.patch("/api/v2/spaces/:spaceId/suggestions/:suggestionId", (request, response) => {
    const parsed = updateSuggestionSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "请输入要更新的整理建议内容。"
      });
      return;
    }

    try {
      const memberId = resolveMemberId(request, partnerSpaceStore, request.params.spaceId);
      response.json({
        suggestion: partnerSpaceStore.updateSuggestion({
          spaceId: request.params.spaceId,
          memberId,
          suggestionId: request.params.suggestionId,
          title: parsed.data.title,
          content: parsed.data.content,
          tags: parsed.data.tags,
          sheetId: parsed.data.sheetId
        })
      });
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  app.get("/api/v2/spaces/:spaceId/suggestions", (request, response) => {
    const status = typeof request.query.status === "string" ? request.query.status : undefined;
    if (status && !["pending", "ignored", "saved"].includes(status)) {
      response.status(400).json({
        code: "INVALID_INPUT",
        message: "请选择正确的整理建议状态。"
      });
      return;
    }

    try {
      const memberId = resolveMemberId(request, partnerSpaceStore, request.params.spaceId);
      response.json({
        suggestions: partnerSpaceStore.listSuggestions({
          spaceId: request.params.spaceId,
          memberId,
          status: status as "pending" | "ignored" | "saved" | undefined
        })
      });
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  app.post("/api/v2/spaces/:spaceId/suggestions/:suggestionId/ignore", (request, response) => {
    try {
      const memberId = resolveMemberId(request, partnerSpaceStore, request.params.spaceId);
      response.json({
        suggestion: partnerSpaceStore.ignoreSuggestion({
          spaceId: request.params.spaceId,
          memberId,
          suggestionId: request.params.suggestionId
        })
      });
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  app.post("/api/v2/spaces/:spaceId/suggestions/:suggestionId/restore", (request, response) => {
    try {
      const memberId = resolveMemberId(request, partnerSpaceStore, request.params.spaceId);
      response.json({
        suggestion: partnerSpaceStore.restoreIgnoredSuggestion({
          spaceId: request.params.spaceId,
          memberId,
          suggestionId: request.params.suggestionId
        })
      });
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  app.post("/api/v2/spaces/:spaceId/suggestions/:suggestionId/save", (request, response) => {
    const parsed = saveSuggestionSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "请选择保存为私密卡片还是共享卡片。"
      });
      return;
    }

    try {
      const memberId = resolveMemberId(request, partnerSpaceStore, request.params.spaceId);
      response.status(201).json(
        partnerSpaceStore.saveSuggestionAsMemory({
          spaceId: request.params.spaceId,
          memberId,
          suggestionId: request.params.suggestionId,
          visibility: parsed.data.visibility
        })
      );
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  const inspirationRequestCounts = new Map<string, { count: number; resetAt: number }>();
  registerTodayInspirationRoutes(app, {
    store: partnerSpaceStore,
    resolveMember: resolveMemberId,
    handleError: handlePartnerSpaceError,
    allowGeneration: (key) => checkRateLimit(inspirationRequestCounts, key, 8).ok,
    planModel: async request => {
      const target = await modelFor(request, "inspiration");
      if (!target) return undefined;
      const work = options.work ?? {};
      const results = work.plans ??= new Map<string, Promise<string>>();
      return prompt => {
        const cached = results.get(prompt);
        if (cached) return cached;
        const answer = completeModel(target, {
          messages: [{ role: "user", content: prompt }], temperature: 0.3, maxTokens: 300, timeoutMs: 12000
        });
        results.set(prompt, answer);
        return answer;
      };
    },
    generate: async (request, input) => {
      const target = await modelFor(request, "inspiration");
      const work = options.work ?? {};
      return work.inspiration ??= generateOnlineInspirations({
        ...input, apiKey: target?.apiKey, baseUrl: target?.baseUrl,
        complete: messages => completeModel(target!, { messages, temperature: 0.45, maxTokens: 2500, timeoutMs: 24_000 })
      });
    }
  });

  registerV3JourneyRoutes(app, {
    partnerSpaceStore,
    resolveMemberId,
    removeUploadedMediaFile,
    handlePartnerSpaceError
  });

  app.post("/api/v2/spaces/:spaceId/proposals", (request, response) => {
    const parsed = createProposalSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "请输入提案内容。"
      });
      return;
    }

    try {
      const memberId = resolveMemberId(request, partnerSpaceStore, request.params.spaceId);
      response.status(201).json({
        proposal: partnerSpaceStore.createProposal({
          clientId: parsed.data.clientId,
          spaceId: request.params.spaceId,
          memberId,
          kind: parsed.data.kind,
          title: parsed.data.title,
          note: parsed.data.note,
          sourceMemoryId: parsed.data.sourceMemoryId,
          stages: parsed.data.stages
        })
      });
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  app.patch("/api/v2/spaces/:spaceId/proposals/:proposalId/stages", (request, response) => {
    const parsed = updateProposalStagesSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "请检查阶段与步骤内容。"
      });
      return;
    }

    try {
      const memberId = resolveMemberId(request, partnerSpaceStore, request.params.spaceId);
      response.json({
        proposal: partnerSpaceStore.updateProposalStages({
          expectedStages: parsed.data.expectedStages,
          spaceId: request.params.spaceId,
          memberId,
          proposalId: request.params.proposalId,
          stages: parsed.data.stages
        })
      });
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  async function sendProposalBreakdown(
    request: express.Request,
    response: express.Response,
    proposal: z.infer<typeof breakdownProposalSchema>
  ) {
    const rateLimit = checkRateLimit(organizeRequestCounts, verifiedUsers.get(request) ?? request.ip ?? "local");
    if (!rateLimit.ok) {
      response.status(429).json({
        code: "RATE_LIMITED",
        message: "拆解请求太密集了，先等一小会儿再试。"
      });
      return;
    }

    const target = await modelFor(request, "organize");
    if (!target) {
      response.status(503).json({
        code: "MISSING_API_KEY",
        message: "尚未配置 AI 服务，请先前往「设置 → AI 服务」填写，或直接手动添加阶段。"
      });
      return;
    }

    try {
      const normalized = await breakdownProposalWithRetries({
        target,
        kind: proposal.kind,
        title: proposal.title,
        note: proposal.note
      });
      response.json({ stages: normalized.stages });
    } catch (error) {
      if (error instanceof ApiError) {
        response.status(error.status).json({ code: error.code, message: error.message });
        return;
      }
      response.status(500).json({
        code: "BREAKDOWN_FAILED",
        message: error instanceof Error ? error.message : "AI 拆解阶段失败。"
      });
    }
  }

  app.post("/api/v2/spaces/:spaceId/proposals/:proposalId/breakdown", async (request, response) => {
    let proposal;
    try {
      const memberId = resolveMemberId(request, partnerSpaceStore, request.params.spaceId);
      proposal = partnerSpaceStore.getProposalForMember(request.params.spaceId, memberId, request.params.proposalId);
    } catch (error) {
      handlePartnerSpaceError(error, response);
      return;
    }

    await sendProposalBreakdown(request, response, proposal);
  });

  app.post("/api/breakdown-proposal", async (request, response) => {
    const parsed = breakdownProposalSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "请输入副本标题。"
      });
      return;
    }

    await sendProposalBreakdown(request, response, parsed.data);
  });

  app.post("/api/v2/spaces/:spaceId/proposals/:proposalId/status", (request, response) => {
    const parsed = updateProposalStatusSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "请选择完成或放弃。"
      });
      return;
    }

    try {
      const memberId = resolveMemberId(request, partnerSpaceStore, request.params.spaceId);
      response.json({
        proposal: partnerSpaceStore.updateProposalStatus({
          spaceId: request.params.spaceId,
          memberId,
          proposalId: request.params.proposalId,
          status: parsed.data.status
        })
      });
    } catch (error) {
      handlePartnerSpaceError(error, response);
    }
  });

  app.post("/api/organize-memory", async (request, response) => {
    const rateLimit = checkRateLimit(organizeRequestCounts, verifiedUsers.get(request) ?? request.ip ?? "local");
    if (!rateLimit.ok) {
      response.status(429).json({
        code: "RATE_LIMITED",
        message: "整理请求太密集了，先等一小会儿再试。"
      });
      return;
    }

    const parsed = organizeRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "请输入需要整理的草稿内容。"
      });
      return;
    }

    const target = await modelFor(request, "organize");
    if (!target) {
      response.status(503).json({
        code: "MISSING_API_KEY",
        message: "请在设置中添加个人 AI 服务。"
      });
      return;
    }

    try {
      const normalized = await organizeWithRetries({
        target,
        content: parsed.data.content
      });

      response.json({
        candidates: normalized.candidates.map((candidate) => ({
          id: crypto.randomUUID(),
          ...candidate
        }))
      });
    } catch (error) {
      if (error instanceof ApiError) {
        response.status(error.status).json({ code: error.code, message: error.message });
        return;
      }

      response.status(500).json({
        code: "ORGANIZE_FAILED",
        message: error instanceof Error ? error.message : "整理失败。"
      });
    }
  });

  app.post("/api/ask-ai", async (request, response) => {
    const rateLimit = checkRateLimit(aiQuestionRequestCounts, verifiedUsers.get(request) ?? request.ip ?? "local", 30);
    if (!rateLimit.ok) {
      response.status(429).json({
        code: "RATE_LIMITED",
        message: "询问太密集了，先等一小会儿再试。"
      });
      return;
    }

    const parsed = aiQuestionRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "请输入想让 AI 整理的问题。"
      });
      return;
    }

    const target = await modelFor(request, "question");
    if (!target) {
      response.status(503).json({
        code: "MISSING_API_KEY",
        message: "请在设置中添加个人 AI 服务。"
      });
      return;
    }

    try {
      const normalized = await answerQuestionWithRetries({
        target,
        question: parsed.data.question,
        context: parsed.data.context
      });

      response.json({
        answer: normalized.answer,
        suggestion: normalized.suggestion
          ? {
              id: crypto.randomUUID(),
              ...normalized.suggestion
            }
          : undefined
      });
    } catch (error) {
      if (error instanceof ApiError) {
        response.status(error.status).json({ code: error.code, message: error.message });
        return;
      }

      response.status(500).json({
        code: "AI_QUESTION_FAILED",
        message: error instanceof Error ? error.message : "AI 问答失败。"
      });
    }
  });

  if (options.webRoot) {
    app.use("/api", (_request, response) => {
      response.status(404).json({ code: "API_NOT_FOUND", message: "接口不存在。" });
    });
    app.use(express.static(options.webRoot, {
      setHeaders(response, filePath) {
        if (["index.html", "sw.js", "manifest.webmanifest"].includes(basename(filePath))) {
          response.setHeader("Cache-Control", "no-cache");
        }
      }
    }));
  }

  return app;
}

function handlePartnerSpaceError(error: unknown, response: express.Response) {
  if (error instanceof PartnerSpaceError) {
    const statusByCode: Record<PartnerSpaceError["code"], number> = {
      SPACE_FULL: 409,
      INVITE_NOT_FOUND: 404,
      INVITE_NOT_PENDING: 409,
      SESSION_NOT_FOUND: 401,
      ACCOUNT_ALREADY_BOUND: 409,
      NOT_MEMBER: 403,
      DRAFT_NOT_FOUND: 404,
      MEMORY_NOT_FOUND: 404,
      MEDIA_NOT_FOUND: 404,
      FORBIDDEN: 403,
      INVALID_OPERATION: 409,
      SUGGESTION_NOT_FOUND: 404,
      PROPOSAL_NOT_FOUND: 404,
      NOTICE_NOT_FOUND: 404,
      REMINDER_NOT_FOUND: 404,
      INSPIRATION_NOT_FOUND: 404,
      FOOTPRINT_VISIT_NOT_FOUND: 404,
      FOOTPRINT_AREA_NOT_FOUND: 404,
      FOOTPRINT_FAVORITE_NOT_FOUND: 404,
      FOOTPRINT_LOCATION_NOT_FOUND: 404
    };
    response.status(statusByCode[error.code]).json({
      code: error.code,
      message: error.message
    });
    return;
  }

  response.status(500).json({
    code: "PARTNER_SPACE_FAILED",
    message: error instanceof Error ? error.message : "伴侣空间操作失败。"
  });
}

const verifiedUsers = new WeakMap<express.Request, string>();

function supabaseVerifier() {
  const url = process.env.VITE_SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!url && !key) return undefined;
  if (!url || !key || !key.startsWith("sb_publishable_")) throw new Error("请检查 Supabase 认证配置。");
  return async (token: string) => {
    const response = await fetch(new URL("/auth/v1/user", url), {
      headers: { apikey: key, Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(10000)
    });
    if (response.status === 401 || response.status === 403) return null;
    if (!response.ok) throw new Error("Supabase 认证暂不可用");
    const user = z.object({ id: z.uuid(), email_confirmed_at: z.string().nullish() }).parse(await response.json());
    return user.email_confirmed_at ? user.id : null;
  };
}

function requestSession(request: express.Request, store: InMemoryPartnerSpaceStore, displayName?: string) {
  const token = requireBearerToken(request);
  const id = verifiedUsers.get(request);
  if (!id) return store.getSession(token);
  const account = store.getVerifiedAccount(id, displayName);
  // 首次登录尚未创建空间，称呼由用户在创建或加入时填写。
  return {
    account: account ?? { id, displayName: "", createdAt: "" },
    session: { token: "", accountId: id, createdAt: account?.createdAt ?? "" },
    spaces: store.getSpacesForAccount(id)
  };
}

function resolveMemberId(
  request: express.Request,
  partnerSpaceStore: InMemoryPartnerSpaceStore,
  spaceId: string
): string {
  const { account } = requestSession(request, partnerSpaceStore);
  return partnerSpaceStore.getMemberIdForAccount(spaceId, account.id);
}

function requireBearerToken(request: express.Request): string {
  const token = getBearerToken(request);
  if (!token) {
    throw new PartnerSpaceError("SESSION_NOT_FOUND", "请先登录。");
  }
  return token;
}

function getBearerToken(request: express.Request): string | null {
  const authorization = request.header("authorization");
  const match = authorization?.match(/^Bearer\s+(.+)$/i);
  return match?.[1]?.trim() || null;
}

function decodeBase64File(value: string): Buffer {
  const base64 = value.includes(",") ? value.slice(value.indexOf(",") + 1) : value;
  return Buffer.from(base64, "base64");
}

function safeFileExtension(filename: string, mimeType: string): string {
  const extension = extname(filename).toLowerCase().replace(/[^a-z0-9.]/g, "");
  if (extension) return extension.slice(0, 12);
  const mimeExtension: Record<string, string> = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/gif": ".gif",
    "image/webp": ".webp",
    "video/mp4": ".mp4",
    "audio/mpeg": ".mp3",
    "audio/mp4": ".m4a",
    "audio/wav": ".wav",
    "audio/webm": ".webm"
  };
  return mimeExtension[mimeType.toLowerCase()] ?? ".bin";
}

function buildStoreStatus(partnerSpaceStore: InMemoryPartnerSpaceStore) {
  const persistence =
    partnerSpaceStore instanceof FileBackedPartnerSpaceStore
      ? {
          type: "file" as const,
          enabled: true,
          filePath: partnerSpaceStore.getFilePath()
        }
      : {
          type: "memory" as const,
          enabled: false
        };

  return {
    persistence,
    counts: partnerSpaceStore.getSnapshotCounts()
  };
}

function buildMediaUploadStatus(mediaUploadConfig: {
  directory: string;
  directoryConfigured: boolean;
  maxBytes: number;
}) {
  return {
    directory: mediaUploadConfig.directory,
    directoryConfigured: mediaUploadConfig.directoryConfigured,
    maxBytes: mediaUploadConfig.maxBytes
  };
}

async function organizeWithRetries(options: {
  target: Connection;
  content: string;
}): Promise<CandidatePayload> {
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      const raw = await completeModel(options.target, { content: options.content, attempt });
      return parseCandidates(raw);
    } catch (error) {
      if (error instanceof ApiError) throw error;
      lastError = error instanceof Error ? error : new Error("模型输出解析失败。");
    }
  }

  throw new ApiError(
    502,
    "INVALID_MODEL_OUTPUT",
    `大模型返回内容无法整理成候选记忆：${lastError?.message ?? "未知错误"}`
  );
}

async function breakdownProposalWithRetries(options: {
  target: Connection;
  kind: "main" | "side" | "dlc";
  title: string;
  note?: string;
}): Promise<ProposalBreakdownPayload> {
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      const raw = await completeModel(options.target, {
        maxTokens: 1200,
        temperature: attempt === 1 ? 0.35 : 0.15,
        messages: buildProposalBreakdownMessages({
          kind: options.kind,
          title: options.title,
          note: options.note,
          attempt
        })
      });
      return parseProposalBreakdown(raw);
    } catch (error) {
      if (error instanceof ApiError) throw error;
      lastError = error instanceof Error ? error : new Error("模型输出解析失败。");
    }
  }

  throw new ApiError(
    502,
    "INVALID_MODEL_OUTPUT",
    `大模型返回内容无法拆解为阶段计划：${lastError?.message ?? "未知错误"}`
  );
}

async function answerQuestionWithRetries(options: {
  target: Connection;
  question: string;
  context: AiQuestionContextItem[];
}): Promise<AiQuestionPayload> {
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      const raw = await completeModel(options.target, {
        maxTokens: 1200,
        temperature: attempt === 1 ? 0.25 : 0.1,
        messages: buildQuestionMessages({
          question: options.question,
          context: options.context,
          attempt
        })
      });
      return parseAiQuestionAnswer(raw);
    } catch (error) {
      if (error instanceof ApiError) throw error;
      lastError = error instanceof Error ? error : new Error("模型输出解析失败。");
    }
  }

  throw new ApiError(
    502,
    "INVALID_MODEL_OUTPUT",
    `大模型返回内容无法整理成回答：${lastError?.message ?? "未知错误"}`
  );
}

async function organizeWeeklyWithRetries(options: {
  target: Connection;
  suggestionLimit: number;
  context: WeeklyOrganizationContextItem[];
}): Promise<WeeklyOrganizationPayload> {
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      const raw = await completeModel(options.target, {
        maxTokens: 1200,
        timeoutMs: 5_000,
        temperature: attempt === 1 ? 0.25 : 0.1,
        messages: buildWeeklyOrganizationMessages({
          context: options.context,
          suggestionLimit: options.suggestionLimit,
          attempt
        })
      });
      return parseWeeklyOrganizationSuggestions(raw);
    } catch (error) {
      if (error instanceof ApiError) throw error;
      lastError = error instanceof Error ? error : new Error("模型输出解析失败。");
    }
  }

  throw new ApiError(
    502,
    "INVALID_MODEL_OUTPUT",
    `大模型返回内容无法整理成每周建议：${lastError?.message ?? "未知错误"}`
  );
}

function buildWeeklyOrganizationContext(options: {
  sharedRecords: V2SharedRecord[];
  sharedMemories: V2MemoryCard[];
  authorizedPrivateMemories: V2MemoryCard[];
}): WeeklyOrganizationContextItem[] {
  return [
    ...options.authorizedPrivateMemories.slice(0, 5).map((memory) => ({
      type: "authorizedPrivateMemory" as const,
      title: memory.title,
      content: memory.content,
      tags: memory.tags
    })),
    ...options.sharedMemories.slice(0, 8).map((memory) => ({
      type: "sharedMemory" as const,
      title: memory.title,
      content: memory.content,
      tags: memory.tags
    })),
    ...options.sharedRecords.slice(0, 8).map((record) => ({
      type: "sharedRecord" as const,
      content: record.content
    }))
  ];
}

function checkRateLimit(
  counts: Map<string, { count: number; resetAt: number }>,
  key: string,
  limit = 20
): { ok: boolean } {
  const now = Date.now();
  const current = counts.get(key);

  if (!current || current.resetAt <= now) {
    counts.set(key, { count: 1, resetAt: now + 60_000 });
    return { ok: true };
  }

  if (current.count >= limit) return { ok: false };
  current.count += 1;
  return { ok: true };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  createApp().listen(port, "127.0.0.1", () => {
    console.log(`API server listening on http://127.0.0.1:${port}`);
    if (!process.env.AI_API_KEY) {
      console.warn("AI_API_KEY is not configured. /api/organize-memory will return MISSING_API_KEY.");
    }
  });
}
