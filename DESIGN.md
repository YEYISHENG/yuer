# 与尔视觉规范

与尔是两个人记录生活、回看共同经历和商量下一次出行的地方。让日期、内容、作者和可见范围先被读到，整理工具和设置按需展开。沿用 [Porcelain Deck](https://stringers.io/styles/cards/porcelain-deck.md) 的纸面层次、低饱和配色与磨砂导航。产品边界见[需求](docs/prd-v3.md)。

## 设计决策与实现入口

下表规定组件如何选用样式。具体值由[主题变量](src/ui/theme.css)维护，新增用途先核对已有角色。缺少角色时先在共享层定义，页面只负责组合。

| 维度 | 选用规则 |
| --- | --- |
| 色彩 | [主题目录](src/components/ThemeService.tsx)中的配色共用一套语义。页面背景用 canvas，内容纸面用 paper，独立卡片用 surface，卡片内分区用 well 或分隔线。焦点、阴影和选中态随主题切换。禁止在页面写死品牌色。 |
| 信息层级 | 每页一个页标题。区块标题负责分组，卡片标题识别单条内容。正文承载记录，标签用于控件，注释用于日期和次要说明。各级依次使用 font-page-title、font-section-title、font-card-title、font-body、font-label、font-caption。 |
| 字体 | 中文短标题与突出统计数字用展示衬线，长文、表单、按钮和元信息用无衬线。正文用常规字重，标签用中等，关键内容用加粗。展示字重独立取值。加载入口见[字体注册](src/main.tsx)。 |
| 间距 | 以 4px 为步长，优先用 8px 的倍数。同一信息的图文距离小于列表行距，组间留白大于组内留白。页面左右边距由外壳统一提供，内部组件不重复叠加。 |
| 边界 | 控件、卡片、面板、弹窗分别使用对应圆角。相邻内容优先靠距离分组，单层卡片内避免再叠边框与阴影。胶囊用于操作、分段与分类，粉彩分类沿用 butter、sage、mist、blush，始终配文字。 |

## 组件与交互

- **页面与列表**　沿用[单列外壳](src/ui/primitives.css)。标题、首个区块和列表对齐同一条左边线。右侧信息过长时先换行，操作组可下移。底栏和安全区由滚动容器预留，末项必须能滚到无遮挡位置。
- **操作与状态**　每组决策最多一个实心主操作，次操作用轻底，低频操作用轻描边。触控目标以共享 control-height 为最小边长，紧凑图标可扩展命中区，邻近目标不得重叠。区分按下、焦点、选中、禁用、处理中和失败。共享、私密及危险操作须有文字提示。
- **弹窗与表单**　复用[弹窗与确认框](src/components/AppModal.tsx)和[日期选择器](src/components/DatePicker.tsx)。标签持续可见，错误在当前弹窗内显示。提交中防止重复操作，失败保留输入，返回只关闭最上层。
- **导航与动效**　复用[滑动胶囊](src/ui/GlassPillBar.tsx)及[导航动效](src/ui/glass.css)。按压只反馈当前操作，切页方向跟随导航顺序。减少动效模式下直接呈现最终状态，选中项仍可辨认。未读提示须通过主题语义令牌呈现（底栏用柔和磨砂数字微胶囊、卡片留言气泡用内联主题微光珠点），禁止写死刺眼纯红或硬边遮挡。
- **图表**　[柱图](src/ui/TimeBars.tsx)与[趋势图](src/ui/TimeTrend.tsx)共用[时间尺度](src/ui/timeScale.ts)。同一时间点上下对齐，保留单位和刻度，空缺与零值可区分。窄屏优先调整标签密度，保持文字可读。
- **例外**　边线、光学对齐、地图坐标与图表几何由对应组件管理。例外需说明视觉用途和验证方法，禁止借此增加页面专属字号或间距阶梯。

## 验收

所有主题的文字与实际合成背景对比度至少为 4.5:1。检查窄屏、常规手机和宽屏下的长文本、空态、有数据、加载失败、键盘焦点与减少动效。检查放大文字后的换行和触控区域。以相同数据、视口和主题做改造前后对照。

玫瑰夜雾的弧形光带置于记录页底部，避免和图表数据重叠。正文保持清晰，仅突出主操作、选中项与数据柱。记录页见[本周回顾与安静提醒](src/features/records/WeeklyReview.tsx)、[记录页专项](tests/weekly-review.spec.ts)。设置页样板见[行与分组](src/features/settings/SettingsView.tsx)、[空间状态](src/components/PartnerSpaceSettings.tsx)和[设置样式](src/components/settings.css)。共享标题、操作行、弹窗与页面外壳由[基础样式](src/ui/primitives.css)维护。

已有检查见[字号、字重与间距](tests/typography.spec.ts)、[主题与业务流程](tests/prototype.spec.ts)、[设置弹窗](tests/settings.spec.ts)和[足迹长列表](tests/footprint-long-lists.spec.ts)。逐页差距与验收顺序见[五页审计](docs/ui-audit.md)。
