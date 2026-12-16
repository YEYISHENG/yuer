import { normalizeEndpoint } from "./modelClient.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createApp } from "./index.js";
import { InMemoryPartnerSpaceStore } from "./partnerSpace.js";
import { generateOnlineInspirations } from "./todayInspirationProvider.js";
import { type AiState } from "./aiSettings.js";

test("个人模型隔离，三种协议、切换、指定用途、换站重新输入密钥与删除", async t => {
  const accounts = new Map<string, AiState>();
  const server = createApp({
    partnerSpaceStore: new InMemoryPartnerSpaceStore(),
    verifyUser: async token => ["a","b"].includes(token) ? token : null,
    aiRepository: {
      async load(id) { return structuredClone(accounts.get(id) ?? null); },
      async save(id, data) { accounts.set(id, structuredClone(data)); return true; }
    }
  }).listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const origin = "http://127.0.0.1:" + address.port;
  const realFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = realFetch; server.close(); });
  const paths: string[] = [];
  const key = "test-secret-" + crypto.randomUUID();
  globalThis.fetch = async (url, init) => {
    const path = new URL(String(url)).pathname;
    paths.push(path);
    const headers = new Headers(init?.headers);
    const body = JSON.parse(String(init?.body ?? "{}"));
    const text = JSON.stringify({ answer: "收到" });
    if (path === "/v1/messages") {
      assert.equal(headers.get("x-api-key"), key);
      assert.ok(headers.get("anthropic-version"));
      assert.equal(body.messages[0].role, "user");
      if (body.model === "override") assert.ok(body.system);
      return Response.json({content:[{type:"text",text}]});
    }
    assert.equal(headers.get("authorization"), "Bearer " + key);
    if (path === "/v1/models") return Response.json({ data: [{id:"test-model"}] });
    if (path === "/v1/responses") return Response.json({output:[{type:"message",content:[{type:"output_text",text}]}]});
    return Response.json({choices:[{message:{content:text}}]});
  };
  async function call(path: string, body?: object, token = "a", status = 200) {
    const response = await realFetch(origin + "/api/" + path, {
      method: body ? "POST" : "GET", headers: { authorization: "Bearer " + token, "content-type": "application/json" },
      body: body && JSON.stringify(body)
    });
    const text = await response.text();
    assert.equal(response.status, status, path);
    assert.ok(!text.includes(key));
    return JSON.parse(text);
  }
  const profile = { name:"常用", protocol:"responses", baseUrl:"https://api.openai.com/v1", model:"gpt", apiKey:key };
  const settings = "ai-settings";
  await call(settings, undefined, "invalid", 401);
  const first = await call(settings, { action:"save", profile, revision:0 });
  const id = first.defaultId;
  assert.ok(id);
  assert.deepEqual((await call(settings, undefined,"b")).profiles, []);
  const stored = first.profiles[0];
  assert.deepEqual((await call(settings,{action:"models",profile:stored})).models,["test-model"]);
  await call(settings,{action:"test",profile:stored});
  await call(settings,{action:"test",profile:{...stored,baseUrl:"https://example.org/v1"}},"a",400);
  await call(settings,{action:"test",profile:stored},"b",400);
  await call(settings,{action:"test",profile:{...profile,baseUrl:"https://127.0.0.1/v1"}},"a",400);
  await call(settings,{action:"test",profile:{...profile,protocol:"chat"}});
  const second = await call(settings,{action:"save",profile:{...profile,name:"Claude",protocol:"messages",baseUrl:"https://api.anthropic.com/v1"},revision:1});
  const claude=second.profiles[1];
  await call(settings,{action:"test",profile:claude});
  await call(settings,{action:"route",revision:2,defaultId:id,routes:{question:{profileId:claude.id,model:"override"}}});
  assert.equal((await call("ask-ai",{question:"帮我回顾一下"})).answer,"收到");
  assert.deepEqual(paths,["/v1/models","/v1/responses","/v1/chat/completions","/v1/messages","/v1/messages"]);
  await call(settings,{action:"delete",id,revision:2},"a",409);
  const result=await call(settings,{action:"delete",id:claude.id,revision:3});
  assert.deepEqual(result.routes,{});
  assert.equal(result.profiles.length,1);
});

test("普通模型用共同内容生成灵感，不伪造联网状态", async () => {
  const result = await generateOnlineInspirations({
    context: { sharedMemories: [], sharedRecords: [], acceptedProposals: [], sharedFootprintAreas: [] },
    generation: { batchMode: "normal" }, locations: [], apiKey:"fixture", baseUrl:"https://api.anthropic.com/v1",
    complete: async () => JSON.stringify({ candidates: [{title:"做一本双人相册", content:"每人选三张照片", reason:"一起回顾", kindHint:"side", tags:["照片"]}] })
  });
  assert.equal(result.provider.engine, "ai");
  assert.match(result.provider.message, /未联网/);
  assert.equal(result.seeds[0].title,"做一本双人相册");
});

test("保留中转站自定义接口前缀，包括无版本号的完整端点", () => {
  assert.equal(normalizeEndpoint("https://example.org/responses"), "https://example.org");
  assert.equal(normalizeEndpoint("https://example.org/ai/v1/messages"), "https://example.org/ai/v1");
});
