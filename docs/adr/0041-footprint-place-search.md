# ADR-0041 足迹地点搜索保存为私密纪念

## 状态

已采用。

## 决策

用户可以输入部分地点名称，或直接点击地图查询附近 POI。地图点选和搜索候选点击都打开同一个地点详情弹窗；用户可在弹窗收藏/取消收藏或点亮/取消点亮。收藏仅对本人可见。同一地点的点亮与收藏共用一个标记，星标表示收藏。相邻地点在地图上按地点数聚合，点击后放大或从列表选择。两种底图共用[地点标记布局](../../src/components/footprint/PlaceMarkers.tsx)。

已点亮地点列表项打开编辑弹窗，在同一表单中编辑当前成员备注和地点封面；点击遮罩/Escape/取消关闭时放弃未保存编辑，保存按钮统一提交修改。地点详情只展示地图 provider 返回的信息，不补写 provider 未提供的介绍或图片。地点封面、到访照片和代表图的展示见[封面组件](../../src/components/footprint/FootprintVisits.tsx)。地点游玩备注分别按成员保存。私密地点通过既有共享操作转为双方可见，封面随地点可见性管理。地图右下角的定位按钮在实时共享关闭时也可用，点击后请求浏览器当前位置并重置地图视野。

百度地点搜索返回的 BD-09 坐标必须显式标记为 BD-09。地图 adapter 按坐标系渲染和转换，不能将其当作浏览器 WGS-84 坐标。

## 到访记录

地点承载地图标记，每次到访承载当天的照片和感受。[到访表单](../../src/components/footprint/FootprintVisits.tsx)可改选仅存私密地点，不发布记录或照片。双方只能改自己的分数，旧单分按记录作者归属，均分规则见[共享评分](../../shared/footprintVisit.ts)。记录到访时明确选择共享，服务端复用同一空间内的共享地点，同时写入一条共享记录。地点的私密备注和封面沿用各自的权限。撤下共享地点时，从到访中解除地图关联，历史记录仍可回看。

记录人可从到访详情编辑或确认删除。编辑保留同一条记录及其地点关联。共享到访删除后从双方的到访历史和共享记录中移除，清理专属照片并解除来源关联。

一次出行可以包含跨日期的到访。到访未填写出行名时，「按出行」按日期归组。地点数按地点去重，平均评分只统计已评分到访。想去清单可直接打开到访表单。回顾只读取当前空间真实到访，分组、排序和统计见 [到访回看实现](../../src/services/footprintVisitReview.ts)。

## 代码索引

- [高德搜索与逆地理编码](../../server/amap.ts) · [检索范围和距离排序](../../shared/placeSearch.ts) · [个人密钥](0042-personal-service-credentials.md)。高德 GCJ-02 只在服务适配中使用，保存时沿用当前地图支持的坐标系。

- 百度地点检索 adapter 位于 `src/services/baiduMapSdk.ts`；OpenStreetMap（Leaflet）默认底图搜索与逆地理编码位于 `src/services/osmMapService.ts`。两者共用 `FootprintPlace` 地点模型（支持 `bd09` 与 `wgs84`）与同一套地点详情弹窗。
- 私人收藏以成员和地点唯一。想去清单以空间和地点唯一，两位成员共用，状态及权限见 [地点收藏契约](../../shared/partnerSpaceContracts.ts) 与 [空间存储](../../server/partnerSpace.ts)。
- 本地 Demo 的照片 Blob 持久化位于 `src/services/localFootprintMedia.ts`；服务端照片复用 V2 媒体上传接口。
- 地图交互见[画布](../../src/components/footprint/MapCanvas.tsx)、[视野和全屏](../../src/components/footprint/MapViewport.tsx)与[检索范围](../../src/components/footprint/PlaceSearch.tsx)。地图视野与本人定位独立，查看到访不会开启位置共享。足迹搜索以本人定位为范围，界面仅保留关键词输入和搜索操作。高德与百度支持输入联想，定位不可用时提示开启权限。
- 地点列表和操作见[地点卡片](../../src/components/footprint/AreaCard.tsx)与[地点详情](../../src/components/footprint/FootprintPlaceDetails.tsx)。
- 地点纪念坐标系位于 `shared/partnerSpaceContracts.ts`。
- 服务端地点权限见 [统一空间存储](../../server/partnerSpace.ts)，请求契约与快照校验见 [ADR-0043](0043-feature-domain-modules.md)，HTTP 路由位于 `server/v3JourneyHttp.ts`。
- 到访入口和回看位于 [FootprintVisits.tsx](../../src/components/footprint/FootprintVisits.tsx)，元数据随 [共享记录契约](../../shared/partnerSpaceContracts.ts) 保存。
