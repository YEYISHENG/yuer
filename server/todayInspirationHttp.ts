import { DateTime } from "luxon";
import { createHash } from "node:crypto";
import { scheduleSchema, takePlanSchema } from "../shared/planner.js";
import { availability, itineraryWeather, goals, planSeed, type CompletePlan } from "./planner.js";
import { describeSharedRecordForInspiration } from "../shared/footprintVisit.js";
import type express from "express";
import { z } from "zod";
import type { InspirationLocation } from "../shared/partnerSpaceContracts.js";
import { runTodayInspirationJobSchema, type InMemoryPartnerSpaceStore } from "./partnerSpace.js";
import { generateOnlineInspirations } from "./todayInspirationProvider.js";

const guestRequestSchema = runTodayInspirationJobSchema.omit({ providerMode: true }).extend({
  context: z.object({
    sharedRecords: z.array(z.object({ content: z.string().max(160) })).max(5),
    sharedMemories: z
      .array(
        z.object({
          title: z.string().max(80),
          content: z.string().max(180),
          tags: z.array(z.string().max(30)).max(5)
        })
      )
      .max(10),
    acceptedProposals: z
      .array(z.object({ title: z.string().max(80), note: z.string().max(150).optional() }))
      .max(8),
    sharedFootprintAreas: z
      .array(z.object({ name: z.string().max(80), category: z.string().max(80).optional() }))
      .max(14)
  })
});

type OnlineInspirationGenerator = typeof generateOnlineInspirations;

export function registerTodayInspirationRoutes(
  app: express.Express,
  options: {
    store: InMemoryPartnerSpaceStore;
    resolveMember: (request: express.Request, store: InMemoryPartnerSpaceStore, spaceId: string) => string;
    handleError: (error: unknown, response: express.Response) => void;
    generate: (
      request: express.Request,
      options: Pick<Parameters<OnlineInspirationGenerator>[0], "context" | "generation" | "locations">
    ) => ReturnType<OnlineInspirationGenerator>;
    planModel: (request: express.Request) => Promise<CompletePlan | undefined>;
    allowGeneration: (key: string) => boolean;
  }
) {
  const { store, resolveMember, handleError, generate, allowGeneration } = options;
  const locations = new Map<string, { point: InspirationLocation; expiresAt: number }>();
  const locationTtlMs = 30 * 60_000;

  app.post("/api/v2/spaces/:spaceId/schedule", (request, response) => {
    const parsed = scheduleSchema.safeParse(request.body);
    if (!parsed.success) return response.status(400).json({ message: parsed.error.issues[0].message });
    try {
      const { spaceId } = request.params;
      const memberId = resolveMember(request, store, spaceId);
      store.setCalendar(spaceId, memberId, parsed.data);
      response.json(parsed.data);
    } catch (error) {
      handleError(error, response);
    }
  });

  app.post("/api/v2/spaces/:spaceId/today-inspirations/:id/plan", (request, response) => {
    const parsed = takePlanSchema.safeParse(request.body);
    if (!parsed.success) return response.status(400).json({ message: "请确认任务标题和时间。" });
    try {
      const { spaceId, id } = request.params;
      const memberId = resolveMember(request, store, spaceId);
      response.status(201).json(store.takePlan(spaceId, memberId, id, parsed.data));
    } catch (error) {
      handleError(error, response);
    }
  });

  app.post("/api/today-inspirations/generate", async (request, response) => {
    const parsed = guestRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ message: "请检查今日灵感的城市和共享内容。" });
      return;
    }
    if (!allowGeneration(`guest:${request.ip}`)) {
      response.status(429).json({ message: "刚刚已经搜索过几次，稍后再看看。" });
      return;
    }

    const { context, location, ...generation } = parsed.data;
    if (location && !generation.city) generation.city = location.city;
    response.json(await generate(request, { context, generation, locations: location ? [location] : [] }));
  });

  app.post("/api/v2/spaces/:spaceId/today-inspirations/generate", async (request, response) => {
    const parsed = runTodayInspirationJobSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      response
        .status(400)
        .json({ code: "INVALID_INPUT", message: parsed.error.issues[0]?.message ?? "今日灵感参数不完整。" });
      return;
    }

    const { spaceId } = request.params;
    try {
      const memberId = resolveMember(request, store, spaceId);
      const { providerMode, location, automatic, ...generation } = parsed.data;
      const space = store.getSpace(spaceId, memberId);
      const now = Date.now();
      for (const [key, entry] of locations) if (entry.expiresAt <= now) locations.delete(key);
      const ownPoint = location
        ? { ...location, lat: Math.round(location.lat * 100) / 100, lng: Math.round(location.lng * 100) / 100 }
        : undefined;
      if (ownPoint) {
        const key = `${spaceId}/${memberId}`;
        const entry = { point: ownPoint, expiresAt: now + locationTtlMs };
        locations.set(key, entry);
        setTimeout(() => {
          if (locations.get(key) === entry) locations.delete(key);
        }, locationTtlMs).unref();
      }
      const otherMemberId = space.members.find((member) => member.id !== memberId)?.id;
      const otherPoint = locations.get(`${spaceId}/${otherMemberId}`)?.point;
      const points = [ownPoint, otherPoint].filter((point): point is InspirationLocation => Boolean(point));
      generation.city ||= ownPoint?.city ?? otherPoint?.city;
      const own = store.calendar(spaceId, memberId);
      const settings = scheduleSchema.safeParse({ zone: generation.timeZone || "UTC", rules: [] });
      if (!settings.success) return response.status(400).json({ message: "请检查时区。" });
      const mine = own?.schedule ?? settings.data;
      if (automatic && !mine.automatic) return response.status(204).end();
      const other = otherMemberId ? store.calendar(spaceId, otherMemberId)?.schedule : undefined;
      generation.city ||= mine.city || undefined;
      const content = store.listContent(spaceId, memberId);
      const targets = goals(content);
      const today = DateTime.now().setZone(mine.zone).toISODate();
      const input = JSON.stringify([
        today,
        mine,
        other?.share ? [other.zone, other.rules.map(({ title, city, ...time }) => time)] : null,
        targets,
        generation.city
      ]);
      const key = createHash("sha256").update(input).digest("hex");
      const fresh = own?.stamp?.startsWith(key + ":") && now - (own.checked ?? 0) < 3600000;
      if (automatic && fresh)
        return response.status(204).end();
      if (providerMode === "online" && !allowGeneration(`member:${spaceId}/${memberId}`)) {
        response.status(429).json({ message: "刚刚已经搜索过几次，稍后再看看。" });
        return;
      }
      // 手动换一批仍生成新灵感，但不延长已有预报的有效期。
      const cached = fresh && own?.weather?.length ? own.weather : undefined;
      const weather = providerMode === "online"
        ? cached ?? await itineraryWeather(mine, today!, generation.city ?? "", ownPoint)
        : [];
      if (JSON.stringify(store.calendar(spaceId, memberId)) !== JSON.stringify(own))
        return response.status(409).json({ message: "日程已变动，请刷新。" });
      const stamp = key + ":" + createHash("sha256").update(JSON.stringify(weather)).digest("hex");
      if (automatic && (stamp === own?.stamp || (!weather.length && own?.stamp?.startsWith(key + ":")))) {
        store.setCalendar(spaceId, memberId, mine, own!.stamp, own?.weather);
        return response.status(204).end();
      }
      const slots = availability(mine, other);
      const context = store.getTodayInspirationInput(spaceId, memberId);
      generation.avoidTitles = content.todayInspirations
        .filter((i) => !i.plan)
        .slice(0, 12)
        .map(({ title }) => title);
      const count = generation.batchMode === "more" ? 2 : 1;
      const dismissed = new Set(
        content.todayInspirations
          .filter(
            (item) =>
              item.plan?.skipped &&
              item.status === "dismissed" &&
              DateTime.fromISO(item.updatedAt).setZone(mine.zone).toISODate() === today
          )
          .map((item) => item.plan?.stepId ?? item.plan?.proposalId ?? item.plan?.memoryId)
      );
      const selected = targets
        .filter((t) => !dismissed.has(t.stepId ?? t.proposalId ?? t.memoryId))
        .slice(0, count);
      const preference = [
        generation.preference,
        points.length === 2 && points[0].city !== points[1].city ? "两人异地，优先远程安排" : ""
      ]
        .filter(Boolean)
        .join("。");
      const complete = selected.length && providerMode === "online" ? await options.planModel(request) : undefined;
      const [planned, onlineResult] = await Promise.all([
        Promise.all(selected.map((goal) => planSeed(goal, slots, weather, complete, mine.zone, preference))),
        providerMode === "online"
          ? generate(request, {
              context: {
                ...context,
                availability: slots.filter((s) => s.who === "双方"),
                weather,
                sharedRecords: context.sharedRecords.map((record) => ({
                  content: describeSharedRecordForInspiration(record)
                }))
              },
              generation,
              locations: points
            })
          : undefined
      ]);
      // 异步模型返回时，不能用启动任务时的快照覆盖刚保存的新日程。
      if (
        JSON.stringify(store.calendar(spaceId, memberId)) !== JSON.stringify(own) ||
        JSON.stringify(goals(store.listContent(spaceId, memberId))) !== JSON.stringify(targets)
      )
        return response.status(409).json({ message: "安排已变化，请重新生成。" });
      const result = store.generateTodayInspirations({ spaceId, memberId, ...generation, planned, onlineResult });
      if (providerMode === "online" && !cached) store.setCalendar(spaceId, memberId, mine, stamp, weather);
      response.status(201).json(result);
    } catch (error) {
      handleError(error, response);
    }
  });

  app.delete("/api/v2/spaces/:spaceId/today-inspirations/location", (request, response) => {
    const { spaceId } = request.params;
    try {
      const memberId = resolveMember(request, store, spaceId);
      locations.delete(`${spaceId}/${memberId}`);
      response.status(204).end();
    } catch (error) {
      handleError(error, response);
    }
  });
}
