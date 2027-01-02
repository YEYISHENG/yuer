# 与尔项目知识

- 足迹的地图视野、本人定位和目标地点是三个不同状态。曾经把目标地点传给定位回调，同时打开地点编辑器，导致用户看不到地图。
- 地点封面和到访照片分属不同资源。展示时按[地点与到访关系](docs/adr/0041-footprint-place-search.md)取图，编辑时只处理本次到访自己的照片。
- 地图搜索曾只传地图中心作为偏好，地图可被拖动，默认中心也可能是演示位置，不能据此判断所在城市。
- 实测 Nominatim 的北京大学结果将海淀区放在 city，直辖市信息来自四级行政区代码。搜店名时也可能出现行业无关的结果，见[检索测试](src/services/osmMapService.test.ts)。

- 高德 Web 服务 v3 周边搜索实测，基础返回含 cityname 和 adname，未含 adcode。不能将缺少行政区代码直接判为外地。店名检索还会返回同址其他商户。

- 四主题浏览器验收对实际绘制的页面背景叠加计算文字对比度，可以检查继承、透明背景和选中态。验收入口见[主题浏览器用例](tests/prototype.spec.ts)。

- 书影音平台实测，B 站公开检索页有可匹配的番剧及影视播放链接，搜索 JSON 接口会返回 412。微信读书检索结果提供 `readerLink`。电影与剧集补充影人资料时用豆瓣条目 ID 核对 Wikidata，见[目录实现](server/space/workCatalog.ts)。

- 安静提醒改为弹窗后，服务端拒绝保存时实测页面级错误会被遮罩挡住。回归用例使用真实 API 的标题长度校验覆盖弹窗内反馈和再次保存，见[记录页浏览器用例](tests/prototype.spec.ts)。


- Noto Sans SC 只打包 400、500、700 三档字重。未加载的字重会被浏览器就近替换，曾经把 550 到 650 渲染成粗体、800 渲染成黑体，造成同屏字重混乱。样式统一使用 `--weight-regular`、`--weight-medium`、`--weight-strong`，由[字体用例](tests/typography.spec.ts)拦截散落的数字字重。
- 趋势图曾按 viewBox 等比缩放，轴文字和线宽随卡片宽度变大。现按实测像素宽度绘制，月份列与每月到访柱状图共用 12 列网格，见[趋势图](src/ui/TimeTrend.tsx)。
- 主题选项和配色变量存在时，空的行内预览仍可能没有可见尺寸。浏览器验收同时验证缩略图可见和选中后页面底色一致，见[主题预览用例](tests/prototype.spec.ts)。

- 窄屏下普通 h1、共享标题类与足迹标题的字号规则不同。检查页面一致性时需读取计算样式，见[五页审计](docs/ui-audit.md)。

- 弹窗进场缩放期间，44px 按钮的浏览器边界曾测得 42.24px。验证最终命中尺寸时使用可重试断言，关闭时机用嵌套弹窗和延长动画复核，见[设置专项](tests/settings.spec.ts)。

- 周一查看记录时，上周日的记录可能出现在摘要中。对照[自然周日历](src/services/calendar.ts)、[本机摘要](src/services/weeklySummary.ts)和[双人摘要](server/partnerSpace.ts)，周界验收见[记录页专项](tests/weekly-review.spec.ts)。

- 玫瑰夜雾样板中，图表内的亮弧会穿过柱体，容易与数据线混淆。装饰光带位置见[视觉规范](DESIGN.md)。

- 新增空间成员头像等媒体父类型时，除契约与路由外须同步更新[快照结构](server/space/snapshotSchema.ts)与[快照校验](server/space/snapshotValidation.ts)，否则备份导出与恢复校验会拒绝快照。
- 文本输入框点击聚焦即触发 `:focus-visible`，叠加 `outline` 与 `border` 会形成生硬双线框；统一用单层主题柔边和 `--focus-ring` 弥散微光，避免与主色调冲突。

- 书影音海报的全局样式会影响同名的手账封面。首屏验收须检查正文可见比例，见[手机视口用例](tests/weekly-review.spec.ts)。
- 伴侣可共同补充足迹到访照片后，共享记录允许挂载非记录作者的同空间照片；同步放宽[快照校验](server/space/snapshotValidation.ts)，并用 `expectedRevision` 在空间事务内拦截并发编辑覆盖，避免云端提交重试静默覆盖另一方刚保存的内容。
- 弹窗启用 `closePolicy="block" | "confirm"` 时，提交成功后须直接调用父级 `onClose` 而非受策略拦截的 `close`，否则异步 `saving` 状态尚未复位时弹窗会被阻止关闭。
- 全站二次确认统一走[全局确认弹窗](src/components/confirmDialog.tsx)，在 `ThemeProvider` 内挂载 `ConfirmDialogHost`，浏览器测试复用[弹窗与选择器助手](tests/helpers/uiPickers.ts)。

- 双人测试空间实测两条不同记录收到新留言后，筛选能找到首批之外的记录，阅读其中一条并刷新后另一条仍保留提醒。验证入口见[长期浏览与留言验收](docs/ui-audit.md#长期浏览与留言验收)。
- 共享记录归档分页游标使用 `(createdAt, id)` 组合定位（见[浏览契约](shared/recordBrowsing.ts)），即使页尾记录被编辑或删除仍可稳定向后翻页；整理建议清空归类时前端须显式传 `sheetId: null`，否则 `undefined` 经 JSON 序列化丢失会导致服务端保留旧分类。
- 本机部署云函数时，固定版本 `npx supabase` 在 linux-x64 上可能缺少匹配二进制包，应改用 `npx -y supabase@latest functions deploy yuer --use-api --remote=<ref>`。
- 悬浮磨砂底栏和卡片上的未读提示不能写死全局纯红或叠加实心 `--paper` 描边（在透明毛玻璃底栏上会露出硬暗圈且破坏玫瑰夜雾等主题氛围）；统一通过[主题变量](src/ui/theme.css)的 `--unread-badge-*` 与 `--unread-dot*` 令牌随五套主题切换，文字对比度由[主题与业务流程用例](tests/prototype.spec.ts)在五套主题下实测校验 ≥ 4.5:1。
- 小图标右下偏移可由全局按钮内边距挤压 SVG 引起。核查[基础按钮](src/ui/primitives.css)及[多图切换几何断言](tests/prototype.spec.ts)。
- 副本步骤与个人提醒的标题长度曾不一致，导致合法步骤添加提醒时返回 400。普通提醒见[提醒校验](server/space/memberSchemas.ts)，副本步骤见[共享契约](shared/partnerSpaceContracts.ts)，验收见[到访照片与计划副本](docs/ui-audit.md#到访照片与计划副本验收)。
- 本机以常用城市上海、当日行程杭州实测 Open-Meteo，得到七天预报，当天取杭州、次日回到上海。跨时区与不可用时段的校验见[排期测试](server/planner.test.ts)。

- Leaflet 容器像素取整可能把近邻地点判成同址。最大缩放的边界见[聚合用例](tests/footprint-density.spec.ts)。
- 不同地图服务和手填地址可能把区名写入城市字段。混合地址归组见[足迹列表模型](src/services/footprintListModel.ts)及[区域筛选用例](tests/footprint-long-lists.spec.ts)。
- 足迹周图需覆盖 UTC 已跨日、当地仍为前一天的情形，见[足迹回顾用例](tests/footprint-long-lists.spec.ts)。

- 首次下载中的条目不会出现在 LRU 的 keys() 中。撤销可见性须同时处理未完成下载，见[缓存回归](src/services/resourceUsage.test.ts)。测试中开发服务器热更新会影响请求计数，按[隔离样本](docs/resource-audit.md)复测。

- 真机反馈表明安卓 Chrome 可能仅在手机振动模式下产生可感知的网页触感。接口接受请求与马达体感须分开验收。默认暖米陶土以缺省主题属性表示，见[主题入口](src/components/ThemeService.tsx)。
- 评估提醒延迟需分开测量点击至界面变化与写入响应。浏览器并行编译时首帧也可能超过 200ms，单次自动化点击耗时不能代表手机表现。见[慢网验收](tests/reminder-response.spec.ts)。
- [记忆入口](src/features/memories/MemorySection.tsx)根据空间状态切换布局。验收正式版记忆页时使用隔离的双人测试空间并对齐主题，未入空间的本机示例页不能作为对照。
- 移动浏览器测试确认，服务端写入后丢失回执会触发重放，照片和记录都需要稳定编号。见[重放验收](tests/offline.spec.ts)及[空间隔离测试](server/space/offline.test.ts)。
- 横向滚动的提案条会保留原偏移量，新增提案时需同步重置滚动起点并对齐吸附内边距，见[新建 DLC 验收](tests/prototype.spec.ts)。
- [记忆与周摘要的景深](src/ui/primitives.css)作用在页面容器，弹窗本身只提供遮罩。手机与桌面浏览器均测得背景缩放至 95.5%。
- [灵感定位](src/components/TodayInspirationControls.tsx)与足迹位置共享独立。仅在组件内标记手填城市会在侧栏关闭后失效，刷新后的选择由[定位回归](tests/prototype.spec.ts)验证。
- [左侧悬浮栏](src/features/ideas/rail.css)与正文共用一行网格。分成两行时即使工具栏高度为零，行间距仍会让首日日期偏低。
- 纵向任务列表内的旧横滑容器若保留 `touch-action: pan-x`，从卡片起滑会阻断纵向手势。用[触屏回归](tests/ideas-interaction.spec.ts)检查首尾卡片与背景位置。
- 主目录的本机 AI 配置会影响[未配置 AI 的服务端用例](server/partnerSpace.test.ts)。Linux 下使用 `DOTENV_CONFIG_PATH=/dev/null AI_API_KEY="" npm run test:server` 隔离环境，避免测试调用真实 AI。

- [安静提醒](shared/reminder.ts)关联的步骤可能由两人共用。仅移除提醒和完成步骤必须分别校验[本机投影](src/services/outboxProjection.ts)与[空间写入](server/partnerSpace.ts)。[回归入口](docs/ui-audit.md#连续阅读和手势验收)。

- 验证吸顶工具的阅读位置时，定位器点击会自动滚动到留白区。用[移动端坐标触摸](tests/ideas-interaction.spec.ts)测量开关面板前后的滚动量。

- 历史手工地点可能没有地图编号。[保存分支](src/features/footprints/FootprintView.tsx)和[回归用例](tests/prototype.spec.ts)覆盖此类地点。旧单分归属及双人均分见[足迹决策](docs/adr/0041-footprint-place-search.md#到访记录)。
