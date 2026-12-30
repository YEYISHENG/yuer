import { proposalStepLimits } from "../../shared/partnerSpaceContracts.js";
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

export const createReminderSchema = z.object({
  title: z.string().trim().min(1, "请输入提醒标题。"),
  note: z.string().trim().max(300, "提醒说明先控制在 300 个字符以内。").optional(),
  remindAt: z.string().trim().min(1, "请选择提醒时间。"),
  sourceMemoryId: z.string().trim().min(1).optional(),
  sourceProposalId: z.string().trim().min(1).optional(),
  sourceStepId: z.string().trim().min(1).optional()
}).superRefine((reminder, context) => {
  const limit = reminder.sourceProposalId && reminder.sourceStepId ? proposalStepLimits.title : 80;
  if (reminder.title.length > limit) {
    context.addIssue({ code: "custom", path: ["title"], message: `提醒标题先控制在 ${limit} 个字符以内。` });
  }
});

export const updateReminderSchema = z.object({
  status: z.literal("dismissed")
});
