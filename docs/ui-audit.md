# 五页界面审计与实施提案

设计规则见 [DESIGN.md](../DESIGN.md)。本次基线取自设置页工作树的本机初始体验，包含示例内容。此处保留改造前的测量基线，实施状态见[开发进度](../PROGRESS.md)。

## 双人手账验收入口

- [首页封面](../src/features/records/JournalCover.tsx)、[共享记录](../src/features/records/RecordFeed.tsx)、[前台同步](../src/features/records/useRecordSync.ts)和[手机视口验收](../tests/weekly-review.spec.ts)。
- [可见范围内搜索](../src/features/memories/MemoryJournal.tsx)、[编辑状态](../src/features/memories/MemoryJournalEditor.tsx)、[弹窗关闭策略](../src/components/AppModal.tsx)和[双人流程](../tests/prototype.spec.ts)。

## 六套规范如何取舍

| 官方参考 | 与尔采用的判断 |
| --- | --- |
| [Apple HIG 排版](https://developer.apple.com/design/human-interface-guidelines/typography) | 通过有限的文字样式表达层级。中文短标题保留衬线，长记录优先保障阅读和字号放大。 |
| [Atlassian 间距](https://atlassian.design/foundations/spacing/) | 把反复出现的间距交给共享变量，先按用途归类，再迁移数值相近的声明。 |
| [Ant Design 栅格](https://ant.design/components/grid/) | 采用随可用宽度调整列距和换行的方式。手机保持单列，表单操作区空间不足时纵向排列。 |
| [IBM Carbon 2x Grid](https://www.carbondesignsystem.com/building-blocks/foundations/2x-grid/overview) | 在周回顾、月度统计中共享列和边界，图表内部按日期数量分列。 |
| [Material 3 列表](https://m3.material.io/components/lists/guidelines) | 让标签、辅助信息和尾部操作有固定位置，长值换行，整行可点击。优先用于设置。 |
| [Fluent 2 布局](https://fluent2.microsoft.design/layout) | 用距离表达亲疏关系，为图标视觉居中保留小幅修正。 |

## 实测基线

移动尺寸 Chromium，视口宽 320、393、520，高 852 CSS 像素。每个宽度分别加载四套主题，通过底栏进入五页，开启减少动效。60 组主滚动容器的 scrollWidth 均未超过 clientWidth。该检查无法排除子元素裁切。外部资源被隔离，本机 API 未运行，地图呈现备用底图。双人数据、真实地图、系统字体放大和真机触控需在后续页面验收中覆盖。

以下高度来自 393 宽的暖米陶土页面，测量对象为按钮自身。命中区需另测。各页标题左边线在 320 和 393 宽时均为 12px，在 520 宽时均为 16px。建议沿用此响应式边距，避免把窄屏内容再压缩到固定 20px 边距内。

| 顺序与入口 | 观察 | 改造与验收 |
| --- | --- | --- |
| 1 [设置](../src/features/settings/SettingsView.tsx) | 分组标题 21px，贴近上一组分隔线。创建与加入两个按钮紧邻。新分组、尾部值和操作组类名缺少配套[样式](../src/components/settings.css)。 | 先统一分组、行尾值、箭头和按钮间距。检查未加入、等待加入、两人到齐三态及长空间名。 |
| 2 [记录](../src/features/records/WeeklyReview.tsx) | 320、393 宽时标题为 26px，其余四页为 28px。记录使用普通 h1，命中[窄屏规则](../src/styles.css)，想法、记忆、设置使用共享标题类，足迹有[独立标题样式](../src/components/footprint/footprintMap.css)。空周仍列出五组提示。 | 统一页头，窄屏操作换行。空周合并重复提示，归档与摘要并列，发布入口见想法页。五组内容与周界见[记录页专项](../tests/weekly-review.spec.ts)，提醒弹窗见[跨页回归](../tests/prototype.spec.ts)。 |
| 3 [想法](../src/features/ideas/IdeasRail.tsx) | 共享正文常驻，侧栏与正文共用窄屏空间。 | 验证[纯附件发布与作者删除](../tests/prototype.spec.ts)、[完成任务双方删除](../server/partnerSpace.test.ts)、展开互斥、任务档案切换高度、折纸收信、灵感慢网恢复与手填城市优先，见[交互回归](../tests/prototype.spec.ts)。 |
| 4 [记忆](../src/features/memories/MemoryJournal.tsx) | 初始页私密与共享各有空提示，下方又出现搜索无结果提示。整理与新建按钮均高 36px。 | 区分初次使用和筛选无结果。保留可见范围及计数，验证长书名、清除筛选、私密与共享切换。 |
| 5 [足迹](../src/features/footprints/FootprintView.tsx) | 搜索按钮高 38px，定位、地图风格、全屏按钮高 40px。地图和统计图同时需要紧凑布局。 | 扩大独立点击区域，检查相邻按钮与地图拖动的边界。验证全屏返回、长地点名、空月、跨月对齐和底栏遮挡。 |

## 共享层先行

用 PostCSS 遍历 src 下全部 CSS 声明，按属性统计值含 px 或 rem 且未引用 var() 的声明。字号 300/372，gap 311/350，padding 223/286，圆角 166/283。分母为该属性声明总数。统计包含几何尺寸与媒体查询，用来确定审查范围，不能直接当作违规总数。

1. 先补页头、设置行及点击区域回归用例，复用现有主题、基础样式和导航。用字号角色替换同用途的局部值。间距优先复用现有四档，组间距候选 24px，大区块候选 32px，出现明确用途再引入 20px 和 40px。
2. 将重复的按压、切页和弹窗时长按行为归类，统一退出动画与卸载时机。保留减少动效路径。静态检查优先覆盖新改动的字号与间距，图表和地图按属性核对几何用途。
3. 按表中顺序逐页交付。每页先测当前差距，再实现，使用同一数据做截图对照和交互回归。每页确认后进入下一页。发布前按[协作指南](../AGENTS.md)完成完整回归。

## 长期浏览与留言验收

- [留言接收与确认](../server/partnerSpace.ts) · [快照字段](../server/space/snapshotSchema.ts) · [前台同步](../src/services/useSpaceSync.ts) · [离线确认](../src/services/useCommentUnread.ts) · [阅读位置](../src/features/records/useCommentWindow.ts)
- [归档检索与分块](../shared/recordBrowsing.ts) · [归档窗口](../src/services/useRecordArchive.ts) · [集合控件](../src/ui/Collection.tsx) · [分类总览](../src/features/memories/MemoryJournal.tsx) · [提案](../src/features/ideas/ProposalSection.tsx)
- [双人未读、窄屏书影音、偏好与日期回看](../tests/prototype.spec.ts) · [到访历史](../tests/footprint-long-lists.spec.ts) · [权限与千条数据](../server/partnerSpace.test.ts)

## 到访照片与计划副本验收

- [多图切换](../src/components/footprint/FootprintVisitDetail.tsx) · [副本详情](../src/features/ideas/ProposalDetailModal.tsx) · [下一步选择](../src/features/ideas/proposalStages.ts) · [移动端交互用例](../tests/prototype.spec.ts)
- [共享契约](../shared/partnerSpaceContracts.ts) · [双人协作与提醒联动](../server/partnerSpace.test.ts) · [AI 拆解解析](../server/aiMemory.test.ts)

## 触感与动效验收

- [悬浮转筒](../DESIGN.md#转筒与消散) · [交互验收](../tests/interaction.spec.ts) · [数值与触感边界](../src/ui/interaction.test.ts) · [表单选择与确认](../tests/helpers/uiPickers.ts)
- 用[原位瓦解测试](../tests/reminder-response.spec.ts)检查文字和留白，用[轨迹测试](../src/ui/interaction.test.ts)核对下落加速、回弹和空中振动留白。真机另验回弹手感。
- [慢网提醒与底栏碰撞](../tests/reminder-response.spec.ts) · [绽放与回弹轨迹](../src/ui/sand.ts) · [流沙渲染](../src/ui/effects.ts) · [八种触感](../DESIGN.md#触感反馈)

## 珍珠磨砂与移除反馈

- [弹窗材质、提案首位和清单移除](../tests/prototype.spec.ts)与[底栏微光像素检查](../tests/reminder-response.spec.ts)使用隔离测试数据。新建 DLC 后刷新检查首位，验证任务卡纵向排列、标题与图标对齐。

## 本机保存与重连

- 通过[浏览器验收](../tests/offline.spec.ts)检查离线保存、刷新恢复和回执丢失，通过[双人到访](../tests/prototype.spec.ts)检查冲突后查看、下载和放弃修改，通过[慢网提醒](../tests/reminder-response.spec.ts)检查失败恢复和流沙落点。
- 首次登录需联网。页面关闭期间暂停提交，同账号重新打开后恢复。清除站点数据会清除未同步修改。实时位置不在离线快照中，已上传的照片不保证离线可读。

## 即时反馈与本周摘要

- [慢网与拖动验收](../tests/prototype.spec.ts)覆盖灵感确认触感、提案放弃失败恢复、单排到访分组的鼠标与触屏拖动。
- [周回顾验收](../tests/weekly-review.spec.ts)覆盖自然周图表、近七天摘要、弹窗缩放与失败重试。
- [想法交互验收](../tests/ideas-interaction.spec.ts)覆盖长正文悬浮、从任务卡起滑和[发布弹层](../src/features/ideas/IdeaComposer.tsx)的可视区域变化。真机另测输入法候选条展开、切换与收起。
- [灵感接下与到访](../tests/prototype.spec.ts)覆盖慢网下的[双剑收光](../src/features/ideas/questFlight.ts)、失败恢复、记忆分类选择及[到访详情折叠](../src/components/footprint/FootprintVisits.tsx)。触感强度需在开启震动的安卓设备上复核。

## 连续阅读和手势验收

- [想法和图表](../tests/ideas-interaction.spec.ts)覆盖双图标吸顶复位、任务卡起滑、键盘、按日归档、[常驻年月滚轮](../src/features/records/ArchiveWheels.tsx)跨年及触感调用、横向探读和空记忆。
- [跨页验收](../tests/prototype.spec.ts)覆盖接下后慢网占位、灵感切换与确认、提醒编辑与撤销、照片拖动与大图。照片手势见[共享指针处理](../src/ui/useHorizontalDrag.ts)，灵感横滑与上滑见[灵感画廊](../src/features/ideas/InspirationDeck.tsx)。
- [双人记忆提示](../tests/shared-memory-notices.spec.ts)验证按卡片消除和纪念日分类入口。[双方共同编辑到访](../server/partnerSpace.test.ts)验证独立评分、备份恢复与并发版本。
- [提醒写入边界](../server/partnerSpace.test.ts)校验仅本人可编辑，单独移除提醒不完成关联步骤。发布时先部署云函数，再发布网页。

## 主题融景验收

[切换矩阵](../tests/theme-flow.spec.ts)覆盖五套主题间的 20 个方向、保存、遮罩、画布清理和缺少视图转场接口的浏览器。[交互测试](../tests/interaction.spec.ts)核对实际绘制、无震动和减少动效。录屏检查明暗交替时屏幕四角不露底，底栏高光自然消退，连续换色无残留。
