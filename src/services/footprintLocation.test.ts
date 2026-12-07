import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  createFootprintLocationSession,
  type FootprintLocationAdapter,
  type FootprintLocationError,
  type FootprintLocationSnapshot
} from "./footprintLocation";

describe("footprintLocation", () => {
  it("开始监听后把浏览器位置转换成稳定快照", () => {
    let successCallback: ((position: GeolocationPosition) => void) | undefined;
    let receivedOptions: PositionOptions | undefined;
    const adapter: FootprintLocationAdapter = {
      watchPosition(success, _error, options) {
        successCallback = success;
        receivedOptions = options;
        return 7;
      },
      clearWatch() {}
    };
    const snapshots: FootprintLocationSnapshot[] = [];
    const errors: FootprintLocationError[] = [];

    const session = createFootprintLocationSession(adapter, snapshots.push.bind(snapshots), errors.push.bind(errors));
    successCallback?.({
      coords: { latitude: 31.2304, longitude: 121.4737, accuracy: 18 },
      timestamp: 1_717_171_717_000
    } as GeolocationPosition);

    assert.deepEqual(receivedOptions, {
      enableHighAccuracy: true,
      maximumAge: 0,
      timeout: 10000
    });
    assert.deepEqual(snapshots[0], {
      lat: 31.2304,
      lng: 121.4737,
      accuracyMeters: 18,
      timestamp: 1_717_171_717_000,
      coordinateSystem: "wgs84"
    });
    assert.deepEqual(errors, []);
    session.stop();
  });

  it("停止会话后只清理一次监听", () => {
    let clearCount = 0;
    const adapter: FootprintLocationAdapter = {
      watchPosition: () => 11,
      clearWatch: (watchId) => {
        assert.equal(watchId, 11);
        clearCount += 1;
      }
    };

    const session = createFootprintLocationSession(adapter, () => {}, () => {});
    session.stop();
    session.stop();

    assert.equal(clearCount, 1);
  });

  it("定位错误会传给调用方并保持可停止", () => {
    let errorCallback: ((error: GeolocationPositionError) => void) | null | undefined;
    const adapter: FootprintLocationAdapter = {
      watchPosition: (_success, error) => {
        errorCallback = error;
        return 13;
      },
      clearWatch() {}
    };
    const errors: FootprintLocationError[] = [];

    const session = createFootprintLocationSession(adapter, () => {}, errors.push.bind(errors));
    errorCallback?.({ code: 1, message: "denied", PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 });
    session.stop();

    assert.deepEqual(errors, [{ code: 1, message: "denied" }]);
  });
});
