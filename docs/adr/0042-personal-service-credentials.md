# ADR-0042 AI 与地图服务由用户自行配置

## 状态

已采用。补充 [ADR-0019](./0019-real-llm-behind-ai-service-boundary.md)：模型调用仍在 AI 服务接口边界之后，但云端不再使用项目方提供的密钥。

## 决策

云端账号各自配置 AI 服务。每个账号可以保存多套连接（协议、接口地址、密钥、模型），设置一个默认配置，也可以按功能单独指定配置和模型。协议支持 OpenAI Responses、OpenAI Chat Completions 和 Anthropic Messages，兼容各类第三方中转站。整份配置按账号存入 Supabase Vault，只有云函数能以已验证账号的身份读写；浏览器、双人空间快照和个人导出都拿不到密钥。账号没有配置 AI 时，基础记录照常使用，灵感和回顾改用本地规则。

联网搜索与模型调用分开。只有走 DeepSeek 官方搜索并拿到来源时，今日灵感才标注为联网结果。

高德 Web 服务 Key 按账号存入 Vault，仅用于当前成员的地点检索和逆地理编码。搜索服务和底图分别选择。百度地图浏览器 AK 只保存在当前浏览器，按账号区分，不上传云端。

足迹头像属于成员资料。每个人只能修改自己的头像，对方的头像通过空间成员信息同步显示。

## 代码索引

- 高德凭据与调用：[存储](../../supabase/migrations/20261220000100_personal_amap.sql) · [接口](../../server/amap.ts) · [个人设置](../../src/components/AmapSettings.tsx)

- 协议、预设、功能列表：[shared/aiSettings.ts](../../shared/aiSettings.ts)
- 配置接口、版本冲突检查、按功能解析模型：[server/aiSettings.ts](../../server/aiSettings.ts)
- 服务商请求与公网地址校验：[server/modelClient.ts](../../server/modelClient.ts)
- Vault 存储与权限：[personal_models 迁移](../../supabase/migrations/20261215000100_personal_models.sql)
- 主题颜色以 [样式变量](../../src/styles.css) 为唯一来源。四套主题的主要页面文字对比度由 [浏览器回归](../../tests/prototype.spec.ts) 检查。
- 通用弹窗、选项选择器与主题配置：[AppModal.tsx](../../src/components/AppModal.tsx) · [OptionPicker.tsx](../../src/components/OptionPicker.tsx) · [ThemeService.tsx](../../src/components/ThemeService.tsx)
- 设置界面与地图风格：[AiServices.tsx](../../src/components/AiServices.tsx) · [MapService.tsx](../../src/components/MapService.tsx) · [SettingsDataTools.tsx](../../src/components/SettingsDataTools.tsx)
- 头像成员字段：[partnerSpaceContracts.ts](../../shared/partnerSpaceContracts.ts) 中的 `catVariants`（选择器仅展示当前成员头像，对方头像在地图上同步展示）
