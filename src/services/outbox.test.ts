import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { jobs, complete, loadJobs } from "./outboxDb";
import type { V2MemoryCard } from "../../shared/partnerSpaceContracts";

test("按成员隔离，连续离线编辑仅继承直接前序的服务器版本", async () => {
  const card: V2MemoryCard = {
    id: "a",
    spaceId: "s",
    ownerId: "m",
    title: "第一版",
    content: "",
    createdAt: "0",
    updatedAt: "1",
    visibility: "private",
    tags: [],
    mediaAssetIds: []
  };
  const first = { scope: "s:m", op: { type: "memory" as const, value: card } };
  const seq = await jobs.add({ ...first });
  await jobs.add({ ...first, op: { ...first.op, expected: "1", value: { ...card, updatedAt: "2" } } });
  await jobs.add({ ...first, scope: "s:n" });
  await complete({ ...first, seq }, { ...first.op, value: { ...card, updatedAt: "ack" } }, []);
  const rows = await loadJobs(first.scope);
  assert.equal(rows.length, 1);
  assert.ok(rows[0].op.type === "memory" && rows[0].op.expected === "ack");
  assert.equal((await loadJobs("s:n")).length, 1);
});
