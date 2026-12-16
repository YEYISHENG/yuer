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
