import { proposalStepLimits } from "./partnerSpaceContracts.js";
import { z } from "zod";

export const createReminderSchema = z
  .object({
    clientId: z.uuid().optional(),
    title: z.string().trim().min(1, "请输入提醒标题。"),
    note: z.string().trim().max(300, "提醒说明先控制在 300 个字符以内。").optional(),
    remindAt: z.string().trim().min(1, "请选择提醒时间。"),
    sourceMemoryId: z.string().trim().min(1).optional(),
    sourceProposalId: z.string().trim().min(1).optional(),
    sourceStepId: z.string().trim().min(1).optional()
  })
  .superRefine((reminder, context) => {
    const limit = reminder.sourceProposalId && reminder.sourceStepId ? proposalStepLimits.title : 80;
    if (reminder.title.length > limit) {
      context.addIssue({ code: "custom", path: ["title"], message: `提醒标题先控制在 ${limit} 个字符以内。` });
    }
  });

export const updateReminderSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("dismissed"), onlyReminder: z.boolean().optional() }),
  z.object({
    status: z.literal("active"),
    title: createReminderSchema.shape.title,
    note: createReminderSchema.shape.note,
    remindAt: z.iso.datetime()
  })
]);
export type ReminderUpdate = z.infer<typeof updateReminderSchema>;
