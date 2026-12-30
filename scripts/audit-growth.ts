import { InMemoryPartnerSpaceStore } from "../server/partnerSpace";
import { recordVersions } from "../shared/recordBrowsing";
import { cloudHandler } from "../server/cloud";
import assert from "node:assert/strict";

const store = new InMemoryPartnerSpaceStore();
const { account } = store.createAccount({ displayName: "样本" });
const space = store.createSpace({ creatorName: "样本", accountId: account.id });
const user = { spaceId: space.id, memberId: space.members[0].id };
const bytes = (value: unknown) => Buffer.byteLength(JSON.stringify(value));
let count = 0;
const rows = [];
for (const size of [10, 100, 1000]) {
  while (count < size) {
    const draft = store.createDraft({ ...user, content: "文本".repeat(50), mediaAssetIds: [] });
    store.publishDraft({ ...user, draftId: draft.id, memoryCardIds: [] });
    count++;
  }
  const snapshot = store.exportSnapshot();
  const handle = cloudHandler({
    authenticate: async () => account.id,
    load: async () => ({ revision: 1, snapshot }),
    commit: assert.fail,
    files: { read: assert.fail, write: assert.fail, remove: assert.fail }
  });
  const body = JSON.stringify({ versions: await recordVersions(snapshot.records) });
  const sizes: number[] = [];
  for (const route of ["records/sync", "presence", "content"]) {
    const response = await handle(
      new Request("https://example.test/yuer/api/v2/spaces/" + space.id + "/" + route, {
        headers: { authorization: "Bearer sample" },
        ...(route === "records/sync" ? { method: "POST", body } : {})
      })
    );
    assert.equal(response.status, 200);
    sizes.push((await response.arrayBuffer()).byteLength);
  }
  rows.push({
    记录: size,
    快照: bytes(snapshot),
    同步请求: Buffer.byteLength(body),
    同步响应: sizes[0],
    位置响应: sizes[1],
    空间响应: sizes[2]
  });
}
console.table(rows);
