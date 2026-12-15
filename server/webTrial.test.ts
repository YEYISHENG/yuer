import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { createServer } from "node:net";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { test } from "node:test";
import { createApp } from "./index.js";

test("独立试用实例在同一地址提供网页与 API", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "weixin-trial-web-"));
  await writeFile(join(root, "index.html"), "<h1>独立试用</h1>");
  await writeFile(join(root, "sw.js"), "// trial worker");

  const server = createApp({ webRoot: root }).listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await rm(root, { recursive: true });
  });
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const base = `http://127.0.0.1:${address.port}`;
  const page = await fetch(base);
  assert.equal(page.status, 200);
  assert.match(await page.text(), /独立试用/);
  assert.match(page.headers.get("cache-control") ?? "", /no-cache/);

  const script = await fetch(`${base}/sw.js`);
  assert.equal(script.status, 200);
  assert.match(script.headers.get("cache-control") ?? "", /no-cache/);
  const health = await fetch(`${base}/api/health`);
  const status = await health.json();
  assert.ok(status && typeof status === "object" && "ok" in status && status.ok === true);
  const missing = await fetch(`${base}/api/missing`);
  assert.equal(missing.status, 404);
  assert.deepEqual(await missing.json(), { code: "API_NOT_FOUND", message: "接口不存在。" });
});

test("试用服务的本机入口与手机入口共用登录与空间数据", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "weixin-trial-listeners-"));
  t.after(() => rm(root, { recursive: true }));
  await mkdir(join(root, "dist"));
  await writeFile(join(root, "dist", "index.html"), "<h1>双端试用</h1>");

  const probe = createServer().listen(0, "127.0.0.1");
  await once(probe, "listening");
  const address = probe.address();
  assert.ok(address && typeof address === "object");
  const port = address.port;
  await new Promise<void>((done) => probe.close(() => done()));
  const processHandle = spawn(process.execPath, [
    resolve("node_modules/tsx/dist/cli.mjs"), resolve("server/webTrial.ts")
  ], {
    cwd: root,
    stdio: "ignore",
    env: {
      ...process.env,
      API_PORT: String(port),
      WEIXIN_WEB_HOST: "127.0.0.2",
      WEIXIN_WEB_TLS_CERT: "",
      WEIXIN_WEB_TLS_KEY: "",
      WEIXIN_WEB_LOCAL_HTTP_PORT: String(port),
      V2_STORE_FILE: join(root, "space.json"),
      V2_MEDIA_UPLOAD_DIR: join(root, "media"),
      AI_API_KEY: ""
    }
  });
  t.after(async () => {
    if (processHandle.exitCode !== null || processHandle.signalCode !== null) return;
    const exited = once(processHandle, "exit");
    processHandle.kill();
    await exited;
  });

  const phone = `http://127.0.0.2:${port}`;
  const desktop = `http://127.0.0.1:${port}`;
  for (let attempt = 0; attempt < 40; attempt += 1) {
    if (await fetch(phone + "/api/health").then((response) => response.ok).catch(() => false)) break;
    await delay(100);
  }
  const home = await fetch(desktop);
  assert.match(await home.text(), /双端试用/);
  const account = await fetch(phone + "/api/v2/accounts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ displayName: "双入口验收" })
  });
  assert.equal(account.status, 201);
  const { session } = await account.json() as { session: { token: string } };
  const signedIn = await fetch(desktop + "/api/v2/session", {
    headers: { Authorization: `Bearer ${session.token}` }
  });
  assert.equal(signedIn.status, 200);
});
