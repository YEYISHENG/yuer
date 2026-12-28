# 与尔视觉规范

采用 Stringers 的 [Porcelain Deck](https://stringers.io/styles/cards/porcelain-deck.md)，以现有[足迹回顾](src/components/footprint/FootprintReview.tsx)为数据图表基准。

- 五项底部导航沿用产品结构，统一胶囊外框和中性选中态。默认用瓷白，原有主题仍可切换。
- 中文短标题和统计数字用衬线，正文、表单与元信息用无衬线。记录按日期排版，辅助线用于分隔相邻内容。
- 叠卡用于待决定的正式提案；草稿、记忆列表与设置按行阅读。照片沿用记录关联的图片。
- 周计数与月趋势沿用共享图表样式。颜色区分当前时间或选中值，缺失样本在时间轴留下间隔。

实现入口见[主题标记](src/ui/theme.css)、[共享组件样式](src/ui/primitives.css)和[样式索引](src/styles.css)。
