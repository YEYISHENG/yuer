import { z } from "zod";

export const createSpaceSchema = z.object({
  spaceName: z.string().trim().min(1).max(40).optional()
});

export const createAccountSchema = z.object({
  displayName: z.string().trim().min(1, "请输入你的称呼。").max(24, "称呼先控制在 24 个字符以内。")
});

export const createInvitationSchema = z.object({
  spaceId: z.string().trim().min(1)
});

export const acceptInvitationSchema = z.object({
  code: z.string().trim().min(1)
});

export const updateSummaryPreferenceSchema = z.object({
  cadence: z.enum(["weekly", "manual"]).optional(),
  paused: z.boolean().optional()
});

export { createReminderSchema } from "../../shared/reminder.js";

export const updateReminderSchema = z.object({
  status: z.literal("dismissed")
});
