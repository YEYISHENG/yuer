import { previewMaxBytes } from "../../shared/mediaPreview.js";
import { z } from "zod";

export const createDraftSchema = z.object({
  clientId: z.uuid().optional(),
  content: z.string().trim().max(4000, "草稿太长了，先拆成几段。"),
  mediaAssetIds: z.array(z.string().trim().min(1)).max(8).default([])
}).refine(value => value.content || value.mediaAssetIds.length, "请输入内容或添加附件。");

export const updateDraftSchema = z.object({
  content: z.string().trim().min(1, "请输入草稿内容。").max(4000, "草稿太长了，先拆成几段。")
});

export const publishDraftSchema = z.object({
  clientId: z.uuid().optional(),
  draftId: z.string().trim().min(1),
  memoryCardIds: z.array(z.string().trim().min(1)).max(20).default([])
});

export const createMediaAssetSchema = z.object({
  kind: z.enum(["image", "video", "audio", "link"]),
  url: z.string().trim().url("请输入有效链接。").max(1000, "链接太长了。"),
  title: z.string().trim().max(80, "标题先控制在 80 个字符以内。").optional()
});

export const uploadMediaAssetSchema = z.object({
  clientId: z.uuid().optional(),
  kind: z.enum(["image", "video", "audio"]),
  filename: z.string().trim().min(1, "请选择文件。").max(160, "文件名太长了。"),
  mimeType: z.string().trim().min(1, "缺少文件类型。").max(120, "文件类型太长了。"),
  previewBase64: z.base64().max(4 * Math.ceil(previewMaxBytes / 3)).optional(),
  dataBase64: z.string().trim().min(1, "文件内容为空。"),
  title: z.string().trim().max(80, "标题先控制在 80 个字符以内。").optional()
});
