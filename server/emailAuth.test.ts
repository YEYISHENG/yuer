import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import { createApp } from "./index.js";
import { InMemoryPartnerSpaceStore } from "./partnerSpace.js";

test("邮箱身份换设备后找到原空间，邀请码只允许另一位成员加入，私密卡片隔离", async (t) => {
  const store = new InMemoryPartnerSpaceStore();
  const ids = [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()];
  const sessions = new Map([["first", ids[0]], ["second", ids[1]], ["third", ids[2]], ["renewed", ids[0]]]);
  const app = createApp({
    partnerSpaceStore: store,
    verifyUser: async (token: string) => sessions.get(token) ?? null
  });
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => { server.close(); });
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const port = address.port;
  async function call(path: string, token: string, body?: object, status = 200) {
    const response = await fetch(`http://127.0.0.1:${port}/api/v2/${path}`, {
      method: body ? "POST" : "GET",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
      body: body && JSON.stringify(body)
    });
    assert.equal(response.status, status, path);
    return JSON.parse(await response.text());
  }
  await call("accounts", "invalid", {displayName: "无效"}, 401);
  await call("accounts", "first", {displayName: "甲"}, 201);
  const { space } = await call("spaces", "first", {spaceName: "周末"}, 201);
  const { invitation } = await call("invitations", "first", {spaceId: space.id}, 201);
  await call("accounts", "second", {displayName: "乙"}, 201);
  await call("invitations/accept", "second", {code: invitation.code});
  await call("accounts", "third", {displayName: "丙"}, 201);
  await call("invitations/accept", "third", {code: invitation.code}, 409);
  const target = "spaces/" + space.id;
  await call(target + "/memories", "first", {visibility:"private",title:"私密",content:"甲"}, 201);
  await call(target + "/memories", "first", {visibility:"shared",title:"共享",content:"双方"}, 201);
  assert.equal((await call("session", "renewed")).spaces[0].id, space.id);
  assert.equal((await call(target + "/content", "renewed")).content.memories.length, 2);
  assert.deepEqual((await call(target + "/content", "second")).content.memories.map((m: {title: string}) => m.title), ["共享"]);
  await call(target + "/content", "third", undefined, 403);
  assert.equal(store.exportSnapshot().sessions.length, 0);
});

test("成员只能改自己的称呼，个人备份预览无写入，合并去重且保留私密边界", async t => {
  const store = new InMemoryPartnerSpaceStore();
  const a = store.createAccount({ displayName: "甲" });
  const b = store.createAccount({ displayName: "乙" });
  const space = store.createSpace({ creatorName: "甲", accountId: a.account.id });
  const memberId = space.members[0].id;
  const code = store.createInvitation({ spaceId: space.id, memberId }).code;
  const partner = store.acceptInvitation({ code, displayName: "乙", accountId: b.account.id }).member;
  const server = createApp({ partnerSpaceStore: store }).listen(0, "127.0.0.1");
  t.after(() => { server.close(); });
  await once(server, "listening");
  const addr = server.address();
  assert.ok(addr && typeof addr === "object");
  const port = addr.port;
  async function call(path: string, body: object, status = 200, token = a.session.token) {
    const res = await fetch(`http://127.0.0.1:${port}/api/v2/spaces/${space.id}${path}`, {
      method: path ? "POST" : "PATCH",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
      body: JSON.stringify(body)
    });
    assert.equal(res.status, status);
    return JSON.parse(await res.text());
  }
  await call("", { displayName: "伪造", memberId: partner.id }, 400);
  await call("", { spaceName: "周末", displayName: "新称呼" });
  await call("", { spaceName: "我们" }, 200, b.session.token);
  await call("", { cat: "orange" });
  await call("", { cat: "black" }, 200, b.session.token);
  await call("", { cat: "unknown" }, 400);
  assert.deepEqual(store.getSpace(space.id, memberId).members.map(m => m.cat), ["orange", "black"]);
  assert.equal(store.getSession(a.session.token).account.displayName, "新称呼");
  assert.deepEqual(store.getSpace(space.id, memberId).members.map(m => m.displayName), ["新称呼", "乙"]);
  const before = store.exportSnapshot();
  store.createDraft({ spaceId: space.id, memberId, content: "私密草稿", mediaAssetIds: [] });
  const exported = store.exportMemberData(space.id, memberId);
  store.importSnapshot(before);
  const backup = { exported, photoIds: [] };
  await call("/import", backup, 403, b.session.token);
  const preview = await call("/import", backup);
  assert.equal(preview.counts.drafts.added, 1);
  assert.equal(store.listContent(space.id, memberId).drafts.length, 0);
  const confirm = { ...backup, confirm: true, previewId: preview.previewId };
  await call("/import", confirm);
  await call("/import", confirm, 409);
  const duplicate = await call("/import", backup);
  assert.equal(duplicate.counts.drafts.duplicates, 1);
  assert.equal((await call("/import", { ...confirm, previewId: duplicate.previewId })).counts.drafts.added, 0);
  assert.equal(store.listContent(space.id, memberId).drafts.length, 1);
  assert.equal(store.listContent(space.id, partner.id).drafts.length, 0);
  assert.equal(store.getSpace(space.id, memberId).name, "我们");
});
