import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildFootprintMapFitPadding,
  buildFootprintMapParticipants,
  createFootprintMapCenterFromPosition,
  footprintMapMaxComfortZoom,
  footprintMapMaxScaleDenominator,
  footprintLocationRequestOptions,
  requestForegroundFootprintLocation,
  requestForegroundFootprintPosition,
  resolveFootprintMapMaxComfortZoom,
  resolveFootprintMapCenter,
  type FootprintGeolocation
} from "./footprintMapProvider";
import { resolveFootprintMapProvider } from "./baiduMapSdk";
import {
  buildDemoFootprintCatMotion,
  calculateFootprintDistanceMeters,
  footprintStationaryThresholdMeters,
  resolveFootprintCatMotion
} from "./footprintMovement";

describe("footprintMapProvider", () => {
  it("定位不可用时不进入实时模式", async () => {
    const mode = await requestForegroundFootprintLocation(null);

    assert.equal(mode, "permissionUnavailable");
  });

  it("配置坐标会解析为 OpenStreetMap 可用中心点", () => {
    const center = resolveFootprintMapCenter({ lat: "31.2304", lng: "121.4737", zoom: "13" });

    assert.equal(center.source, "configured");
    assert.equal(center.lat, 31.2304);
    assert.equal(center.lng, 121.4737);
    assert.equal(center.zoom, 13);
    assert.equal(center.coordinateSystem, "wgs84");
  });

  it("坐标缺失时使用明确的示意中心", () => {
    const center = resolveFootprintMapCenter({ lat: "", lng: "" });

    assert.equal(center.source, "demo");
  });

  it("两人位置围绕地图中心生成并保持可用于自动缩放", () => {
    const center = resolveFootprintMapCenter({ lat: "31.2304", lng: "121.4737", zoom: "13" });
    const participants = buildFootprintMapParticipants(center);

    assert.equal(participants.length, 2);
    assert.equal(participants[0].id, "self");
    assert.equal(participants[1].id, "partner");
    assert.ok(participants[0].lng < center.lng);
    assert.ok(participants[1].lng > center.lng);
  });

  it("前台定位在 OpenStreetMap 底图上使用浏览器原始坐标", () => {
    const center = createFootprintMapCenterFromPosition({
      coords: { latitude: 40.05245, longitude: 116.29907, accuracy: 18 }
    } as GeolocationPosition);
    const participants = buildFootprintMapParticipants(center);

    assert.equal(participants[0].id, "self");
    assert.equal(participants[0].lat, center.lat);
    assert.equal(participants[0].lng, center.lng);
    assert.equal(center.lat, 40.05245);
    assert.equal(center.lng, 116.29907);
    assert.equal(center.coordinateSystem, "wgs84");
    assert.ok(participants[1].lng > center.lng);
  });

  it("手动校准位置用于移动我的地图头像并保留地图坐标系", () => {
    const center = resolveFootprintMapCenter({
      lat: "40.055",
      lng: "116.305",
      zoom: "17",
      source: "manualCalibration",
      coordinateSystem: "bd09"
    });
    const participants = buildFootprintMapParticipants(center);

    assert.equal(center.source, "manualCalibration");
    assert.equal(center.coordinateSystem, "bd09");
    assert.equal(participants[0].lat, 40.055);
    assert.equal(participants[0].lng, 116.305);
  });

  it("服务端提供 TA 的最新位置时不再生成演示偏移", () => {
    const center = resolveFootprintMapCenter({ lat: "31.2304", lng: "121.4737", zoom: "13" });
    const participants = buildFootprintMapParticipants(center, {
      lat: 31.241,
      lng: 121.481,
      coordinateSystem: "wgs84"
    });

    assert.equal(participants[1].lat, 31.241);
    assert.equal(participants[1].lng, 121.481);
    assert.equal(participants[1].coordinateSystem, "wgs84");
  });

  it("实时模式没有 TA 位置时不生成虚构的第二个位置", () => {
    const center = resolveFootprintMapCenter({
      lat: "31.2304",
      lng: "121.4737",
      zoom: "15",
      source: "foreground"
    });

    const participants = buildFootprintMapParticipants(center, undefined, { includeDemoPartner: false });

    assert.deepEqual(participants.map((participant) => participant.id), ["self"]);
  });

  it("只有配置百度 provider 且存在 AK 时才切换到百度地图", () => {
    assert.equal(resolveFootprintMapProvider({ provider: "baidu", apiKey: "demo-ak" }), "baidu");
    assert.equal(resolveFootprintMapProvider({ provider: "baidu", apiKey: "" }), "openstreetmap");
    assert.equal(resolveFootprintMapProvider({ provider: "openstreetmap", apiKey: "demo-ak" }), "openstreetmap");
  });

  it("自动缩放边距按 80% 地图填充计算并限制最大舒适缩放", () => {
    const padding = buildFootprintMapFitPadding({ width: 400, height: 300 });

    assert.deepEqual(padding, { x: 40, y: 30 });
    assert.equal(footprintMapMaxScaleDenominator, 100);
    assert.equal(footprintMapMaxComfortZoom, resolveFootprintMapMaxComfortZoom(30.27));
    assert.equal(resolveFootprintMapMaxComfortZoom(31.2304), 19);
  });

  it("前台定位成功后进入实时模式并使用克制的定位选项", async () => {
    let receivedOptions: PositionOptions | undefined;
    const geolocation: FootprintGeolocation = {
      getCurrentPosition(success, _error, options) {
        receivedOptions = options;
        success({ coords: { latitude: 31.2304, longitude: 121.4737, accuracy: 18 } } as GeolocationPosition);
      }
    };

    const mode = await requestForegroundFootprintLocation(geolocation);

    assert.equal(mode, "realtime");
    assert.deepEqual(receivedOptions, footprintLocationRequestOptions);
  });

  it("前台定位成功后返回浏览器定位中心点", async () => {
    const geolocation: FootprintGeolocation = {
      getCurrentPosition(success) {
        success({ coords: { latitude: 31.2304, longitude: 121.4737, accuracy: 18 } } as GeolocationPosition);
      }
    };

    const result = await requestForegroundFootprintPosition(geolocation);

    assert.equal(result.mode, "realtime");
    assert.equal(result.center?.source, "foreground");
    assert.equal(result.center?.lat, 31.2304);
    assert.equal(result.center?.lng, 121.4737);
    assert.equal(result.center?.coordinateSystem, "wgs84");
    assert.equal(result.center?.accuracyMeters, 18);
    assert.equal(result.center?.zoom, 15);
  });

  it("前台定位失败后保持权限不可用状态", async () => {
    const geolocation: FootprintGeolocation = {
      getCurrentPosition(_success, error) {
        error?.({ code: 1, message: "denied", PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 });
      }
    };

    const mode = await requestForegroundFootprintLocation(geolocation);

    assert.equal(mode, "permissionUnavailable");
  });
});

describe("footprintMovement", () => {
  it("100m 内位置变化视为静止，让小猫咪保持打瞌睡", () => {
    const state = resolveFootprintCatMotion({
      previous: { lat: 30.25, lng: 120.16 },
      current: { lat: 30.2503, lng: 120.1603 }
    });

    assert.equal(state.motion, "sleeping");
    assert.equal(state.distanceMeters < footprintStationaryThresholdMeters, true);
  });

  it("超过 100m 的位置变化视为移动", () => {
    const state = resolveFootprintCatMotion({
      previous: { lat: 30.25, lng: 120.16 },
      current: { lat: 30.252, lng: 120.162 }
    });

    assert.equal(state.motion, "moving");
    assert.equal(state.distanceMeters > footprintStationaryThresholdMeters, true);
  });

  it("演示地图只在模拟或实时模式下让小猫咪移动", () => {
    assert.deepEqual(buildDemoFootprintCatMotion("manual"), { self: "sleeping", partner: "sleeping" });
    assert.deepEqual(buildDemoFootprintCatMotion("paused"), { self: "sleeping", partner: "sleeping" });
    assert.deepEqual(buildDemoFootprintCatMotion("simulated"), { self: "moving", partner: "moving" });
    assert.deepEqual(buildDemoFootprintCatMotion("realtime"), { self: "moving", partner: "moving" });
  });

  it("距离计算返回米级结果", () => {
    const distance = calculateFootprintDistanceMeters({ lat: 30.25, lng: 120.16 }, { lat: 30.2503, lng: 120.1603 });

    assert.equal(Math.round(distance) > 0, true);
    assert.equal(Math.round(distance) < 100, true);
  });
});
