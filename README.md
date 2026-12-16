# 与尔 · V1 Beta

一个适合两人使用的移动端 Web 应用。两位成员可以各自记录、整理记忆、提出出游想法，并在地图上回看共同足迹。

[打开与尔](https://yeyisheng.github.io/yuer/) · [个人 AI 与地图设置](docs/dev-setup.md#个人服务配置) · [云端部署](docs/dev-setup.md#云端发布)

## 本地运行

使用 Node.js 22.12+ 或 24+，并确保终端能运行 `openssl`。首次运行前安装依赖并创建本地配置。

```bash
npm ci
cp .env.example .env
npm run dev:all
```

访问 [本机开发页面](https://localhost:5173/)。在「设置」创建空间，让另一方在自己的浏览器输入邀请码加入。AI 和百度地图配置见[开发环境](docs/dev-setup.md)。

## 开发与试用

- [开发、验证和数据备份](docs/dev-setup.md)
- [双人试用指南](docs/v2-beta-trial-guide.md)
- [今日灵感与足迹产品说明](docs/prd-v3.md)
- [构建、依赖审计与回归检查](.github/workflows/ci.yml)
