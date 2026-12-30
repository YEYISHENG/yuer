import { z } from "zod";

const localTime = z.string().regex(/^\d{4}-\d\d-\d\dT\d\d:\d\d$/);
const time = z.iso.time({ precision: -1 });
const rule = z
  .object({
    day: z.number().int().min(1).max(7).optional(),
    date: z.iso.date().optional(),
    start: time,
    end: time,
    busy: z.boolean(),
    city: z.string().trim().max(40).optional(),
    title: z.string().trim().max(60).optional()
  })
  .refine((r) => Boolean(r.day) !== Boolean(r.date) && r.start < r.end, "请检查日期，结束时间须晚于开始时间");
export const scheduleSchema = z.object({
  zone: z
    .string()
    .max(80)
    .refine((zone) => {
      try {
        new Intl.DateTimeFormat("zh-CN", { timeZone: zone });
        return true;
      } catch {
        return false;
      }
    }, "时区无效"),
  rules: z.array(rule).max(100),
  share: z.boolean().default(true),
  automatic: z.boolean().default(true),
  city: z.string().trim().max(40).default("")
});
export type Schedule = z.infer<typeof scheduleSchema>;
export const weatherSchema = z.object({
  date: z.iso.date(),
  rain: z.number(),
  high: z.number(),
  city: z.string()
});
export type Forecast = z.infer<typeof weatherSchema>;
export const calendarSchema = z.object({
  memberId: z.string(),
  spaceId: z.string(),
  schedule: scheduleSchema,
  stamp: z.string().optional(),
  weather: z.array(weatherSchema).optional(),
  checked: z.number().optional()
});
export type Calendar = z.infer<typeof calendarSchema>;
export const planSchema = z.object({
  skipped: z.boolean().optional(),
  memoryId: z.string().optional(),
  proposalId: z.string().optional(),
  stepId: z.string().optional(),
  private: z.boolean(),
  title: z.string().max(120),
  who: z.enum(["自己", "双方", "待商量"]),
  when: localTime.optional(),
  minutes: z.number().int().min(5).max(180),
  weather: z.string().optional(),
  zone: z.string().optional()
});
export type Plan = z.infer<typeof planSchema>;
export const takePlanSchema = z.object({
  shared: z.boolean(),
  title: z.string().trim().min(1).max(80),
  when: localTime,
  kind: z.enum(["main", "side", "dlc"]).default("main"),
  project: z.string().trim().min(1).max(80).optional()
});
export type TakePlan = z.infer<typeof takePlanSchema>;
