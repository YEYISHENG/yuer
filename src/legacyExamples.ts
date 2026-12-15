import type { SpaceData } from "./domain";

const legacyExamples: Pick<SpaceData, "records" | "memories" | "proposals" | "footprintAreas"> = {
  records: [
    {
      id: "record-1",
      author: "partner",
      content: "今天路过那家一直想去的咖啡店，门口有一张靠窗小桌，感觉适合下次慢慢坐一下午。",
      createdAt: "2026-06-28T10:30:00.000Z",
      memoryCardIds: ["memory-1"]
    }
  ],
  memories: [
    {
      id: "memory-1",
      sourceRecordId: "record-1",
      visibility: "shared",
      title: "想去靠窗的咖啡店",
      content: "TA 提到一家适合慢慢坐一下午的咖啡店，可以作为下次约会的轻支线。",
      tags: ["约会灵感", "支线"],
      sheetId: "plans",
      createdAt: "2026-06-28T10:31:00.000Z",
      updatedAt: "2026-06-28T10:31:00.000Z"
    }
  ],
  proposals: [
    {
      id: "proposal-1",
      kind: "main",
      title: "夏末海边主线",
      status: "active",
      note: "找一个不赶路的周末，去海边住一晚。",
      createdBy: "partner",
      createdAt: "2026-06-28T10:32:00.000Z",
      statusChangedBy: "me",
      statusChangedAt: "2026-06-28T10:35:00.000Z"
    },
    {
      id: "proposal-2",
      kind: "side",
      title: "雨天火锅支线",
      status: "active",
      note: "等下一场大雨，去吃热腾腾的锅。",
      createdBy: "me",
      createdAt: "2026-06-28T10:33:00.000Z"
    },
    {
      id: "proposal-3",
      kind: "dlc",
      title: "胶片相机 DLC",
      status: "active",
      note: "先放进背包，等哪天想拍一卷日常再接下。",
      createdBy: "partner",
      createdAt: "2026-06-28T10:34:00.000Z"
    }
  ],
  footprintAreas: [
    {
      id: "footprint-area-1",
      name: "靠窗咖啡店片区",
      note: "从一条共享记录里长出来的第一个共同区域，先作为片区纪念点亮。",
      visibility: "shared",
      createdBy: "partner",
      litAt: "2026-06-28T10:36:00.000Z",
      source: "seed",
      relatedMemoryId: "memory-1"
    }
  ]
};

// 曾被写入本地数据的原始示例。只清理内容从未被修改且没有真实记录引用的条目。
export function removeUntouchedLegacyExamples(data: SpaceData, protectedRecordIds: readonly string[]): SpaceData {
  const examples = new Map(
    Object.values(legacyExamples).flat().map((item) => [item.id, JSON.stringify(item)])
  );
  const entries = new Map<string, { item: { id: string }; links: readonly (string | undefined)[] }>([
    ...data.records.map((item) => [item.id, { item, links: item.memoryCardIds }] as const),
    ...data.memories.map((item) => [item.id, { item, links: [item.sourceRecordId] }] as const),
    ...data.proposals.map((item) => [item.id, { item, links: [] }] as const),
    ...data.footprintAreas.map((item) => [item.id, {
      item, links: [item.relatedRecordId, item.relatedMemoryId, item.relatedProposalId]
    }] as const)
  ]);
  const keep = new Set(protectedRecordIds);
  for (const [id, { item }] of entries) {
    if (examples.get(id) !== JSON.stringify(item)) keep.add(id);
  }
  for (const id of keep) {
    for (const link of entries.get(id)?.links ?? []) if (link) keep.add(link);
  }
  const retained = ({ id }: { id: string }) => keep.has(id);
  return {
    ...data,
    records: data.records.filter(retained),
    memories: data.memories.filter(retained),
    proposals: data.proposals.filter(retained),
    footprintAreas: data.footprintAreas.filter(retained)
  };
}
