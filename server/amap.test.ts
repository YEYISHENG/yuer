import assert from "node:assert/strict";
import { test } from "node:test";
import { once } from "node:events";
import { createApp } from "./index.js";
import { InMemoryPartnerSpaceStore } from "./partnerSpace.js";
import type { AmapAccount } from "./amap.js";

test("高德密钥按本人保存，检索同城并处理坐标与同址商户，支持停用和删除", async (t) => {
  const configs = new Map<string, AmapAccount>();
  const server = createApp({
    partnerSpaceStore: new InMemoryPartnerSpaceStore(),
    verifyUser: async (token) => (token === "a" || token === "b" ? token : null),
    amapRepository: {
      async load(actor) {
        return configs.get(actor) ?? null;
      },
      async save(actor, data) {
        if (data.action === "delete") configs.delete(actor);
        if (data.action === "save") configs.set(actor, { key: data.key, enabled: true });
        if (data.action === "toggle") {
          const current = configs.get(actor);
          if (!current) return false;
          current.enabled = data.enabled;
        }
        return true;
      }
    }
  }).listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const endpoint = "http://127.0.0.1:" + address.port + "/api/amap";
  const realFetch = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = realFetch;
    server.close();
  });
  const key = crypto.randomUUID().replaceAll("-", "");
  const requests: URL[] = [];
  const near = { lat: 39.97, lng: 116.32 };
  globalThis.fetch = async (input) => {
    const url = new URL(String(input));
    assert.equal(url.hostname, "restapi.amap.com");
    requests.push(url);
    if (url.searchParams.get("key") !== key) return Response.json({ status: "0", infocode: "10001" });
    if (url.pathname.endsWith("/regeo"))
      return Response.json({
        status: "1",
        regeocode: {
          addressComponent: { province: "北京市", city: [], adcode: "110108" },
          formatted_address: "北京市海淀区知春路"
        }
      });
    const location = url.searchParams.get("location") ?? "116.32,39.97";
    const pois = [
      { id: "other", name: "巴比馒头", cityname: "北京市", location },
      { id: "wrong", name: "友仁居", cityname: "西安市", location },
      {
        id: "right",
        name: "友仁居(知春路店)",
        address: "知春路56号",
        cityname: "北京市",
        adname: "海淀区",
        type: "餐饮服务;中餐厅",
        location
      }
    ];
    return Response.json({ status: "1", pois });
  };
  async function call(data?: object, actor = "a", status = 200) {
    const response = await realFetch(endpoint, {
      method: data ? "POST" : "GET",
      headers: { Authorization: "Bearer " + actor, "Content-Type": "application/json" },
      body: data && JSON.stringify(data)
    });
    const text = await response.text();
    assert.equal(response.status, status);
    assert.ok(!text.includes(key));
    return JSON.parse(text);
  }
  await call(undefined, "x", 401);
  await call({ action: "save", key: "x".repeat(32) }, "a", 400);
  assert.equal(configs.size, 0);
  assert.equal((await call({ action: "save", key })).enabled, true);
  assert.equal((await call(undefined, "b")).configured, false);
  await call({ action: "search", keyword: "友仁居", near }, "b", 409);
  const result = await call({ action: "search", keyword: "友仁居", near });
  assert.equal(result.city, "北京市");
  assert.deepEqual(
    result.places.map((p: { name: string }) => p.name),
    ["友仁居(知春路店)"]
  );
  assert.equal(result.places[0].coordinateSystem, "wgs84");
  assert.ok(Math.abs(result.places[0].lng - near.lng) < 0.00005);
  assert.notEqual(requests.at(-1)?.searchParams.get("location"), "116.320000,39.970000");
  assert.equal(requests.at(-1)?.searchParams.get("radius"), "5000");
  await call({ action: "search", keyword: "友仁居", city: "北京" });
  assert.equal(requests.at(-1)?.searchParams.get("citylimit"), "true");
  await call({ action: "search", keyword: "友仁居" }, "a", 400);
  assert.equal((await call({ action: "reverse", near })).city, "北京市");
  await call({ action: "toggle", enabled: false });
  await call({ action: "search", keyword: "友仁居", near }, "a", 409);
  await call({ action: "delete" });
  await call({ action: "toggle", enabled: true }, "a", 409);
  assert.equal(configs.size, 0);
});

test("附近只有无关店铺时继续扩大半径，命中目标店后停止", async (t) => {
  const { findAmapPlaces } = await import("./amap.js");
  const requests: string[] = [];
  const original = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = original;
  });
  globalThis.fetch = async (input) => {
    const u = new URL(String(input));
    requests.push(u.searchParams.get("radius") ?? "市内");
    const name = requests.length === 1 ? "馒头铺" : "友仁居";
    return Response.json({
      status: "1",
      pois: [{ id: "one", name, cityname: "北京市", location: "116.32,39.97" }]
    });
  };
  const result = await findAmapPlaces("fixture", {
    action: "search",
    near: { lat: 39.97, lng: 116.32 },
    city: "北京",
    keyword: "友仁居"
  });
  assert.equal(result.places[0]?.name, "友仁居");
  assert.deepEqual(requests, ["5000", "20000"]);
});

test("高德逆地理编码为缺少 adname 的周边 POI 补全区县", async (t) => {
  const { findAmapPlaces } = await import("./amap.js");
  const original = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = original;
  });
  globalThis.fetch = async () =>
    Response.json({
      status: "1",
      regeocode: {
        formatted_address: "北京市朝阳区三里屯路19号",
        addressComponent: { province: "北京市", city: [], district: "朝阳区" },
        pois: [
          {
            id: "sanlitun-1",
            name: "三里屯小馆",
            address: "三里屯SOHO3号楼",
            type: "餐饮服务;中餐厅",
            location: "116.4550,39.9350"
          }
        ]
      }
    });

  const result = await findAmapPlaces("fixture", {
    action: "reverse",
    near: { lat: 39.9336, lng: 116.4488 }
  });
  assert.equal(result.city, "北京市");
  assert.equal(result.places[0]?.name, "三里屯小馆");
  assert.equal(result.places[0]?.address, "北京市 朝阳区 三里屯SOHO3号楼");
});
