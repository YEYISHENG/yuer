# 与尔开发进度

- 2026-12-22 03:25 EST：v1.0.0-beta.13 发布完成，四套主题已完成主页面配色回归。作为双人协作的共同基线。
- 当前协作：YEYISHENG 负责生产发布，lzy75 已加入仓库。分支和审核要求见 [协作指南](AGENTS.md)。
- 第一批结构调整：梳理 App.tsx 和 partnerSpace.ts，优先拆出独立的功能视图与服务端领域契约/校验。业务功能分工在 PR 中与双方确认，避免同一大文件重复重构。
- 2026-12-27 08:12:10 EST 足迹聚合已合并，见 [PR #3](https://github.com/YEYISHENG/yuer/pull/3) 和[发布记录](https://github.com/YEYISHENG/yuer/actions/runs/52113091873)。
- 2026-12-27 09:33:48 EST 长列表分批浏览已合并，见 [PR #4](https://github.com/YEYISHENG/yuer/pull/4) 和[发布记录](https://github.com/YEYISHENG/yuer/actions/runs/52123277587)。
- 2026-12-27 10:04:37 EST 区域筛选和地址归组已合并，见 [PR #5](https://github.com/YEYISHENG/yuer/pull/5) 和[发布记录](https://github.com/YEYISHENG/yuer/actions/runs/52127099212)。
- 2026-12-27 20:27:06 EST 足迹回顾已合并，见 [PR #6](https://github.com/YEYISHENG/yuer/pull/6) 和[发布记录](https://github.com/YEYISHENG/yuer/actions/runs/52202134372)。
- 2026-12-27 20:53:59 EST 完成 Porcelain Deck 全站界面重构的本机验收。入口见 [视觉规范](DESIGN.md)。构建、5 项相关单测、18 项移动浏览器回归及邮箱专项通过，完成四主题五页面截图；等待体验，未提交。
- 2026-12-27 21:07:43 EST 全站瓷白界面已合并，见 [PR #7](https://github.com/YEYISHENG/yuer/pull/7) 和[发布记录](https://github.com/YEYISHENG/yuer/actions/runs/52206936785)。
- 2026-12-27 21:49:00 EST 趋势图、足迹与记录页交互已合并，见 [PR #8](https://github.com/YEYISHENG/yuer/pull/8) 和[发布记录](https://github.com/YEYISHENG/yuer/actions/runs/52212091042)。
- 2026-12-27 22:05:30 EST 记录附件预览已合并，见 [PR #9](https://github.com/YEYISHENG/yuer/pull/9) 和[发布记录](https://github.com/YEYISHENG/yuer/actions/runs/52214064151)。
- 2026-12-28 00:35:00 EST 四套主题与五个主页面已合并，见 [PR #10](https://github.com/YEYISHENG/yuer/pull/10) 和[发布记录](https://github.com/YEYISHENG/yuer/actions/runs/52218348565)。
- 2026-12-28 01:53:00 EST 清理开发标记已合并，见 [PR #11](https://github.com/YEYISHENG/yuer/pull/11) 和[发布记录](https://github.com/YEYISHENG/yuer/actions/runs/52242852128)。
- 2026-12-28 02:30:40 EST 底栏与分段切换动效已合并，见 [PR #12](https://github.com/YEYISHENG/yuer/pull/12) 和[发布记录](https://github.com/YEYISHENG/yuer/actions/runs/52248187468)。
- 2026-12-28 08:50:28 EST 底栏拖动与留言计数已合并，见 [PR #14](https://github.com/YEYISHENG/yuer/pull/14) 和[发布记录](https://github.com/YEYISHENG/yuer/actions/runs/52308452132)。
- 2026-12-28 09:05:52 EST 安卓触感反馈已合并，见 [PR #15](https://github.com/YEYISHENG/yuer/pull/15) 和[发布记录](https://github.com/YEYISHENG/yuer/actions/runs/52311012800)。
- 2026-12-28 15:30:00 CST：基于最新主干（`8108179`）同步 `feat/memory-journal`，按 V11 定稿与 [Porcelain Deck 视觉规范](DESIGN.md) 适配[记忆手账与书影音票夹](src/features/memories/MemoryJournal.tsx)、[样式主题色阶与衬线标题](src/features/memories/memoryJournal.css)及[书影音目录接口](server/space/workCatalog.ts)，完成构建、服务端单测与四主题浏览器可读性回归。
- V11 体验反馈：新建书影音时可直接填写进度，选择已有足迹后可从详情打开地图。作品详情最多展示一个播放或阅读入口，标题链接到豆瓣。前端与 Edge 构建、56 项相关单测和书影音移动端回归通过，已更新本地预览。
- V11 体验验收后，书影音进度移至表单末尾选填区，使用单个数值输入；地点保留足迹选择，旧记忆的地点文本随编辑保留。

- 2026-12-28 10:43:02 EST 完成记录页本周回看、安静提醒弹窗和日期选择器的四主题复核。发布按 [协作指南](AGENTS.md) 执行，提交、提 PR、合并和 Pages 发布已获授权。
- 2026-12-28 10:45:12 EST 记录页发布前回归通过。前端与 Edge 构建、143 项服务端测试、55 项浏览器测试及邮箱登录专项通过。
- 记忆页复用分页大标题和分组字号。旧纪念日缺少纪念日期时以“自记录日起”显示累计天数。作品主目录失败或未命中时检索备用目录。

- 2026-12-28 11:56:21 EST 按确认范围将 21 项失败用例迁移到设置页弹窗，复用[双人空间测试流程](tests/helpers/settings.ts)，并补齐[主题缩略图样式](src/components/settings.css)。21 项迁移用例、2 项设置页专项及构建通过，四套主题均在手机视口核对了底色。变更位于 `feat/settings-page-redesign`，待审查。

- 2026-12-28 19:30:56 EST 按确认的第一阶段完成[视觉规范](DESIGN.md)与[五页审计](docs/ui-audit.md)。本机实测三种宽度、四套主题共 60 组，待确认共享层和设置页改造方案。

- 2026-12-28 19:39:16 EST 按确认方案完成[共享样式](src/ui/primitives.css)和[设置页样板](src/features/settings/SettingsView.tsx)，相关检查接入[持续集成](.github/workflows/ci.yml)。本机构建、20 项定向回归、四主题三宽度截图验收及邮箱模拟专项通过，待确认样板后进入记录页。

- 2026-12-28 19:47:17 EST 用户认可设置页后完成[记录页](src/features/records/WeeklyReview.tsx)重构。保留自然周图表与近七天摘要的时间范围，合并空提示，修正摘要失败时的反馈。本机构建、13 项定向测试、四主题三宽度截图验收通过，待确认记录页后进入想法页。

- 2026-12-28 19:56:55 EST 用户选定第五套独立主题「玫瑰夜雾」，已接入[主题目录](src/components/ThemeService.tsx)并完成[记录页样板](src/features/records/weeklyReview.css)。本机构建、12 项定向检查和三种宽度的双主题截图验收通过，待确认视觉效果。

- 2026-12-28 20:01:07 EST 用户授权本批改动全部上线。已同步主干 PR #17，发布范围为设置、记录、字体、足迹趋势图及玫瑰夜雾，按[发布流程](docs/dev-setup.md#云端发布)执行。

- 2026-12-28 20:10 EST 按授权合并发布设置页重构、全站字体字重统一、足迹趋势图、设计规范与「玫瑰夜雾」主题。同步 main 后完整回归通过：构建、服务端 `fail 0`、浏览器 68 项通过。`src/App.tsx` 仍超过 2000 行，后续单独拆分。

- 2026-12-28 20:20 EST PR #18 已合并（`8b792d5`），Pages 已手动发布。线上资源更新为新版构建并包含「玫瑰夜雾」，本次无云函数与数据库变更。

- 2026-12-28 21:34 EST 在 `feat/glass-ui-and-avatar` 完成全站五套主题磨砂玻璃与氛围光升级、清除五主题输入框双层焦点框、统一按钮与二级弹窗体系、优化本周回顾今日高亮，并在「管理空间」新增用户自定义头像（含 256px 正方形裁切压缩、双人空间私有权限与旧文件自动清理）。同步 main 后完整回归通过：前端与 Edge 构建、146 项服务端测试、70 项浏览器全量测试（1 skipped），已获授权提 PR 合并并部署 Pages 与 Supabase 云函数。

- 2026-12-28 22:01 EST 在 `fix/glass-hover-highlight` 将共享记录及全站列表项的实心直角悬停底块改为圆角半透明磨砂高亮（`--glass-hover-bg` / `--glass-hover-border`），避免遮蔽背景光带，新增悬停回归测试并通过构建与 12 项定向验证，获授权提 PR 合并并发布 Pages。

- 2026-12-28 22:26 EST 在 `feat/nav-icon-animations` 为底部导航栏 5 枚图标实现专属选中微动效（记录抽屉塞纸、想法笔划两笔曲线、记忆便签逐行书写、足迹多标记冒出、设置齿轮机械旋转两下），采用 GPU 合成、C1 光滑贝塞尔曲线与 `geometricPrecision` 抗锯齿，播放完毕无缝复原原 Logo 并兼容减少动效模式。构建与 15 项浏览器专项回归通过，已获授权提交 PR 并上线。

- 2026-12-28 22:56 EST 在 `fix/settings-gear-spin` 将设置齿轮动效改为 `520ms` 连续无停顿 `0° → 180°` 丝滑旋转，通过构建与定向验证并一站式合并发布 Pages。

- 2026-12-29 00:36 EST 在 `fix/settings-gear-two-turns` 将设置齿轮动效升级为 `920ms` 飞轮式连续旋转两整圈（`0° → 720°`），构建与定向验证通过，一站式提 PR 合并并发布 Pages。

- 2026-12-29 02:09:51 EST 用户授权自主改版并上线。双人手账按[体验验收入口](docs/ui-audit.md#双人手账验收入口)实施，沿用已有空间接口，完成本地构建和定向验证，进入发布检查。

- 2026-12-29 03:11 EST 在 `fix/shared-visits-and-loading` 完成空间读取失败容错（自动重试、中文提示、首次加载骨架不暴露空数据、同步失败保留上次内容与手动/自动恢复）及双人共编足迹到访（保留原作者与删整条权限、照片按上传者限制移除、`expectedRevision` 并发冲突拦截且云端重试不覆盖）。本地完整回归通过：前端与 Edge 构建、147 项服务端测试、75 项浏览器测试及邮箱登录专项，按授权提交 PR 合并并部署 Pages 与云函数。

- 2026-12-29 05:22 EST 在 `feat/ui-system-unification` 完成全站一级与二三级 UI 系统性升级：折线图实现 60fps 焦点游标沿曲线平滑滑行、手指滑动选点、底部月份弹簧胶囊与读数方向感切换，柱图接入 `--bar-light`/`--bar-glow`/`--chart-light`；新增共享半星组件 `StarRating` 与主题化 `TimePicker`，升级 `DatePicker` 支持年月快选与场景快捷日期，彻底清除全站原生 `<select>`、`<input type="date/time">` 与 28 处 `window.confirm`（统一接入 `ConfirmDialogHost`）；修复弹窗底栏滚动透字、AI 报错对比度与记忆编辑重挂载闪烁，统一五页二三级磨砂玻璃材质、圆角按钮与窄屏排版。

- 2026-12-29 07:03:00 EST 用户确认全站长期浏览、留言提醒、记录页眉及上线。已完成[实现与验收入口](docs/ui-audit.md#长期浏览与留言验收)和双人本机实测，进入发布回归。

- 2026-12-29 07:11:12 EST [PR #32](https://github.com/YEYISHENG/yuer/pull/32) 已合并至 03a8709，云函数第 14 版生效，[Pages 发布](https://github.com/YEYISHENG/yuer/actions/runs/52517569059)成功。服务端 149 项、浏览器 77 项及邮箱专项通过。双会话离线重连在本机验收，线上核实登录页与资源，未访问真实空间。

- 2026-12-29 08:39:06 EST 四项重构完成待提交：记录列表与详情共用同一份记录数据；归档按时间和编号游标翻页，页尾记录被改动后仍可继续；足迹文案与操作跟随正在编辑的地点；整理建议箱独立管理授权、确认、忽略与恢复，归类可清空（PATCH 接受 `sheetId: null`）。服务端 150 项、浏览器 78 项通过，另有 1 项失败已修复并单独复测通过。

- 2026-12-29 09:02:43 EST [PR #33](https://github.com/YEYISHENG/yuer/pull/33) 已合并至 61647f1，云函数 yuer 已部署，[Pages 发布](https://github.com/YEYISHENG/yuer/actions/runs/52536589085)成功。无数据库迁移；未访问真实空间。

- 2026-12-29 10:25 EST 在 `fix/unread-indicator-style` 按 [DESIGN.md](DESIGN.md)（Porcelain Deck）与五套主题磨砂体系重构未读留言视觉标识：彻底移除硬编码 `--notification-red: #cf2742`，在[主题变量](src/ui/theme.css)新增五套主题语义令牌（`--unread-badge-*`、`--unread-dot*`）；底栏「想法」改为柔和毛玻璃数字微胶囊（保留条数与读屏提示），记录卡片留言气泡改为主题磨砂高亮与内联 6px 主题微光珠点。完成五套主题截图视觉自检与对比度回归（五主题均 ≥ 4.5:1），并补齐 [DESIGN.md](DESIGN.md) 与 [KNOWLEDGE.md](KNOWLEDGE.md)。[PR #35](https://github.com/YEYISHENG/yuer/pull/35) 合并至 `c159e8a`，[Pages 发布](https://github.com/YEYISHENG/yuer/actions/runs/52556976416)成功。

- 2026-12-29 11:50:18 EST 在 feat/quest-stages-and-photo-pager 完成[到访照片与计划副本验收](docs/ui-audit.md#到访照片与计划副本验收)。双人刷新验证底栏只统计未读留言。前端和 Edge 构建、服务端 153 项通过。浏览器首轮 80 项通过，布局检查改为等待切页稳定后复测通过，邮箱模式单跑通过。AI 使用模拟响应。已获授权，双版本 CI 通过后合并并发布云函数和 Pages。
- 2026-12-29 19:16:39 EST [PR #36](https://github.com/YEYISHENG/yuer/pull/36) 首轮 CI 发现普通提醒标题限制回归。重新启动服务后，普通提醒和副本提醒两条浏览器用例、服务端 153 项及两项构建通过。

- 2026-12-29 19:25:19 EST [PR #36](https://github.com/YEYISHENG/yuer/pull/36) 双版本检查通过，已合并至 455acaf。本地浏览器 81 项与邮箱模式 1 项通过。云函数 yuer 第 16 版已启用，未登录请求返回 401。[Pages 发布](https://github.com/YEYISHENG/yuer/actions/runs/52645357988)成功，线上入口已加载本次构建资源。未访问真实空间。

- 2026-12-29 19:53:08 EST 按用户确认的 C/B/B/C 在 feat/inspiration-planner 实现[今日灵感与时间安排](docs/dev-setup.md#今日灵感)。本机前端和 Edge 构建、88 项相关测试和 7 项浏览器用例通过，最终再验两条接下路径通过。天气使用真实公开接口，模型使用模拟输出。自动检查随前台运行。尚未提交、发布。

- 2026-12-29 19:54:36 EST 已获提交和上线授权，基线 455acaf。依赖重装、前端与 Edge 构建及服务端 160 项通过，进入发布回归。

- 2026-12-29 20:02:57 EST [PR #37](https://github.com/YEYISHENG/yuer/pull/37) 双版本 CI 通过，合并至 a29b498。移动浏览器 82 项和邮箱模式 1 项通过。云函数第 17 版已启用，未登录访问日程接口返回 401。[Pages 发布](https://github.com/YEYISHENG/yuer/actions/runs/52650936751)成功，已核对线上入口资源。未访问真实用户空间。

- 2026-12-29 20:14:14 EST 按用户确认保留全部工作目录和历史分支，主工作目录已同步主线。复用方式见[开发环境](docs/dev-setup.md#复用工作目录)。本次仅整理文档，不部署。

- 2026-12-29 21:51:20 EST 用户确认先审计再降低日常开销。在 feat/resource-audit 完成[隔离对照与数据增长测量](docs/resource-audit.md)。前端、Edge 构建通过，相关测试 91 项和移动浏览器 7 项通过，另验新上传预览。未访问生产数据，私有频道迁移待独立云端验证，未提交或部署。

- 2026-12-30 02:11:16 EST 已获提交与发布授权。基于 8249dd0 完成审查，前端与 Edge 构建、服务端 168 项通过，进入发布回归。

- 2026-12-30 10:19:11 EST 用户确认 Web 触感与动效方案，暂缓原生应用。基于 90c0a7b 在 `feat/porcelain-haptics` 完成[设计约定](DESIGN.md#触感反馈)和[相关验收](docs/ui-audit.md#触感与动效验收)。前端及 Edge 构建通过，相关测试 74 项、移动浏览器 23 项通过，流沙调整后复测 4 项通过。已检查手机与桌面视口，真机马达待体验。未提交、未部署，发布时须同步更新评分校验的云函数。

- 2026-12-30 10:44:54 EST 依照用户圈选的范围缩小[悬浮转筒](DESIGN.md#转筒与消散)，日期、时间和评分共用无按钮交互。前端构建及 7 条相关浏览器用例通过，已检查三种转筒截图，未提交、未部署。

- 2026-12-30 10:55:48 EST 用户授权上线。完成审查，前端和 Edge 构建、171 项服务端与共享测试通过。浏览器全量回归 85 项通过、2 项跳过、1 项动画采样超时。改为浏览器内逐帧检查，主题和流沙连续两轮通过，邮箱模式独立通过。进入 PR 检查。

- 2026-12-30 11:33:46 EST [PR #41](https://github.com/YEYISHENG/yuer/pull/41) 已合并至 2e13b92，[主干检查](https://github.com/YEYISHENG/yuer/actions/runs/52791747786)与 [Pages 发布](https://github.com/YEYISHENG/yuer/actions/runs/52792129885)通过。云函数 yuer 第 19 版已启用，无数据库迁移。线上登录页正常加载悬浮转筒样式，未进入真实空间，未验证真机振动。
- 2026-12-30 20:53:27 EST 用户确认安静提醒即时响应、底栏流沙与八种触感。在 `feat/reminder-response` 完成[慢网与交互验收](docs/ui-audit.md#触感与动效验收)。每请求额外延迟 600ms 的三次独立测试中，保存弹窗 42～61ms 关闭，收起动画 47～78ms 启动。前端、Edge 构建及 64 项相关测试通过。主题检测改为点击前启动，独立两轮及 8 项浏览器回归通过。未验证安卓真机马达，未提交或部署。
- 2026-12-30 20:57:25 EST 用户授权本次及后续与尔开发默认直接上线，仍走 PR 和 CI。已验证同一浏览器下本机示例与双人空间记忆布局差异。前端、Edge 构建与 173 项相关测试通过，进入发布检查。
- 2026-12-30 21:05:10 EST [PR #42](https://github.com/YEYISHENG/yuer/pull/42) 经 Node 22、24 检查后合并至 2917c74。本地浏览器 87 项通过、2 项按配置跳过，邮箱模式独立通过。云函数 yuer 第 20 版已启用，[Pages 发布](https://github.com/YEYISHENG/yuer/actions/runs/52883343438)成功。已验证线上登录页与提醒、流沙、双人记忆页资源，未访问真实用户空间。
- 2026-12-30 21:47:45 EST 用户确认两阶段一起开发。已完成转筒短振、流沙崩落及[本机保存与重连](docs/ui-audit.md#本机保存与重连)，修复双人补充到访和新增地点编号问题。前端与云函数构建、176 项服务端及单元测试通过，正在进行完整浏览器回归，尚未验证真机马达。
- 2026-12-30 22:05:09 EST [PR #43](https://github.com/YEYISHENG/yuer/pull/43) 经 Node 22、24 四项检查后合并至 f3b6be3。浏览器首轮 88 项通过、2 项按配置跳过，五主题动效检测超时后独立两次通过，邮箱模式独立通过。云函数 yuer 第 21 版启用，[Pages 发布成功](https://github.com/YEYISHENG/yuer/actions/runs/52890827845)，已验证公开登录页及新版入口资源，未访问真实用户空间或验证安卓马达。
- 2026-12-30 22:19:31 EST 用户确认烟花式流沙与转筒触感一起重构并上线。[交互验收](docs/ui-audit.md)中 6 项相关浏览器测试、178 项单元及服务端测试和两端构建通过。已检查手机与桌面宽度的动画截图，正在跑发布回归。安卓马达仍需真机体验。
- 2026-12-30 22:27:26 EST [PR #44](https://github.com/YEYISHENG/yuer/pull/44) 四项检查通过，合并至 34b69b0。[Pages 发布成功](https://github.com/YEYISHENG/yuer/actions/runs/52893777279)，已核对公开页面与入口资源。浏览器回归 89 项通过、2 项按配置跳过，邮箱模式另测通过。未改动云端数据或云函数。
- 2026-12-30 22:52:11 EST 用户要求先看流沙预览。已输出可重播页面及录像，8 项交互单测、提醒和提案浏览器用例通过，已验收手机和桌面宽度。尚未发布或验证真机触感。
- 2026-12-31 00:13:09 EST 用户确认文字沙化视频，已接入[共享消散动效](src/ui/effects.ts)。手机和桌面截图、原位瓦解、提醒与提案验证、两端构建及 178 项单元和服务端测试通过。进入发布回归。
- 2026-12-31 00:24:26 EST [PR #45](https://github.com/YEYISHENG/yuer/pull/45) 经四项 CI 合并至 fccec58。[Pages 发布成功](https://github.com/YEYISHENG/yuer/actions/runs/52908012523)，已核对公开页脚本。浏览器 90 项通过、2 项按配置跳过，邮箱登录独立通过。未验证安卓马达。
- 2026-12-31 03:05:38 EST 用户选择珍珠磨砂，完成[弹窗与列表统一、提案排序和移除反馈](docs/ui-audit.md#珍珠磨砂与移除反馈)。首轮浏览器 92 项通过、2 项按配置跳过、2 项失败，修正置顶区域溢出后失败项单独复测通过。已检查窄屏与桌面截图。
- 2026-12-31 03:20:44 EST [PR #46](https://github.com/YEYISHENG/yuer/pull/46) 四项检查通过并合并至 13e7901。[Pages 发布成功](https://github.com/YEYISHENG/yuer/actions/runs/52930107893)，已核对公开登录页与入口资源。单元及服务端 178 项通过，浏览器 94 项通过、2 项按配置跳过，邮箱模式另测通过。仅发布前端，未验证安卓真机触感。
- 2026-12-31 04:07:32 EST 用户确认[即时反馈与本周摘要](docs/ui-audit.md#即时反馈与本周摘要)，偏好移到设置。前端构建、178 项单元与服务端测试通过，浏览器 93 项通过、2 项按配置跳过，清单标题选择器修正后单独通过，邮箱模式通过。
- 2026-12-31 04:18:14 EST [PR #47](https://github.com/YEYISHENG/yuer/pull/47) 四项检查通过，合并至 69559f7。[Pages 发布成功](https://github.com/YEYISHENG/yuer/actions/runs/52938073387)，已核对正式站登录页与新版脚本、样式。未验证安卓马达。
- 2026-12-31 04:40:01 EST 用户确认页面分工。「想法」常驻双方日常交流与留言，「记录」作为统计、回顾、归档与提醒的个人首页，保留全部记录入口。共用[记录列表与详情](src/features/records/RecordFeed.tsx)。本次为设计决策，尚未改动界面。
- 2026-12-31 05:37:18 EST 已实现[交流侧栏与任务投递](docs/ui-audit.md)，完成代码审查、320 与 1280 宽布局检查和玫瑰夜雾录屏。前端及 Edge 构建、178 项单元与服务端测试通过，浏览器 94 项通过，2 项按配置跳过，邮箱模式另测通过。未验证安卓马达与真机定位。
- 2026-12-31 05:46:28 EST [PR #48](https://github.com/YEYISHENG/yuer/pull/48) 四项检查通过，合并至 7020f4f。[Pages 发布成功](https://github.com/YEYISHENG/yuer/actions/runs/52950356632)，已验证公开登录页和新版脚本、样式。
- 2026-12-31 06:33:39 EST 用户确认[左侧悬浮、直接发布和删除权限](docs/ui-audit.md)，收信复用双振。179 项服务端与单元测试通过，浏览器 94 项通过，旧横滑断言更新后复测通过，另 2 项按配置跳过。320 宽中心误差不超过 0.5 像素。
- 2026-12-31 06:45:39 EST [PR #49](https://github.com/YEYISHENG/yuer/pull/49) 四项 CI 通过，合并至 3ec63cf。生产云函数与 [Pages](https://github.com/YEYISHENG/yuer/actions/runs/52958531271) 发布成功，已核对公开登录页、新版附件入口脚本与对齐样式。未测真机马达或真实音视频播放。
- 2026-12-31 07:41:39 EST 用户选定珍珠磨砂发布弹层。[想法交互验收](docs/ui-audit.md)与草稿、纯附件、整理发布流程通过，进入发布回归。
- 2026-12-31 07:48:35 EST [PR #50](https://github.com/YEYISHENG/yuer/pull/50) 本地服务端 179 项通过，浏览器 97 项通过、2 项按配置跳过，侧栏对齐改为同帧测量后另复测两次通过。

- 2026-12-31 10:52:09 EST 用户确认九项界面调整。[交互验收](docs/ui-audit.md)已覆盖双人接下与失败恢复、分类、清单和回顾。隔离本机配置后服务端 179 项通过，浏览器全量回归中。
- 2026-12-31 10:58:58 EST [PR #51](https://github.com/YEYISHENG/yuer/pull/51) 浏览器全量回归 97 项通过、2 项按配置跳过，剩余五主题检查改为打开摘要偏好弹层后复测通过，摘要设置持久化复测通过。

- 2026-12-31 22:04:03 EST 用户确认合并推进视觉修复和互动增强，已在 feat/journal-interactions 实施并审查。[验收入口](docs/ui-audit.md#连续阅读和手势验收)。前端、云函数构建及 179 项服务端与单元测试通过，发布前浏览器回归进行中。

- 2026-12-31 22:14:48 EST [PR #52](https://github.com/YEYISHENG/yuer/pull/52) 四项检查通过，合并至 70f091c。179 项服务端与单元测试、100 项常规浏览器测试、独立邮箱和资源审计各 1 项通过。云函数和 [Pages](https://github.com/YEYISHENG/yuer/actions/runs/53080720030) 已发布，公开登录页与新版静态资源返回 200，未访问真实空间。

- 2026-12-31 22:39:18 EST 用户确认主题预览并授权发布，完成五套[主题融景](docs/ui-audit.md#主题融景验收)与共享画布审查。前端和云函数构建、179 项单元与服务端测试、10 项主题专项通过，已录制网页切换实况。

- 2026-12-31 22:49:15 EST [PR #53](https://github.com/YEYISHENG/yuer/pull/53) 四项 CI 通过，合并至 5c8a1fb。[Pages](https://github.com/YEYISHENG/yuer/actions/runs/53084307520) 已发布，公开登录页与新版资源返回 200。106 项常规浏览器测试及独立邮箱、资源审计各 1 项通过。未进行安卓真机帧率测试。

- 2027-01-01 12:11:41 EST 按确认方案完成想法页双图标吸顶与归档常驻双列滚轮，见[交互验收](docs/ui-audit.md#连续阅读和手势验收)。构建、179 项服务端测试和 6 项交互测试通过，进入发布回归。

- 2027-01-01 12:39:25 EST 按确认方案完成双人到访独立评分、私密地点二选一、记忆按卡提示、纪念日分类入口与灵感画廊。见[交互验收](docs/ui-audit.md#连续阅读和手势验收)。构建及 179 项服务端测试通过，计划与 bfa67eb 同批发布。系统登录密钥环锁定，待 GitHub 验证。

- 2027-01-01 23:06:10 EST [PR #54](https://github.com/YEYISHENG/yuer/pull/54) 经 Node 22、24 四项 CI 检查通过并合并至 cbd4ffa。本地 179 项服务端测试、108 项常规浏览器测试及双人记忆通知、邮箱登录、资源审计专项全部通过。生产云函数 yuer 第 24 版已启用（未登录校验返回 401，无数据库迁移），[Pages 发布](https://github.com/YEYISHENG/yuer/actions/runs/53245829004)成功，公开入口与新版脚本、样式均返回 200 并包含本次改动。未访问真实用户空间，未验证安卓真机马达。

- 2027-01-02 00:10:41 EST [PR #55](https://github.com/YEYISHENG/yuer/pull/55) 经 Node 22、24 四项 CI 检查通过并合并至 1098328。重构记忆页未读微光提示（移除直角方框与遮挡圆点）与今日灵感 3D 珍珠票卡画廊（移除山峰占位 SVG、消除下方重复标题并修复同批灵感跨毫秒乱序）。隔离本机配置后 179 项服务端测试与 27 项浏览器专项/核心回归通过，并在玫瑰夜雾、暖米陶土、海盐静夜实机截图核对。[Pages 发布](https://github.com/YEYISHENG/yuer/actions/runs/53252316610)成功，公开入口与新版资源返回 200，仅涉及前端无需更新云函数。

- 2027-01-02 07:13:14 EST [PR #58](https://github.com/YEYISHENG/yuer/pull/58) 基于最新主干（PR #56/#57）经 Node 22、24 四项 CI 检查通过并合并至 da05e28。修复从图表点击某日进入归档时被替换成静态日期按钮的问题，升级为常驻「年 / 月 / 日」三列滚轮并适配 320px 超窄屏。本地 179 项服务端测试与 9 项交互/排版测试通过，[Pages 发布](https://github.com/YEYISHENG/yuer/actions/runs/53295527496)成功，公开入口与新版资源返回 200。

- 2027-01-02 07:31:16 EST [PR #59](https://github.com/YEYISHENG/yuer/pull/59) 经 Node 22、24 四项 CI 检查通过并合并至 112911f。排查全站四类滚轮（归档年月日、评分整数/小数、日期选择、时间选择），统一在共享 `Wheel` / `wheelValues` 中用连续 `tanh` 橡皮筋阻尼、撞边立即煞停与单调无过冲回弹替代 `0.50 -> 0.28` 跳变，并修正高速撞边按实际步数扣除。本地 181 项服务端与单元测试、11 项交互浏览器测试通过，[Pages 发布](https://github.com/YEYISHENG/yuer/actions/runs/53297564503)成功，公开入口与新版资源返回 200。

- 2027-01-02 08:34:01 EST [PR #60](https://github.com/YEYISHENG/yuer/pull/60) 经 Node 22、24 四项 CI 检查通过并合并至 `8a6665f`。修复足迹区域缺区县导致回顾页出现单独城市分类的问题：高德逆地理编码提取 `district`、百度直辖市去重并复用 `addressComponents.district`、OSM 提取 `city_district`/`county`、增强 `parseVisitRegion` 剥离重复市名与过滤小区/园区误判、新增 `footprintRegionEnrich` 为新选点与历史缺区县地点按坐标补全并本地缓存，实在无区县且同城存在细分行政区时明确标为「城市 · 未标区」。本地 185 项单元与服务端测试、27 项足迹与地图浏览器回归通过。已先部署生产云函数 `yuer`（无数据库迁移，`/api/v2/session` 返回 401），再完成 [Pages 发布](https://github.com/YEYISHENG/yuer/actions/runs/53304412705)，线上入口与新版脚本均返回 200。
