# 与尔开发约定

- 共享协作规则见 [AGENTS.md](AGENTS.md)。主工作目录跟踪 `main`，并行任务优先[复用已有工作目录](docs/dev-setup.md#复用工作目录)。
- 需求与设计见 [产品文档](docs/prd-v3.md) 和 [架构决策](docs/adr/)；运行和发布见 [开发环境](docs/dev-setup.md)。
- 使用同一套共享空间契约和权限检查，前端功能域复用公共服务。迁移脚本与云函数通过云端发布流程更新。
- 界面规范及主题、组件入口见 [DESIGN.md](DESIGN.md)。逐页迁移时将已统一的样式表纳入[字号与间距检查](tests/typography.spec.ts)。
- 维护 [KNOWLEDGE.md](KNOWLEDGE.md) 与 [PROGRESS.md](PROGRESS.md)，不记录密钥、登录链接、邀请码或用户的真实位置。

- 用户已授权与尔后续开发默认按[协作规则](AGENTS.md)完成审查、回归和 PR 检查后直接上线，交付正式站点。单次另有指定时遵循当次要求。此授权不包含访问真实用户数据。
- 记录归档和前台增量同步共享[浏览契约](shared/recordBrowsing.ts)。首次空间加载与云端事务仍使用空间快照，性能验收应区分首次加载、轮询响应和页面渲染。
- 计划灵感的可见范围以[产品约定](docs/prd-v3.md)为准。检查私密输入时同时覆盖模型请求、联网检索、对方视图和快照恢复，入口见[今日灵感](docs/dev-setup.md#今日灵感)。
- 足迹地图交互见 [ADR-0041](docs/adr/0041-footprint-place-search.md)，聚合与同址选点见[移动端用例](tests/footprint-density.spec.ts)。

- 资源审计与云端验收见[审计入口](docs/resource-audit.md)。私有频道只传变更提示，读取内容仍走原有鉴权接口。

- 触感与动效按[设计规范](DESIGN.md#触感反馈)选择，浏览器振动仅由[共享入口](src/ui/feedback.ts)调用。
- 安静提醒的待同步状态与失败恢复统一由[提醒操作](src/features/records/useReminderActions.ts)管理，输入校验见[共享契约](shared/reminder.ts)。
- 双人空间的本地写入统一从[待同步队列](src/services/useOutbox.tsx)进入，分别维护[界面投影](src/services/outboxProjection.ts)与[云端提交](src/services/outboxDelivery.ts)。授权、共享删除审批和终止副本仍须等待服务器确认。
