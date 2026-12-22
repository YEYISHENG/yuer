# ADR-0043 功能域模块与统一空间事务

## 状态

已采用。以 Beta.13 为协作基线。

## 决策

按功能域维护页面展示与交互。跨页导航、当前账号与空间状态的协调仍在 App，后续独立 PR 逐步收拢各领域状态与操作。设置和足迹的既有独立组件继续复用。

后端请求校验按领域拆分，快照校验独立。统一空间存储类继续管理成员权限、跨领域写入和快照提交，避免将同一空间拆成独立写入源。

## 代码索引

- [记录及回顾](../../src/features/records/) · [想法与灵感](../../src/features/ideas/) · [记忆](../../src/features/memories/) · [足迹](../../src/features/footprints/) · [公共展示契约](../../src/features/shared/)
- 设置入口与配置组件见 [ADR-0042](0042-personal-service-credentials.md)。
- [请求契约与快照校验](../../server/space/) · [统一空间存储](../../server/partnerSpace.ts) · [领域契约](../../shared/partnerSpaceContracts.ts)
