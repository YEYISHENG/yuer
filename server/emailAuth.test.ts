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
