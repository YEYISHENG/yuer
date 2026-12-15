import { test, expect } from "@playwright/test";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";

for (const base of ["/", "/weixin-develop/"]) {
  test(`网页发布后刷新读取新版，离线时回看最近页面 ${base}`, async ({ page }) => {
    const script = await readFile("public/sw.js");
    let version = "第一版";
    const server = createServer((request, response) => {
      response.setHeader("Cache-Control", "no-store");
      if (!request.url?.startsWith(base)) {
        response.writeHead(404).end();
      } else if (request.url === base + "sw.js") {
        response.setHeader("Content-Type", "application/javascript");
        response.end(script);
      } else if (request.url === base) {
        response.setHeader("Content-Type", "text/html; charset=utf-8");
        response.end(`<!doctype html><h1>${version}</h1><script>navigator.serviceWorker.register("./sw.js");</script>`);
      } else {
        response.end("");
      }
    }).listen(0, "127.0.0.1");
    await once(server, "listening");
    try {
      const address = server.address();
      if (!address || typeof address === "string") throw new Error("试用测试站点未启动。");
      await page.goto(`http://127.0.0.1:${address.port}${base}`);
      await expect(page.getByRole("heading")).toHaveText("第一版");
      await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), undefined, { timeout: 3500 });

      version = "第二版";
      await page.reload();
      await expect(page.getByRole("heading")).toHaveText("第二版", { timeout: 2500 });

      await page.context().setOffline(true);
      await page.reload();
      await expect(page.getByRole("heading")).toHaveText("第二版");
    } finally {
      await page.context().setOffline(false);
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
}
