import type { Page } from "@playwright/test";

export async function installBaiduFixture(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem("yuer:baidu-browser-ak:local", "fixture");
    const state = {
      center: { lat: 30.27, lng: 120.18 },
      zoom: 13,
      overlays: [] as unknown[],
      keyword: "",
      keywords: [] as string[],
      clickMap: (_point: unknown, _overlay?: unknown) => {},
    };
    class Point {
      constructor(public lng: number, public lat: number) {}
    }
    class FakeMap {
      handlers = new Map<string, Array<(event: { point: Point; overlay?: unknown }) => void>>();
      constructor() {
        (window as unknown as { __footprintMapState: typeof state }).__footprintMapState = state;
        state.clickMap = (point, overlay) => {
          (this.handlers.get("click") ?? []).forEach((handler) => handler({ point: point as Point, overlay }));
        };
      }
      enableScrollWheelZoom() {}
      addControl() {}
      addOverlay(overlay: unknown) { state.overlays.push(overlay); }
      removeOverlay(overlay: unknown) { state.overlays = state.overlays.filter((item) => item !== overlay); }
      clearOverlays() { state.overlays = []; }
      centerAndZoom(point: Point, zoom: number) {
        state.center = { lat: point.lat, lng: point.lng };
        state.zoom = zoom;
        (this.handlers.get("zoomend") ?? []).forEach(handler => handler({ point }));
      }
      panTo(point: Point) { state.center = { lat: point.lat, lng: point.lng }; }
      setViewport(points: Point[]) {
        state.center = {
          lat: points.reduce((sum, point) => sum + point.lat, 0) / points.length,
          lng: points.reduce((sum, point) => sum + point.lng, 0) / points.length
        };
        state.zoom = 16;
      }
      getZoom() { return state.zoom; }
      setZoom(zoom: number) { state.zoom = zoom; }
      getBounds() {
        return {
          getSouthWest: () => new Point(state.center.lng - 0.01, state.center.lat - 0.01),
          getNorthEast: () => new Point(state.center.lng + 0.01, state.center.lat + 0.01)
        };
      }
      getDistance(start: Point, end: Point) { return Math.abs(end.lng - start.lng) * 90000; }
      pointToPixel(point: Point) {
        const scale = 90000 * 2 ** (state.zoom - 16);
        return { x: (point.lng - state.center.lng) * scale + 180, y: (state.center.lat - point.lat) * scale + 140 };
      }
      addEventListener(name: string, handler: (event: { point: Point }) => void) {
        this.handlers.set(name, [...(this.handlers.get(name) ?? []), handler]);
      }
      removeEventListener(name: string, handler: (event: { point: Point }) => void) {
        this.handlers.set(name, (this.handlers.get(name) ?? []).filter((item) => item !== handler));
      }
    }
    class FakeConvertor {
      translate(points: Point[], from: number, to: number, callback: (result: { status: number; points: Point[] }) => void) {
        const offset = from === to ? 0 : from === 1 ? 0.01 : -0.01;
        callback({ status: 0, points: points.map((point) => new Point(point.lng + offset, point.lat + offset)) });
      }
    }
    class FakeLocalSearch {
      constructor(_map: FakeMap, private readonly options: { onSearchComplete: (result: unknown) => void }) {}
      getStatus() { return 0; }
      search(keyword: string) {
        state.keyword = keyword;
        state.keywords.push(keyword);
        window.setTimeout(() => {
          this.options.onSearchComplete({
            getCurrentNumPois: () => 1,
            getPoi: () => ({
              uid: keyword === "旧查询" ? "poi-old-result" : "poi-cafe-1",
              title: keyword === "旧查询" ? "旧结果咖啡" : "小街咖啡",
              city: "杭州",
              address: "河滨路 18 号",
              point: new Point(120.17, 30.28)
            })
          });
        }, keyword === "旧查询" ? 550 : 10);
      }
    }
    class FakeGeocoder {
      getLocation(_point: Point, callback: (result: unknown) => void) {
        callback({
          surroundingPois: [{
            uid: "poi-nearby-1",
            title: "点击附近的小花店",
            city: "杭州",
            address: "河滨路 20 号",
            src_type: "life",
            point: new Point(120.1802, 30.2702)
          }]
        });
      }
    }
    class FakeLabel {
      handlers = new Map<string, Array<(event: { overlay: FakeLabel }) => void>>();
      constructor(public content: string, public point: Point) {}
      setStyle() {}
      addEventListener(name: string, handler: (event: { overlay: FakeLabel }) => void) {
        this.handlers.set(name, [...(this.handlers.get(name) ?? []), handler]);
      }
      click() { (this.handlers.get("click") ?? []).forEach((handler) => handler({ overlay: this })); }
    }
    class FakeGeolocationControl {
      handlers = new Map<string, Array<(event: { point: Point }) => void>>();
      constructor(_options?: unknown) {}
      addEventListener(name: string, handler: (event: { point: Point }) => void) {
        this.handlers.set(name, [...(this.handlers.get(name) ?? []), handler]);
      }
      removeEventListener(name: string, handler: (event: { point: Point }) => void) {
        this.handlers.set(name, (this.handlers.get(name) ?? []).filter((item) => item !== handler));
      }
      getContainer() { return null; }
      location() {
        (this.handlers.get("locationSuccess") ?? []).forEach((handler) => handler({ point: new Point(120.19, 30.29) }));
      }
    }
    const api = {
      Map: FakeMap,
      Point,
      LocalSearch: FakeLocalSearch,
      Geocoder: FakeGeocoder,
      Label: FakeLabel,
      GeolocationControl: FakeGeolocationControl,
      Convertor: FakeConvertor,
      Marker: class { constructor(public point: Point, public options?: unknown) {} },
      Circle: class { constructor(public point: Point, public radius: number) {} },
      NavigationControl: class {},
      Bounds: class {},
      Size: class {},
      BMAP_STATUS_SUCCESS: 0,
      ANCHOR_TOP_LEFT: 0,
      ANCHOR_BOTTOM_LEFT: 1,
      ANCHOR_BOTTOM_RIGHT: 2
    };
    Object.defineProperty(window, "BMap", { configurable: true, value: api });
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        watchPosition(success: PositionCallback) {
          success({
            coords: { latitude: 30.27, longitude: 120.18, accuracy: 12 },
            timestamp: Date.now()
          } as GeolocationPosition);
          return 1;
        },
        clearWatch() {}
      }
    });
  });
}

export async function baiduMarkers(page: Page, click?: { symbol: string; via: "map" | "label" }) {
  return page.evaluate(click => {
    type Label = { content?: string; point: unknown; click: () => void };
    const state = (window as unknown as {
      __footprintMapState?: { overlays: Label[]; clickMap: (point: unknown, overlay: Label) => void }
    }).__footprintMapState;
    if (!state) return [];
    const labels = state.overlays.flatMap(overlay => {
      if (!overlay.content) return [];
      const element = document.createElement("div");
      element.innerHTML = overlay.content;
      return [{ overlay, text: element.textContent ?? "" }];
    });
    if (click) {
      const match = labels.find(label => label.text === click.symbol);
      if (!match) throw new Error("找不到标记 " + click.symbol);
      if (click.via === "map") state.clickMap(match.overlay.point, match.overlay);
      else match.overlay.click();
    }
    return labels.map(label => label.text);
  }, click);
}
