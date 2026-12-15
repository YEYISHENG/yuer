# PWA 原型说明

当前 PWA 只作为移动端 Web 原型的本地产品化收口，不代表最终发布路线绑定 PWA。

## 已实现

- `public/manifest.webmanifest`：声明应用名称、短名称、主题色、启动路径和图标。
- `public/app-icon.svg`：基础应用图标。
- `public/sw.js`：缓存首页、manifest、图标和已访问过的静态资源。
- `src/main.tsx`：在 HTTPS、`localhost`、`127.0.0.1` 下注册 service worker。
- Playwright 验收：检查原型内 PWA 状态卡、HTML manifest/icon 链接、manifest 关键字段、图标可访问、service worker 核心缓存资源和 `/api/*` 不缓存边界。

## 体验方式

开发环境：

```bash
npm run dev:all
```

访问：

```text
https://127.0.0.1:5173
```

手机真机体验时，需要让手机能访问运行前端的机器，并优先使用 HTTPS 或浏览器允许的本地调试方式。不同系统和浏览器的“添加到桌面”入口名称会不同。

生成真实试用交付包时，脚本会尝试把开发机的局域网 IPv4 地址写入 `data/v2-trial/v2-trial-packet.md`：

```bash
npm run generate:v2-trial-packet
```

手机真机优先尝试交付包里的“手机候选访问地址”。如果手机打不开页面，通常先检查：

- 手机和开发机是否在同一个 Wi-Fi、局域网或可互通 VPN。
- `npm run dev:all` 是否仍在运行。
- 开发机防火墙是否拦截 `5173` 端口。
- 手机上不要打开 `127.0.0.1`，它只代表手机自己。


真机添加到桌面仍需要手工确认。交付包中有“手机与 PWA 手工确认”表，用来记录入口是否出现、桌面图标是否能启动、重开后 V2 会话是否仍可读取。

## 当前边界

- service worker 不缓存 `/api/*`，AI 调用仍然依赖本地 API 在线可用。
- 本地 Demo 数据仍保存在浏览器本地存储中，卸载浏览器数据会丢失，需要使用“导出备份”保存 JSON。
- V2 本设备会话索引也保存在浏览器本地存储中；清空浏览器数据会让当前设备退出 V2 会话，但不会删除本地 API 的 V2 store。
- 导入 V2 备份会替换本地 API 的 V2 store，不会自动合并已有空间；体验前请先导出需要保留的备份。
- 离线缓存仅用于页面资源，云端账号读写需要联网。

生产站点优先请求新页面，离线时回看最近的缓存。更新行为由 [发布回归](../tests/web-update.spec.ts) 验证。

GitHub Pages 站点见[云端发布](dev-setup.md#云端发布)。缓存按站点路径隔离。
