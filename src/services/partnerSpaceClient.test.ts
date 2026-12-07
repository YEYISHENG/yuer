import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  acceptV3TodayInspiration,
  createV3FootprintArea,
  deleteV3PrivateFootprintArea,
  generateV3FootprintAreaInspiration,
  generateV3TodayInspirations,
  lightV3PlannedFootprintArea,
  saveV3FootprintAreaAsMemory,
  saveV3FootprintAreaAsSharedRecord,
  saveV3TodayInspirationAsMemory,
  shareV3PrivateFootprintArea,
  updateV3FootprintLocation,
  updateV3FootprintMode,
  updateV3SharedFootprintAreaDeleteRequest
} from "./partnerSpaceClient";

type FetchCall = {
  url: string;
  init?: RequestInit;
};

const originalFetch = globalThis.fetch;

afterEach(() => {
  Object.defineProperty(globalThis, "fetch", {
    configurable: true,
    writable: true,
    value: originalFetch
  });
});

describe("partnerSpaceClient V3 api", () => {
  it("同步足迹位置快照时使用独立位置接口", async () => {
    const calls = stubFetch([
      {
        footprintLocation: {
          spaceId: "space-1",
          memberId: "member-1",
          lat: 31.23,
          lng: 121.47,
          accuracyMeters: 12,
          coordinateSystem: "wgs84",
          updatedAt: "2026-07-02T00:00:00.000Z"
        }
      }
    ]);

    const location = await updateV3FootprintLocation("space-1", {
      lat: 31.23,
      lng: 121.47,
      accuracyMeters: 12,
      coordinateSystem: "wgs84"
    }, "session-token");

    assert.equal(location.memberId, "member-1");
    assert.equal(calls[0]?.url, "/api/v2/spaces/space-1/footprint-location");
    assert.equal(calls[0]?.init?.method, "PATCH");
    assert.deepEqual(JSON.parse(String(calls[0]?.init?.body)), {
      lat: 31.23,
      lng: 121.47,
      accuracyMeters: 12,
      coordinateSystem: "wgs84"
    });
  });

  it("生成今日灵感时调用服务端 V3 候选接口并保留成员身份", async () => {
    const calls = stubFetch([
      {
        inspirations: [
          {
            id: "inspiration-1",
            spaceId: "space-1",
            ownerId: "member-1",
            status: "candidate",
            title: "附近小店支线",
            content: "一起去看看。",
            reason: "本地规则回退。",
            kindHint: "side",
            tags: ["本地规则"],
            source: "localRule",
            generatedAt: "2026-07-02T00:00:00.000Z",
            updatedAt: "2026-07-02T00:00:00.000Z"
          }
        ],
        inputScope: {
          sharedRecords: 0,
          sharedMemories: 0,
          acceptedProposals: 0,
          sharedFootprintAreas: 0
        },
        provider: {
          engine: "localRule",
          status: "fallback",
          message: "未接入真实 provider，使用本地规则。"
        }
      }
    ]);

    const response = await generateV3TodayInspirations(
      "space-1",
      {
        city: "杭州",
        preference: "咖啡",
        batchMode: "more"
      }, "session-token"
    );

    assert.equal(response.inspirations[0]?.status, "candidate");
    assert.equal(response.provider.status, "fallback");
    assert.equal(calls[0]?.url, "/api/v2/spaces/space-1/today-inspirations/generate");
    assert.equal(calls[0]?.init?.method, "POST");
    assert.equal(headerValue(calls[0]?.init?.headers, "authorization"), "Bearer session-token");
    assert.deepEqual(JSON.parse(String(calls[0]?.init?.body)), {
      batchMode: "more",
      city: "杭州",
      preference: "咖啡"
    });
  });

  it("生成今日灵感时可以显式请求联网搜索", async () => {
    const calls = stubFetch([
      {
        inspirations: [],
        inputScope: {
          sharedRecords: 0,
          sharedMemories: 0,
          acceptedProposals: 0,
          sharedFootprintAreas: 0
        },
        provider: {
          engine: "ai",
          status: "ready",
          message: "已联网搜索。"
        }
      }
    ]);

    const response = await generateV3TodayInspirations("space-1", {
      providerMode: "online",
      city: "杭州"
    }, "session-token");

    assert.equal(response.provider.engine, "ai");
    assert.deepEqual(JSON.parse(String(calls[0]?.init?.body)), {
      batchMode: "normal",
      city: "杭州",
      providerMode: "online"
    });
  });

  it("接下今日灵感时支持 session 鉴权且不依赖本地成员 header", async () => {
    const calls = stubFetch([
      {
        inspiration: {
          id: "inspiration-1",
          spaceId: "space-1",
          ownerId: "member-1",
          status: "accepted",
          title: "确认后的支线",
          content: "一起去看看。",
          reason: "本地规则回退。",
          kindHint: "side",
          tags: ["本地规则"],
          source: "localRule",
          linkedProposalId: "proposal-1",
          generatedAt: "2026-07-02T00:00:00.000Z",
          updatedAt: "2026-07-02T00:00:00.000Z"
        },
        proposal: {
          id: "proposal-1",
          spaceId: "space-1",
          kind: "side",
          status: "active",
          title: "确认后的支线",
          note: "编辑后接下。",
          createdBy: "member-1",
          createdAt: "2026-07-02T00:00:00.000Z"
        },
        footprintArea: {
          id: "area-1",
          spaceId: "space-1",
          creatorId: "member-1",
          visibility: "shared",
          name: "支线附近区域",
          note: "从灵感生成的待探索区域。",
          center: { lat: 30.27, lng: 120.18 },
          radiusMeters: 260,
          source: "proposal",
          relatedProposalId: "proposal-1",
          createdAt: "2026-07-02T00:00:00.000Z",
          updatedAt: "2026-07-02T00:00:00.000Z"
        }
      }
    ]);

    const response = await acceptV3TodayInspiration(
      "space-1",
      "inspiration-1",
      {
        kind: "side",
        title: "确认后的支线",
        note: "编辑后接下。",
        footprintPlan: {
          name: "支线附近区域",
          note: "从灵感生成的待探索区域。",
          center: { lat: 30.27, lng: 120.18 },
          radiusMeters: 260,
          confirmShared: true
        }
      },
      "session-token"
    );

    assert.equal(response.proposal.id, "proposal-1");
    assert.equal(response.footprintArea?.source, "proposal");
    assert.equal(response.footprintArea?.relatedProposalId, "proposal-1");
    assert.equal(calls[0]?.url, "/api/v2/spaces/space-1/today-inspirations/inspiration-1/accept");
    assert.equal(headerValue(calls[0]?.init?.headers, "authorization"), "Bearer session-token");
    assert.equal(headerValue(calls[0]?.init?.headers, "x-member-id"), undefined);
    assert.deepEqual(JSON.parse(String(calls[0]?.init?.body)), {
      kind: "side",
      title: "确认后的支线",
      note: "编辑后接下。",
      footprintPlan: {
        name: "支线附近区域",
        note: "从灵感生成的待探索区域。",
        center: { lat: 30.27, lng: 120.18 },
        radiusMeters: 260,
        confirmShared: true
      }
    });
  });

  it("存入今日灵感为共享记忆时显式透传共享确认", async () => {
    const calls = stubFetch([
      {
        inspiration: {
          id: "inspiration-1",
          spaceId: "space-1",
          ownerId: "member-1",
          status: "saved",
          title: "确认共享的灵感",
          content: "确认后再共享。",
          reason: "用户确认保存。",
          kindHint: "side",
          tags: ["今日灵感"],
          source: "localRule",
          savedAsMemoryId: "memory-1",
          generatedAt: "2026-07-02T00:00:00.000Z",
          updatedAt: "2026-07-02T00:00:00.000Z"
        },
        memory: {
          id: "memory-1",
          spaceId: "space-1",
          ownerId: "member-1",
          visibility: "shared",
          title: "确认共享的灵感",
          content: "确认后再共享。",
          tags: ["今日灵感"],
          mediaAssetIds: [],
          createdAt: "2026-07-02T00:00:00.000Z",
          updatedAt: "2026-07-02T00:00:00.000Z"
        }
      }
    ]);

    const response = await saveV3TodayInspirationAsMemory(
      "space-1",
      "inspiration-1",
      {
        visibility: "shared",
        title: "确认共享的灵感",
        content: "确认后再共享。",
        tags: ["今日灵感"],
        confirmShared: true
      },
      "session-token"
    );

    assert.equal(response.memory.visibility, "shared");
    assert.equal(calls[0]?.url, "/api/v2/spaces/space-1/today-inspirations/inspiration-1/save");
    assert.equal(headerValue(calls[0]?.init?.headers, "authorization"), "Bearer session-token");
    assert.deepEqual(JSON.parse(String(calls[0]?.init?.body)), {
      visibility: "shared",
      title: "确认共享的灵感",
      content: "确认后再共享。",
      tags: ["今日灵感"],
      confirmShared: true
    });
  });

  it("从已点亮足迹生成附近支线候选时只调用候选接口", async () => {
    const calls = stubFetch([
      {
        inspiration: {
          id: "inspiration-from-footprint",
          spaceId: "space-1",
          ownerId: "member-1",
          status: "candidate",
          title: "河边片区附近支线",
          content: "从足迹长出的下一次轻探索。",
          reason: "来自已点亮共享足迹。",
          kindHint: "side",
          tags: ["足迹", "附近支线", "候选"],
          source: "localRule",
          generatedAt: "2026-07-02T00:00:00.000Z",
          updatedAt: "2026-07-02T00:00:00.000Z"
        },
        existing: false
      }
    ], [201]);

    const response = await generateV3FootprintAreaInspiration(
      "space-1",
      "area-1",
      "session-token"
    );

    assert.equal(response.inspiration.status, "candidate");
    assert.equal(response.existing, false);
    assert.equal(calls[0]?.url, "/api/v2/spaces/space-1/footprint-areas/area-1/generate-inspiration");
    assert.equal(calls[0]?.init?.method, "POST");
    assert.equal(headerValue(calls[0]?.init?.headers, "authorization"), "Bearer session-token");
    assert.equal(headerValue(calls[0]?.init?.headers, "x-member-id"), undefined);
    assert.deepEqual(JSON.parse(String(calls[0]?.init?.body)), {});
  });

  it("足迹 client 封装显式传递模式、共享确认和删除动作", async () => {
    const calls = stubFetch([
      {
        footprintMode: {
          spaceId: "space-1",
          memberId: "member-1",
          mode: "manual",
          note: "手动点亮",
          updatedAt: "2026-07-02T00:00:00.000Z"
        }
      },
      {
        footprintArea: {
          id: "area-1",
          spaceId: "space-1",
          creatorId: "member-1",
          visibility: "shared",
          name: "河边片区",
          note: "只保存区域。",
          center: { lat: 30.25, lng: 120.16 },
          radiusMeters: 300,
          source: "manual",
          createdAt: "2026-07-02T00:00:00.000Z",
          updatedAt: "2026-07-02T00:00:00.000Z"
        }
      },
      {
        footprintArea: {
          id: "area-planned",
          spaceId: "space-1",
          creatorId: "member-1",
          visibility: "shared",
          name: "河边待探索",
          note: "已点亮。",
          center: { lat: 30.25, lng: 120.16 },
          radiusMeters: 300,
          source: "simulatedMeetup",
          relatedProposalId: "proposal-1",
          createdAt: "2026-07-02T00:00:00.000Z",
          updatedAt: "2026-07-02T00:00:00.000Z"
        }
      },
      {
        footprintArea: {
          id: "area-1",
          spaceId: "space-1",
          creatorId: "member-1",
          visibility: "shared",
          name: "河边片区",
          note: "只保存区域。",
          center: { lat: 30.25, lng: 120.16 },
          radiusMeters: 300,
          source: "manual",
          createdAt: "2026-07-02T00:00:00.000Z",
          updatedAt: "2026-07-02T00:00:00.000Z"
        }
      },
      {
        footprintArea: {
          id: "area-1",
          spaceId: "space-1",
          creatorId: "member-1",
          visibility: "shared",
          name: "河边片区",
          note: "只保存区域。",
          center: { lat: 30.25, lng: 120.16 },
          radiusMeters: 300,
          source: "manual",
          relatedMemoryCardId: "memory-1",
          createdAt: "2026-07-02T00:00:00.000Z",
          updatedAt: "2026-07-02T00:00:00.000Z"
        },
        memory: {
          id: "memory-1",
          spaceId: "space-1",
          ownerId: "member-1",
          visibility: "shared",
          title: "河边片区",
          content: "共同区域。",
          tags: ["足迹"],
          mediaAssetIds: [],
          createdAt: "2026-07-02T00:00:00.000Z",
          updatedAt: "2026-07-02T00:00:00.000Z"
        }
      },
      {
        footprintArea: {
          id: "area-1",
          spaceId: "space-1",
          creatorId: "member-1",
          visibility: "shared",
          name: "河边片区",
          note: "只保存区域。",
          center: { lat: 30.25, lng: 120.16 },
          radiusMeters: 300,
          source: "manual",
          relatedMemoryCardId: "memory-1",
          relatedRecordId: "record-1",
          createdAt: "2026-07-02T00:00:00.000Z",
          updatedAt: "2026-07-02T00:00:00.000Z"
        },
        record: {
          id: "record-1",
          spaceId: "space-1",
          authorId: "member-1",
          content: "我们点亮了河边片区。",
          memoryCardIds: ["memory-1"],
          mediaAssetIds: [],
          createdAt: "2026-07-02T00:00:00.000Z"
        },
        memories: []
      },
      {
        footprintArea: null,
        deleted: true
      },
      null
    ], [200, 200, 200, 201, 201, 201, 200, 204]);

    await updateV3FootprintMode("space-1", { mode: "realtime", confirmRealtime: true }, "session-token");
    await createV3FootprintArea("space-1", {
      visibility: "shared",
      name: "河边片区",
      center: { lat: 30.25, lng: 120.16, coordinateSystem: "bd09" },
      confirmShared: true
    }, "session-token");
    await shareV3PrivateFootprintArea("space-1", "area-1", "session-token");
    await lightV3PlannedFootprintArea("space-1", "area-planned", {
      note: "已点亮。",
      confirmLight: true
    }, "session-token");
    await saveV3FootprintAreaAsMemory("space-1", "area-1", {
      visibility: "shared",
      title: "河边片区",
      content: "共同区域。",
      confirmShared: true
    }, "session-token");
    await saveV3FootprintAreaAsSharedRecord("space-1", "area-1", {
      content: "我们点亮了河边片区。",
      confirmShared: true
    }, "session-token");
    const deleted = await updateV3SharedFootprintAreaDeleteRequest("space-1", "area-1", "approve", "session-token");
    await deleteV3PrivateFootprintArea("space-1", "area-private", "session-token");

    assert.equal(deleted.deleted, true);
    assert.equal(calls[0]?.url, "/api/v2/spaces/space-1/footprint-mode");
    assert.equal(calls[0]?.init?.method, "PATCH");
    assert.deepEqual(JSON.parse(String(calls[0]?.init?.body)), { mode: "realtime", confirmRealtime: true });
    assert.equal(calls[1]?.url, "/api/v2/spaces/space-1/footprint-areas");
    assert.deepEqual(JSON.parse(String(calls[1]?.init?.body)), {
      visibility: "shared",
      name: "河边片区",
      center: { lat: 30.25, lng: 120.16, coordinateSystem: "bd09" },
      radiusMeters: 300,
      source: "manual",
      confirmShared: true
    });
    assert.equal(calls[2]?.url, "/api/v2/spaces/space-1/footprint-areas/area-1/share");
    assert.deepEqual(JSON.parse(String(calls[2]?.init?.body)), { confirmShared: true });
    assert.equal(calls[3]?.url, "/api/v2/spaces/space-1/footprint-areas/area-planned/light");
    assert.deepEqual(JSON.parse(String(calls[3]?.init?.body)), {
      note: "已点亮。",
      confirmLight: true
    });
    assert.equal(calls[4]?.url, "/api/v2/spaces/space-1/footprint-areas/area-1/save-memory");
    assert.deepEqual(JSON.parse(String(calls[4]?.init?.body)), {
      visibility: "shared",
      title: "河边片区",
      content: "共同区域。",
      tags: ["足迹"],
      confirmShared: true
    });
    assert.equal(calls[5]?.url, "/api/v2/spaces/space-1/footprint-areas/area-1/save-record");
    assert.deepEqual(JSON.parse(String(calls[5]?.init?.body)), {
      content: "我们点亮了河边片区。",
      confirmShared: true
    });
    assert.equal(calls[6]?.url, "/api/v2/spaces/space-1/footprint-areas/area-1/delete-request");
    assert.equal(headerValue(calls[6]?.init?.headers, "authorization"), "Bearer session-token");
    assert.deepEqual(JSON.parse(String(calls[6]?.init?.body)), { action: "approve" });
    assert.equal(calls[7]?.url, "/api/v2/spaces/space-1/footprint-areas/area-private");
    assert.equal(calls[7]?.init?.method, "DELETE");
    assert.equal(headerValue(calls[7]?.init?.headers, "authorization"), "Bearer session-token");
  });
});

function stubFetch(payloads: unknown[], statuses: number[] = []): FetchCall[] {
  const calls: FetchCall[] = [];
  Object.defineProperty(globalThis, "fetch", {
    configurable: true,
    writable: true,
    value: async (url: string | URL | Request, init?: RequestInit) => {
      const index = calls.length;
      calls.push({
        url: typeof url === "string" ? url : url instanceof URL ? url.toString() : url.url,
        init
      });
      const status = statuses[index] ?? 200;
      return new Response(status === 204 ? null : JSON.stringify(payloads[index]), {
        status,
        headers: status === 204 ? undefined : { "content-type": "application/json" }
      });
    }
  });
  return calls;
}

function headerValue(headers: RequestInit["headers"], name: string): string | undefined {
  if (!headers) return undefined;
  if (headers instanceof Headers) return headers.get(name) ?? undefined;
  if (Array.isArray(headers)) {
    const found = headers.find(([key]) => key.toLowerCase() === name.toLowerCase());
    return found?.[1];
  }
  const record = headers as Record<string, string>;
  return record[name] ?? record[Object.keys(record).find((key) => key.toLowerCase() === name.toLowerCase()) ?? ""];
}
