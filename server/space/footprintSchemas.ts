import { ratingSchema } from "../../shared/rating.js";
import { z } from "zod";
import {
  footprintRevisitValues,
  footprintVisitPhotoLimit,
  footprintWishlistPriorities,
  v2MemoryVisibilityValues,
  v2SheetIdValues,
  v3FootprintAreaSourceValues,
  v3FootprintCoordinateSystemValues,
  v3FootprintModeValues,
} from "../../shared/partnerSpaceContracts.js";

export const updateFootprintModeSchema = z.object({
  mode: z.enum(v3FootprintModeValues),
  note: z.string().trim().max(240, "说明先控制在 240 个字符以内。").optional(),
  confirmRealtime: z.boolean().default(false)
});

export const updateFootprintLocationSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  accuracyMeters: z.number().min(0).max(100000),
  coordinateSystem: z.enum(["wgs84", "bd09"]).default("wgs84")
});

export const updateFootprintAreaVisitNoteSchema = z.object({
  content: z.string().trim().max(2000, "游玩备注先控制在 2000 个字符以内。")
});

function isExternalHttpUrl(value: string): boolean {
  try {
    const protocol = new URL(value).protocol;
    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
}

export const externalHttpUrlSchema = z.string().trim().url().refine(isExternalHttpUrl, "地点详情链接必须使用 HTTP 或 HTTPS。");

export const saveFootprintFavoriteSchema = z.object({
  wishlistPriority: z.enum(footprintWishlistPriorities).optional(),
  placeId: z.string().trim().min(1).max(160),
  name: z.string().trim().min(1).max(120),
  address: z.string().trim().max(500),
  city: z.string().trim().max(80),
  category: z.string().trim().max(80).optional(),
  phoneNumber: z.string().trim().max(80).optional(),
  detailUrl: externalHttpUrlSchema.max(1000).optional(),
  representativeImageUrl: externalHttpUrlSchema.max(2000).optional(),
  center: z.object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    coordinateSystem: z.enum(v3FootprintCoordinateSystemValues)
  })
});

export const createFootprintAreaSchema = z.object({
  clientId: z.uuid().optional(),
  visibility: z.enum(v2MemoryVisibilityValues).default("private"),
  name: z.string().trim().min(1, "请输入区域名称。").max(80, "区域名称先控制在 80 个字符以内。"),
  address: z.string().trim().max(500).optional(),
  city: z.string().trim().max(80).optional(),
  note: z.string().trim().max(500, "区域备注先控制在 500 个字符以内。").optional(),
  description: z.string().trim().max(1000, "地点简介先控制在 1000 个字符以内。").optional(),
  category: z.string().trim().max(80, "地点类别先控制在 80 个字符以内。").optional(),
  phoneNumber: z.string().trim().max(80).optional(),
  detailUrl: externalHttpUrlSchema.max(1000).optional(),
  representativeImageUrl: externalHttpUrlSchema.max(2000).optional(),
  placeId: z.string().trim().min(1).max(160).optional(),
  coverMediaAssetId: z.string().trim().min(1).optional(),
  center: z.object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    coordinateSystem: z.enum(v3FootprintCoordinateSystemValues).default("wgs84")
  }),
  radiusMeters: z.number().int().min(50).max(3000).default(300),
  source: z.enum(v3FootprintAreaSourceValues).default("manual"),
  relatedRecordId: z.string().trim().min(1).optional(),
  relatedMemoryCardId: z.string().trim().min(1).optional(),
  relatedProposalId: z.string().trim().min(1).optional(),
  confirmShared: z.boolean().default(false)
});

export const footprintVisitFieldsSchema = z.object({
  visitedOn: z.iso.date(),
  visitedTime: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/).optional(),
  rating: ratingSchema.optional(),
  pricePerPerson: z.number().min(0).max(100_000).optional(),
  highlights: z.string().trim().max(200).optional(),
  category: z.string().trim().min(1).max(40).optional(),
  subcategory: z.string().trim().min(1).max(40).optional(),
  tags: z.array(z.string().trim().min(1).max(24)).max(8).transform((tags) => [...new Set(tags)]).optional(),
  shopUrl: externalHttpUrlSchema.max(2000).optional(),
  revisit: z.enum(footprintRevisitValues).optional(),
  outingName: z.string().trim().min(1).max(60).optional()
});

const footprintVisitWriteSchema = footprintVisitFieldsSchema.extend({
  content: z.string().trim().max(2000).default(""),
  mediaAssetIds: z.array(z.string().trim().min(1)).max(footprintVisitPhotoLimit).default([])
});

export const updateFootprintVisitSchema = footprintVisitWriteSchema.extend({
  expectedRevision: z.int().nonnegative()
});

export const createFootprintVisitSchema = footprintVisitWriteSchema.extend({
  id: z.uuid(),
  destination: z.union([
    z.object({ areaId: z.string().trim().min(1) }),
    z.object({
      clientId: z.uuid().optional(),
      place: createFootprintAreaSchema.pick({ name: true, address: true, city: true, category: true, center: true })
        .extend({ placeId: z.string().trim().min(1).max(160) })
    })
  ]),
  confirmShared: z.literal(true)
});

export const updateFootprintAreaCoverSchema = z.object({
  mediaAssetId: z.string().trim().min(1).nullable(),
  confirmShared: z.boolean().default(false)
});

export const sharePrivateFootprintAreaSchema = z.object({
  confirmShared: z.literal(true)
});

export const lightPlannedFootprintAreaSchema = z.object({
  note: z.string().trim().max(500, "区域备注先控制在 500 个字符以内。").optional(),
  confirmLight: z.literal(true)
});

export const saveFootprintAreaAsMemorySchema = z.object({
  visibility: z.enum(v2MemoryVisibilityValues),
  title: z.string().trim().min(1, "请输入卡片标题。").max(80, "标题先控制在 80 个字符以内。"),
  content: z.string().trim().min(1, "请输入卡片内容。").max(1200, "卡片内容先控制在 1200 个字符以内。"),
  tags: z.array(z.string().trim().min(1).max(20)).max(8).default(["足迹"]),
  sheetId: z.enum(v2SheetIdValues).optional(),
  confirmShared: z.boolean().default(false)
});

export const saveFootprintAreaAsRecordSchema = z.object({
  content: z.string().trim().min(1, "请输入共享记录内容。").max(4000, "共享记录太长了，先拆成几段。"),
  confirmShared: z.literal(true)
});

export const updateFootprintAreaDeleteRequestSchema = z.object({
  action: z.enum(["request", "withdraw", "approve"])
});
