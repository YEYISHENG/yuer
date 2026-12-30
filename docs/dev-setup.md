# 开发环境

## 已选技术栈

界面结构与主题入口见 [与尔视觉规范](../DESIGN.md)。

功能域与统一空间事务的组织方式见 [ADR-0043](adr/0043-feature-domain-modules.md)。

**前端**:
Vite + React + TypeScript，用于移动端 Web/PWA 原型。

**本地 API 服务**:
Express + TypeScript，用于承载真实大模型调用，避免把 API key 暴露到浏览器前端。

**数据存储**:
本机体验使用浏览器存储，双人空间由应用 API 管理。生产站点见[云端发布](#云端发布)。

## 本机要求

Node.js 版本见[项目首页](../README.md)。

## 复用工作目录

从主工作目录执行 `git worktree list`，选择空闲目录。下列示例中的目录和分支名按任务替换。

```bash
git fetch github main
git -C ../yuer-planner status --short --branch
```

确认目录中没有待保存的修改、未归档的提交或正在进行的任务后，再从最新主线创建短分支。

```bash
git -C ../yuer-planner switch --no-track -c feat/plan-review github/main
```

各目录共享分支和提交，依赖、环境配置与本地数据各自独立。切换后按[安装依赖](#安装依赖)检查环境。提交与合并要求见[协作指南](../AGENTS.md)。

PR 合并后，在主工作目录执行 `git fetch github main` 和 `git merge --ff-only github/main`。核对任务已合入且工作目录干净后，在任务目录执行 `git switch --detach github/main`，保留目录和原分支。分离状态只用于停放或查看，新任务先建分支再编辑。

## 安装依赖

```bash
npm ci
```

## 个人服务配置

决策见 [ADR-0042](./adr/0042-personal-service-credentials.md)。云端账号在「设置 → AI 服务」管理配置。开通前按[云端发布](#云端发布)应用迁移，项目需启用 Supabase Vault。密钥由云函数按已验证的账号存取，个人导出和双人空间快照均不包含配置。更换地址或协议时需重新输入密钥。

- [服务商预设、协议及用途](../shared/aiSettings.ts) · [连接测试及密钥管理](../server/aiSettings.ts) · [模型调用](../server/modelClient.ts)
- [足迹成员信息](../shared/partnerSpaceContracts.ts) · [地图浏览器 AK](../src/components/MapService.tsx) · [灵感与搜索来源](../server/todayInspirationProvider.ts)

「设置 → 地图服务 → 高德地点搜索」使用高德 Web 服务 Key。凭据隔离与服务选择见 [ADR-0042](./adr/0042-personal-service-credentials.md)。

自定义中转站请填写服务商提供的公网 HTTPS 接口前缀，保留版本路径。模型列表不可用时可手填模型 ID。浏览器端百度 AK 需限制来源域名，不能作为服务端密钥使用。

## 本地开发的默认模型

复制 `.env.example` 为 `.env`，填入真实 API 配置：

```bash
cp .env.example .env
```

`.env` 示例：

```bash
AI_API_KEY=你的真实密钥
AI_BASE_URL=https://api.openai.com/v1
AI_MODEL=gpt-4.1-mini
API_PORT=8787
V2_STORE_FILE=data/v2-store.json
V2_MEDIA_UPLOAD_DIR=data/v2-media
V2_MEDIA_UPLOAD_MAX_BYTES=2097152
```

`AI_BASE_URL` 使用 OpenAI-compatible chat completions 接口即可。

## 使用 DeepSeek

DeepSeek 支持 OpenAI-compatible Chat Completions API，因此可以直接改 `.env`：

```bash
AI_API_KEY=你的 DeepSeek API Key
AI_BASE_URL=https://api.deepseek.com
AI_MODEL=deepseek-flash
API_PORT=8787
```

如果希望能力更强，可以改用：

```bash
AI_MODEL=deepseek-v4-pro
```

## 今日灵感

启用 DeepSeek 后，在「想法」页找周末灵感。浏览器位置授权使用百度地图浏览器 AK。可选的 `BAIDU_MAP_SERVER_KEY` 用于百度地图 Web 服务端地理编码和地铁优先路线估算。两种 AK 的配置入口见 [环境变量示例](../.env.example)。

- [联网搜索、候选来源与回退](../server/todayInspirationProvider.ts)
- [计划拆解、时区交集及 Open-Meteo 城市预报](../server/planner.ts) · [日程契约](../shared/planner.ts) · [前台自动检查](../src/services/useDailyInspirations.ts) · [日程与拆解用例](../server/planner.test.ts)
- [双人位置缓存与生成入口](../server/todayInspirationHttp.ts)
- [地铁优先路线估算](../server/inspirationMap.ts)

## AI 整理行为

“帮我整理”会请求本地 API：

```text
POST /api/organize-memory
```

服务端会：

- 校验草稿长度，最多 4000 字符
- 使用真实大模型生成 1-4 条候选记忆
- 要求模型只输出 JSON
- 自动处理模型返回的 Markdown 代码块或多余文本
- 如果第一次输出无法解析，会自动低温重试一次
- 如果模型漏掉标签，会补一个默认标签“记忆”
- 如果模型超时、API key 缺失、请求太密集或输出无效，会返回前端可读错误
- 供应商原始错误只打印到本地 API 控制台，前端不直接展示整段原始响应

整理建议箱里的“问 AI 整理一下”会请求本地 API：

```text
POST /api/ask-ai
```

服务端会：

- 校验问题长度，最多 800 字符
- 只接收前端传入的当前用户可见上下文
- 要求模型只回答整理型问题
- 遇到关系判断型问题时改写为记录回看，不判断谁对谁错
- 默认只返回回答；如果模型认为有可沉淀内容，才返回可选 `suggestion`
- `suggestion` 不会自动保存，用户点击“转为整理建议”后才进入个人建议箱
- 前端只展示当前回答和引用范围数量摘要，不保存本地问答历史

前端也会读取本地 API 健康状态：

```text
GET /api/health
```

云端按当前账号返回周回顾的模型状态与上传限制。本地调试字段和身份校验见[健康接口](../server/index.ts)。

## V2 伴侣空间接口

V2 Beta 入口当前使用本地 API 的真实双人空间接口：

```text
POST /api/v2/accounts
GET /api/v2/session
POST /api/v2/spaces
GET /api/v2/spaces/:spaceId
POST /api/v2/invitations
POST /api/v2/invitations/accept
```

V2 核心内容后端切片已经提供：

```text
GET /api/v2/spaces/:spaceId/content
POST /api/v2/spaces/:spaceId/media-assets
POST /api/v2/spaces/:spaceId/drafts
POST /api/v2/spaces/:spaceId/memories
POST /api/v2/spaces/:spaceId/records
POST /api/v2/spaces/:spaceId/suggestions
PATCH /api/v2/spaces/:spaceId/suggestions/:suggestionId
POST /api/v2/spaces/:spaceId/suggestions/:suggestionId/ignore
POST /api/v2/spaces/:spaceId/suggestions/:suggestionId/save
POST /api/v2/spaces/:spaceId/proposals
POST /api/v2/spaces/:spaceId/proposals/:proposalId/status
GET /api/v2/spaces/:spaceId/summary
POST /api/v2/spaces/:spaceId/organization-jobs/weekly
```

创建空间、生成邀请和读取空间内容均使用账号会话。会话入口见 [API 路由](../server/index.ts)，成员可见性由 [空间存储](../server/partnerSpace.ts) 判定。

个人与本机资料的操作入口见[设置页的备份与恢复](../src/features/settings/BackupSettings.tsx)。格式与迁移见[备份实现](../src/services/spaceBackup.ts)，合并范围与校验见[个人导入](../server/memberImport.ts)。双人空间迁移与整库恢复见[整库备份与恢复](#整库备份与恢复)。

V2 每周整理任务通过 `POST /api/v2/spaces/:spaceId/organization-jobs/weekly` 手动触发，用来模拟后续真实周期性整理。当前实现会为当前成员生成个人整理建议，默认只读取双方共享记录和共享卡片，最多生成 3 条 `weekly` 来源建议，并按标题与内容做简单去重；不会读取私密草稿、TA 的个人整理建议箱或 TA 的私密内容。整理结果只进入当前成员的个人建议箱，用户保存为共享卡片前不会对 TA 可见。

用户主动点“再看看”时，前端会传 `batchMode: "more"`，当次整理最多生成 5 条建议；默认运行仍使用 `batchMode: "normal"`，最多 3 条。两种模式都会继续去重，不会形成待办队列。

前端默认会传 `useAi: true`，服务端优先使用真实大模型生成整理建议；如果当前用途未配置模型、模型请求失败、超时或输出无法解析，任务不会中断用户流程，而是记录为 `ruleFallback` 并用本地规则生成少量建议。前端只在每周整理卡片里轻量显示“本地规则回退”，不做红点、弹窗或催办。

如果用户明确勾选本次授权的私密卡片，请求体可以传：

```json
{
  "authorizedPrivateMemoryIds": ["memory-id"],
  "useAi": true
}
```

服务端只接受当前成员自己的私密卡片，并把任务输入范围记录为 `sharedWithPrivateAuthorization`；不能授权 TA 的私密卡片，也不会保存长期私密扫描开关。

V2 媒体资产当前支持 URL 素材和本地 Beta 文件上传素材：

- `POST /api/v2/spaces/:spaceId/media-assets` 创建当前成员自己的私密素材，类型支持 `image`、`video`、`audio`、`link`
- `POST /api/v2/spaces/:spaceId/media-assets/upload` 上传当前成员自己的私密文件素材，类型支持 `image`、`video`、`audio`
- `GET /api/v2/spaces/:spaceId/media-assets/:mediaAssetId/file` 读取本地上传文件，服务端会按当前成员身份校验可见性
- `DELETE /api/v2/spaces/:spaceId/media-assets/:mediaAssetId` 删除 owner 自己尚未附加到草稿或卡片的私密素材
- 创建草稿或记忆卡片时可以传入 `mediaAssetIds`
- 私密素材按所属卡片或素材创建者校验可见性，只有自己的未附加素材可用于新关联
- 草稿发布为共享记录后，草稿素材跟随记录变为共享
- 私密卡片跟随记录共享后，卡片素材也变为共享
- 本地上传文件默认写入 `data/v2-media/`，单个文件默认限制 2MB，可通过 `V2_MEDIA_UPLOAD_MAX_BYTES` 调整；前端会按 API 返回的当前限制显示上传提示。该能力用于本地 Beta 体验，不是正式对象存储方案
- 当前版本不处理转码、压缩、封面生成、上传进度或对象存储签名，这些留到后续媒体产品化切片

## 记忆与书影音

[记忆页](../src/features/memories/MemoryJournal.tsx) 使用原有伴侣空间快照、媒体上传和备份流程。作品检索与封面读取由 [Express 与云函数共用的目录模块](../server/space/workCatalog.ts) 提供，部署时须一并更新客户端和 Edge Function，无需数据库迁移。用含照片的个人 ZIP 备份作品封面。

## 启动开发环境

同时启动前端和本地 API：

```bash
npm run dev:all
```

默认地址：

- 前端：https://localhost:5173
- API：http://localhost:8787

如果用 Tailscale 从另一台电脑访问开发服务器，优先打开 Vite 输出的 Tailscale HTTPS 地址，例如 `https://<主机的-Tailscale-IP>:5173/`。`npm run prepare:https` 会在 `.dev-certs/` 里生成本地开发 CA 和服务证书，并自动把本机局域网 IP、Tailscale IP 与 MagicDNS 名加入证书。浏览器如果拦截开发证书，需要把 `.dev-certs/weixin-ext-dev-ca.crt` 导入为受信任的根证书；不要导入 `.key` 文件，也不要提交 `.dev-certs/`。

如果要把 V2 Beta 交给真实伴侣连续试用，请先阅读 [V2 Beta 真实伴侣试用指南](./v2-beta-trial-guide.md)。它会按试用者视角说明创建 / 加入空间、保存恢复码、试用核心流程、导出备份和当前本地 Beta 边界。

V3 足迹实时位置使用足迹位置快照。浏览器在用户明确开启实时共享后持续发送当前前台位置，服务端只保留每名成员的最新快照，暂停或关闭实时共享时清除该成员快照。数据模型、权限和接口以 [ADR-0040](./adr/0040-footprint-latest-location-snapshot.md) 及其代码索引为准。

百度地图地点搜索需要浏览器端 AK 对应的应用启用 `JS地点检索`。输入部分地点名称会自动检索候选，搜索选中的地点默认保存为当前成员私密足迹；坐标系和候选面板行为见 [ADR-0041](./adr/0041-footprint-place-search.md)。

足迹回顾图表的视觉参考见 [Porcelain Deck 数据图表规范](https://stringers.io/styles/cards/porcelain-deck.md#6-data-media--interactive-states)，交互样例见 [足迹浏览器测试](../tests/footprint-long-lists.spec.ts)。

真实试用前也可以生成一份交付包：

```bash
npm run refresh:v2-trial-docs
```

生成命令和输出位置见[试用材料](./v2-beta-trial-guide.md)。试用材料保存在 Git 忽略的本地目录。

## 邮箱账号

前端和 API 使用同一个 Supabase 项目的 URL 和发布密钥，变量见 [配置示例](../.env.example)。在 Supabase Auth 启用邮箱确认，并将实际网页入口（含项目子路径）加入 Redirect URLs。注册、登录和密码重置见 [EmailLogin](../src/components/EmailLogin.tsx)。服务端用已验证的用户 ID 关联空间，账号与本机恢复码分开使用。

## 云端发布

1. 将 Supabase CLI 链接到目标项目。新项目按文件名顺序应用[数据库迁移](../supabase/migrations/)，已有项目仅执行未应用脚本。核对[认证回调](../supabase/config.toml)与站点路径后执行 `supabase config diff` 和 `supabase config push`。
2. 在仓库根目录运行 `npm ci && npm run build:edge && supabase functions deploy yuer --use-api`。[云函数入口](../server/edge.ts)负责认证和私有文件访问，[请求处理](../server/cloud.ts)复用现有空间规则。请勿在浏览器或 Pages 中配置服务端密钥。
3. 按 [Pages 工作流](../.github/workflows/pages.yml) 的 vars 设置仓库变量，在 Settings → Pages 选择 GitHub Actions，手动运行工作流。邮箱投递范围取决于 [Auth 邮件服务](https://supabase.com/docs/guides/auth/auth-smtp)。站点路径取自仓库名，改名时同时调整 Auth 回调并重新部署。

浏览器验收运行 `TEST_EMAIL_AUTH=1 npm run test:prototype -- tests/email-login.spec.ts`。

## 私网网页试用

在独立部署目录配置试用端口 `API_PORT` 和独立的 `V2_STORE_FILE`、`V2_MEDIA_UPLOAD_DIR`。使用 `npm run build` 构建，再运行 `npm start`，并通过 Tailscale Serve 转发同址提供的网页与 API。进程配置见[启动入口](../server/webTrial.ts)。

也可以用受客户端信任的 HTTPS 证书直接监听私网地址。设置 `WEIXIN_WEB_LOCAL_HTTP_PORT` 后，服务器浏览器可用仅监听回环地址的本机入口。两个入口共用同一服务和数据。共享位置验收步骤见[双人试用指南](./v2-beta-trial-guide.md)。

## 构建检查

```bash
npm run build
```

## 服务端解析测试

```bash
npm run test:server
```

这条测试专门验证 AI 输出解析：

- 纯 JSON 输出
- Markdown 代码块输出
- 模型额外说明文字
- 空标签默认补“记忆”
- 重复标签去重
- 非法候选列表拒绝保存

## 真实 AI 输出评估

```bash
npm run eval:ai
```

这会用固定样例调用本地 `/api/organize-memory`，输出候选记忆和人工检查点。它用于评估真实模型质量，不放进自动化测试。详细说明见 [AI 记忆整理评估](./ai-evaluation.md)。

## 原型闭环验证

用量对照与复测入口见[资源审计](resource-audit.md)。

运行 Playwright 移动端验证：

```bash
npm run test:prototype
```

这条测试会在浏览器中验证第一核心闭环：

1. 进入移动端空间概览首屏
2. 创建私密草稿
3. 拦截 `/api/organize-memory` 返回稳定候选记忆
4. 编辑候选记忆标题
5. 先把候选记忆保存为记忆卡片
6. 发布共享记录并验证摘要展示具体内容
7. 验证关系 Sheet 中的归类结果
8. 创建并完成一个游戏化提案
9. 让 TA 从另一个浏览器会话加入空间并发布共享记录
10. 验证 API 健康状态和本地数据工具入口

测试使用拦截结果验证前端闭环；真实大模型调用仍通过本地 API 服务和 `.env` 配置运行。

## 全量本地验证

真实试用前可以先运行 V2 Beta 交付预检：

```bash
npm run check:v2-beta
```

这会检查 V2 PRD/验收/试用文档、PWA 资源、关键 npm 命令、工作区状态和 `.env` 中的必要配置。它只检查配置项是否存在或为空，不会输出 API Key；`AI_API_KEY`、`V2_STORE_FILE`、`V2_MEDIA_UPLOAD_DIR` 缺失会给出提醒，提醒项不替代人工判断。

如果要把当前版本交给真实伴侣连续试用，建议改跑严格预检：

```bash
npm run check:v2-trial
```

严格预检会把 `V2_STORE_FILE`、`V2_MEDIA_UPLOAD_DIR` 和未提交业务/代码改动视为连续试用前的门槛，避免 API 重启后 V2 store 丢失、媒体素材落在未说明的默认目录，或把未提交临时改动带入真实试用。它仍然不会输出 API Key。

真实试用前还可以跑一次隔离彩排：

```bash
npm run rehearse:v2-trial
```

这会用临时内存 store 和临时媒体目录启动一套本地 API，通过 HTTP 走完真实账号 session、创建空间、邀请 TA、私密边界、发布共享记录、整理建议、主线/支线/DLC 摘要、成员视角导出、整库备份导出和显式导入恢复。它不会读取 `AI_API_KEY`，也不会修改 `data/v2-store.json` 或真实试用数据。

如果严格预检只缺少 V2 本地持久化和媒体目录配置，可以运行：

```bash
npm run prepare:v2-trial
```

这会在 `.env` 中补充缺失的非密钥配置，并创建 `data/v2-media`。它不会读取、输出或修改 `AI_API_KEY`，也不会覆盖已经存在的同名配置。

如果严格预检提示试用交付包或试用期检查记录过期，可以运行：

```bash
npm run refresh:v2-trial-docs
```

这会同时刷新 `data/v2-trial/v2-trial-packet.md` 和 `data/v2-trial/v2-trial-checkin.md`。刷新后的预检还会检查这两份生成文档没有包含本地 `AI_API_KEY` 的具体值。

```bash
npm run test:all
```

这会依次执行 TypeScript 构建、服务端解析测试、移动端原型闭环测试。

生成真实试用交付包：

```bash
npm run refresh:v2-trial-docs
```

这会更新 `data/v2-trial/v2-trial-packet.md` 和 `data/v2-trial/v2-trial-checkin.md`，集中记录本地配置快照、试用前命令、建议试用路径、试用前记录、明确不承诺能力、反馈模板和阶段性检查记录；它不会输出 `AI_API_KEY` 的具体值。

试用期间生成阶段性检查记录：

```bash
npm run generate:v2-trial-checkin
```

这会更新 `data/v2-trial/v2-trial-checkin.md`，只记录 V2 store 文件元信息、实体数量、备份提醒和人工检查项，不输出私密草稿、共享记录正文、记忆卡片正文、媒体链接或密钥。

试用结束后生成复盘模板：

```bash
npm run generate:v2-trial-retro
```

这会更新 `data/v2-trial/v2-trial-retro.md`，用于把双方反馈、试用期检查记录、实体数量和下一版路线判断收束到一份中文复盘里；它同样不输出私密正文、媒体链接或密钥。

## 截图验证

当前截图输出位置：

- `docs/screenshots/mobile-home.png`
- `docs/screenshots/desktop-home.png`

## 整库备份与恢复

在主机配置 `V2_STORE_FILE` 后运行。恢复会替换该文件里的内容，请先停止 API，再导出一份当前备份。

```bash
npm run backup -- export data/space-backup.json
npm run backup -- restore data/space-backup.json --replace
```

JSON 备份保存数据库及媒体引用。迁移或恢复时同时备份并还原 `V2_MEDIA_UPLOAD_DIR` 中的文件。格式和校验以[存储实现](../server/partnerSpace.ts)为准。

## PWA

桌面图标、安装条件和离线缓存见 [PWA 说明](./pwa-notes.md)。

## 注意事项

- `.env` 不要提交。
- API key 不要写进 `src/` 下的前端代码。
- 前端通过 `/api/organize-memory` 和 `/api/ask-ai` 调用本地 API，Vite 已配置开发代理。
- 如果只想验证前端闭环但暂时没有 API key，使用 `npm run test:prototype`。
