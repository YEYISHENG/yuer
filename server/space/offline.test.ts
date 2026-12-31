import { test } from "node:test";
import assert from "node:assert/strict";
import { InMemoryPartnerSpaceStore } from "../partnerSpace.js";
test("离线重放不重复创建，不覆盖另一端的记忆和副本，不跨空间复用编号", () => {
  const store = new InMemoryPartnerSpaceStore();
  const space = store.createSpace({ creatorName: "小叶" });
  const identity = { spaceId: space.id, memberId: space.members[0].id };
  const input = {
    ...identity,
    clientId: crypto.randomUUID(),
    title: "散步",
    content: "河边",
    visibility: "shared" as const,
    tags: [],
    mediaAssetIds: []
  };
  const card = store.createMemoryCard(input);
  assert.equal(store.createMemoryCard(input).id, card.id);
  const other = store.createSpace({ creatorName: "另一人" });
  assert.throws(() => store.createMemoryCard({ ...input, spaceId: other.id, memberId: other.members[0].id }));
  assert.throws(
    () => store.updateMemoryCard({ ...identity, memoryId: card.id, expectedUpdatedAt: "旧版本", title: "山间" }),
    /更新/
  );
  const areaId = crypto.randomUUID();
  const visit = store.recordFootprintVisit({
    ...identity,
    id: crypto.randomUUID(),
    content: "到访",
    mediaAssetIds: [],
    visitedOn: "2026-12-01",
    confirmShared: true,
    destination: { clientId: areaId, place: { placeId: "cafe", name: "河边", center: { lat: 31, lng: 120 } } }
  });
  assert.equal(visit.visit?.footprintAreaId, areaId);
  const p = store.createProposal({ ...identity, kind: "main", title: "出发" });
  const edit = {
    ...identity,
    proposalId: p.id,
    expectedStages: [],
    stages: [{ title: "准备", steps: [{ title: "背包" }] }]
  };
  store.updateProposalStages(edit);
  assert.throws(() => store.updateProposalStages({ ...edit, stages: [] }), /更新/);
});
