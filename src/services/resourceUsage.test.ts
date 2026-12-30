import { test } from "node:test";
import assert from "node:assert/strict";
import { MediaCache } from "./mediaCache";
import { pollDelay, shouldPublish } from "./syncPolicy";

test("同一会话合并下载、按容量淘汰，移除授权及切换账号后不复用", async () => {
  let calls = 0;
  const download = async (url: string) => new Blob([url + ++calls]);
  const cache = new MediaCache(download, 5);
  const [a, b] = await Promise.all([cache.get("a"), cache.get("a")]);
  assert.equal(a, b);
  assert.equal(await cache.get("a"), a);
  await cache.get("bc");
  await cache.get("d");
  assert.notEqual(await cache.get("a"), a);
  cache.retain(new Set());
  const fresh = await cache.get("a");
  assert.equal(calls, 5);
  assert.notEqual(await new MediaCache(download).get("a"), fresh);
});
test("失败下载不入缓存", async () => {
  let calls = 0;
  const cache = new MediaCache(async () => {
    if (++calls === 1) throw Error("无权读取");
    return new Blob(["ok"]);
  });
  await assert.rejects(cache.get("a"));
  assert.equal(await (await cache.get("a")).text(), "ok");
});
test("无变更时渐进降频，实时订阅断开后恢复轮询，有人在共享时及时刷新", () => {
  assert.equal(pollDelay("records", false, 0), 15000);
  assert.equal(pollDelay("records", false, 4), 60000);
  assert.equal(pollDelay("records", true, 1), 300000);
  assert.equal(pollDelay("presence", false, 3), 30000);
  assert.equal(pollDelay("active", false, 3), 5000);
  assert.ok(pollDelay("active", true, 3) < 60000);
});
test("位置静止时合并更新，移动后可更新，续期早于服务端过期", () => {
  const here = { lat: 30, lng: 120 };
  assert.equal(shouldPublish(here, here, 15000), false);
  assert.equal(shouldPublish(here, here, 30000), true);
  assert.equal(shouldPublish(here, { ...here, lat: 30.001 }, 500), false);
  assert.equal(shouldPublish(here, { ...here, lat: 30.001 }, 3000), true);
});

test("可见性撤销时正在下载的内容也不能回填缓存", async () => {
  let finish!: (blob: Blob) => void;
  let calls = 0;
  const cache = new MediaCache(async () => {
    if (++calls === 1)
      return new Promise<Blob>((resolve) => {
        finish = resolve;
      });
    return new Blob(["新"]);
  });
  const pending = cache.get("a?preview=1");
  cache.retain(new Set());
  finish(new Blob(["旧"]));
  await Promise.allSettled([pending]);
  assert.equal(await (await cache.get("a?preview=1")).text(), "新");
});

test("短时间切回前台不重复请求灵感，跨日和时钟回拨仍检查", async () => {
  const { shouldCheckInspirations } = await import("./syncPolicy");
  const before = new Date(2026, 11, 29, 23, 59).getTime();
  assert.equal(shouldCheckInspirations(before, before + 10000), false);
  assert.equal(shouldCheckInspirations(before, before + 60000), true);
  assert.equal(shouldCheckInspirations(before, before - 1), true);
  assert.equal(shouldCheckInspirations(0, before), true);
});
