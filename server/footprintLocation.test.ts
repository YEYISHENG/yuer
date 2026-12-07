import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { InMemoryPartnerSpaceStore, validateV2StoreSnapshot } from "./partnerSpace";

describe("server footprint location", () => {
  it("只允许实时模式写入位置，并按成员模式过滤可见位置", () => {
    const store = new InMemoryPartnerSpaceStore();
    const space = store.createSpace({ creatorName: "我" });
    const owner = space.members[0];
    const invitation = store.createInvitation({ spaceId: space.id, memberId: owner.id });
    const joined = store.acceptInvitation({ code: invitation.code, displayName: "TA" });

    assert.throws(
      () =>
        store.updateFootprintLocation({
          spaceId: space.id,
          memberId: owner.id,
          lat: 31.23,
          lng: 121.47,
          accuracyMeters: 12,
          coordinateSystem: "wgs84"
        }),
      /只有实时足迹共享模式/
    );

    store.updateFootprintMode({ spaceId: space.id, memberId: owner.id, mode: "realtime", confirmRealtime: true });
    const location = store.updateFootprintLocation({
      spaceId: space.id,
      memberId: owner.id,
      lat: 31.23,
      lng: 121.47,
      accuracyMeters: 12,
      coordinateSystem: "wgs84"
    });
    assert.equal(location.memberId, owner.id);

    const partnerView = store.listContent(space.id, joined.member.id);
    assert.equal(partnerView.footprintLocations.length, 1);
    assert.equal(partnerView.footprintLocations[0].lat, 31.23);

    store.updateFootprintMode({ spaceId: space.id, memberId: owner.id, mode: "paused" });
    const pausedPartnerView = store.listContent(space.id, joined.member.id);
    assert.equal(pausedPartnerView.footprintLocations.length, 0);
  });

  it("快照导出和导入保留最新位置", () => {
    const store = new InMemoryPartnerSpaceStore();
    const space = store.createSpace({ creatorName: "我" });
    const memberId = space.members[0].id;
    store.updateFootprintMode({ spaceId: space.id, memberId, mode: "realtime", confirmRealtime: true });
    store.updateFootprintLocation({
      spaceId: space.id,
      memberId,
      lat: 39.9,
      lng: 116.4,
      accuracyMeters: 8,
      coordinateSystem: "wgs84"
    });

    const restored = new InMemoryPartnerSpaceStore();
    restored.importSnapshot(store.exportSnapshot());

    assert.equal(restored.getSnapshotCounts().footprintLocations, 1);
    assert.equal(restored.listContent(space.id, memberId).footprintLocations[0].lng, 116.4);
  });

  it("超过一分钟的快照不会继续出现在可见内容中", () => {
    const store = new InMemoryPartnerSpaceStore();
    const space = store.createSpace({ creatorName: "我" });
    const memberId = space.members[0].id;
    store.updateFootprintMode({ spaceId: space.id, memberId, mode: "realtime", confirmRealtime: true });
    const snapshot = store.exportSnapshot();
    snapshot.footprintLocations = [
      {
        spaceId: space.id,
        memberId,
        lat: 31.23,
        lng: 121.47,
        accuracyMeters: 10,
        coordinateSystem: "wgs84",
        updatedAt: new Date(Date.now() - 61_000).toISOString()
      }
    ];
    store.importSnapshot(snapshot);

    assert.equal(store.listContent(space.id, memberId).footprintLocations.length, 0);
  });

  it("足迹区域保留百度 POI 的坐标系", () => {
    const store = new InMemoryPartnerSpaceStore();
    const space = store.createSpace({ creatorName: "我" });
    const memberId = space.members[0].id;

    const area = store.createFootprintArea({
      spaceId: space.id,
      memberId,
      visibility: "private",
      name: "小街咖啡",
      note: "杭州 河滨路 18 号",
      center: { lat: 30.28, lng: 120.17, coordinateSystem: "bd09" as const },
      radiusMeters: 120,
      source: "manual"
    });

    assert.equal(area.center.coordinateSystem, "bd09");
    assert.equal(store.listContent(space.id, memberId).footprintAreas[0].center.coordinateSystem, "bd09");
  });

  it("地点介绍、实拍封面和两位成员各自的游玩备注随共享足迹保存", () => {
    const store = new InMemoryPartnerSpaceStore();
    const space = store.createSpace({ creatorName: "我" });
    const owner = space.members[0];
    const invitation = store.createInvitation({ spaceId: space.id, memberId: owner.id });
    const partner = store.acceptInvitation({ code: invitation.code, displayName: "TA" }).member;
    const photo = store.createMediaAsset({
      id: "cover-1",
      spaceId: space.id,
      memberId: owner.id,
      kind: "image",
      url: `/api/v2/spaces/${space.id}/media-assets/cover-1/file`,
      title: "我们点的甜品",
      storage: "local",
      filename: "cover-1.jpg",
      mimeType: "image/jpeg",
      size: 24
    });
    const area = store.createFootprintArea({
      spaceId: space.id,
      memberId: owner.id,
      visibility: "private",
      name: "小街咖啡",
      note: "杭州 河滨路 18 号",
      description: "藏在河边的小咖啡馆，招牌是手冲咖啡。",
      category: "餐饮",
      detailUrl: "https://map.baidu.com/example",
      center: { lat: 30.28, lng: 120.17, coordinateSystem: "bd09" },
      radiusMeters: 120,
      source: "manual",
      coverMediaAssetId: photo.id
    });

    store.updateFootprintAreaVisitNote({
      spaceId: space.id,
      memberId: owner.id,
      areaId: area.id,
      content: "雨天坐在窗边，桂花拿铁很好喝。"
    });
    assert.throws(
      () => store.updateFootprintAreaVisitNote({
        spaceId: space.id,
        memberId: partner.id,
        areaId: area.id,
        content: "不应写入私密地点。"
      }),
      /不可访问/
    );
    const privateViewForPartner = store.listContent(space.id, partner.id).footprintAreas;
    assert.equal(privateViewForPartner.some((item) => item.id === area.id), false);

    store.sharePrivateFootprintArea({ spaceId: space.id, memberId: owner.id, areaId: area.id, confirmShared: true });
    store.updateFootprintAreaVisitNote({
      spaceId: space.id,
      memberId: partner.id,
      areaId: area.id,
      content: "店里很安静，想下次再来。"
    });

    const ownerView = store.listContent(space.id, owner.id);
    const partnerView = store.listContent(space.id, partner.id);
    const sharedArea = ownerView.footprintAreas.find((item) => item.id === area.id);
    const sharedCover = partnerView.mediaAssets.find((item) => item.id === photo.id);
    assert.equal(sharedArea?.description, "藏在河边的小咖啡馆，招牌是手冲咖啡。");
    assert.equal(sharedArea?.category, "餐饮");
    assert.equal(sharedArea?.detailUrl, "https://map.baidu.com/example");
    assert.equal(sharedArea?.center.coordinateSystem, "bd09");
    assert.deepEqual(sharedArea?.visitNotes?.map((note) => note.memberId).sort(), [owner.id, partner.id].sort());
    assert.equal(sharedCover?.visibility, "shared");
    assert.equal(sharedCover?.parentType, "footprint");
    assert.equal(sharedCover?.parentId, area.id);
    assert.equal(store.getVisibleMediaAsset({ spaceId: space.id, memberId: partner.id, mediaAssetId: photo.id }).id, photo.id);
    assert.equal(validateV2StoreSnapshot(store.exportSnapshot()).issues.length, 0);
  });

  it("地点收藏按成员私密保存、幂等更新并随备份恢复", () => {
    const store = new InMemoryPartnerSpaceStore();
    const space = store.createSpace({ creatorName: "我" });
    const owner = space.members[0];
    const invitation = store.createInvitation({ spaceId: space.id, memberId: owner.id });
    const partner = store.acceptInvitation({ code: invitation.code, displayName: "TA" }).member;
    const place = {
      placeId: "baidu-poi-1",
      name: "河边咖啡店",
      address: "河滨路 18 号",
      city: "杭州",
      category: "餐饮",
      representativeImageUrl: "https://map.baidu.com/images/cafe.jpg",
      center: { lat: 30.28, lng: 120.17, coordinateSystem: "bd09" as const }
    };

    const ownerSave = store.saveFootprintFavorite({ spaceId: space.id, memberId: owner.id, ...place });
    const ownerFavorite = ownerSave.footprintFavorite;
    const duplicateOwnerSave = store.saveFootprintFavorite({
      spaceId: space.id,
      memberId: owner.id,
      ...place,
      name: "河边咖啡店（更新）"
    });
    const partnerFavorite = store.saveFootprintFavorite({ spaceId: space.id, memberId: partner.id, ...place }).footprintFavorite;

    assert.equal(ownerSave.created, true);
    assert.equal(duplicateOwnerSave.created, false);
    assert.equal(duplicateOwnerSave.footprintFavorite.id, ownerFavorite.id);
    assert.equal(duplicateOwnerSave.footprintFavorite.name, "河边咖啡店（更新）");
    assert.notEqual(partnerFavorite.id, ownerFavorite.id);
    assert.deepEqual(store.listContent(space.id, owner.id).footprintFavorites.map((favorite) => favorite.id), [ownerFavorite.id]);
    assert.deepEqual(store.listContent(space.id, partner.id).footprintFavorites.map((favorite) => favorite.id), [partnerFavorite.id]);
    assert.equal(validateV2StoreSnapshot(store.exportSnapshot()).issues.length, 0);

    const restored = new InMemoryPartnerSpaceStore();
    restored.importSnapshot(store.exportSnapshot());
    assert.deepEqual(restored.listContent(space.id, owner.id).footprintFavorites, store.listContent(space.id, owner.id).footprintFavorites);
    assert.throws(
      () => restored.removeFootprintFavorite({ spaceId: space.id, memberId: partner.id, favoriteId: ownerFavorite.id }),
      /不可访问/
    );
    restored.removeFootprintFavorite({ spaceId: space.id, memberId: owner.id, favoriteId: ownerFavorite.id });
    assert.deepEqual(restored.listContent(space.id, owner.id).footprintFavorites, []);
  });
});
