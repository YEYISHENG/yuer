import { test } from "node:test";
import assert from "node:assert/strict";
import { cloudHandler, type CloudState } from "./cloud.js";

test("已验证的用户换请求恢复空间，冲突后重读，未登录请求不能访问数据库", async () => {
  const id = crypto.randomUUID();
  let state: CloudState = { revision: 0, snapshot: null };
  let reads = 0;
  let writes = 0;
  const handle = cloudHandler({
    files: { read: assert.fail, write: assert.fail, remove: assert.fail },
    async authenticate(token) { return token === "a" ? id : null; },
    async load(user) {
      assert.equal(user, id);
      reads++;
      return structuredClone(state);
    },
    async commit(user, revision, snapshot) {
      assert.equal(user, id);
      assert.equal(snapshot.sessions.length, 0);
      if (++writes === 2) return false;
      state = { revision: revision + 1, snapshot };
      return true;
    }
  });
  const call = (path: string, body?: object, token = "a") => handle(new Request("https://example.org/yuer/api/v2/" + path, {
    method: body ? "POST" : "GET",
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: body && JSON.stringify(body)
  }));
  assert.equal((await call("session", undefined, "invalid")).status, 401);
  assert.equal(reads, 0);
  const health = await (await handle(new Request("https://example.org/yuer/api/health", { headers: { authorization: "Bearer a" } }))).json() as object;
  assert.ok(!("v2Store" in health));
  assert.equal(reads, 0);
  assert.equal((await call("accounts", { displayName: "甲" })).status, 201);
  assert.equal((await call("spaces", { spaceName: "周末" })).status, 201);
  assert.equal(writes, 3);
  const data = await (await call("session")).json() as { spaces: { members: { accountId: string }[] }[] };
  assert.equal(data.spaces[0].members[0].accountId, id);
  assert.equal(writes, 3);
});

test("上传冲突只保留已提交的照片，重新读取字节相同，删除后清理对象", async () => {
  const id = crypto.randomUUID();
  const objects = new Map<string, Buffer>();
  let state: CloudState = { revision: 0, snapshot: null };
  let conflict = true;
  let retryRemoval = true;
  const handle = cloudHandler({
    authenticate: async () => id,
    load: async () => state,
    async commit(_, revision, snapshot) {
      if (snapshot.mediaAssets.length && conflict) {
        conflict = false;
        return false;
      }
      state = { revision: revision + 1, snapshot };
      if (snapshot.mediaAssets.length) throw new Error("lost commit response");
      return true;
    },
    files: {
      async write(name, data) { objects.set(name, data); },
      async read(name) { return objects.get(name)!; },
      async remove(name) {
        if (retryRemoval) { retryRemoval = false; throw new Error("temporary storage outage"); }
        objects.delete(name);
      }
    }
  });
  const call = (path: string, data?: object, method = data ? "POST" : "GET") =>
    handle(new Request("https://example.org/yuer/api/v2/" + path, {
      method, headers: { Authorization: "Bearer a" }, body: data && JSON.stringify(data)
    }));
  await call("accounts", { displayName: "乙" });
  const { space } = await (await call("spaces", {})).json() as { space: { id: string } };
  const path = "spaces/" + space.id + "/media-assets/";
  const result = await call(path + "upload", {
    kind: "image", filename: "photo.png", mimeType: "image/png", dataBase64: "AAEC/w==", previewBase64: "UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA"
  });
  assert.equal(result.status, 201);
  assert.equal(objects.size, 2);
  const { mediaAsset } = await result.json() as { mediaAsset: { id: string } };
  const preview = await call(path + mediaAsset.id + "/file?preview=1");
  assert.equal(preview.headers.get("content-type"), "image/webp");
  assert.equal(Buffer.from(await preview.arrayBuffer()).toString("ascii", 8, 12), "WEBP");
  const file = await call(path + mediaAsset.id + "/file");
  assert.deepEqual(Buffer.from(await file.arrayBuffer()), Buffer.from([0, 1, 2, 255]));
  assert.equal((await call(path + mediaAsset.id, undefined, "DELETE")).status, 204);
  assert.equal(objects.size, 0);
});

test("空间提交遇到冲突时复用同一次灵感结果，不重复请求收费模型", async t => {
  const id = crypto.randomUUID();
  let state: CloudState = { revision:0, snapshot:null };
  let calls = 0;
  let conflict = true;
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; });
  globalThis.fetch = async () => {
    calls++;
    return Response.json({choices:[{message:{content:JSON.stringify({candidates:[
      { title:"共读", content:"交换一本书", tags:["书"] }
    ]})}}]});
  };
  const handle = cloudHandler({
    files: { read:assert.fail, write:assert.fail, remove:assert.fail },
    authenticate: async () => id,
    aiRepository: {
      load: async () => ({ revision:1, defaultId:id, routes:{}, profiles:[
        { id, name:"测试", model:"test", baseUrl:"https://api.openai.com/v1", apiKey:"test-credential", protocol:"chat" }
      ] }),
      save: assert.fail
    },
    load: async () => state,
    async commit(_, revision, snapshot) {
      if (snapshot.todayInspirations.length && conflict) { conflict = false; return false; }
      state = { revision:revision + 1, snapshot };
      return true;
    }
  });
  const post = (path:string, data:object) => handle(new Request("https://example.org/yuer/api/v2/" + path, {
    method:"POST", headers:{ Authorization:"Bearer test" }, body:JSON.stringify(data)
  }));
  await post("accounts",{displayName:"甲"});
  const { space } = await (await post("spaces",{})).json() as {space:{id:string}};
  const response = await post("spaces/" + space.id + "/today-inspirations/generate",{providerMode:"online"});
  assert.equal(response.status,201);
  assert.equal(conflict,false);
  assert.equal(calls,1);
});

test("双人同时编辑同一次到访，云端重试不会覆盖另一方刚保存的内容", async () => {
  const owner = crypto.randomUUID();
  const partner = crypto.randomUUID();
  let state: CloudState = { revision: 0, snapshot: null };
  let interleave: (() => Promise<void>) | undefined;
  const handle = cloudHandler({
    files: { read: assert.fail, write: assert.fail, remove: assert.fail },
    authenticate: async token => token,
    load: async () => structuredClone(state),
    async commit(_, revision, snapshot) {
      const concurrent = interleave;
      interleave = undefined;
      await concurrent?.();
      if (revision !== state.revision) return false;
      state = { revision: revision + 1, snapshot };
      return true;
    }
  });
  const call = (user: string, path: string, data?: object, method = data ? "POST" : "GET") =>
    handle(new Request("https://example.org/yuer/api/v2/" + path, {
      method, headers: { Authorization: "Bearer " + user }, body: data && JSON.stringify(data)
    }));
  await call(owner, "accounts", { displayName: "甲" });
  const { space } = await (await call(owner, "spaces", {})).json() as { space: { id: string } };
  const { invitation } = await (await call(owner, "invitations", { spaceId: space.id })).json() as { invitation: { code: string } };
  await call(partner, "accounts", { displayName: "乙" });
  assert.equal((await call(partner, "invitations/accept", { code: invitation.code })).status, 200);
  const path = "spaces/" + space.id + "/footprint-visits";
  const id = crypto.randomUUID();
  const visitedOn = "2026-12-25";
  assert.equal((await call(partner, path, {
    visitedOn, id, content: "晚餐", confirmShared: true,
    destination: { place: { name: "小店", placeId: "shop", center: { lat: 30, lng: 120 } } }
  })).status, 201);
  const edit = (user: string, content: string) =>
    call(user, path + "/" + id, { visitedOn, content, expectedRevision: 0 }, "PATCH");
  interleave = async () => { assert.equal((await edit(owner, "推荐牛肉")).status, 200); };
  assert.equal((await edit(partner, "更新人均")).status, 409);
  const { content } = await (await call(partner, "spaces/" + space.id + "/content")).json() as {
    content: { records: { content: string; visit: { revision: number } }[] };
  };
  assert.equal(content.records[0].content, "推荐牛肉");
  assert.equal(content.records[0].visit.revision, 1);
});

test("同城手动刷新复用有效预报，自动检查无变化时不重新生成，换城重新取数",async t=>{
  const id=crypto.randomUUID();
  let state:CloudState={revision:0,snapshot:null};
  let calls=0;
  t.mock.method(globalThis,"fetch",async (url:string)=>{
    assert.match(String(url),/^https:\/\/api.open-meteo.com/);
    calls++;
    return Response.json({daily:{time:[new Date().toISOString().slice(0,10)],temperature_2m_max:[20],precipitation_probability_max:[0]}});
  });
  const handle=cloudHandler({
    authenticate:async()=>id,load:async()=>structuredClone(state),
    files:{read:assert.fail,write:assert.fail,remove:assert.fail},
    async commit(_,revision,snapshot){state={revision:revision+1,snapshot};return true;}
  });
  const post=(route:string,data:object)=>handle(new Request("https://example.org/yuer/api/v2/"+route,{
    method:"POST",headers:{authorization:"Bearer fixture"},body:JSON.stringify(data)
  }));
  await post("accounts",{displayName:"用户"});
  const {space}=await (await post("spaces",{})).json() as {space:{id:string}};
  const generate=(city:string,automatic=false)=>post("spaces/"+space.id+"/today-inspirations/generate",{
    city,location:{city,lat:31,lng:121},providerMode:"online",automatic
  });
  assert.equal((await generate("上海")).status,201);
  assert.equal((await generate("上海",true)).status,204);
  assert.equal((await generate("上海")).status,201);
  assert.equal(calls,1);
  await generate("杭州");
  assert.equal(calls,2);
});
