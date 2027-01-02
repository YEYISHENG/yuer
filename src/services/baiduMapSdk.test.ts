import assert from "node:assert/strict";
import { it } from "node:test";
import {
  convertPointsToBaidu,
  resolveBaiduPointRegion,
  searchBaiduPlaces,
  searchBaiduPlacesAtPoint,
  type BaiduMapApi
} from "./baiduMapSdk";

it("百度坐标转换会串行执行并复用相同位置缓存", async () => {
  let active = 0;
  let maxActive = 0;
  let calls = 0;

  class FakePoint {
    constructor(
      readonly lng: number,
      readonly lat: number
    ) {}
  }

  class FakeConvertor {
    translate(points: FakePoint[], _from: number, _to: number, callback: (result: { status: number; points: FakePoint[] }) => void) {
      calls += 1;
      active += 1;
      maxActive = Math.max(maxActive, active);
      setTimeout(() => {
        active -= 1;
        callback({
          status: 0,
          points: points.map((point) => new FakePoint(point.lng + 0.01, point.lat + 0.01))
        });
      }, 5);
    }
  }

  const api = { Point: FakePoint, Convertor: FakeConvertor } as unknown as BaiduMapApi;
  const point = { lat: 31.2304, lng: 121.4737, coordinateSystem: "wgs84" as const };
  const [first, second] = await Promise.all([
    convertPointsToBaidu(api, [point]),
    convertPointsToBaidu(api, [point])
  ]);

  assert.equal(maxActive, 1);
  assert.equal(calls, 1);
  assert.deepEqual(first, second);
});

it("百度地点搜索返回带 BD-09 坐标的地点候选", async () => {
  let searchedKeyword = "";

  class FakeLocalSearch {
    private status = 0;

    constructor(_map: unknown, private readonly options: { onSearchComplete: (result: unknown) => void }) {}

    search(keyword: string) {
      searchedKeyword = keyword;
      this.options.onSearchComplete({
        getCurrentNumPois: () => 1,
        getPoi: () => ({
          uid: "poi-1",
          title: "小街咖啡",
          address: "河滨路 18 号",
          city: "杭州",
          point: { lng: 120.17, lat: 30.28 }
        })
      });
    }

    getStatus() {
      return this.status;
    }
  }

  class FakePoint {
    constructor(readonly lng: number, readonly lat: number) {}
  }

  const api = { LocalSearch: FakeLocalSearch, Point: FakePoint } as unknown as BaiduMapApi;
  const map = { getDistance: () => 42 } as never;
  const places = await searchBaiduPlaces(api, map, "  小街咖啡  ", { lat: 30, lng: 120 });

  assert.equal(searchedKeyword, "小街咖啡");
  assert.deepEqual(places, [
    {
      id: "poi-1",
      name: "小街咖啡",
      address: "杭州 河滨路 18 号",
      city: "杭州",
      lat: 30.28,
      lng: 120.17,
      distanceMeters: 42,
      coordinateSystem: "bd09"
    }
  ]);
});

it("地图点选返回附近真实 POI，并按离点击位置的距离排序", async () => {
  let requestedPoint: { lng: number; lat: number } | undefined;

  class FakePoint {
    constructor(readonly lng: number, readonly lat: number) {}
  }

  class FakeGeocoder {
    getLocation(point: FakePoint, callback: (result: unknown) => void, options?: { poiRadius?: number; numPois?: number }) {
      requestedPoint = point;
      assert.deepEqual(options, { poiRadius: 500, numPois: 8 });
      callback({
        surroundingPois: [
          {
            uid: "far",
            title: "远处面包店",
            city: "杭州",
            address: "湖滨路",
            url: "javascript:alert(1)",
            src_type: "cater",
            point: new FakePoint(120.181, 30.27)
          },
          {
            uid: "near",
            title: "附近咖啡店",
            province: "浙江省",
            city: "杭州",
            address: "河滨路 18 号",
            phoneNumber: "0571-12345678",
            url: "https://map.baidu.com/place/near",
            image_url: "https://map.baidu.com/images/near.jpg",
            src_type: "cater",
            point: new FakePoint(120.1801, 30.27)
          }
        ]
      });
    }
  }

  const api = { Point: FakePoint, Geocoder: FakeGeocoder } as unknown as BaiduMapApi;
  const map = { getDistance: (start: FakePoint, end: FakePoint) => Math.abs(end.lng - start.lng) * 100_000 } as never;
  const clickPoint = new FakePoint(120.18, 30.27);
  const places = await searchBaiduPlacesAtPoint(api, map, clickPoint);

  assert.deepEqual(requestedPoint, clickPoint);
  assert.deepEqual(places.map((place) => place.id), ["near", "far"]);
  assert.equal(places[0]?.address, "浙江省 杭州 河滨路 18 号");
  assert.equal(places[0]?.category, "餐饮");
  assert.equal(places[0]?.phoneNumber, "0571-12345678");
  assert.equal(places[0]?.detailUrl, "https://map.baidu.com/place/near");
  assert.equal(places[0]?.representativeImageUrl, "https://map.baidu.com/images/near.jpg");
  assert.equal(places[1]?.detailUrl, undefined);
  assert.equal(places[0]?.coordinateSystem, "bd09");
});

it("百度逆地址解析没有附近 POI 时返回空候选", async () => {
  class FakePoint {
    constructor(readonly lng: number, readonly lat: number) {}
  }

  class FakeGeocoder {
    getLocation(_point: FakePoint, callback: (result: unknown) => void) {
      callback(null);
    }
  }

  const api = { Point: FakePoint, Geocoder: FakeGeocoder } as unknown as BaiduMapApi;
  const places = await searchBaiduPlacesAtPoint(api, {} as never, new FakePoint(120.18, 30.27));
  assert.deepEqual(places, []);
});

it("百度按五公里、二十公里和全市依次检索，过滤跨市候选", async () => {
  const ranges: Array<number | string> = [];
  class FakePoint { constructor(public lng:number, public lat:number) {} }
  class Search {
    constructor(private region: string, private options: {onSearchComplete: (data: unknown) => void}) {}
    getStatus() { return 0; }
    searchNearby(_keyword:string,_point:FakePoint,meters:number) {
      ranges.push(meters);
      this.options.onSearchComplete({getCurrentNumPois:()=>1,getPoi:()=>({title:"邻市店",city:"廊坊市",point:new FakePoint(116.3,39)})});
    }
    search() {
      ranges.push(this.region);
      this.options.onSearchComplete({getCurrentNumPois:()=>1,getPoi:()=>({title:"本市店",city:"北京",point:new FakePoint(116.6,40.2)})});
    }
  }
  const api = {LocalSearch:Search, Point:FakePoint} as unknown as BaiduMapApi;
  const result=await searchBaiduPlaces(api,{getDistance:()=>35000} as never,"店",{lat:39.9,lng:116.3},"北京市");
  assert.deepEqual(ranges,[5000,20000,"北京市"]);
  assert.deepEqual(result.map(p=>p.name),["本市店"]);
});

it("百度直辖市拼接不重复市名，且地图点选与精准逆地理编码补全区县", async () => {
  class FakePoint {
    constructor(readonly lng: number, readonly lat: number) {}
  }

  class FakeGeocoder {
    getLocation(_point: FakePoint, callback: (result: unknown) => void) {
      callback({
        addressComponents: { province: "北京市", city: "北京市", district: "朝阳区" },
        surroundingPois: [
          {
            uid: "bj-1",
            title: "三里屯小馆",
            province: "北京市",
            city: "北京市",
            address: "三里屯SOHO 3号楼",
            point: new FakePoint(116.454, 39.935)
          },
          {
            uid: "bj-2",
            title: "亮马桥咖啡",
            province: "北京市",
            city: "北京市",
            address: "北京市朝阳区亮马桥路1号",
            point: new FakePoint(116.462, 39.946)
          }
        ]
      });
    }
  }

  const api = { Point: FakePoint, Geocoder: FakeGeocoder } as unknown as BaiduMapApi;
  const map = { getDistance: () => 20 } as never;
  const places = await searchBaiduPlacesAtPoint(api, map, new FakePoint(116.454, 39.935));

  assert.equal(places[0]?.address, "北京市 朝阳区 三里屯SOHO 3号楼");
  assert.equal(places[1]?.address, "北京市 朝阳区亮马桥路1号");

  const resolved = await resolveBaiduPointRegion(api, { lat: 39.935, lng: 116.454, coordinateSystem: "bd09" });
  assert.deepEqual(resolved, { city: "北京市", district: "朝阳区" });
});
