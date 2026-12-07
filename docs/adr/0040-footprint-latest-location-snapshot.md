# ADR-0040 足迹只同步最新位置快照

## 状态

已采用。

## 决策

实时足迹共享期间，每名成员只向伴侣空间写入一条足迹位置快照。快照包含成员、经纬度、坐标系、定位精度和更新时间。暂停或关闭实时足迹时删除该成员的快照。

足迹位置快照用于地图当前展示和后续相遇判断，不保存连续路线历史。服务端只向伴侣空间成员返回本人快照和处于实时共享状态的另一方快照。

浏览器位置采集通过可停止的足迹位置 module 管理，服务端传输通过 HTTP adapter。地图读取共享内容中的位置快照，地图 provider 不直接访问位置接口。

双人空间通过单一开关分享当前位置。页面在位置同步成功后显示共享中。本地体验通过地图按钮定位自身。

## 代码索引

- 位置授权后的共享流程位于 [useFootprintSharing.ts](../../src/services/useFootprintSharing.ts)。
- 足迹位置共享契约位于 `shared/partnerSpaceContracts.ts`。
- 服务端位置权限和快照存储位于 `server/partnerSpace.ts`。
- HTTP 路由位于 `server/v3JourneyHttp.ts`。
- 前端 HTTP adapter 位于 `src/services/partnerSpaceClient.ts`。
