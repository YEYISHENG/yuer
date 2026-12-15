import { existsSync, readFileSync } from "node:fs";
import { createServer } from "node:https";
import { resolve } from "node:path";
import { createApp } from "./index.js";

const webRoot = resolve("dist");
if (!existsSync(resolve(webRoot, "index.html"))) throw new Error("请先运行 npm run build。");

const host = process.env.WEIXIN_WEB_HOST || "127.0.0.1";
const port = Number(process.env.API_PORT ?? 8790);
const localHttpPort = process.env.WEIXIN_WEB_LOCAL_HTTP_PORT;
const cert = process.env.WEIXIN_WEB_TLS_CERT;
const key = process.env.WEIXIN_WEB_TLS_KEY;
if (Boolean(cert) !== Boolean(key)) throw new Error("HTTPS 需要同时提供证书和私钥。");

const app = createApp({ webRoot });
const listener = cert && key
  ? createServer({ cert: readFileSync(cert), key: readFileSync(key) }, app)
  : app;

listener.listen(port, host, () => {
  console.log(`网页与 API 已监听 ${cert ? "https" : "http"}://${host}:${port}`);
});

if (localHttpPort) {
  app.listen(Number(localHttpPort), "127.0.0.1", () => {
    console.log(`本机浏览器入口：http://127.0.0.1:${localHttpPort}`);
  });
}
