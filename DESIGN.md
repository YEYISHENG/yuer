# 与尔视觉规范

采用 Stringers 的 [Porcelain Deck](https://stringers.io/styles/cards/porcelain-deck.md) 与 [Craft Floor](https://stringers.io) 原则，以[主题色板](src/ui/theme.css)统一管理四套主题（暖米陶土、鼠尾草茶、樱雾奶茶、海盐静夜）。

- **四层明度与色相统一**：每套主题独立定义 `canvas → paper → surface → well` 四层色阶、主题主操作色（`action-fill`）、主题色相阴影（`shadow-rgb`）与焦点环，全站禁止散落硬编码陶土色或跨主题暖棕阴影。
- **拒绝白框套白框**：页面模块优先直接在 `paper` 纸面上排布单层 `surface` 卡片，卡片内部以无边框 `well` 柔块或细分隔线组织信息，不做多层边框嵌套。
- **语义粉彩胶囊**：沿用 Porcelain Deck 的低饱和粉彩语义色（`chip-butter` / `chip-sage` / `chip-mist` / `chip-blush`），用于提案分类（主线 / 支线 / DLC）与记忆归类（偏好 / 计划 / 纪念日 / 我们的梗），让界面清新有呼吸感而不花哨。
- **主次动作清晰**：每组决策操作明确区分主实心胶囊（`action-fill`）、次轻底色胶囊（`accent-soft`）与轻量描边按钮；底部胶囊导航与子标签选中态呼应当前主题色相，所有文字在四套主题下保持 ≥ 4.5:1 对比度。
- **字体与图表**：中文短标题与统计数字用衬线，正文、表单与元信息用无衬线；周柱图与月趋势图随当前主题着色并保留纵轴单位与刻度。

实现入口见 [theme.css](src/ui/theme.css)、[primitives.css](src/ui/primitives.css) 和 [styles.css](src/styles.css)。

记录页见[本周回看与安静提醒](src/features/records/WeeklyReview.tsx)和[日期选择器](src/components/DatePicker.tsx)。
