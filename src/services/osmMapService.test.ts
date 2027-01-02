import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { lookupOsmPlaceAtPoint, searchOsmPlaces } from "./osmMapService.js";

describe("osmMapService", () => {
  it("搜索结果归一化为 WGS-84 地点并映射中文分类", async () => {
    const mockFetch: typeof fetch = async () =>
      new Response(JSON.stringify([
        {
          place_id: 101,
          osm_type: "node",
          osm_id: 8899,
          lat: "31.2304",
          lon: "121.4737",
          name: "河边咖啡馆",
          category: "amenity",
          type: "cafe",
          address: { city: "上海市", suburb: "黄浦区", road: "中山东一路" }
        }
      ]), { status: 200 });

    const places = await searchOsmPlaces("河边咖啡", { lat: 31.23, lng: 121.47 }, mockFetch);
    assert.equal(places.length, 1);
    assert.equal(places[0].id, "osm:node:8899");
    assert.equal(places[0].name, "河边咖啡馆");
    assert.equal(places[0].category, "咖啡");
    assert.equal(places[0].city, "上海市");
    assert.equal(places[0].coordinateSystem, "wgs84");
    assert.match(places[0].address, /中山东一路/);
  });

  it("点击地图逆地理编码失败时降级为可编辑的自定义地点", async () => {
    const mockFetch: typeof fetch = async () => {
      throw new Error("network down");
    };

    const place = await lookupOsmPlaceAtPoint(31.230416, 121.473701, mockFetch);
    assert.equal(place.coordinateSystem, "wgs84");
    assert.equal(place.custom, true);
    assert.equal(place.name, "地图标记点");
    assert.equal(place.id, "pin:wgs84:31.230416:121.473701");
  });
});

it("同城搜索排除外地同名店，按实际距离排列，保留市内较远结果", async () => {
  const places = await searchOsmPlaces("友仁居", {lat:39.95,lng:116.3,city:"北京市"}, async (url) => {
    const params = new URL(String(url)).searchParams;
    assert.equal(params.get("bounded"), "1");
    return Response.json([["重庆市",29],["西安市",34],["北京市",40.3],["北京",40.03],["北京市",39.96]].map(([city,lat],i) =>
      ({place_id:i+1,name:"友仁居"+i,lat,lon:"116.3",address:{city}})));
  });
  assert.deepEqual(places.map(p=>p.name), ["友仁居4","友仁居3","友仁居2"]);
  assert.ok(places[0].distanceMeters! < 1500);
});

it("仅有定位没有城市时不放宽到全国", async () => {
  const places = await searchOsmPlaces("餐厅",{lat:39.95,lng:116.3},async url => {
    assert.equal(new URL(String(url)).searchParams.get("bounded"),"1");
    return Response.json([{place_id:1,name:"远方餐馆",lat:30,lon:120}]);
  });
  assert.deepEqual(places,[]);
});

it("直辖市按行政区代码归属，海淀区不会被误判为外地", async () => {
  const results = await searchOsmPlaces("北京大学", { city:"北京市" }, async () => Response.json([
    {name:"北京大学",lat:"39.99",lon:"116.3",address:{city:"海淀区","ISO3166-2-lvl4":"CN-BJ"}}
  ]));
  assert.equal(results[0]?.city, "北京市");
  assert.match(results[0]?.address, /海淀区/);
});
it("同城无关企业和外地同名地点不冒充目标餐厅", async () => {
  const results = await searchOsmPlaces("友仁居", {city:"北京"}, async () => Response.json([
    {name:"家具有限责任公司",lat:39.95,lon:116.3,address:{city:"北京市"}},
    {name:"友仁居",lat:34,lon:108,address:{city:"西安市"}}
  ]));
  assert.deepEqual(results, []);
});
it("附近没找到再扩大范围，始终排除跨市同名店", async () => {
  const calls:string[]=[];
  const results=await searchOsmPlaces("小街咖啡",{lat:39.95,lng:116.3,city:"北京市"}, async url=>{
    calls.push(String(url));
    return Response.json(calls.length === 3 ? [
      {name:"小街咖啡",lat:40.24,lon:116.4,address:{city:"北京"}},
      {name:"小街咖啡",lat:34,lon:108,address:{city:"西安"}}
    ]:[]);
  });
  assert.equal(calls.length,3);
  assert.equal(results.length,1);
  assert.equal(results[0].city,"北京");
});

it("OSM 直辖市提取 city_district 且过滤北京城区占位词", async () => {
  const place = await lookupOsmPlaceAtPoint(39.935, 116.454, async () =>
    Response.json({
      place_id: 202,
      lat: "39.935",
      lon: "116.454",
      name: "三里屯小馆",
      address: {
        "ISO3166-2-lvl4": "CN-BJ",
        city: "北京城区",
        city_district: "朝阳区",
        road: "三里屯路"
      }
    })
  );
  assert.equal(place.city, "北京市");
  assert.equal(place.address, "北京市 朝阳区 三里屯路");
});
