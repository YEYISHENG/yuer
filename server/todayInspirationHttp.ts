import { describeSharedRecordForInspiration } from "../shared/footprintVisit.js";
import type express from "express";
import { z } from "zod";
import type { InspirationLocation } from "../shared/partnerSpaceContracts.js";
import { runTodayInspirationJobSchema, type InMemoryPartnerSpaceStore } from "./partnerSpace.js";
import { generateOnlineInspirations } from "./todayInspirationProvider.js";

const guestRequestSchema = runTodayInspirationJobSchema.omit({ providerMode: true }).extend({
  context: z.object({
    sharedRecords: z.array(z.object({ content: z.string().max(160) })).max(5),
    sharedMemories: z.array(z.object({
      title: z.string().max(80), content: z.string().max(180), tags: z.array(z.string().max(30)).max(5)
    })).max(10),
    acceptedProposals: z.array(z.object({ title: z.string().max(80), note: z.string().max(150).optional() })).max(8),
    sharedFootprintAreas: z.array(z.object({ name: z.string().max(80), category: z.string().max(80).optional() })).max(14)
  })
});

type OnlineInspirationGenerator = typeof generateOnlineInspirations;

export function registerTodayInspirationRoutes(app: express.Express, options: {
  store: InMemoryPartnerSpaceStore;
  resolveMember: (request: express.Request, store: InMemoryPartnerSpaceStore, spaceId: string) => string;
  handleError: (error: unknown, response: express.Response) => void;
  generate: (request: express.Request, options: Pick<Parameters<OnlineInspirationGenerator>[0], "context" | "generation" | "locations">) => ReturnType<OnlineInspirationGenerator>;
  allowGeneration: (key: string) => boolean;
}) {
  const { store, resolveMember, handleError, generate, allowGeneration } = options;
  const locations = new Map<string, { point: InspirationLocation; expiresAt: number }>();
  const locationTtlMs = 30 * 60_000;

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
      response.status(400).json({ code: "INVALID_INPUT", message: parsed.error.issues[0]?.message ?? "今日灵感参数不完整。" });
      return;
    }

    const { spaceId } = request.params;
    try {
      const memberId = resolveMember(request, store, spaceId);
      const { providerMode, location, ...generation } = parsed.data;
      if (providerMode === "localRule") {
        response.status(201).json(store.generateTodayInspirations({ spaceId, memberId, ...generation }));
        return;
      }
      if (!allowGeneration(`member:${spaceId}/${memberId}`)) {
        response.status(429).json({ message: "刚刚已经搜索过几次，稍后再看看。" });
        return;
      }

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
      const context = store.getTodayInspirationInput(spaceId, memberId);
      generation.avoidTitles = store.listContent(spaceId, memberId).todayInspirations
        .slice(0, 12).map(({ title }) => title);
      const onlineResult = await generate(request, {
        context: { ...context, sharedRecords: context.sharedRecords.map((record) => ({ content: describeSharedRecordForInspiration(record) })) },
        generation, locations: points
      });
      response.status(201).json(store.generateTodayInspirations({ spaceId, memberId, ...generation, onlineResult }));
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
