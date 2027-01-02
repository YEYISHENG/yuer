import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import type { Server } from "node:http";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createApp } from "./index.js";
import { FileBackedPartnerSpaceStore } from "./filePartnerSpaceStore.js";
import { InMemoryPartnerSpaceStore, type V2MemoryCard } from "./partnerSpace.js";
import { validateV2StoreSnapshot } from "./space/snapshotValidation.js";

type JsonResponse<T> = {
  status: number;
  body: T;
};

describe("partner space v2 api", () => {
  const store = new InMemoryPartnerSpaceStore();
  const tokens = new Map<string, string>();
  const mediaDirectory = mkdtempSync(join(tmpdir(), "weixin-api-test-media-"));
  const app = createApp({
    partnerSpaceStore: store,
    mediaUpload: {
      directory: mediaDirectory,
      directoryConfigured: false,
      maxBytes: 2 * 1024 * 1024
    }
  });
  let server: Server;
  let baseUrl = "";

  before(async () => {
    server = app.listen(0);
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const address = server.address();
    assert.ok(address && typeof address === "object");
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  after(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
    rmSync(mediaDirectory, { recursive: true, force: true });
  });

  it("空间身份由账号会话确定，且浏览器 API 不提供整库备份", async () => {
    const account = await post<{ session: { token: string } }>("/api/v2/accounts", { displayName: "我" });
    assert.equal(account.status, 201);
    const authenticated = { Authorization: `Bearer ${account.body.session.token}` };
    const created = await request<{ space: { id: string }; currentMember: { id: string } }>("/api/v2/spaces", {
      method: "POST",
      headers: { ...authenticated, "Content-Type": "application/json" },
      body: JSON.stringify({ spaceName: "会话校验" })
    });
    assert.equal(created.status, 201);
    const content = `/api/v2/spaces/${created.body.space.id}/content`;
    assert.equal((await request(content, { headers: authenticated })).status, 200);
    const memberId = created.body.currentMember.id;
    assert.equal((await request(content, { headers: { "x-member-id": memberId } })).status, 401);
    assert.equal((await request(`${content}?memberId=${memberId}`)).status, 401);
    assert.equal((await fetch(`${baseUrl}/api/v2/store/export`)).status, 404);
    assert.equal((await fetch(`${baseUrl}/api/v2/store/import`, { method: "POST" })).status, 404);
  });

  it("作品评论按成员分别保存，随可见范围隐藏，共享关联保持有效", async () => {
    const created = await createTestSpace<{ space: { id: string }; currentMember: { id: string } }>({
      creatorName: "甲", spaceName: "书影音与权限"
    });
    const spaceId = created.body.space.id;
    const ownerId = created.body.currentMember.id;
    const invite = await inviteTestMember<{ invitation: { code: string } }>({ spaceId, memberId: ownerId });
    const joined = await joinTestSpace<{ member: { id: string } }>({ code: invite.body.invitation.code, displayName: "乙" });
    const partnerId = joined.body.member.id;
    const base = `/api/v2/spaces/${spaceId}`;
    assert.equal((await request(`${base}/memories/work-search?kind=book&q=书`)).status, 401);
    const createdCard = await post<{ memory: V2MemoryCard }>(`${base}/memories`, {
      title: "看海", content: "", visibility: "shared",
      journal: { work: { title: "看海", kind: "book", links: [] }, progress: 26 },
      review: { text: "最喜欢第三章。", score: 4.5 }
    }, ownerId);
    assert.equal(createdCard.status, 201);
    const path = `${base}/memories/${createdCard.body.memory.id}`;
    const update = (memberId: string, data: object) => request<{ memory: V2MemoryCard }>(path, {
      method: "PATCH", headers: { ...memberSession(memberId), "Content-Type": "application/json" },
      body: JSON.stringify(data)
    });
    const reviewed = await update(partnerId, { review: { text: "想重读。", score: 5 }, reviews: { [ownerId]: { text: "冒名" } } });
    assert.equal(reviewed.status, 200);
    assert.equal(reviewed.body.memory.reviews?.[ownerId].text, "最喜欢第三章。");
    assert.equal(reviewed.body.memory.reviews?.[partnerId].text, "想重读。");
    assert.equal((await update(partnerId, { visibility: "private" })).status, 403);
    assert.equal((await update(ownerId, { visibility: "private" })).status, 200);
    const visible = await request<{ content?: { memories: V2MemoryCard[] }; memories?: V2MemoryCard[] }>(
      `${base}/content`, { headers: memberSession(partnerId) });
    assert.equal(visible.status, 200);
    const memories = visible.body.content?.memories ?? visible.body.memories;
    assert.deepEqual(memories, []);
    const sharedAgain = await update(ownerId, { visibility: "shared" });
    assert.equal(sharedAgain.status, 200);
    assert.equal(sharedAgain.body.memory.reviews?.[partnerId].text, "想重读。");
    assert.deepEqual(validateV2StoreSnapshot(store.exportSnapshot()).issues, []);
  });

  it("创建真实双人伴侣空间并接受邀请", async () => {
    const created = await createTestSpace<{
      space: { id: string; name: string; members: Array<{ id: string; displayName: string; role: string }> };
      currentMember: { id: string; displayName: string; role: string };
    }>({
      creatorName: "我",
      spaceName: "我们的第二版空间"
    });

    assert.equal(created.status, 201);
    assert.equal(created.body.space.name, "我们的第二版空间");
    assert.equal(created.body.space.members.length, 1);
    assert.equal(created.body.currentMember.displayName, "我");
    assert.equal(created.body.currentMember.role, "owner");

    const invitation = await inviteTestMember<{
      invitation: { code: string; status: string; spaceId: string; createdBy: string };
    }>({
      spaceId: created.body.space.id,
      memberId: created.body.currentMember.id
    });

    assert.equal(invitation.status, 201);
    assert.equal(invitation.body.invitation.status, "pending");
    assert.equal(invitation.body.invitation.spaceId, created.body.space.id);

    const accepted = await joinTestSpace<{
      space: { members: Array<{ id: string; displayName: string; role: string }> };
      member: { id: string; displayName: string; role: string };
      invitation: { status: string; acceptedBy: string };
    }>({
      code: invitation.body.invitation.code,
      displayName: "TA"
    });

    assert.equal(accepted.status, 200);
    assert.equal(accepted.body.space.members.length, 2);
    assert.equal(accepted.body.member.displayName, "TA");
    assert.equal(accepted.body.member.role, "partner");
    assert.equal(accepted.body.invitation.status, "accepted");
    assert.equal(accepted.body.invitation.acceptedBy, accepted.body.member.id);
  });

  it("支持本地账号 session 创建和加入 V2 伴侣空间", async () => {
    const ownerAccount = await post<{
      account: { id: string; displayName: string };
      session: { token: string; accountId: string };
    }>("/api/v2/accounts", {
      displayName: "阿叶"
    });
    assert.equal(ownerAccount.status, 201);
    assert.equal(ownerAccount.body.account.displayName, "阿叶");
    assert.equal(ownerAccount.body.session.accountId, ownerAccount.body.account.id);

    const sessionView = await request<{
      account: { id: string; displayName: string };
      session: { token: string };
      spaces: Array<{ id: string }>;
    }>("/api/v2/session", {
      headers: { Authorization: `Bearer ${ownerAccount.body.session.token}` }
    });
    assert.equal(sessionView.status, 200);
    assert.equal(sessionView.body.account.id, ownerAccount.body.account.id);
    assert.deepEqual(sessionView.body.spaces, []);

    const created = await request<{
      space: { id: string; members: Array<{ id: string; displayName: string; accountId?: string }> };
      currentMember: { id: string; displayName: string; accountId?: string };
    }>("/api/v2/spaces", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${ownerAccount.body.session.token}`
      },
      body: JSON.stringify({ spaceName: "真实账号的小空间" })
    });
    assert.equal(created.status, 201);
    assert.equal(created.body.currentMember.displayName, "阿叶");
    assert.equal(created.body.currentMember.accountId, ownerAccount.body.account.id);

    const boundSessionView = await request<{
      spaces: Array<{ id: string; members: Array<{ accountId?: string }> }>;
    }>("/api/v2/session", {
      headers: { Authorization: `Bearer ${ownerAccount.body.session.token}` }
    });
    assert.equal(boundSessionView.status, 200);
    assert.equal(boundSessionView.body.spaces.length, 1);
    assert.equal(boundSessionView.body.spaces[0].id, created.body.space.id);
    assert.ok(boundSessionView.body.spaces[0].members.some((member) => member.accountId === ownerAccount.body.account.id));

    const repeatCreate = await request<{ code: string; message: string }>("/api/v2/spaces", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${ownerAccount.body.session.token}`
      },
      body: JSON.stringify({ spaceName: "第二个空间" })
    });
    assert.equal(repeatCreate.status, 409);
    assert.equal(repeatCreate.body.code, "ACCOUNT_ALREADY_BOUND");

    const invitation = await request<{ invitation: { code: string; createdBy: string } }>("/api/v2/invitations", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${ownerAccount.body.session.token}`
      },
      body: JSON.stringify({ spaceId: created.body.space.id })
    });
    assert.equal(invitation.status, 201);
    assert.equal(invitation.body.invitation.createdBy, created.body.currentMember.id);

    const partnerAccount = await post<{
      account: { id: string; displayName: string };
      session: { token: string };
    }>("/api/v2/accounts", {
      displayName: "小林"
    });
    const accepted = await request<{
      space: { members: Array<{ id: string; accountId?: string; displayName: string }> };
      member: { id: string; accountId?: string; displayName: string };
    }>("/api/v2/invitations/accept", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${partnerAccount.body.session.token}`
      },
      body: JSON.stringify({ code: invitation.body.invitation.code })
    });
    assert.equal(accepted.status, 200);
    assert.equal(accepted.body.member.displayName, "小林");
    assert.equal(accepted.body.member.accountId, partnerAccount.body.account.id);
    assert.equal(accepted.body.space.members.length, 2);

    const draft = await request<{ draft: { id: string; authorId: string; content: string } }>(
      `/api/v2/spaces/${created.body.space.id}/drafts`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${ownerAccount.body.session.token}`
        },
        body: JSON.stringify({ content: "这是账号 session 写下的私密草稿。" })
      }
    );
    assert.equal(draft.status, 201);
    assert.equal(draft.body.draft.authorId, created.body.currentMember.id);

    const ownerContent = await request<{ content: { drafts: Array<{ id: string }> } }>(
      `/api/v2/spaces/${created.body.space.id}/content`,
      {
        headers: { Authorization: `Bearer ${ownerAccount.body.session.token}` }
      }
    );
    const partnerContent = await request<{ content: { drafts: Array<{ id: string }> } }>(
      `/api/v2/spaces/${created.body.space.id}/content`,
      {
        headers: { Authorization: `Bearer ${partnerAccount.body.session.token}` }
      }
    );
    assert.equal(ownerContent.status, 200);
    assert.deepEqual(ownerContent.body.content.drafts.map((item) => item.id), [draft.body.draft.id]);
    assert.equal(partnerContent.status, 200);
    assert.deepEqual(partnerContent.body.content.drafts, []);

    const badSession = await request<{ code: string }>("/api/v2/session", {
      headers: { Authorization: "Bearer missing-token" }
    });
    assert.equal(badSession.status, 401);
    assert.equal(badSession.body.code, "SESSION_NOT_FOUND");
  });

  it("只允许成员查看空间并限制第三人加入", async () => {
    const created = await createTestSpace<{
      space: { id: string };
      currentMember: { id: string };
    }>({
      creatorName: "A"
    });
    const invitation = await inviteTestMember<{ invitation: { code: string } }>({
      spaceId: created.body.space.id,
      memberId: created.body.currentMember.id
    });
    await joinTestSpace({
      code: invitation.body.invitation.code,
      displayName: "B"
    });

    const outsider = await post<{ session: { token: string } }>("/api/v2/accounts", { displayName: "第三人" });
    const outsiderView = await request<{ code: string; message: string }>(
      `/api/v2/spaces/${created.body.space.id}`,
      {
        headers: { Authorization: `Bearer ${outsider.body.session.token}` }
      }
    );
    assert.equal(outsiderView.status, 403);
    assert.equal(outsiderView.body.code, "NOT_MEMBER");

    const memberView = await request<{ space: { members: unknown[] } }>(`/api/v2/spaces/${created.body.space.id}`, {
      headers: { ...memberSession(created.body.currentMember.id) }
    });
    assert.equal(memberView.status, 200);
    assert.equal(memberView.body.space.members.length, 2);

    const secondInvitation = await inviteTestMember<{ code: string; message: string }>({
      spaceId: created.body.space.id,
      memberId: created.body.currentMember.id
    });
    assert.equal(secondInvitation.status, 409);
    assert.equal(secondInvitation.body.code, "SPACE_FULL");
  });

  it("按成员过滤 V2 私密草稿、记忆卡片和共享记录", async () => {
    const { spaceId, ownerId, partnerId } = await createTwoMemberSpace();
    const ownerPrivateDraft = await post<{ draft: { id: string; content: string; authorId: string } }>(
      `/api/v2/spaces/${spaceId}/drafts`,
      { content: "只属于创建者的私密草稿。" },
      ownerId
    );
    const partnerPrivateDraft = await post<{ draft: { id: string; content: string; authorId: string } }>(
      `/api/v2/spaces/${spaceId}/drafts`,
      { content: "只属于 TA 的私密草稿。" },
      partnerId
    );
    const ownerPrivateMemory = await post<{ memory: { id: string; title: string; visibility: string; ownerId: string } }>(
      `/api/v2/spaces/${spaceId}/memories`,
      {
        visibility: "private",
        title: "创建者私密卡片",
        content: "这张卡片不能被 TA 看见。",
        tags: ["私密"],
        sourceDraftId: ownerPrivateDraft.body.draft.id
      },
      ownerId
    );
    const partnerPrivateMemory = await post<{ memory: { id: string; title: string; visibility: string; ownerId: string } }>(
      `/api/v2/spaces/${spaceId}/memories`,
      {
        visibility: "private",
        title: "TA 私密卡片",
        content: "这张卡片不能被创建者看见。",
        tags: ["私密"]
      },
      partnerId
    );

    const ownerViewBeforePublish = await request<{
      content: {
        drafts: Array<{ id: string; content: string }>;
        memories: Array<{ id: string; title: string }>;
        records: unknown[];
      };
    }>(`/api/v2/spaces/${spaceId}/content`, {
      headers: { ...memberSession(ownerId) }
    });
    assert.equal(ownerViewBeforePublish.status, 200);
    assert.deepEqual(
      ownerViewBeforePublish.body.content.drafts.map((draft) => draft.id),
      [ownerPrivateDraft.body.draft.id]
    );
    assert.deepEqual(
      ownerViewBeforePublish.body.content.memories.map((memory) => memory.id),
      [ownerPrivateMemory.body.memory.id]
    );
    assert.equal(ownerViewBeforePublish.body.content.records.length, 0);

    const partnerViewBeforePublish = await request<{
      content: {
        drafts: Array<{ id: string; content: string }>;
        memories: Array<{ id: string; title: string }>;
      };
    }>(`/api/v2/spaces/${spaceId}/content`, {
      headers: { ...memberSession(partnerId) }
    });
    assert.equal(partnerViewBeforePublish.status, 200);
    assert.deepEqual(
      partnerViewBeforePublish.body.content.drafts.map((draft) => draft.id),
      [partnerPrivateDraft.body.draft.id]
    );
    assert.deepEqual(
      partnerViewBeforePublish.body.content.memories.map((memory) => memory.id),
      [partnerPrivateMemory.body.memory.id]
    );

    const publish = await post<{
      record: { id: string; content: string; memoryCardIds: string[] };
      memories: Array<{ id: string; visibility: string; sourceRecordId: string }>;
    }>(
      `/api/v2/spaces/${spaceId}/records`,
      {
        draftId: ownerPrivateDraft.body.draft.id,
        memoryCardIds: [ownerPrivateMemory.body.memory.id]
      },
      ownerId
    );
    assert.equal(publish.status, 201);
    assert.equal(publish.body.record.content, "只属于创建者的私密草稿。");
    assert.deepEqual(publish.body.record.memoryCardIds, [ownerPrivateMemory.body.memory.id]);
    assert.equal(publish.body.memories[0]?.visibility, "shared");

    const ownerViewAfterPublish = await request<{
      content: {
        drafts: Array<{ id: string }>;
        records: Array<{ id: string }>;
        memories: Array<{ id: string; visibility: string }>;
      };
    }>(`/api/v2/spaces/${spaceId}/content`, {
      headers: { ...memberSession(ownerId) }
    });
    assert.equal(ownerViewAfterPublish.status, 200);
    assert.equal(ownerViewAfterPublish.body.content.drafts.length, 0);
    assert.deepEqual(
      ownerViewAfterPublish.body.content.records.map((record) => record.id),
      [publish.body.record.id]
    );
    assert.deepEqual(
      ownerViewAfterPublish.body.content.memories.map((memory) => memory.id).sort(),
      [ownerPrivateMemory.body.memory.id].sort()
    );

    const partnerViewAfterPublish = await request<{
      content: {
        drafts: Array<{ id: string }>;
        records: Array<{ id: string }>;
        memories: Array<{ id: string; visibility: string }>;
        sharedCardNotices: Array<{ id: string; memoryCardId: string; createdBy: string; createdAt: string }>;
      };
    }>(`/api/v2/spaces/${spaceId}/content`, {
      headers: { ...memberSession(partnerId) }
    });
    assert.equal(partnerViewAfterPublish.status, 200);
    assert.deepEqual(
      partnerViewAfterPublish.body.content.drafts.map((draft) => draft.id),
      [partnerPrivateDraft.body.draft.id]
    );
    assert.deepEqual(
      partnerViewAfterPublish.body.content.records.map((record) => record.id),
      [publish.body.record.id]
    );
    assert.deepEqual(
      partnerViewAfterPublish.body.content.memories.map((memory) => memory.id).sort(),
      [ownerPrivateMemory.body.memory.id, partnerPrivateMemory.body.memory.id].sort()
    );
    assert.equal(partnerViewAfterPublish.body.content.sharedCardNotices.length, 1);
    assert.equal(partnerViewAfterPublish.body.content.sharedCardNotices[0].memoryCardId, ownerPrivateMemory.body.memory.id);
    assert.equal(partnerViewAfterPublish.body.content.sharedCardNotices[0].createdBy, ownerId);
    assert.ok(partnerViewAfterPublish.body.content.sharedCardNotices[0].id);
    assert.ok(partnerViewAfterPublish.body.content.sharedCardNotices[0].createdAt);
  });

  it("V2 私密草稿支持创建者继续编辑和丢弃", async () => {
    const { spaceId, ownerId, partnerId } = await createTwoMemberSpace();
    const draft = await post<{ draft: { id: string; content: string; updatedAt: string } }>(
      `/api/v2/spaces/${spaceId}/drafts`,
      { content: "写到一半的 V2 私密草稿。" },
      ownerId
    );
    assert.equal(draft.status, 201);

    const partnerEdit = await request<{ code: string }>(`/api/v2/spaces/${spaceId}/drafts/${draft.body.draft.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...memberSession(partnerId) },
      body: JSON.stringify({ content: "TA 不应该能改这条草稿。" })
    });
    assert.equal(partnerEdit.status, 404);
    assert.equal(partnerEdit.body.code, "DRAFT_NOT_FOUND");

    const edited = await request<{ draft: { id: string; content: string; updatedAt: string } }>(
      `/api/v2/spaces/${spaceId}/drafts/${draft.body.draft.id}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...memberSession(ownerId) },
        body: JSON.stringify({ content: "继续编辑后的 V2 私密草稿。" })
      }
    );
    assert.equal(edited.status, 200);
    assert.equal(edited.body.draft.content, "继续编辑后的 V2 私密草稿。");
    assert.notEqual(edited.body.draft.updatedAt, draft.body.draft.updatedAt);

    const ownerView = await request<{ content: { drafts: Array<{ id: string; content: string }> } }>(
      `/api/v2/spaces/${spaceId}/content`,
      { headers: { ...memberSession(ownerId) } }
    );
    assert.equal(ownerView.body.content.drafts.length, 1);
    assert.equal(ownerView.body.content.drafts[0]?.id, draft.body.draft.id);
    assert.equal(ownerView.body.content.drafts[0]?.content, "继续编辑后的 V2 私密草稿。");

    const partnerDelete = await request<{ code: string }>(`/api/v2/spaces/${spaceId}/drafts/${draft.body.draft.id}`, {
      method: "DELETE",
      headers: { ...memberSession(partnerId) }
    });
    assert.equal(partnerDelete.status, 404);
    assert.equal(partnerDelete.body.code, "DRAFT_NOT_FOUND");

    const deleted = await request(`/api/v2/spaces/${spaceId}/drafts/${draft.body.draft.id}`, {
      method: "DELETE",
      headers: { ...memberSession(ownerId) }
    });
    assert.equal(deleted.status, 204);

    const ownerViewAfterDelete = await request<{ content: { drafts: unknown[] } }>(
      `/api/v2/spaces/${spaceId}/content`,
      { headers: { ...memberSession(ownerId) } }
    );
    assert.deepEqual(ownerViewAfterDelete.body.content.drafts, []);
  });

  it("V2 记忆卡片支持编辑、私密删除和共享卡片双方确认删除", async () => {
    const { spaceId, ownerId, partnerId } = await createTwoMemberSpace();
    const privateMemory = await post<{ memory: { id: string; title: string; content: string; sheetId?: string } }>(
      `/api/v2/spaces/${spaceId}/memories`,
      {
        visibility: "private",
        title: "私密卡片",
        content: "只属于创建者。",
        tags: ["私密"]
      },
      ownerId
    );
    assert.equal(privateMemory.status, 201);

    const partnerEditPrivate = await request<{ code: string }>(
      `/api/v2/spaces/${spaceId}/memories/${privateMemory.body.memory.id}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...memberSession(partnerId) },
        body: JSON.stringify({ title: "TA 不应能改" })
      }
    );
    assert.equal(partnerEditPrivate.status, 404);
    assert.equal(partnerEditPrivate.body.code, "MEMORY_NOT_FOUND");

    const editedPrivate = await request<{ memory: { title: string; content: string; sheetId: string } }>(
      `/api/v2/spaces/${spaceId}/memories/${privateMemory.body.memory.id}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...memberSession(ownerId) },
        body: JSON.stringify({
          title: "编辑后的私密卡片",
          content: "修正后的内容。",
          sheetId: "plans"
        })
      }
    );
    assert.equal(editedPrivate.status, 200);
    assert.equal(editedPrivate.body.memory.title, "编辑后的私密卡片");
    assert.equal(editedPrivate.body.memory.content, "修正后的内容。");
    assert.equal(editedPrivate.body.memory.sheetId, "plans");

    const partnerDeletePrivate = await request<{ code: string }>(
      `/api/v2/spaces/${spaceId}/memories/${privateMemory.body.memory.id}`,
      {
        method: "DELETE",
        headers: { ...memberSession(partnerId) }
      }
    );
    assert.equal(partnerDeletePrivate.status, 404);
    assert.equal(partnerDeletePrivate.body.code, "MEMORY_NOT_FOUND");

    const deletedPrivate = await request(`/api/v2/spaces/${spaceId}/memories/${privateMemory.body.memory.id}`, {
      method: "DELETE",
      headers: { ...memberSession(ownerId) }
    });
    assert.equal(deletedPrivate.status, 204);

    const sharedMemory = await post<{
      memory: { id: string; title: string; deleteRequestedBy?: string; deleteRequestedAt?: string };
    }>(
      `/api/v2/spaces/${spaceId}/memories`,
      {
        visibility: "shared",
        title: "共享卡片",
        content: "双方都能看到。",
        tags: ["共享"]
      },
      ownerId
    );
    assert.equal(sharedMemory.status, 201);

    const partnerEditShared = await request<{ memory: { title: string } }>(
      `/api/v2/spaces/${spaceId}/memories/${sharedMemory.body.memory.id}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...memberSession(partnerId) },
        body: JSON.stringify({ title: "TA 轻量修订后的共享卡片" })
      }
    );
    assert.equal(partnerEditShared.status, 200);
    assert.equal(partnerEditShared.body.memory.title, "TA 轻量修订后的共享卡片");

    const requested = await post<{
      memory: { id: string; deleteRequestedBy: string; deleteRequestedAt: string };
      deleted: boolean;
    }>(
      `/api/v2/spaces/${spaceId}/memories/${sharedMemory.body.memory.id}/delete-request`,
      { action: "request" },
      ownerId
    );
    assert.equal(requested.status, 200);
    assert.equal(requested.body.deleted, false);
    assert.equal(requested.body.memory.deleteRequestedBy, ownerId);
    assert.ok(requested.body.memory.deleteRequestedAt);

    const ownerApproveSelf = await post<{ code: string }>(
      `/api/v2/spaces/${spaceId}/memories/${sharedMemory.body.memory.id}/delete-request`,
      { action: "approve" },
      ownerId
    );
    assert.equal(ownerApproveSelf.status, 403);
    assert.equal(ownerApproveSelf.body.code, "FORBIDDEN");

    const withdrawn = await post<{ memory: { id: string; deleteRequestedBy?: string }; deleted: boolean }>(
      `/api/v2/spaces/${spaceId}/memories/${sharedMemory.body.memory.id}/delete-request`,
      { action: "withdraw" },
      ownerId
    );
    assert.equal(withdrawn.status, 200);
    assert.equal(withdrawn.body.deleted, false);
    assert.equal(withdrawn.body.memory.deleteRequestedBy, undefined);

    const requestedAgain = await post<{ memory: { deleteRequestedBy: string }; deleted: boolean }>(
      `/api/v2/spaces/${spaceId}/memories/${sharedMemory.body.memory.id}/delete-request`,
      { action: "request" },
      ownerId
    );
    assert.equal(requestedAgain.status, 200);
    assert.equal(requestedAgain.body.memory.deleteRequestedBy, ownerId);

    const approved = await post<{ memory: null; deleted: boolean }>(
      `/api/v2/spaces/${spaceId}/memories/${sharedMemory.body.memory.id}/delete-request`,
      { action: "approve" },
      partnerId
    );
    assert.equal(approved.status, 200);
    assert.equal(approved.body.deleted, true);
    assert.equal(approved.body.memory, null);

    const ownerViewAfterDelete = await request<{ content: { memories: Array<{ id: string }> } }>(
      `/api/v2/spaces/${spaceId}/content`,
      { headers: { ...memberSession(ownerId) } }
    );
    assert.equal(
      ownerViewAfterDelete.body.content.memories.some((memory) => memory.id === sharedMemory.body.memory.id),
      false
    );
  });

  it("V2 共享卡片会为 TA 生成可关闭的空间内轻量告知", async () => {
    const { spaceId, ownerId, partnerId } = await createTwoMemberSpace();
    const sharedMemory = await post<{ memory: { id: string; title: string } }>(
      `/api/v2/spaces/${spaceId}/memories`,
      {
        visibility: "shared",
        title: "周末想一起看的展",
        content: "先放到共享卡片库，等有空再慢慢聊。",
        tags: ["共享"]
      },
      ownerId
    );
    assert.equal(sharedMemory.status, 201);
    const secondSharedMemory = await post<{ memory: { id: string; title: string } }>(
      `/api/v2/spaces/${spaceId}/memories`,
      {
        visibility: "shared",
        title: "下次想一起喝的咖啡",
        content: "这张用于验证知道了不会变成逐条待办。",
        tags: ["共享"]
      },
      ownerId
    );
    assert.equal(secondSharedMemory.status, 201);

    const ownerView = await request<{
      content: { sharedCardNotices: Array<{ id: string }> };
    }>(`/api/v2/spaces/${spaceId}/content`, {
      headers: { ...memberSession(ownerId) }
    });
    assert.equal(ownerView.status, 200);
    assert.deepEqual(ownerView.body.content.sharedCardNotices, []);

    const partnerView = await request<{
      content: {
        sharedCardNotices: Array<{
          id: string;
          memoryCardId: string;
          createdBy: string;
          dismissedBy: string[];
        }>;
      };
    }>(`/api/v2/spaces/${spaceId}/content`, {
      headers: { ...memberSession(partnerId) }
    });
    assert.equal(partnerView.status, 200);
    assert.equal(partnerView.body.content.sharedCardNotices.length, 2);
    assert.equal(partnerView.body.content.sharedCardNotices[0].memoryCardId, secondSharedMemory.body.memory.id);
    assert.equal(partnerView.body.content.sharedCardNotices[0].createdBy, ownerId);
    assert.deepEqual(partnerView.body.content.sharedCardNotices[0].dismissedBy, []);

    const dismiss = await post<{
      notice: { id: string; dismissedBy: string[] };
    }>(
      `/api/v2/spaces/${spaceId}/shared-card-notices/${partnerView.body.content.sharedCardNotices[0].id}/dismiss`,
      {},
      partnerId
    );
    assert.equal(dismiss.status, 200);
    assert.deepEqual(dismiss.body.notice.dismissedBy, [partnerId]);

    const partnerViewAfterDismiss = await request<{
      content: { sharedCardNotices: Array<{ id: string }> };
    }>(`/api/v2/spaces/${spaceId}/content`, {
      headers: { ...memberSession(partnerId) }
    });
    assert.equal(partnerViewAfterDismiss.status, 200);
    assert.deepEqual(partnerViewAfterDismiss.body.content.sharedCardNotices.map(item=>item.id), [partnerView.body.content.sharedCardNotices[1].id]);
  });

  it("不能发布 TA 的私密草稿或把 TA 的私密卡片跟随发布", async () => {
    const { spaceId, ownerId, partnerId } = await createTwoMemberSpace();
    const partnerDraft = await post<{ draft: { id: string } }>(
      `/api/v2/spaces/${spaceId}/drafts`,
      { content: "TA 还没有准备共享的内容。" },
      partnerId
    );
    const partnerMemory = await post<{ memory: { id: string } }>(
      `/api/v2/spaces/${spaceId}/memories`,
      {
        visibility: "private",
        title: "TA 的私密卡片",
        content: "不应该被创建者引用。",
        tags: ["私密"]
      },
      partnerId
    );
    const ownerDraft = await post<{ draft: { id: string } }>(
      `/api/v2/spaces/${spaceId}/drafts`,
      { content: "创建者自己的草稿。" },
      ownerId
    );

    const publishPartnerDraft = await post<{ code: string; message: string }>(
      `/api/v2/spaces/${spaceId}/records`,
      { draftId: partnerDraft.body.draft.id },
      ownerId
    );
    assert.equal(publishPartnerDraft.status, 404);
    assert.equal(publishPartnerDraft.body.code, "DRAFT_NOT_FOUND");

    const publishWithPartnerMemory = await post<{ code: string; message: string }>(
      `/api/v2/spaces/${spaceId}/records`,
      {
        draftId: ownerDraft.body.draft.id,
        memoryCardIds: [partnerMemory.body.memory.id]
      },
      ownerId
    );
    assert.equal(publishWithPartnerMemory.status, 404);
    assert.equal(publishWithPartnerMemory.body.code, "MEMORY_NOT_FOUND");
  });

  it("V2 媒体素材跟随草稿和记忆卡片可见性流转", async () => {
    const { spaceId, ownerId, partnerId } = await createTwoMemberSpace();
    const draftMedia = await post<{ mediaAsset: { id: string; kind: string; visibility: string } }>(
      `/api/v2/spaces/${spaceId}/media-assets`,
      {
        kind: "image",
        url: "https://example.com/date-photo.jpg",
        title: "约会照片"
      },
      ownerId
    );
    const memoryMedia = await post<{ mediaAsset: { id: string; kind: string; visibility: string } }>(
      `/api/v2/spaces/${spaceId}/media-assets`,
      {
        kind: "link",
        url: "https://example.com/restaurant",
        title: "想去的餐厅"
      },
      ownerId
    );
    const draft = await post<{ draft: { id: string; mediaAssetIds: string[] } }>(
      `/api/v2/spaces/${spaceId}/drafts`,
      {
        content: "带一张照片的私密草稿。",
        mediaAssetIds: [draftMedia.body.mediaAsset.id]
      },
      ownerId
    );
    const memory = await post<{ memory: { id: string; mediaAssetIds: string[]; visibility: string } }>(
      `/api/v2/spaces/${spaceId}/memories`,
      {
        visibility: "private",
        title: "餐厅链接",
        content: "下次可以看看这家。",
        tags: ["计划"],
        mediaAssetIds: [memoryMedia.body.mediaAsset.id]
      },
      ownerId
    );

    assert.equal(draftMedia.status, 201);
    assert.equal(draftMedia.body.mediaAsset.visibility, "private");
    assert.deepEqual(draft.body.draft.mediaAssetIds, [draftMedia.body.mediaAsset.id]);
    assert.deepEqual(memory.body.memory.mediaAssetIds, [memoryMedia.body.mediaAsset.id]);

    const partnerViewBeforePublish = await request<{
      content: { mediaAssets: Array<{ id: string }> };
    }>(`/api/v2/spaces/${spaceId}/content`, {
      headers: { ...memberSession(partnerId) }
    });
    assert.equal(partnerViewBeforePublish.status, 200);
    assert.equal(partnerViewBeforePublish.body.content.mediaAssets.length, 0);

    const published = await post<{
      record: { id: string; mediaAssetIds: string[]; memoryCardIds: string[] };
      memories: Array<{ id: string; visibility: string; mediaAssetIds: string[] }>;
    }>(
      `/api/v2/spaces/${spaceId}/records`,
      {
        draftId: draft.body.draft.id,
        memoryCardIds: [memory.body.memory.id]
      },
      ownerId
    );
    assert.equal(published.status, 201);
    assert.deepEqual(published.body.record.mediaAssetIds, [draftMedia.body.mediaAsset.id]);
    assert.deepEqual(published.body.memories[0]?.mediaAssetIds, [memoryMedia.body.mediaAsset.id]);
    assert.equal(published.body.memories[0]?.visibility, "shared");

    const partnerViewAfterPublish = await request<{
      content: {
        records: Array<{ id: string; mediaAssetIds: string[] }>;
        memories: Array<{ id: string; mediaAssetIds: string[] }>;
        mediaAssets: Array<{ id: string; kind: string; visibility: string; parentType: string }>;
      };
    }>(`/api/v2/spaces/${spaceId}/content`, {
      headers: { ...memberSession(partnerId) }
    });
    assert.equal(partnerViewAfterPublish.status, 200);
    assert.deepEqual(partnerViewAfterPublish.body.content.records[0]?.mediaAssetIds, [draftMedia.body.mediaAsset.id]);
    assert.deepEqual(partnerViewAfterPublish.body.content.memories[0]?.mediaAssetIds, [memoryMedia.body.mediaAsset.id]);
    assert.deepEqual(
      partnerViewAfterPublish.body.content.mediaAssets.map((mediaAsset) => mediaAsset.id).sort(),
      [draftMedia.body.mediaAsset.id, memoryMedia.body.mediaAsset.id].sort()
    );
    assert.ok(
      partnerViewAfterPublish.body.content.mediaAssets.every((mediaAsset) => mediaAsset.visibility === "shared")
    );
  });

  it("V2 本地上传媒体按成员可见性读取并支持删除未附加素材", async () => {
    const { spaceId, ownerId, partnerId } = await createTwoMemberSpace();
    const uploaded = await post<{
      mediaAsset: { id: string; kind: string; storage: string; url: string; visibility: string; size: number; filename: string };
    }>(
      `/api/v2/spaces/${spaceId}/media-assets/upload`,
      {
        kind: "image",
        filename: "tiny.png",
        mimeType: "image/png",
        dataBase64: Buffer.from("fake image bytes").toString("base64"),
        title: "本地小图"
      },
      ownerId
    );
    assert.equal(uploaded.status, 201);
    assert.equal(uploaded.body.mediaAsset.storage, "local");
    assert.equal(uploaded.body.mediaAsset.visibility, "private");
    assert.equal(uploaded.body.mediaAsset.size, "fake image bytes".length);

    const ownerFile = await fetch(`${baseUrl}${uploaded.body.mediaAsset.url}`, { headers: memberSession(ownerId) });
    assert.equal(ownerFile.status, 200);
    assert.equal(await ownerFile.text(), "fake image bytes");

    const partnerFileBeforePublish = await fetch(`${baseUrl}${uploaded.body.mediaAsset.url}`, { headers: memberSession(partnerId) });
    assert.equal(partnerFileBeforePublish.status, 404);

    const draft = await post<{ draft: { id: string } }>(
      `/api/v2/spaces/${spaceId}/drafts`,
      {
        content: "带本地图片的草稿。",
        mediaAssetIds: [uploaded.body.mediaAsset.id]
      },
      ownerId
    );
    const published = await post<{ record: { id: string } }>(
      `/api/v2/spaces/${spaceId}/records`,
      {
        draftId: draft.body.draft.id,
        memoryCardIds: []
      },
      ownerId
    );
    assert.equal(published.status, 201);

    const partnerFileAfterPublish = await fetch(`${baseUrl}${uploaded.body.mediaAsset.url}`, { headers: memberSession(partnerId) });
    assert.equal(partnerFileAfterPublish.status, 200);
    assert.equal(await partnerFileAfterPublish.text(), "fake image bytes");

    const unattached = await post<{ mediaAsset: { id: string } }>(
      `/api/v2/spaces/${spaceId}/media-assets/upload`,
      {
        kind: "audio",
        filename: "voice.webm",
        mimeType: "audio/webm",
        dataBase64: Buffer.from("voice bytes").toString("base64")
      },
      ownerId
    );
    const deleteUnattached = await request<void>(`/api/v2/spaces/${spaceId}/media-assets/${unattached.body.mediaAsset.id}`, {
      method: "DELETE",
      headers: { ...memberSession(ownerId) }
    });
    assert.equal(deleteUnattached.status, 204);

    const deletedFile = await fetch(`${baseUrl}/api/v2/spaces/${spaceId}/media-assets/${unattached.body.mediaAsset.id}/file`, { headers: memberSession(ownerId) });
    assert.equal(deletedFile.status, 404);

    const deleteAttached = await request<{ code: string }>(`/api/v2/spaces/${spaceId}/media-assets/${uploaded.body.mediaAsset.id}`, {
      method: "DELETE",
      headers: { ...memberSession(ownerId) }
    });
    assert.equal(deleteAttached.status, 404);
    assert.equal(deleteAttached.body.code, "MEDIA_NOT_FOUND");
  });

  it("成员自定义头像在空间内双方可见，更换和恢复默认时自动清理旧文件并拦截非法素材", async () => {
    const { spaceId, ownerId, partnerId } = await createTwoMemberSpace();
    const first = await post<{ mediaAsset: { id: string; url: string } }>(
      `/api/v2/spaces/${spaceId}/media-assets/upload`,
      {
        kind: "image",
        filename: "avatar-1.png",
        mimeType: "image/png",
        dataBase64: Buffer.from("avatar-one").toString("base64")
      },
      ownerId
    );
    assert.equal(first.status, 201);

    const setFirst = await request<{ space: { members: Array<{ id: string; avatarMediaId?: string }> } }>(
      `/api/v2/spaces/${spaceId}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...memberSession(ownerId) },
        body: JSON.stringify({ avatarMediaId: first.body.mediaAsset.id })
      }
    );
    assert.equal(setFirst.status, 200);
    assert.equal(setFirst.body.space.members.find((m) => m.id === ownerId)?.avatarMediaId, first.body.mediaAsset.id);

    const partnerFile = await fetch(`${baseUrl}${first.body.mediaAsset.url}`, { headers: memberSession(partnerId) });
    assert.equal(partnerFile.status, 200);
    assert.equal(await partnerFile.text(), "avatar-one");

    // 音频素材不能作为头像
    const audio = await post<{ mediaAsset: { id: string } }>(
      `/api/v2/spaces/${spaceId}/media-assets/upload`,
      {
        kind: "audio",
        filename: "clip.mp3",
        mimeType: "audio/mpeg",
        dataBase64: Buffer.from("audio").toString("base64")
      },
      ownerId
    );
    const badAvatar = await request<{ code: string }>(`/api/v2/spaces/${spaceId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...memberSession(ownerId) },
      body: JSON.stringify({ avatarMediaId: audio.body.mediaAsset.id })
    });
    assert.equal(badAvatar.status, 409);

    // 更换新头像会清理旧头像素材与文件
    const second = await post<{ mediaAsset: { id: string; url: string } }>(
      `/api/v2/spaces/${spaceId}/media-assets/upload`,
      {
        kind: "image",
        filename: "avatar-2.png",
        mimeType: "image/png",
        dataBase64: Buffer.from("avatar-two").toString("base64")
      },
      ownerId
    );
    const setSecond = await request<{ space: { members: Array<{ id: string; avatarMediaId?: string }> } }>(
      `/api/v2/spaces/${spaceId}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...memberSession(ownerId) },
        body: JSON.stringify({ avatarMediaId: second.body.mediaAsset.id })
      }
    );
    assert.equal(setSecond.status, 200);
    assert.equal(setSecond.body.space.members.find((m) => m.id === ownerId)?.avatarMediaId, second.body.mediaAsset.id);

    const oldFileGone = await fetch(`${baseUrl}${first.body.mediaAsset.url}`, { headers: memberSession(ownerId) });
    assert.equal(oldFileGone.status, 404);

    // 恢复默认清除头像并移除文件
    const clearAvatar = await request<{ space: { members: Array<{ id: string; avatarMediaId?: string }> } }>(
      `/api/v2/spaces/${spaceId}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...memberSession(ownerId) },
        body: JSON.stringify({ avatarMediaId: null })
      }
    );
    assert.equal(clearAvatar.status, 200);
    assert.equal(clearAvatar.body.space.members.find((m) => m.id === ownerId)?.avatarMediaId, undefined);
    const secondFileGone = await fetch(`${baseUrl}${second.body.mediaAsset.url}`, { headers: memberSession(ownerId) });
    assert.equal(secondFileGone.status, 404);
  });

  it("不能把 TA 的私密媒体素材挂到自己的草稿或卡片", async () => {
    const { spaceId, ownerId, partnerId } = await createTwoMemberSpace();
    const partnerMedia = await post<{ mediaAsset: { id: string } }>(
      `/api/v2/spaces/${spaceId}/media-assets`,
      {
        kind: "audio",
        url: "https://example.com/private-voice.mp3",
        title: "TA 的语音"
      },
      partnerId
    );

    const draftWithPartnerMedia = await post<{ code: string }>(
      `/api/v2/spaces/${spaceId}/drafts`,
      {
        content: "不应该挂载 TA 的媒体。",
        mediaAssetIds: [partnerMedia.body.mediaAsset.id]
      },
      ownerId
    );
    assert.equal(draftWithPartnerMedia.status, 404);
    assert.equal(draftWithPartnerMedia.body.code, "MEDIA_NOT_FOUND");

    const memoryWithPartnerMedia = await post<{ code: string }>(
      `/api/v2/spaces/${spaceId}/memories`,
      {
        visibility: "private",
        title: "错误卡片",
        content: "不应该挂载 TA 的媒体。",
        tags: ["私密"],
        mediaAssetIds: [partnerMedia.body.mediaAsset.id]
      },
      ownerId
    );
    assert.equal(memoryWithPartnerMedia.status, 404);
    assert.equal(memoryWithPartnerMedia.body.code, "MEDIA_NOT_FOUND");
  });

  it("个人整理建议箱只展示当前成员自己的待处理建议", async () => {
    const { spaceId, ownerId, partnerId } = await createTwoMemberSpace();
    const ownerSuggestion = await post<{
      suggestion: { id: string; title: string; ownerId: string; source: string; status: string };
    }>(
      `/api/v2/spaces/${spaceId}/suggestions`,
      {
        source: "weekly",
        title: "记得晚餐偏好",
        content: "TA 最近提到想吃清淡一点。",
        tags: ["偏好"],
        sheetId: "preferences"
      },
      ownerId
    );
    const partnerSuggestion = await post<{
      suggestion: { id: string; title: string; ownerId: string; source: string; status: string };
    }>(
      `/api/v2/spaces/${spaceId}/suggestions`,
      {
        source: "aiQuestion",
        title: "整理旅行想法",
        content: "我们可以把海边周末放进计划。",
        tags: ["计划"],
        sheetId: "plans"
      },
      partnerId
    );

    assert.equal(ownerSuggestion.status, 201);
    assert.equal(ownerSuggestion.body.suggestion.ownerId, ownerId);
    assert.equal(ownerSuggestion.body.suggestion.status, "pending");
    assert.equal(partnerSuggestion.status, 201);
    assert.equal(partnerSuggestion.body.suggestion.ownerId, partnerId);

    const ownerView = await request<{
      content: { suggestions: Array<{ id: string; title: string; source: string }> };
    }>(`/api/v2/spaces/${spaceId}/content`, {
      headers: { ...memberSession(ownerId) }
    });
    const partnerView = await request<{
      content: { suggestions: Array<{ id: string; title: string; source: string }> };
    }>(`/api/v2/spaces/${spaceId}/content`, {
      headers: { ...memberSession(partnerId) }
    });

    assert.deepEqual(
      ownerView.body.content.suggestions.map((suggestion) => suggestion.id),
      [ownerSuggestion.body.suggestion.id]
    );
    assert.deepEqual(
      partnerView.body.content.suggestions.map((suggestion) => suggestion.id),
      [partnerSuggestion.body.suggestion.id]
    );
  });

  it("整理建议支持编辑后忽略，且 TA 不能操作我的建议", async () => {
    const { spaceId, ownerId, partnerId } = await createTwoMemberSpace();
    const created = await post<{ suggestion: { id: string } }>(
      `/api/v2/spaces/${spaceId}/suggestions`,
      {
        source: "draft",
        title: "原始标题",
        content: "原始内容",
        tags: ["旧标签"]
      },
      ownerId
    );

    const partnerIgnore = await post<{ code: string; message: string }>(
      `/api/v2/spaces/${spaceId}/suggestions/${created.body.suggestion.id}/ignore`,
      {},
      partnerId
    );
    assert.equal(partnerIgnore.status, 404);
    assert.equal(partnerIgnore.body.code, "SUGGESTION_NOT_FOUND");

    const updated = await request<{
      suggestion: { id: string; title: string; content: string; tags: string[]; sheetId: string };
    }>(`/api/v2/spaces/${spaceId}/suggestions/${created.body.suggestion.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...memberSession(ownerId) },
      body: JSON.stringify({
        title: "编辑后的标题",
        content: "编辑后的内容",
        tags: ["偏好", "偏好"],
        sheetId: "preferences"
      })
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.suggestion.title, "编辑后的标题");
    assert.equal(updated.body.suggestion.content, "编辑后的内容");
    assert.deepEqual(updated.body.suggestion.tags, ["偏好"]);
    assert.equal(updated.body.suggestion.sheetId, "preferences");
    const cleared = await request<{ suggestion: { title: string; sheetId?: string } }>(
      `/api/v2/spaces/${spaceId}/suggestions/${created.body.suggestion.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...memberSession(ownerId) },
        body: JSON.stringify({ sheetId: null })
      });
    assert.equal(cleared.status, 200);
    assert.equal(cleared.body.suggestion.sheetId, undefined);
    assert.equal(cleared.body.suggestion.title, "编辑后的标题");

    const ignored = await post<{ suggestion: { id: string; status: string } }>(
      `/api/v2/spaces/${spaceId}/suggestions/${created.body.suggestion.id}/ignore`,
      {},
      ownerId
    );
    assert.equal(ignored.status, 200);
    assert.equal(ignored.body.suggestion.status, "ignored");

    const ownerView = await request<{ content: { suggestions: unknown[] } }>(`/api/v2/spaces/${spaceId}/content`, {
      headers: { ...memberSession(ownerId) }
    });
    assert.equal(ownerView.status, 200);
    assert.equal(ownerView.body.content.suggestions.length, 0);
  });

  it("已忽略整理建议只能由本人弱入口查看并恢复到待处理建议箱", async () => {
    const { spaceId, ownerId, partnerId } = await createTwoMemberSpace();
    const created = await post<{ suggestion: { id: string; status: string } }>(
      `/api/v2/spaces/${spaceId}/suggestions`,
      {
        source: "weekly",
        title: "已忽略的轻量建议",
        content: "这条建议被忽略后，只能在本人的弱入口里回看。",
        tags: ["本周自动整理"],
        sheetId: "plans"
      },
      ownerId
    );
    assert.equal(created.status, 201);

    const ignored = await post<{ suggestion: { id: string; status: string } }>(
      `/api/v2/spaces/${spaceId}/suggestions/${created.body.suggestion.id}/ignore`,
      {},
      ownerId
    );
    assert.equal(ignored.status, 200);
    assert.equal(ignored.body.suggestion.status, "ignored");

    const ownerContent = await request<{ content: { suggestions: unknown[] } }>(`/api/v2/spaces/${spaceId}/content`, {
      headers: { ...memberSession(ownerId) }
    });
    assert.equal(ownerContent.status, 200);
    assert.equal(ownerContent.body.content.suggestions.length, 0);

    const ownerIgnored = await request<{ suggestions: Array<{ id: string; status: string; title: string }> }>(
      `/api/v2/spaces/${spaceId}/suggestions?status=ignored`,
      {
        headers: { ...memberSession(ownerId) }
      }
    );
    assert.equal(ownerIgnored.status, 200);
    assert.deepEqual(
      ownerIgnored.body.suggestions.map((suggestion) => suggestion.id),
      [created.body.suggestion.id]
    );
    assert.equal(ownerIgnored.body.suggestions[0]?.status, "ignored");

    const partnerIgnored = await request<{ suggestions: unknown[] }>(
      `/api/v2/spaces/${spaceId}/suggestions?status=ignored`,
      {
        headers: { ...memberSession(partnerId) }
      }
    );
    assert.equal(partnerIgnored.status, 200);
    assert.equal(partnerIgnored.body.suggestions.length, 0);

    const partnerRestore = await post<{ code: string }>(
      `/api/v2/spaces/${spaceId}/suggestions/${created.body.suggestion.id}/restore`,
      {},
      partnerId
    );
    assert.equal(partnerRestore.status, 404);
    assert.equal(partnerRestore.body.code, "SUGGESTION_NOT_FOUND");

    const restored = await post<{ suggestion: { id: string; status: string } }>(
      `/api/v2/spaces/${spaceId}/suggestions/${created.body.suggestion.id}/restore`,
      {},
      ownerId
    );
    assert.equal(restored.status, 200);
    assert.equal(restored.body.suggestion.status, "pending");

    const restoredContent = await request<{ content: { suggestions: Array<{ id: string; status: string }> } }>(
      `/api/v2/spaces/${spaceId}/content`,
      {
        headers: { ...memberSession(ownerId) }
      }
    );
    assert.deepEqual(
      restoredContent.body.content.suggestions.map((suggestion) => suggestion.id),
      [created.body.suggestion.id]
    );
  });

  it("整理建议保存为私密或共享卡片后不再留在待处理建议箱", async () => {
    const { spaceId, ownerId, partnerId } = await createTwoMemberSpace();
    const privateSuggestion = await post<{ suggestion: { id: string } }>(
      `/api/v2/spaces/${spaceId}/suggestions`,
      {
        source: "weekly",
        title: "我的私密整理",
        content: "只想先自己留着。",
        tags: ["私密"],
        sheetId: "plans"
      },
      ownerId
    );
    const sharedSuggestion = await post<{ suggestion: { id: string } }>(
      `/api/v2/spaces/${spaceId}/suggestions`,
      {
        source: "aiQuestion",
        title: "可以共享的偏好",
        content: "下次点奶茶可以少糖。",
        tags: ["偏好"],
        sheetId: "preferences"
      },
      ownerId
    );

    const savedPrivate = await post<{
      suggestion: { status: string; savedAsMemoryId: string };
      memory: { id: string; title: string; visibility: string; ownerId: string };
    }>(
      `/api/v2/spaces/${spaceId}/suggestions/${privateSuggestion.body.suggestion.id}/save`,
      { visibility: "private" },
      ownerId
    );
    assert.equal(savedPrivate.status, 201);
    assert.equal(savedPrivate.body.suggestion.status, "saved");
    assert.equal(savedPrivate.body.suggestion.savedAsMemoryId, savedPrivate.body.memory.id);
    assert.equal(savedPrivate.body.memory.visibility, "private");

    const savedShared = await post<{
      suggestion: { status: string; savedAsMemoryId: string };
      memory: { id: string; title: string; visibility: string; ownerId: string };
    }>(
      `/api/v2/spaces/${spaceId}/suggestions/${sharedSuggestion.body.suggestion.id}/save`,
      { visibility: "shared" },
      ownerId
    );
    assert.equal(savedShared.status, 201);
    assert.equal(savedShared.body.memory.visibility, "shared");

    const ownerView = await request<{
      content: {
        suggestions: unknown[];
        memories: Array<{ id: string; visibility: string; title: string }>;
      };
    }>(`/api/v2/spaces/${spaceId}/content`, {
      headers: { ...memberSession(ownerId) }
    });
    assert.equal(ownerView.status, 200);
    assert.equal(ownerView.body.content.suggestions.length, 0);
    assert.deepEqual(
      ownerView.body.content.memories.map((memory) => memory.id).sort(),
      [savedPrivate.body.memory.id, savedShared.body.memory.id].sort()
    );

    const partnerView = await request<{
      content: {
        suggestions: unknown[];
        memories: Array<{ id: string; visibility: string; title: string }>;
      };
    }>(`/api/v2/spaces/${spaceId}/content`, {
      headers: { ...memberSession(partnerId) }
    });
    assert.equal(partnerView.status, 200);
    assert.equal(partnerView.body.content.suggestions.length, 0);
    assert.deepEqual(
      partnerView.body.content.memories.map((memory) => memory.id),
      [savedShared.body.memory.id]
    );
  });

  it("每周整理任务只从共享内容生成当前成员的个人建议", async () => {
    const { spaceId, ownerId, partnerId } = await createTwoMemberSpace();
    const partnerPrivateMemory = await post<{ memory: { id: string } }>(
      `/api/v2/spaces/${spaceId}/memories`,
      {
        visibility: "private",
        title: "TA 私密压力",
        content: "这条私密卡片绝不进入对方整理建议。",
        tags: ["私密"]
      },
      partnerId
    );
    const sharedMemory = await post<{ memory: { id: string } }>(
      `/api/v2/spaces/${spaceId}/memories`,
      {
        visibility: "shared",
        title: "少糖偏好",
        content: "下次点奶茶可以少糖。",
        tags: ["偏好"],
        sheetId: "preferences"
      },
      partnerId
    );
    const draft = await post<{ draft: { id: string } }>(
      `/api/v2/spaces/${spaceId}/drafts`,
      { content: "周末想去河边散步，顺便看看新开的咖啡店。" },
      partnerId
    );
    await post(
      `/api/v2/spaces/${spaceId}/records`,
      { draftId: draft.body.draft.id },
      partnerId
    );

    assert.equal(partnerPrivateMemory.status, 201);
    const job = await post<{
      job: {
        id: string;
        status: string;
        source: string;
        inputScope: string;
        engine: string;
        generatedSuggestionIds: string[];
        completedAt: string;
      };
      suggestions: Array<{ id: string; ownerId: string; source: string; title: string; content: string }>;
    }>(`/api/v2/spaces/${spaceId}/organization-jobs/weekly`, { useAi: false }, ownerId);

    assert.equal(sharedMemory.status, 201);
    assert.equal(job.status, 201);
    assert.equal(job.body.job.status, "completed");
    assert.equal(job.body.job.source, "weekly");
    assert.equal(job.body.job.inputScope, "sharedOnly");
    assert.equal(job.body.job.engine, "rule");
    assert.ok(job.body.suggestions.length > 0);
    assert.ok(job.body.suggestions.length <= 3);
    assert.deepEqual(
      job.body.job.generatedSuggestionIds,
      job.body.suggestions.map((suggestion) => suggestion.id)
    );
    assert.ok(job.body.suggestions.every((suggestion) => suggestion.ownerId === ownerId));
    assert.ok(job.body.suggestions.every((suggestion) => suggestion.source === "weekly"));
    assert.equal(JSON.stringify(job.body.suggestions).includes("TA 私密压力"), false);
    assert.equal(JSON.stringify(job.body.suggestions).includes("绝不进入对方整理建议"), false);

    const ownerView = await request<{
      content: {
        suggestions: Array<{ id: string; title: string }>;
        organizationJobs: Array<{ id: string; inputScope: string; engine: string }>;
        weeklyOrganizationSchedule: {
          cadence: string;
          mode: string;
          lastRunAt?: string;
          nextRunAfter: string;
          canRunNow: boolean;
          note: string;
        };
      };
    }>(`/api/v2/spaces/${spaceId}/content`, {
      headers: { ...memberSession(ownerId) }
    });
    assert.equal(ownerView.status, 200);
    assert.deepEqual(
      ownerView.body.content.suggestions.map((suggestion) => suggestion.id).sort(),
      job.body.suggestions.map((suggestion) => suggestion.id).sort()
    );
    assert.equal(ownerView.body.content.organizationJobs[0]?.id, job.body.job.id);
    assert.equal(ownerView.body.content.organizationJobs[0]?.inputScope, "sharedOnly");
    assert.equal(ownerView.body.content.organizationJobs[0]?.engine, "rule");
    assert.equal(ownerView.body.content.weeklyOrganizationSchedule.cadence, "weekly");
    assert.equal(ownerView.body.content.weeklyOrganizationSchedule.mode, "simulated");
    assert.equal(ownerView.body.content.weeklyOrganizationSchedule.lastRunAt, job.body.job.completedAt);
    assert.equal(ownerView.body.content.weeklyOrganizationSchedule.canRunNow, false);
    assert.ok(
      new Date(ownerView.body.content.weeklyOrganizationSchedule.nextRunAfter).getTime() >
        new Date(job.body.job.completedAt).getTime()
    );
    assert.ok(ownerView.body.content.weeklyOrganizationSchedule.note.includes("主动触发"));

    const duplicateJob = await post<{
      job: { generatedSuggestionIds: string[] };
      suggestions: unknown[];
    }>(`/api/v2/spaces/${spaceId}/organization-jobs/weekly`, { useAi: false }, ownerId);
    assert.equal(duplicateJob.status, 201);
    assert.equal(duplicateJob.body.suggestions.length, 0);
    assert.equal(duplicateJob.body.job.generatedSuggestionIds.length, 0);
  });

  it("每周整理任务可以一次性授权整理自己的私密卡片", async () => {
    const { spaceId, ownerId, partnerId } = await createTwoMemberSpace();
    const ownerPrivateMemory = await post<{ memory: { id: string } }>(
      `/api/v2/spaces/${spaceId}/memories`,
      {
        visibility: "private",
        title: "我的私密计划",
        content: "我想先自己记下：七夕前可以准备一张手写卡片。",
        tags: ["计划"],
        sheetId: "plans"
      },
      ownerId
    );
    const partnerPrivateMemory = await post<{ memory: { id: string } }>(
      `/api/v2/spaces/${spaceId}/memories`,
      {
        visibility: "private",
        title: "TA 的私密边界",
        content: "这条内容不能被对方通过授权整理读到。",
        tags: ["私密"]
      },
      partnerId
    );

    const job = await post<{
      job: {
        inputScope: string;
        engine: string;
        authorizedPrivateMemoryIds: string[];
        generatedSuggestionIds: string[];
      };
      suggestions: Array<{ title: string; content: string; tags: string[]; ownerId: string }>;
    }>(
      `/api/v2/spaces/${spaceId}/organization-jobs/weekly`,
      { useAi: false, authorizedPrivateMemoryIds: [ownerPrivateMemory.body.memory.id] },
      ownerId
    );

    assert.equal(ownerPrivateMemory.status, 201);
    assert.equal(partnerPrivateMemory.status, 201);
    assert.equal(job.status, 201);
    assert.equal(job.body.job.inputScope, "sharedWithPrivateAuthorization");
    assert.equal(job.body.job.engine, "rule");
    assert.deepEqual(job.body.job.authorizedPrivateMemoryIds, [ownerPrivateMemory.body.memory.id]);
    assert.ok(job.body.suggestions.length > 0);
    assert.ok(job.body.suggestions.length <= 3);
    assert.ok(job.body.suggestions.every((suggestion) => suggestion.ownerId === ownerId));
    assert.equal(JSON.stringify(job.body.suggestions).includes("七夕前可以准备一张手写卡片"), true);
    assert.equal(JSON.stringify(job.body.suggestions).includes("一次性私密授权"), true);
    assert.equal(JSON.stringify(job.body.suggestions).includes("TA 的私密边界"), false);
    assert.equal(JSON.stringify(job.body.suggestions).includes("不能被对方通过授权整理读到"), false);

    const invalidJob = await post(
      `/api/v2/spaces/${spaceId}/organization-jobs/weekly`,
      { useAi: false, authorizedPrivateMemoryIds: [partnerPrivateMemory.body.memory.id] },
      ownerId
    );
    assert.equal(invalidJob.status, 404);
  });

  it("每周整理任务可以使用 AI 生成建议且不发送 TA 私密内容", async () => {
    const { spaceId, ownerId, partnerId } = await createTwoMemberSpace();
    const ownerPrivateMemory = await post<{ memory: { id: string } }>(
      `/api/v2/spaces/${spaceId}/memories`,
      {
        visibility: "private",
        title: "我的私密计划",
        content: "七夕前可以准备一张手写卡片。",
        tags: ["计划"]
      },
      ownerId
    );
    await post(
      `/api/v2/spaces/${spaceId}/memories`,
      {
        visibility: "private",
        title: "TA 私密内容",
        content: "这段 TA 私密内容不可以发送给模型。",
        tags: ["私密"]
      },
      partnerId
    );

    const restore = stubAiEnvironment((body) => {
      const text = JSON.stringify(body);
      assert.ok(text.includes("七夕前可以准备一张手写卡片"));
      assert.equal(text.includes("这段 TA 私密内容不可以发送给模型"), false);
      return {
        choices: [
          {
            message: {
              content: JSON.stringify({
                suggestions: [
                  {
                    title: "手写卡片计划",
                    content: "七夕前可以准备一张手写卡片。",
                    tags: ["计划"],
                    sheetId: "plans"
                  }
                ]
              })
            }
          }
        ]
      };
    });

    try {
      const job = await post<{
        job: { engine: string; inputScope: string; failureCode?: string };
        suggestions: Array<{ title: string; content: string; tags: string[] }>;
      }>(
        `/api/v2/spaces/${spaceId}/organization-jobs/weekly`,
        { useAi: true, authorizedPrivateMemoryIds: [ownerPrivateMemory.body.memory.id] },
        ownerId
      );

      assert.equal(job.status, 201);
      assert.equal(job.body.job.engine, "ai");
      assert.equal(job.body.job.inputScope, "sharedWithPrivateAuthorization");
      assert.equal(job.body.job.failureCode, undefined);
      assert.equal(job.body.suggestions[0]?.title, "手写卡片计划");
      assert.deepEqual(job.body.suggestions[0]?.tags, ["本周自动整理", "计划"]);
    } finally {
      restore();
    }
  });

  it("用户主动再看看时每周整理最多可以生成 5 条建议", async () => {
    const { spaceId, ownerId } = await createTwoMemberSpace();
    await post(
      `/api/v2/spaces/${spaceId}/memories`,
      {
        visibility: "shared",
        title: "周末计划",
        content: "周末可以一起去看展。",
        tags: ["计划"]
      },
      ownerId
    );

    const restore = stubAiEnvironment((body) => {
      const text = JSON.stringify(body);
      assert.ok(text.includes("整理 1-5 条低打扰建议"));
      return {
        choices: [
          {
            message: {
              content: JSON.stringify({
                suggestions: Array.from({ length: 5 }, (_, index) => ({
                  title: `再看看建议${index + 1}`,
                  content: `这是第 ${index + 1} 条主动再看看生成的低打扰建议。`,
                  tags: ["计划"],
                  sheetId: "plans"
                }))
              })
            }
          }
        ]
      };
    });

    try {
      const job = await post<{
        job: { generatedSuggestionIds: string[]; engine: string };
        suggestions: Array<{ title: string }>;
      }>(
        `/api/v2/spaces/${spaceId}/organization-jobs/weekly`,
        { useAi: true, batchMode: "more" },
        ownerId
      );

      assert.equal(job.status, 201);
      assert.equal(job.body.job.engine, "ai");
      assert.equal(job.body.suggestions.length, 5);
      assert.equal(job.body.job.generatedSuggestionIds.length, 5);
      assert.deepEqual(
        job.body.suggestions.map((suggestion) => suggestion.title),
        ["再看看建议1", "再看看建议2", "再看看建议3", "再看看建议4", "再看看建议5"]
      );
    } finally {
      restore();
    }
  });

  it("每周整理任务在 AI 未配置时安静回退到本地规则", async () => {
    const { spaceId, ownerId } = await createTwoMemberSpace();
    await post(
      `/api/v2/spaces/${spaceId}/memories`,
      {
        visibility: "shared",
        title: "少糖偏好",
        content: "下次点奶茶可以少糖。",
        tags: ["偏好"]
      },
      ownerId
    );
    const oldApiKey = process.env.AI_API_KEY;
    delete process.env.AI_API_KEY;

    try {
      const job = await post<{
        job: { engine: string; failureCode?: string; failureMessage?: string };
        suggestions: Array<{ title: string }>;
      }>(
        `/api/v2/spaces/${spaceId}/organization-jobs/weekly`,
        { useAi: true },
        ownerId
      );

      assert.equal(job.status, 201);
      assert.equal(job.body.job.engine, "ruleFallback");
      assert.equal(job.body.job.failureCode, "MISSING_API_KEY");
      assert.ok(job.body.job.failureMessage?.includes("内置整理"));
      assert.ok(job.body.suggestions.length > 0);
    } finally {
      if (oldApiKey === undefined) {
        delete process.env.AI_API_KEY;
      } else {
        process.env.AI_API_KEY = oldApiKey;
      }
    }
  });

  it("想法只允许作者删除，完成任务允许双方删除", async () => {
    const { spaceId, ownerId, partnerId } = await createTwoMemberSpace();
    const base = `/api/v2/spaces/${spaceId}`;
    const del = async (path: string, member: string) =>
      (await fetch(new URL(base + path, baseUrl), { method: "DELETE", headers: memberSession(member) })).status;
    const draft = await post<{draft:{id:string}}>(base+"/drafts",{content:"午后"},ownerId);
    const record = await post<{record:{id:string}}>(base+"/records",{draftId:draft.body.draft.id},ownerId);
    const path = "/records/"+record.body.record.id;
    assert.equal(await del(path,partnerId),403);
    assert.equal(await del(path,ownerId),204);
    const task = await post<{proposal:{id:string}}>(base+"/proposals",{kind:"main",title:"散步"},ownerId);
    const route = "/proposals/"+task.body.proposal.id;
    assert.equal(await del(route,partnerId),409);
    await post(base+route+"/status",{status:"completed"},ownerId);
    assert.equal(await del(route,partnerId),204);
    const view = await request<{content:{records:unknown[];proposals:unknown[]}}>(base+"/content",{headers:memberSession(ownerId)});
    assert.deepEqual(view.body.content.records,[]);
    assert.deepEqual(view.body.content.proposals,[]);
  });

  it("正式提案创建后进行中，双方都可以完成或放弃", async () => {
    const { spaceId, ownerId, partnerId } = await createTwoMemberSpace();
    const proposals = `/api/v2/spaces/${spaceId}/proposals`;
    const created = await post<{ proposal: { id: string; status: string } }>(proposals, {
      kind: "side", title: "周末去书店"
    }, ownerId);
    assert.equal(created.status, 201);
    assert.equal(created.body.proposal.status, "active");
    const id = created.body.proposal.id;
    const patchStatus = (proposalId: string, status: string, memberId: string) =>
      request<{ proposal: { status: string; statusChangedBy: string } }>(`${proposals}/${proposalId}/status`, {
        method: "POST", headers: { "Content-Type": "application/json", ...memberSession(memberId) },
        body: JSON.stringify({ status })
      });

    const completed = await patchStatus(id, "completed", ownerId);
    assert.equal(completed.status, 200);
    assert.equal(completed.body.proposal.status, "completed");
    assert.equal(completed.body.proposal.statusChangedBy, ownerId);
    assert.equal((await patchStatus(id, "completed", ownerId)).status, 200);
    assert.equal((await patchStatus(id, "abandoned", partnerId)).status, 409);

    const dlc = await post<{ proposal: { id: string } }>(proposals, { kind: "dlc", title: "未成行的番外" }, ownerId);
    const abandoned = await patchStatus(dlc.body.proposal.id, "abandoned", partnerId);
    assert.equal(abandoned.status, 200);
    assert.equal(abandoned.body.proposal.status, "abandoned");
    const view = await request<{ content: { proposals: Array<{ id: string; status: string }> } }>(
      `/api/v2/spaces/${spaceId}/content`, { headers: memberSession(partnerId) }
    );
    assert.deepEqual(view.body.content.proposals.map((proposal) => [proposal.id, proposal.status]), [[id, "completed"]]);
  });

  it("V3 今日灵感保持候选并只使用共享输入", async () => {
    const { spaceId, ownerId, partnerId } = await createTwoMemberSpace();
    await post(
      `/api/v2/spaces/${spaceId}/memories`,
      {
        visibility: "shared",
        title: "咖啡馆计划",
        content: "我们下次想去一间安静咖啡馆。",
        tags: ["想去", "咖啡"]
      },
      ownerId
    );
    await post(
      `/api/v2/spaces/${spaceId}/memories`,
      {
        visibility: "private",
        title: "TA 的私密火锅秘密",
        content: "PRIVATE_SECRET_HOT_POT_PLACE",
        tags: ["私密"]
      },
      partnerId
    );
    await post(
      `/api/v2/spaces/${spaceId}/drafts`,
      { content: "PRIVATE_SECRET_DRAFT_DATE_PLAN" },
      partnerId
    );
    await post(
      `/api/v2/spaces/${spaceId}/suggestions`,
      {
        source: "weekly",
        title: "TA 的个人建议箱秘密",
        content: "PRIVATE_SECRET_PERSONAL_SUGGESTION",
        tags: ["私密建议"]
      },
      partnerId
    );
    await post(
      `/api/v2/spaces/${spaceId}/footprint-areas`,
      {
        visibility: "private",
        name: "PRIVATE_SECRET_FOOTPRINT_AREA",
        note: "TA 的私密地点不能作为今日灵感输入。",
        center: { lat: 30.25, lng: 120.16 },
        radiusMeters: 300,
        source: "manual"
      },
      partnerId
    );

    const generated = await post<{
      inspirations: Array<{ id: string; status: string; title: string; content: string; reason: string; kindHint: string; source: string }>;
      provider: { engine: string; status: string; message: string };
      inputScope: { sharedMemories: number; sharedRecords: number; acceptedProposals: number; sharedFootprintAreas: number };
    }>(
      `/api/v2/spaces/${spaceId}/today-inspirations/generate`,
      {
        city: "杭州",
        preference: "咖啡和散步"
      },
      ownerId
    );
    assert.equal(generated.status, 201);
    assert.equal(generated.body.inspirations.length, 3);
    assert.equal(generated.body.inspirations.every((inspiration) => inspiration.status === "candidate"), true);
    assert.equal(generated.body.inspirations.every((inspiration) => inspiration.source === "localRule"), true);
    assert.equal(generated.body.provider.engine, "localRule");
    assert.equal(generated.body.provider.status, "fallback");
    assert.match(generated.body.provider.message, /内置周末建议/);
    assert.equal(generated.body.inputScope.sharedMemories, 1);
    assert.equal(generated.body.inputScope.sharedRecords, 0);
    assert.equal(generated.body.inputScope.acceptedProposals, 0);
    assert.equal(generated.body.inputScope.sharedFootprintAreas, 0);
    const generatedText = JSON.stringify(generated.body);
    assert.equal(generatedText.includes("PRIVATE_SECRET_HOT_POT_PLACE"), false);
    assert.equal(generatedText.includes("PRIVATE_SECRET_DRAFT_DATE_PLAN"), false);
    assert.equal(generatedText.includes("PRIVATE_SECRET_PERSONAL_SUGGESTION"), false);
    assert.equal(generatedText.includes("PRIVATE_SECRET_FOOTPRINT_AREA"), false);

    const partnerView = await request<{ content: { todayInspirations: unknown[] } }>(
      `/api/v2/spaces/${spaceId}/content`,
      { headers: { ...memberSession(partnerId) } }
    );
    assert.equal(partnerView.status, 200);
    assert.equal(partnerView.body.content.todayInspirations.length, 0);

    const accepted = await post<{
      inspiration: { id: string; status: string; linkedProposalId: string };
      proposal: { id: string; kind: string; status: string; title: string; createdBy: string };
    }>(
      `/api/v2/spaces/${spaceId}/today-inspirations/${generated.body.inspirations[0]?.id}/accept`,
      {
        kind: "side",
        title: "确认后的咖啡支线",
        note: "编辑后再接下。"
      },
      ownerId
    );
    assert.equal(accepted.status, 201);
    assert.equal(accepted.body.inspiration.status, "accepted");
    assert.equal(accepted.body.inspiration.linkedProposalId, accepted.body.proposal.id);
    assert.equal(accepted.body.proposal.status, "active");

    const dismissed = await post<{ inspiration: { status: string } }>(
      `/api/v2/spaces/${spaceId}/today-inspirations/${generated.body.inspirations[1]?.id}/dismiss`,
      {},
      ownerId
    );
    assert.equal(dismissed.status, 200);
    assert.equal(dismissed.body.inspiration.status, "dismissed");

    const saved = await post<{
      inspiration: { status: string; savedAsMemoryId: string };
      memory: { id: string; visibility: string; title: string };
    }>(
      `/api/v2/spaces/${spaceId}/today-inspirations/${generated.body.inspirations[2]?.id}/save`,
      {
        visibility: "private",
        title: "以后再看的灵感",
        content: "编辑后存成私密记忆。",
        tags: ["今日灵感"],
        sheetId: "plans"
      },
      ownerId
    );
    assert.equal(saved.status, 201);
    assert.equal(saved.body.inspiration.status, "saved");
    assert.equal(saved.body.memory.visibility, "private");
    assert.equal(saved.body.inspiration.savedAsMemoryId, saved.body.memory.id);

    const ownerView = await request<{
      content: {
        todayInspirations: Array<{ status: string }>;
        proposals: Array<{ id: string; title: string }>;
        memories: Array<{ id: string; title: string }>;
      };
    }>(`/api/v2/spaces/${spaceId}/content`, { headers: { ...memberSession(ownerId) } });
    assert.equal(ownerView.status, 200);
    assert.equal(ownerView.body.content.proposals.some((proposal) => proposal.id === accepted.body.proposal.id), true);
    assert.equal(ownerView.body.content.memories.some((memory) => memory.id === saved.body.memory.id), true);
    assert.equal(ownerView.body.content.todayInspirations.filter((inspiration) => inspiration.status === "candidate").length, 0);
  });

  it("V3 今日灵感无城市信息时本地回退并限制更多候选去重", async () => {
    const { spaceId, ownerId } = await createTwoMemberSpace();

    const firstBatch = await post<{
      inspirations: Array<{ id: string; status: string; title: string; content: string; source: string }>;
      provider: { engine: string; status: string; message: string };
    }>(
      `/api/v2/spaces/${spaceId}/today-inspirations/generate`,
      {
        batchMode: "normal"
      },
      ownerId
    );
    assert.equal(firstBatch.status, 201);
    assert.equal(firstBatch.body.inspirations.length, 3);
    assert.equal(firstBatch.body.provider.engine, "localRule");
    assert.equal(firstBatch.body.provider.status, "fallback");

    const generated = await post<{
      inspirations: Array<{ id: string; status: string; title: string; content: string; source: string }>;
      provider: { engine: string; status: string; message: string };
    }>(
      `/api/v2/spaces/${spaceId}/today-inspirations/generate`,
      {
        batchMode: "more"
      },
      ownerId
    );
    assert.equal(generated.status, 201);
    assert.equal(generated.body.inspirations.length, 5);
    assert.equal(generated.body.provider.engine, "localRule");
    assert.equal(generated.body.provider.status, "fallback");
    assert.equal(generated.body.inspirations.every((inspiration) => inspiration.source === "localRule"), true);
    assert.equal(generated.body.inspirations.some((inspiration) => /undefined|null/.test(`${inspiration.title}${inspiration.content}`)), false);

    const fingerprints = new Set([
      ...firstBatch.body.inspirations.map((inspiration) => `${inspiration.title}::${inspiration.content}`),
      ...generated.body.inspirations.map((inspiration) => `${inspiration.title}::${inspiration.content}`)
    ]);
    assert.equal(fingerprints.size, firstBatch.body.inspirations.length + generated.body.inspirations.length);

    const ownerView = await request<{ content: { todayInspirations: Array<{ status: string }> } }>(
      `/api/v2/spaces/${spaceId}/content`,
      { headers: { ...memberSession(ownerId) } }
    );
    assert.equal(ownerView.status, 200);
    assert.equal(ownerView.body.content.todayInspirations.filter((inspiration) => inspiration.status === "candidate").length, 5);

    const repeated = await post<{
      inspirations: Array<{ title: string; content: string }>;
      provider: { engine: string; status: string };
    }>(
      `/api/v2/spaces/${spaceId}/today-inspirations/generate`,
      {
        batchMode: "more"
      },
      ownerId
    );
    assert.equal(repeated.status, 201);
    assert.equal(repeated.body.inspirations.length, 3);
    assert.equal(new Set(repeated.body.inspirations.map(({ title }) => title)).size, 3);
    assert.equal(repeated.body.provider.status, "fallback");
  });

  it("V3 今日灵感会引用共享记录和双方提案作为共同经历输入", async () => {
    const { spaceId, ownerId, partnerId } = await createTwoMemberSpace();
    const draft = await post<{ draft: { id: string } }>(
      `/api/v2/spaces/${spaceId}/drafts`,
      {
        content: "下次周末想去湖边散步，再找一家附近新店坐一会儿。"
      },
      ownerId
    );
    assert.equal(draft.status, 201);

    const record = await post<{ record: { id: string; content: string } }>(
      `/api/v2/spaces/${spaceId}/records`,
      {
        draftId: draft.body.draft.id,
        memoryCardIds: []
      },
      ownerId
    );
    assert.equal(record.status, 201);

    const proposal = await post<{ proposal: { id: string; status: string; title: string } }>(
      `/api/v2/spaces/${spaceId}/proposals`,
      {
        kind: "side",
        title: "湖边散步支线",
        note: "已经约好先轻轻走一段。"
      },
      ownerId
    );
    assert.equal(proposal.status, 201);

    const accepted = await post<{ proposal: { id: string; status: string } }>(
      `/api/v2/spaces/${spaceId}/proposals/${proposal.body.proposal.id}/status`,
      { status: "completed" },
      partnerId
    );
    assert.equal(accepted.status, 200);
    assert.equal(accepted.body.proposal.status, "completed");

    const generated = await post<{
      inspirations: Array<{ title: string; content: string; reason: string; kindHint: string }>;
      inputScope: { sharedRecords: number; acceptedProposals: number };
    }>(
      `/api/v2/spaces/${spaceId}/today-inspirations/generate`,
      {
        city: "杭州",
        preference: "湖边和新店"
      },
      ownerId
    );

    assert.equal(generated.status, 201);
    assert.equal(generated.body.inputScope.sharedRecords, 1);
    assert.equal(generated.body.inputScope.acceptedProposals, 1);
    const generatedText = JSON.stringify(generated.body.inspirations);
    assert.match(generatedText, /共享记录/);
    assert.match(generatedText, /湖边散步支线/);
    assert.match(generatedText, /来自双方可见的共同提案/);
  });

  it("V3 今日灵感会参考共享足迹区域但不读取私密足迹", async () => {
    const { spaceId, ownerId, partnerId } = await createTwoMemberSpace();
    const sharedArea = await post<{ footprintArea: { id: string; name: string } }>(
      `/api/v2/spaces/${spaceId}/footprint-areas`,
      {
        visibility: "shared",
        name: "共享河边片区",
        note: "这里是双方都点亮过的共同区域。",
        center: { lat: 30.25, lng: 120.16 },
        radiusMeters: 300,
        source: "simulatedMeetup",
        confirmShared: true
      },
      ownerId
    );
    assert.equal(sharedArea.status, 201);
    const privateArea = await post<{ footprintArea: { id: string; name: string } }>(
      `/api/v2/spaces/${spaceId}/footprint-areas`,
      {
        visibility: "private",
        name: "PRIVATE_SECRET_FOOTPRINT_NEARBY",
        note: "这个私密地点不应该影响今日灵感。",
        center: { lat: 30.26, lng: 120.17 },
        radiusMeters: 300,
        source: "manual"
      },
      partnerId
    );
    assert.equal(privateArea.status, 201);

    const generated = await post<{
      inspirations: Array<{ title: string; content: string; reason: string; tags: string[] }>;
      inputScope: { sharedFootprintAreas: number };
    }>(
      `/api/v2/spaces/${spaceId}/today-inspirations/generate`,
      {
        city: "杭州"
      },
      ownerId
    );

    assert.equal(generated.status, 201);
    assert.equal(generated.body.inputScope.sharedFootprintAreas, 1);
    const generatedText = JSON.stringify(generated.body.inspirations);
    assert.match(generatedText, /共享河边片区/);
    assert.match(generatedText, /已点亮的共同区域/);
    assert.equal(generatedText.includes("PRIVATE_SECRET_FOOTPRINT_NEARBY"), false);
  });

  it("V3 已点亮共享足迹可以显式生成附近支线候选", async () => {
    const { spaceId, ownerId, partnerId } = await createTwoMemberSpace();
    const sharedArea = await post<{ footprintArea: { id: string; name: string } }>(
      `/api/v2/spaces/${spaceId}/footprint-areas`,
      {
        visibility: "shared",
        name: "河边咖啡片区",
        note: "这里只保留共同区域纪念，不保存精确路线。",
        center: { lat: 30.25, lng: 120.16 },
        radiusMeters: 300,
        source: "simulatedMeetup",
        confirmShared: true
      },
      ownerId
    );
    assert.equal(sharedArea.status, 201);
    const privateArea = await post<{ footprintArea: { id: string } }>(
      `/api/v2/spaces/${spaceId}/footprint-areas`,
      {
        visibility: "private",
        name: "我的私密备选地点",
        note: "私密地点不能直接长成共享支线候选。",
        center: { lat: 30.26, lng: 120.17 },
        radiusMeters: 240,
        source: "manual"
      },
      ownerId
    );
    assert.equal(privateArea.status, 201);
    const proposal = await post<{ proposal: { id: string } }>(
      `/api/v2/spaces/${spaceId}/proposals`,
      {
        kind: "side",
        title: "还没点亮的待探索区域",
        note: "不能绕过点亮确认。"
      },
      ownerId
    );
    assert.equal(proposal.status, 201);
    const plannedArea = await post<{ footprintArea: { id: string } }>(
      `/api/v2/spaces/${spaceId}/footprint-areas`,
      {
        visibility: "shared",
        name: "待探索咖啡区域",
        note: "点亮前不算共同足迹。",
        center: { lat: 30.27, lng: 120.18 },
        radiusMeters: 260,
        source: "proposal",
        relatedProposalId: proposal.body.proposal.id,
        confirmShared: true
      },
      ownerId
    );
    assert.equal(plannedArea.status, 201);

    const generated = await post<{
      inspiration: { id: string; status: string; title: string; content: string; reason: string; kindHint: string; tags: string[]; source: string };
      existing: boolean;
    }>(
      `/api/v2/spaces/${spaceId}/footprint-areas/${sharedArea.body.footprintArea.id}/generate-inspiration`,
      {},
      ownerId
    );
    assert.equal(generated.status, 201);
    assert.equal(generated.body.existing, false);
    assert.equal(generated.body.inspiration.status, "candidate");
    assert.equal(generated.body.inspiration.kindHint, "side");
    assert.equal(generated.body.inspiration.source, "localRule");
    assert.match(generated.body.inspiration.title, /河边咖啡片区/);
    assert.match(generated.body.inspiration.content, /附近/);
    assert.match(generated.body.inspiration.reason, /已点亮共享足迹/);
    assert.deepEqual(generated.body.inspiration.tags, ["足迹", "附近支线", "候选"]);

    const repeated = await post<{ inspiration: { id: string }; existing: boolean }>(
      `/api/v2/spaces/${spaceId}/footprint-areas/${sharedArea.body.footprintArea.id}/generate-inspiration`,
      {},
      ownerId
    );
    assert.equal(repeated.status, 200);
    assert.equal(repeated.body.existing, true);
    assert.equal(repeated.body.inspiration.id, generated.body.inspiration.id);

    const partnerView = await request<{ content: { todayInspirations: unknown[] } }>(
      `/api/v2/spaces/${spaceId}/content`,
      { headers: { ...memberSession(partnerId) } }
    );
    assert.equal(partnerView.status, 200);
    assert.equal(partnerView.body.content.todayInspirations.length, 0);

    const privateRejected = await post<{ code: string }>(
      `/api/v2/spaces/${spaceId}/footprint-areas/${privateArea.body.footprintArea.id}/generate-inspiration`,
      {},
      ownerId
    );
    assert.equal(privateRejected.status, 404);
    assert.equal(privateRejected.body.code, "FOOTPRINT_AREA_NOT_FOUND");

    const plannedRejected = await post<{ code: string }>(
      `/api/v2/spaces/${spaceId}/footprint-areas/${plannedArea.body.footprintArea.id}/generate-inspiration`,
      {},
      ownerId
    );
    assert.equal(plannedRejected.status, 409);
    assert.equal(plannedRejected.body.code, "INVALID_OPERATION");
  });

  it("V3 今日灵感只把已点亮共享足迹作为输入，不把待探索提案区域当作共同足迹", async () => {
    const { spaceId, ownerId, partnerId } = await createTwoMemberSpace();
    const proposal = await post<{ proposal: { id: string } }>(
      `/api/v2/spaces/${spaceId}/proposals`,
      {
        kind: "side",
        title: "还没出发的湖边支线",
        note: "接下后先当作待探索区域。"
      },
      ownerId
    );
    assert.equal(proposal.status, 201);

    const plannedArea = await post<{ footprintArea: { id: string; name: string } }>(
      `/api/v2/spaces/${spaceId}/footprint-areas`,
      {
        visibility: "shared",
        name: "PLANNED_SECRET_UNLIT_AREA",
        note: "这是从提案生成的待探索区域，还不是共同足迹。",
        center: { lat: 30.27, lng: 120.18 },
        radiusMeters: 260,
        source: "proposal",
        relatedProposalId: proposal.body.proposal.id,
        confirmShared: true
      },
      ownerId
    );
    assert.equal(plannedArea.status, 201);

    const generated = await post<{
      inspirations: Array<{ title: string; content: string; reason: string; tags: string[] }>;
      inputScope: { sharedFootprintAreas: number };
    }>(
      `/api/v2/spaces/${spaceId}/today-inspirations/generate`,
      {
        city: "杭州"
      },
      ownerId
    );

    assert.equal(generated.status, 201);
    assert.equal(generated.body.inputScope.sharedFootprintAreas, 0);
    const generatedText = JSON.stringify(generated.body.inspirations);
    assert.equal(generatedText.includes("PLANNED_SECRET_UNLIT_AREA"), false);
    assert.equal(generatedText.includes("已点亮的共同区域"), false);

    const completed = await post<{ proposal: { status: string } }>(
      `/api/v2/spaces/${spaceId}/proposals/${proposal.body.proposal.id}/status`,
      { status: "completed" },
      partnerId
    );
    assert.equal(completed.status, 200);
    assert.equal(completed.body.proposal.status, "completed");

    const lightWithoutConfirm = await post<{ code: string }>(
      `/api/v2/spaces/${spaceId}/footprint-areas/${plannedArea.body.footprintArea.id}/light`,
      {},
      ownerId
    );
    assert.equal(lightWithoutConfirm.status, 400);
    assert.equal(lightWithoutConfirm.body.code, "INVALID_INPUT");

    const lit = await post<{
      footprintArea: { id: string; source: string; note: string; relatedProposalId: string; relatedRecordId: string };
      record: { id: string; content: string };
    }>(
      `/api/v2/spaces/${spaceId}/footprint-areas/${plannedArea.body.footprintArea.id}/light`,
      { confirmLight: true },
      ownerId
    );
    assert.equal(lit.status, 200);
    assert.equal(lit.body.footprintArea.source, "manual");
    assert.equal(lit.body.footprintArea.relatedProposalId, proposal.body.proposal.id);
    assert.match(lit.body.footprintArea.note, /已手动点亮/);
    assert.equal(lit.body.footprintArea.relatedRecordId, lit.body.record.id);
    assert.match(lit.body.record.content, /回看入口/);
    assert.match(lit.body.record.content, /不保存精确路线/);

    const contentAfterLit = await request<{
      content: {
        records: Array<{ id: string; content: string }>;
        footprintAreas: Array<{ id: string; relatedRecordId?: string }>;
      };
    }>(`/api/v2/spaces/${spaceId}/content`, { headers: { ...memberSession(partnerId) } });
    assert.equal(contentAfterLit.status, 200);
    assert.equal(contentAfterLit.body.content.records.some((record) => record.id === lit.body.record.id), true);
    assert.equal(
      contentAfterLit.body.content.footprintAreas.some(
        (area) => area.id === lit.body.footprintArea.id && area.relatedRecordId === lit.body.record.id
      ),
      true
    );

    const generatedAfterLit = await post<{
      inspirations: Array<{ title: string; content: string; reason: string; tags: string[] }>;
      inputScope: { sharedFootprintAreas: number };
    }>(
      `/api/v2/spaces/${spaceId}/today-inspirations/generate`,
      {
        city: "杭州"
      },
      ownerId
    );
    assert.equal(generatedAfterLit.status, 201);
    assert.equal(generatedAfterLit.body.inputScope.sharedFootprintAreas, 1);
    const generatedAfterLitText = JSON.stringify(generatedAfterLit.body.inspirations);
    assert.match(generatedAfterLitText, /PLANNED_SECRET_UNL/);
    assert.match(generatedAfterLitText, /已点亮的共同区域/);
  });

  it("V3 接下附近探索灵感后生成足迹页可见的待探索区域", async () => {
    const { spaceId, ownerId, partnerId } = await createTwoMemberSpace();
    const generated = await post<{
      inspirations: Array<{ id: string; title: string }>;
    }>(
      `/api/v2/spaces/${spaceId}/today-inspirations/generate`,
      {
        city: "杭州",
        preference: "附近新地图和散步"
      },
      ownerId
    );
    assert.equal(generated.status, 201);

    const accepted = await post<{
      inspiration: { status: string; linkedProposalId: string };
      proposal: { id: string; status: string };
      footprintArea: {
        id: string;
        visibility: string;
        source: string;
        name: string;
        relatedProposalId: string;
      };
    }>(
      `/api/v2/spaces/${spaceId}/today-inspirations/${generated.body.inspirations[0]?.id}/accept`,
      {
        kind: "side",
        title: "确认后的附近探索支线",
        note: "先接下，再到足迹页看看这片区域。",
        footprintPlan: {
          name: "湖边待探索区域",
          note: "从附近探索灵感生成，仍然只是待探索区域。",
          center: { lat: 30.27, lng: 120.18 },
          radiusMeters: 260,
          confirmShared: true
        }
      },
      ownerId
    );
    assert.equal(accepted.status, 201);
    assert.equal(accepted.body.inspiration.status, "accepted");
    assert.equal(accepted.body.inspiration.linkedProposalId, accepted.body.proposal.id);
    assert.equal(accepted.body.footprintArea.visibility, "shared");
    assert.equal(accepted.body.footprintArea.source, "proposal");
    assert.equal(accepted.body.footprintArea.relatedProposalId, accepted.body.proposal.id);

    const partnerView = await request<{
      content: {
        footprintAreas: Array<{ id: string; name: string; source: string; relatedProposalId?: string }>;
      };
    }>(`/api/v2/spaces/${spaceId}/content`, { headers: { ...memberSession(partnerId) } });
    assert.equal(partnerView.status, 200);
    assert.equal(
      partnerView.body.content.footprintAreas.some((area) => area.id === accepted.body.footprintArea.id),
      true
    );

    const generatedAfterPlan = await post<{
      inspirations: Array<{ title: string; content: string; reason: string; tags: string[] }>;
      inputScope: { sharedFootprintAreas: number };
    }>(
      `/api/v2/spaces/${spaceId}/today-inspirations/generate`,
      {
        city: "杭州"
      },
      ownerId
    );
    assert.equal(generatedAfterPlan.status, 201);
    assert.equal(generatedAfterPlan.body.inputScope.sharedFootprintAreas, 0);
    assert.equal(JSON.stringify(generatedAfterPlan.body.inspirations).includes("湖边待探索区域"), false);
  });

  it("V3 先搜索公开线索，再结合共享内容生成带来源的候选", async () => {
    const { spaceId, ownerId, partnerId } = await createTwoMemberSpace();
    await post(`/api/v2/spaces/${spaceId}/memories`, {
      visibility: "shared", confirmShared: true, title: "安静书店是共同偏好", content: "喜欢可以慢慢看书的安静空间。", tags: ["书店"]
    }, ownerId);
    await post(`/api/v2/spaces/${spaceId}/memories`, {
      visibility: "private", title: "PRIVATE_SENTINEL", content: "仅个人可见内容", tags: []
    }, ownerId);

    const originalFetch = globalThis.fetch;
    const beforeKey = process.env.AI_API_KEY;
    const beforeOrigin = process.env.AI_BASE_URL;
    const beforeMapKey = process.env.BAIDU_MAP_SERVER_KEY;
    const routeOrigins: string[] = [];
    const calls: Array<{ path: string; body: string }> = [];
    process.env.AI_API_KEY = "test-inspiration-key";
    process.env.AI_BASE_URL = "https://api.deepseek.com";
    process.env.BAIDU_MAP_SERVER_KEY = "test-map-key";
    globalThis.fetch = async (input, init) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      if (url.hostname === "api.map.baidu.com") {
        if (url.pathname === "/geocoding/v3/") {
          return Response.json({ status: 0, result: { location: { lat: 39.92, lng: 116.4 }, precise: 1 } });
        }
        const origin = url.searchParams.get("origin") ?? "";
        routeOrigins.push(origin);
        return Response.json({ status: 0, result: { routes: [{ duration: origin.startsWith("39.81") ? 5400 : 2400 }] } });
      }
      if (url.hostname !== "api.deepseek.com") return originalFetch(input, init);
      calls.push({ path: url.pathname, body: String(init?.body) });
      if (url.pathname === "/v1/tools/search") {
        return Response.json({ results: [{ title: "周末书展｜北京书展馆", url: "https://example.test/exhibit", snippet: "北京周末书展公布。", summary: "北京周末书展公布。" }] });
      }
      return Response.json({ choices: [{ message: { content: JSON.stringify({ candidates: [
        { title: "一起逛周末书展", content: "从容逛一圈书展。", reason: "你们喜欢安静的书店。", kindHint: "side", tags: ["书店"], sourceIds: [1], venue: "北京书展馆" },
        { title: "无效来源", content: "不能展示这一条", reason: "找不到出处", kindHint: "side", tags: ["书店"], sourceIds: [999] }
      ] }) } }] });
    };
    try {
      const partnerLocation = { city: "北京市", district: "大兴区", lat: 39.8123, lng: 116.4907 };
      const ownerLocation = { city: "北京", district: "海淀区", lat: 40.0823, lng: 116.1503 };
      const generatePath = `/api/v2/spaces/${spaceId}/today-inspirations/generate`;
      const partnerBatch = await post(generatePath, { providerMode: "online", location: partnerLocation }, partnerId);
      assert.equal(partnerBatch.status, 201);
      assert.deepEqual(routeOrigins, []);

      const result = await post<{
        inspirations: Array<{ title: string; sources: Array<{ url: string }>; travelMinutes: number }>;
        provider: { engine: string };
      }>(generatePath, { providerMode: "online", city: "北京", location: ownerLocation }, ownerId);
      assert.equal(result.status, 201);
      assert.equal(result.body.provider.engine, "ai");
      assert.equal(result.body.inspirations[0]?.title, "一起逛周末书展");
      assert.equal(result.body.inspirations.some((item) => item.title === "无效来源"), false);
      assert.ok(result.body.inspirations.length >= 3 && result.body.inspirations.length <= 5);
      assert.ok(result.body.inspirations.slice(1).every((item) => !item.sources?.length));
      assert.equal(result.body.inspirations[0].sources[0].url, "https://example.test/exhibit");
      assert.ok(calls[0].path.endsWith("/tools/search"));
      assert.equal(calls.at(-1)?.path, "/chat/completions");
      assert.match(calls.at(-1)?.body ?? "", /安静书店是共同偏好/);
      assert.doesNotMatch(JSON.stringify(calls), /PRIVATE_SENTINEL/);
      assert.doesNotMatch(calls[0].body, /安静书店是共同偏好/);
      assert.match(calls.at(-1)?.body ?? "", /approximateDistanceKm/);
      assert.match(calls.at(-1)?.body ?? "", /海淀区.*大兴区/);
      assert.doesNotMatch(JSON.stringify(calls), /39\.8123|40\.0823|116\.4907|116\.1503|39\.81|40\.08/);
      assert.equal(result.body.inspirations[0].travelMinutes, 90);
      assert.deepEqual(routeOrigins.sort(), ["39.81,116.49", "40.08,116.15"]);

      const views = await request<{ content: { footprintLocations: unknown[]; footprintMode: { mode: string } } }>(
        `/api/v2/spaces/${spaceId}/content`, { headers: memberSession(ownerId) }
      );
      assert.deepEqual(views.body.content.footprintLocations, []);
      assert.equal(views.body.content.footprintMode.mode, "realtimeOff");
      const revoked = await request(`/api/v2/spaces/${spaceId}/today-inspirations/location`, {
        method: "DELETE", headers: memberSession(partnerId)
      });
      assert.equal(revoked.status, 204);
      await post(generatePath, { providerMode: "online", location: ownerLocation }, ownerId);
      assert.doesNotMatch(calls.at(-1)?.body ?? "", /大兴区|approximateDistanceKm/);
      assert.equal(routeOrigins.length, 2);
    } finally {
      globalThis.fetch = originalFetch;
      if (beforeKey === undefined) delete process.env.AI_API_KEY;
      else process.env.AI_API_KEY = beforeKey;
      if (beforeOrigin === undefined) delete process.env.AI_BASE_URL;
      else process.env.AI_BASE_URL = beforeOrigin;
      if (beforeMapKey === undefined) delete process.env.BAIDU_MAP_SERVER_KEY;
      else process.env.BAIDU_MAP_SERVER_KEY = beforeMapKey;
    }
  });

  it("V3 今日灵感存为共享记忆前需要明确确认", async () => {
    const { spaceId, ownerId, partnerId } = await createTwoMemberSpace();
    const generated = await post<{
      inspirations: Array<{ id: string; status: string }>;
    }>(
      `/api/v2/spaces/${spaceId}/today-inspirations/generate`,
      {
        city: "杭州",
        preference: "散步"
      },
      ownerId
    );
    assert.equal(generated.status, 201);

    const rejectedSharedSave = await post<{ code: string; message: string }>(
      `/api/v2/spaces/${spaceId}/today-inspirations/${generated.body.inspirations[0]?.id}/save`,
      {
        visibility: "shared",
        title: "共享前要确认的灵感",
        content: "如果它要成为共享记忆，需要我明确确认。",
        tags: ["今日灵感"]
      },
      ownerId
    );
    assert.equal(rejectedSharedSave.status, 403);
    assert.equal(rejectedSharedSave.body.code, "FORBIDDEN");
    assert.match(rejectedSharedSave.body.message, /明确确认/);

    const confirmedSharedSave = await post<{
      inspiration: { status: string; savedAsMemoryId: string };
      memory: { id: string; visibility: string; title: string };
    }>(
      `/api/v2/spaces/${spaceId}/today-inspirations/${generated.body.inspirations[0]?.id}/save`,
      {
        visibility: "shared",
        title: "确认共享的今日灵感",
        content: "确认后才让 TA 也看到。",
        tags: ["今日灵感"],
        confirmShared: true
      },
      ownerId
    );
    assert.equal(confirmedSharedSave.status, 201);
    assert.equal(confirmedSharedSave.body.inspiration.status, "saved");
    assert.equal(confirmedSharedSave.body.memory.visibility, "shared");
    assert.equal(confirmedSharedSave.body.inspiration.savedAsMemoryId, confirmedSharedSave.body.memory.id);

    const partnerView = await request<{
      content: {
        memories: Array<{ id: string; visibility: string; title: string }>;
        sharedCardNotices: Array<{ memoryCardId: string }>;
      };
    }>(`/api/v2/spaces/${spaceId}/content`, {
      headers: { ...memberSession(partnerId) }
    });
    assert.equal(partnerView.status, 200);
    assert.equal(partnerView.body.content.memories.some((memory) => memory.id === confirmedSharedSave.body.memory.id), true);
    assert.equal(
      partnerView.body.content.sharedCardNotices.some(
        (notice) => notice.memoryCardId === confirmedSharedSave.body.memory.id
      ),
      true
    );
  });

  it("V3 足迹区分私密和共享区域并要求双方确认删除", async () => {
    const { spaceId, ownerId, partnerId } = await createTwoMemberSpace();
    const defaultContent = await request<{
      content: {
        footprintMode: { mode: string; note: string };
        footprintAreas: unknown[];
      };
    }>(`/api/v2/spaces/${spaceId}/content`, { headers: { ...memberSession(ownerId) } });
    assert.equal(defaultContent.status, 200);
    assert.equal(defaultContent.body.content.footprintMode.mode, "realtimeOff");
    assert.equal(Object.hasOwn(defaultContent.body.content, "footprintModes"), false);
    assert.equal(defaultContent.body.content.footprintAreas.length, 0);

    const mode = await request<{ footprintMode: { mode: string; note: string } }>(
      `/api/v2/spaces/${spaceId}/footprint-mode`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...memberSession(ownerId) },
        body: JSON.stringify({ mode: "manual" })
      }
    );
    assert.equal(mode.status, 200);
    assert.equal(mode.body.footprintMode.mode, "manual");

    const rejectedRealtime = await request<{ code: string; message: string }>(
      `/api/v2/spaces/${spaceId}/footprint-mode`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...memberSession(ownerId) },
        body: JSON.stringify({ mode: "realtime" })
      }
    );
    assert.equal(rejectedRealtime.status, 403);
    assert.equal(rejectedRealtime.body.code, "FORBIDDEN");
    assert.match(rejectedRealtime.body.message, /明确授权/);

    const realtimeMode = await request<{ footprintMode: { mode: string; note: string } }>(
      `/api/v2/spaces/${spaceId}/footprint-mode`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...memberSession(ownerId) },
        body: JSON.stringify({ mode: "realtime", confirmRealtime: true })
      }
    );
    assert.equal(realtimeMode.status, 200);
    assert.equal(realtimeMode.body.footprintMode.mode, "realtime");
    assert.match(realtimeMode.body.footprintMode.note, /明确授权/);
    assert.match(realtimeMode.body.footprintMode.note, /不保存经纬度/);
    assert.match(realtimeMode.body.footprintMode.note, /后台路线/);
    assert.match(realtimeMode.body.footprintMode.note, /随时暂停/);

    const rejectedShared = await post<{ code: string; message: string }>(
      `/api/v2/spaces/${spaceId}/footprint-areas`,
      {
        visibility: "shared",
        name: "未经确认的共享地点",
        center: { lat: 30.25, lng: 120.16 },
        radiusMeters: 300,
        source: "manual"
      },
      ownerId
    );
    assert.equal(rejectedShared.status, 403);
    assert.equal(rejectedShared.body.code, "FORBIDDEN");

    const privateArea = await post<{
      footprintArea: { id: string; visibility: string; creatorId: string; name: string };
    }>(
      `/api/v2/spaces/${spaceId}/footprint-areas`,
      {
        visibility: "private",
        name: "私密备选地点",
        note: "先自己留着。",
        center: { lat: 30.25, lng: 120.16 },
        radiusMeters: 300,
        source: "manual"
      },
      ownerId
    );
    assert.equal(privateArea.status, 201);
    assert.equal(privateArea.body.footprintArea.visibility, "private");

    const partnerBeforeShare = await request<{ content: { footprintAreas: Array<{ id: string }> } }>(
      `/api/v2/spaces/${spaceId}/content`,
      { headers: { ...memberSession(partnerId) } }
    );
    assert.equal(partnerBeforeShare.status, 200);
    assert.equal(partnerBeforeShare.body.content.footprintAreas.some((area) => area.id === privateArea.body.footprintArea.id), false);

    const privateAreaToDelete = await post<{ footprintArea: { id: string } }>(
      `/api/v2/spaces/${spaceId}/footprint-areas`,
      {
        visibility: "private",
        name: "可删除的私密足迹",
        note: "敏感地点可以由创建者自己删除。",
        center: { lat: 30.26, lng: 120.17 },
        radiusMeters: 220,
        source: "manual"
      },
      ownerId
    );
    assert.equal(privateAreaToDelete.status, 201);

    const partnerDeletePrivate = await request<{ code: string }>(
      `/api/v2/spaces/${spaceId}/footprint-areas/${privateAreaToDelete.body.footprintArea.id}`,
      {
        method: "DELETE",
        headers: { ...memberSession(partnerId) }
      }
    );
    assert.equal(partnerDeletePrivate.status, 404);
    assert.equal(partnerDeletePrivate.body.code, "FOOTPRINT_AREA_NOT_FOUND");

    const ownerDeletePrivate = await request(
      `/api/v2/spaces/${spaceId}/footprint-areas/${privateAreaToDelete.body.footprintArea.id}`,
      {
        method: "DELETE",
        headers: { ...memberSession(ownerId) }
      }
    );
    assert.equal(ownerDeletePrivate.status, 204);

    const ownerAfterPrivateDelete = await request<{ content: { footprintAreas: Array<{ id: string }> } }>(
      `/api/v2/spaces/${spaceId}/content`,
      { headers: { ...memberSession(ownerId) } }
    );
    assert.equal(ownerAfterPrivateDelete.status, 200);
    assert.equal(
      ownerAfterPrivateDelete.body.content.footprintAreas.some((area) => area.id === privateAreaToDelete.body.footprintArea.id),
      false
    );

    const privateAreaForMemory = await post<{ footprintArea: { id: string } }>(
      `/api/v2/spaces/${spaceId}/footprint-areas`,
      {
        visibility: "private",
        name: "只给自己回看的私密足迹",
        note: "可以先沉淀成自己的私密记忆。",
        center: { lat: 30.28, lng: 120.19 },
        radiusMeters: 180,
        source: "manual"
      },
      ownerId
    );
    assert.equal(privateAreaForMemory.status, 201);

    const savedPrivateAreaMemory = await post<{
      footprintArea: { id: string; relatedMemoryCardId: string };
      memory: { id: string; visibility: string; title: string };
    }>(
      `/api/v2/spaces/${spaceId}/footprint-areas/${privateAreaForMemory.body.footprintArea.id}/save-memory`,
      {
        visibility: "private",
        title: "自己的私密足迹卡",
        content: "这张卡只属于当前视角。",
        tags: ["足迹"]
      },
      ownerId
    );
    assert.equal(savedPrivateAreaMemory.status, 201);
    assert.equal(savedPrivateAreaMemory.body.memory.visibility, "private");
    assert.equal(savedPrivateAreaMemory.body.footprintArea.relatedMemoryCardId, savedPrivateAreaMemory.body.memory.id);

    const savePrivateAreaAsRecord = await post<{ code: string }>(
      `/api/v2/spaces/${spaceId}/footprint-areas/${privateAreaForMemory.body.footprintArea.id}/save-record`,
      {
        content: "私密足迹不能直接变成双方共享记录。",
        confirmShared: true
      },
      ownerId
    );
    assert.equal(savePrivateAreaAsRecord.status, 404);
    assert.equal(savePrivateAreaAsRecord.body.code, "FOOTPRINT_AREA_NOT_FOUND");

    const partnerAfterPrivateAreaMemory = await request<{ content: { memories: Array<{ id: string }> } }>(
      `/api/v2/spaces/${spaceId}/content`,
      { headers: { ...memberSession(partnerId) } }
    );
    assert.equal(partnerAfterPrivateAreaMemory.status, 200);
    assert.equal(
      partnerAfterPrivateAreaMemory.body.content.memories.some((memory) => memory.id === savedPrivateAreaMemory.body.memory.id),
      false
    );

    const shareWithoutConfirm = await post<{ code: string }>(
      `/api/v2/spaces/${spaceId}/footprint-areas/${privateArea.body.footprintArea.id}/share`,
      {},
      ownerId
    );
    assert.equal(shareWithoutConfirm.status, 400);
    assert.equal(shareWithoutConfirm.body.code, "INVALID_INPUT");

    const partnerAfterUnconfirmedShare = await request<{ content: { footprintAreas: Array<{ id: string }> } }>(
      `/api/v2/spaces/${spaceId}/content`,
      { headers: { ...memberSession(partnerId) } }
    );
    assert.equal(partnerAfterUnconfirmedShare.status, 200);
    assert.equal(
      partnerAfterUnconfirmedShare.body.content.footprintAreas.some((area) => area.id === privateArea.body.footprintArea.id),
      false
    );

    const partnerSavePrivateAreaAsMemory = await post<{ code: string }>(
      `/api/v2/spaces/${spaceId}/footprint-areas/${privateArea.body.footprintArea.id}/save-memory`,
      {
        visibility: "private",
        title: "TA 不可见的地点卡",
        content: "TA 不能把我的私密地点存成卡片。"
      },
      partnerId
    );
    assert.equal(partnerSavePrivateAreaAsMemory.status, 404);
    assert.equal(partnerSavePrivateAreaAsMemory.body.code, "FOOTPRINT_AREA_NOT_FOUND");

    const savePrivateAreaAsSharedMemory = await post<{ code: string }>(
      `/api/v2/spaces/${spaceId}/footprint-areas/${privateArea.body.footprintArea.id}/save-memory`,
      {
        visibility: "shared",
        title: "绕过共享的地点卡",
        content: "不能用保存记忆绕过私密地点转共享确认。",
        confirmShared: true
      },
      ownerId
    );
    assert.equal(savePrivateAreaAsSharedMemory.status, 403);
    assert.equal(savePrivateAreaAsSharedMemory.body.code, "FORBIDDEN");

    const shared = await post<{ footprintArea: { id: string; visibility: string } }>(
      `/api/v2/spaces/${spaceId}/footprint-areas/${privateArea.body.footprintArea.id}/share`,
      { confirmShared: true },
      ownerId
    );
    assert.equal(shared.status, 200);
    assert.equal(shared.body.footprintArea.visibility, "shared");

    const saveSharedAreaWithoutConfirm = await post<{ code: string }>(
      `/api/v2/spaces/${spaceId}/footprint-areas/${privateArea.body.footprintArea.id}/save-memory`,
      {
        visibility: "shared",
        title: "未确认的共同地点卡",
        content: "共享足迹存为共享记忆前仍要确认。"
      },
      ownerId
    );
    assert.equal(saveSharedAreaWithoutConfirm.status, 403);
    assert.equal(saveSharedAreaWithoutConfirm.body.code, "FORBIDDEN");

    const savedSharedAreaMemory = await post<{
      footprintArea: { id: string; relatedMemoryCardId: string };
      memory: { id: string; visibility: string; title: string };
    }>(
      `/api/v2/spaces/${spaceId}/footprint-areas/${privateArea.body.footprintArea.id}/save-memory`,
      {
        visibility: "shared",
        title: "可回看的共同地点卡",
        content: "把已经共享的足迹沉淀为双方可见的记忆。",
        tags: ["足迹", "共同区域"],
        sheetId: "plans",
        confirmShared: true
      },
      ownerId
    );
    assert.equal(savedSharedAreaMemory.status, 201);
    assert.equal(savedSharedAreaMemory.body.memory.visibility, "shared");
    assert.equal(savedSharedAreaMemory.body.memory.title, "可回看的共同地点卡");
    assert.equal(savedSharedAreaMemory.body.footprintArea.relatedMemoryCardId, savedSharedAreaMemory.body.memory.id);

    const saveSharedAreaRecordWithoutConfirm = await post<{ code: string }>(
      `/api/v2/spaces/${spaceId}/footprint-areas/${privateArea.body.footprintArea.id}/save-record`,
      {
        content: "没有确认时不能生成共享记录。"
      },
      ownerId
    );
    assert.equal(saveSharedAreaRecordWithoutConfirm.status, 400);
    assert.equal(saveSharedAreaRecordWithoutConfirm.body.code, "INVALID_INPUT");

    const savedSharedAreaRecord = await post<{
      footprintArea: { id: string; relatedRecordId: string };
      record: { id: string; content: string; memoryCardIds: string[] };
      memories: Array<{ id: string; sourceRecordId?: string }>;
    }>(
      `/api/v2/spaces/${spaceId}/footprint-areas/${privateArea.body.footprintArea.id}/save-record`,
      {
        content: "我们点亮了一个可以回看的共同区域。",
        confirmShared: true
      },
      ownerId
    );
    assert.equal(savedSharedAreaRecord.status, 201);
    assert.equal(savedSharedAreaRecord.body.record.content, "我们点亮了一个可以回看的共同区域。");
    assert.deepEqual(savedSharedAreaRecord.body.record.memoryCardIds, [savedSharedAreaMemory.body.memory.id]);
    assert.equal(savedSharedAreaRecord.body.footprintArea.relatedRecordId, savedSharedAreaRecord.body.record.id);
    assert.equal(savedSharedAreaRecord.body.memories[0]?.sourceRecordId, savedSharedAreaRecord.body.record.id);

    const saveSharedAreaRecordAgain = await post<{ code: string }>(
      `/api/v2/spaces/${spaceId}/footprint-areas/${privateArea.body.footprintArea.id}/save-record`,
      {
        content: "已经有关联共享记录后不能重复生成。",
        confirmShared: true
      },
      ownerId
    );
    assert.equal(saveSharedAreaRecordAgain.status, 409);
    assert.equal(saveSharedAreaRecordAgain.body.code, "INVALID_OPERATION");

    const deleteSharedDirectly = await request<{ code: string }>(
      `/api/v2/spaces/${spaceId}/footprint-areas/${privateArea.body.footprintArea.id}`,
      {
        method: "DELETE",
        headers: { ...memberSession(ownerId) }
      }
    );
    assert.equal(deleteSharedDirectly.status, 404);
    assert.equal(deleteSharedDirectly.body.code, "FOOTPRINT_AREA_NOT_FOUND");

    const partnerAfterShare = await request<{ content: { footprintAreas: Array<{ id: string; visibility: string }> } }>(
      `/api/v2/spaces/${spaceId}/content`,
      { headers: { ...memberSession(partnerId) } }
    );
    assert.equal(partnerAfterShare.status, 200);
    assert.equal(partnerAfterShare.body.content.footprintAreas.some((area) => area.id === privateArea.body.footprintArea.id), true);

    const requestedDelete = await post<{ footprintArea: { id: string; deleteRequestedBy: string }; deleted: boolean }>(
      `/api/v2/spaces/${spaceId}/footprint-areas/${privateArea.body.footprintArea.id}/delete-request`,
      { action: "request" },
      ownerId
    );
    assert.equal(requestedDelete.status, 200);
    assert.equal(requestedDelete.body.deleted, false);
    assert.equal(requestedDelete.body.footprintArea.deleteRequestedBy, ownerId);

    const selfApprove = await post<{ code: string }>(
      `/api/v2/spaces/${spaceId}/footprint-areas/${privateArea.body.footprintArea.id}/delete-request`,
      { action: "approve" },
      ownerId
    );
    assert.equal(selfApprove.status, 403);
    assert.equal(selfApprove.body.code, "FORBIDDEN");

    const approved = await post<{ footprintArea: null; deleted: boolean }>(
      `/api/v2/spaces/${spaceId}/footprint-areas/${privateArea.body.footprintArea.id}/delete-request`,
      { action: "approve" },
      partnerId
    );
    assert.equal(approved.status, 200);
    assert.equal(approved.body.deleted, true);
    assert.equal(approved.body.footprintArea, null);
  });

  it("V3 store 导入会拒绝伪造足迹关联私密卡片", async () => {
    const { spaceId, ownerId } = await createTwoMemberSpace();
    const privateMemory = await post<{ memory: { id: string } }>(
      `/api/v2/spaces/${spaceId}/memories`,
      {
        visibility: "private",
        title: "私密地点卡片",
        content: "这个地点还不想共享。",
        tags: ["私密"]
      },
      ownerId
    );
    const area = await post<{ footprintArea: { id: string } }>(
      `/api/v2/spaces/${spaceId}/footprint-areas`,
      {
        visibility: "private",
        name: "私密地点",
        center: { lat: 30.25, lng: 120.16 },
        radiusMeters: 300,
        source: "manual",
        relatedMemoryCardId: privateMemory.body.memory.id
      },
      ownerId
    );
    assert.equal(area.status, 201);

    const exported = store.exportBackup() as unknown as {
      snapshot: {
        footprintAreas: Array<{ id: string; visibility: string; relatedMemoryCardId?: string }>;
      };
    };
    exported.snapshot.footprintAreas[0] = {
      ...exported.snapshot.footprintAreas[0],
      visibility: "shared",
      relatedMemoryCardId: privateMemory.body.memory.id
    };

    const rejected = store.restoreBackup({
        version: 1,
        exportedAt: new Date().toISOString(),
        confirmReplace: true,
        snapshot: exported.snapshot
      });
    assert.equal(rejected.ok, false);
    assert.equal(rejected.code, "INVALID_BACKUP");
    assert.equal(rejected.validation.issues.some((issue) => issue.includes("共享足迹关联了私密卡片")), true);
  });

  it("V3 store 导入会拒绝私密足迹伪造关联 TA 的私密卡片", async () => {
    const { spaceId, ownerId, partnerId } = await createTwoMemberSpace();
    const ownerArea = await post<{ footprintArea: { id: string } }>(
      `/api/v2/spaces/${spaceId}/footprint-areas`,
      {
        visibility: "private",
        name: "我的私密足迹",
        center: { lat: 30.25, lng: 120.16 },
        radiusMeters: 300,
        source: "manual"
      },
      ownerId
    );
    assert.equal(ownerArea.status, 201);

    const partnerMemory = await post<{ memory: { id: string } }>(
      `/api/v2/spaces/${spaceId}/memories`,
      {
        visibility: "private",
        title: "TA 的私密地点卡片",
        content: "坏备份不能把它挂到我的私密足迹上。",
        tags: ["私密"]
      },
      partnerId
    );
    assert.equal(partnerMemory.status, 201);

    const exported = store.exportBackup() as unknown as {
      snapshot: {
        footprintAreas: Array<{ id: string; relatedMemoryCardId?: string }>;
      };
    };
    const areaIndex = exported.snapshot.footprintAreas.findIndex((item) => item.id === ownerArea.body.footprintArea.id);
    assert.notEqual(areaIndex, -1);
    exported.snapshot.footprintAreas[areaIndex] = {
      ...exported.snapshot.footprintAreas[areaIndex],
      relatedMemoryCardId: partnerMemory.body.memory.id
    };

    const rejected = store.restoreBackup({
        version: 1,
        exportedAt: new Date().toISOString(),
        confirmReplace: true,
        snapshot: exported.snapshot
      });
    assert.equal(rejected.ok, false);
    assert.equal(rejected.code, "INVALID_BACKUP");
    assert.equal(rejected.validation.issues.some((issue) => issue.includes("私密记忆卡片不属于地点创建者")), true);
  });

  it("V3 store 导入会拒绝伪造足迹删除请求状态", async () => {
    const { spaceId, ownerId } = await createTwoMemberSpace();
    const privateArea = await post<{ footprintArea: { id: string } }>(
      `/api/v2/spaces/${spaceId}/footprint-areas`,
      {
        visibility: "private",
        name: "不能伪造删除状态的私密地点",
        center: { lat: 30.25, lng: 120.16 },
        radiusMeters: 300,
        source: "manual"
      },
      ownerId
    );
    assert.equal(privateArea.status, 201);

    const sharedArea = await post<{ footprintArea: { id: string } }>(
      `/api/v2/spaces/${spaceId}/footprint-areas`,
      {
        visibility: "shared",
        name: "不能伪造半截删除状态的共同区域",
        center: { lat: 30.26, lng: 120.17 },
        radiusMeters: 300,
        source: "simulatedMeetup",
        confirmShared: true
      },
      ownerId
    );
    assert.equal(sharedArea.status, 201);

    const exported = store.exportBackup() as unknown as {
      snapshot: {
        footprintAreas: Array<{ id: string; deleteRequestedBy?: string; deleteRequestedAt?: string }>;
      };
    };

    const privateAreaIndex = exported.snapshot.footprintAreas.findIndex(
      (item) => item.id === privateArea.body.footprintArea.id
    );
    assert.notEqual(privateAreaIndex, -1);
    const privateDeleteStateBackup = structuredClone(exported);
    privateDeleteStateBackup.snapshot.footprintAreas[privateAreaIndex] = {
      ...privateDeleteStateBackup.snapshot.footprintAreas[privateAreaIndex],
      deleteRequestedBy: ownerId,
      deleteRequestedAt: new Date().toISOString()
    };

    const rejectedPrivateState = store.restoreBackup({
        version: 1,
        exportedAt: new Date().toISOString(),
        confirmReplace: true,
        snapshot: privateDeleteStateBackup.snapshot
      });
    assert.equal(rejectedPrivateState.ok, false);
    assert.equal(rejectedPrivateState.code, "INVALID_BACKUP");
    assert.equal(rejectedPrivateState.validation.issues.some((issue) => issue.includes("私密地点")), true);

    const sharedAreaIndex = exported.snapshot.footprintAreas.findIndex(
      (item) => item.id === sharedArea.body.footprintArea.id
    );
    assert.notEqual(sharedAreaIndex, -1);
    const incompleteSharedDeleteStateBackup = structuredClone(exported);
    incompleteSharedDeleteStateBackup.snapshot.footprintAreas[sharedAreaIndex] = {
      ...incompleteSharedDeleteStateBackup.snapshot.footprintAreas[sharedAreaIndex],
      deleteRequestedBy: ownerId
    };

    const rejectedIncompleteState = store.restoreBackup({
          version: 1,
          exportedAt: new Date().toISOString(),
          confirmReplace: true,
          snapshot: incompleteSharedDeleteStateBackup.snapshot
        });
    assert.equal(rejectedIncompleteState.ok, false);
    assert.equal(rejectedIncompleteState.code, "INVALID_BACKUP");
    assert.equal(rejectedIncompleteState.validation.issues.some((issue) => issue.includes("缺少删除请求时间")), true);
  });

  it("V3 store 导入会拒绝足迹关联跨空间共享记录", async () => {
    const { spaceId, ownerId } = await createTwoMemberSpace();
    const area = await post<{ footprintArea: { id: string } }>(
      `/api/v2/spaces/${spaceId}/footprint-areas`,
      {
        visibility: "private",
        name: "会被伪造关联记录的地点",
        center: { lat: 30.25, lng: 120.16 },
        radiusMeters: 300,
        source: "manual"
      },
      ownerId
    );
    assert.equal(area.status, 201);

    const extra = await createTwoMemberSpace();
    const extraDraft = await post<{ draft: { id: string } }>(
      `/api/v2/spaces/${extra.spaceId}/drafts`,
      { content: "另一个空间的共享记录不应该被足迹关联。" },
      extra.ownerId
    );
    const extraRecord = await post<{ record: { id: string } }>(
      `/api/v2/spaces/${extra.spaceId}/records`,
      { draftId: extraDraft.body.draft.id, memoryCardIds: [] },
      extra.ownerId
    );
    assert.equal(extraRecord.status, 201);

    const exported = store.exportBackup() as unknown as {
      snapshot: {
        footprintAreas: Array<{ id: string; relatedRecordId?: string }>;
      };
    };
    const areaIndex = exported.snapshot.footprintAreas.findIndex((item) => item.id === area.body.footprintArea.id);
    assert.notEqual(areaIndex, -1);
    exported.snapshot.footprintAreas[areaIndex] = {
      ...exported.snapshot.footprintAreas[areaIndex],
      relatedRecordId: extraRecord.body.record.id
    };

    const rejected = store.restoreBackup({
        version: 1,
        exportedAt: new Date().toISOString(),
        confirmReplace: true,
        snapshot: exported.snapshot
      });
    assert.equal(rejected.ok, false);
    assert.equal(rejected.code, "INVALID_BACKUP");
    assert.equal(rejected.validation.issues.some((issue) => issue.includes("共享记录不在同一伴侣空间")), true);
  });

  it("V3 store 导入会拒绝足迹关联跨空间游戏化提案", async () => {
    const { spaceId, ownerId } = await createTwoMemberSpace();
    const area = await post<{ footprintArea: { id: string } }>(
      `/api/v2/spaces/${spaceId}/footprint-areas`,
      {
        visibility: "private",
        name: "会被伪造关联提案的地点",
        center: { lat: 30.25, lng: 120.16 },
        radiusMeters: 300,
        source: "manual"
      },
      ownerId
    );
    assert.equal(area.status, 201);

    const extra = await createTwoMemberSpace();
    const extraProposal = await post<{ proposal: { id: string } }>(
      `/api/v2/spaces/${extra.spaceId}/proposals`,
      {
        kind: "side",
        title: "另一个空间的散步支线",
        note: "坏备份不应该把它挂到当前空间足迹上。"
      },
      extra.ownerId
    );
    assert.equal(extraProposal.status, 201);

    const exported = store.exportBackup() as unknown as {
      snapshot: {
        footprintAreas: Array<{ id: string; relatedProposalId?: string }>;
      };
    };
    const areaIndex = exported.snapshot.footprintAreas.findIndex((item) => item.id === area.body.footprintArea.id);
    assert.notEqual(areaIndex, -1);
    exported.snapshot.footprintAreas[areaIndex] = {
      ...exported.snapshot.footprintAreas[areaIndex],
      relatedProposalId: extraProposal.body.proposal.id
    };

    const rejected = store.restoreBackup({
        version: 1,
        exportedAt: new Date().toISOString(),
        confirmReplace: true,
        snapshot: exported.snapshot
      });
    assert.equal(rejected.ok, false);
    assert.equal(rejected.code, "INVALID_BACKUP");
    assert.equal(rejected.validation.issues.some((issue) => issue.includes("游戏化提案不在同一伴侣空间")), true);
  });

  it("旧提案状态可以从备份恢复且已到访足迹保留关联", async () => {
    const { spaceId, ownerId } = await createTwoMemberSpace();
    const statuses = ["proposed", "accepted", "crossedOut"] as const;
    const legacy = statuses.map((status) => ({
      ...store.createProposal({ spaceId, memberId: ownerId, kind: "side", title: `旧提案 ${status}` }),
      status
    }));
    const area = store.createFootprintArea({
      spaceId, memberId: ownerId, visibility: "private", name: "去了的地方",
      center: { lat: 30.25, lng: 120.16 }, radiusMeters: 300, source: "manual",
      relatedProposalId: legacy[2].id
    });
    const backup = store.exportBackup();
    const restored = store.restoreBackup({
      ...backup, confirmReplace: true,
      snapshot: {
        ...backup.snapshot,
        proposals: backup.snapshot.proposals.map((proposal) => legacy.find(({ id }) => id === proposal.id) ?? proposal)
      }
    });
    assert.equal(restored.ok, true);
    assert.deepEqual(
      store.exportSnapshot().proposals.filter((proposal) => legacy.some(({ id }) => id === proposal.id)).map(({ status }) => status),
      ["active", "active", "abandoned"]
    );
    assert.equal(store.listContent(spaceId, ownerId).footprintAreas.find((item) => item.id === area.id)?.relatedProposalId, legacy[2].id);
  });

  it("生成 V2 低打扰摘要时只使用共享内容和已完成提案", async () => {
    const { spaceId, ownerId, partnerId } = await createTwoMemberSpace();
    const partnerDraft = await post<{ draft: { id: string } }>(
      `/api/v2/spaces/${spaceId}/drafts`,
      { content: "最近评审压力有点大，周末想去河边走走。" },
      partnerId
    );
    const privateMemory = await post<{ memory: { id: string; title: string } }>(
      `/api/v2/spaces/${spaceId}/memories`,
      {
        visibility: "private",
        title: "不会进入摘要的私密卡片",
        content: "这条只应该留在创建者自己的视角。",
        tags: ["私密"]
      },
      partnerId
    );
    const sharedMemory = await post<{ memory: { id: string; title: string } }>(
      `/api/v2/spaces/${spaceId}/memories`,
      {
        visibility: "shared",
        title: "周末散步计划",
        content: "天气好就去河边走一圈。",
        tags: ["计划"],
        sheetId: "plans"
      },
      partnerId
    );
    const suggestion = await post<{ suggestion: { id: string } }>(
      `/api/v2/spaces/${spaceId}/suggestions`,
      {
        source: "weekly",
        title: "不会进入摘要的个人建议",
        content: "建议箱只是当前用户自己的待处理区域。",
        tags: ["整理建议"]
      },
      partnerId
    );
    const proposal = await post<{ proposal: { id: string } }>(
      `/api/v2/spaces/${spaceId}/proposals`,
      {
        kind: "side",
        title: "河边散步支线",
        note: "轻轻放进周末可能性。"
      },
      partnerId
    );
    await post(
      `/api/v2/spaces/${spaceId}/proposals/${proposal.body.proposal.id}/status`,
      { status: "completed" },
      ownerId
    );
    const publish = await post<{ record: { id: string } }>(
      `/api/v2/spaces/${spaceId}/records`,
      { draftId: partnerDraft.body.draft.id },
      partnerId
    );

    assert.equal(privateMemory.status, 201);
    assert.equal(suggestion.status, 201);
    const summary = await request<{
      summary: {
        records: Array<{ id: string; content: string }>;
        memories: Array<{ id: string; title: string }>;
        changedProposals: Array<{ id: string; title: string; status: string }>;
        partnerSignals: string[];
        followUpTopics: string[];
      };
    }>(`/api/v2/spaces/${spaceId}/summary`, {
      headers: { ...memberSession(ownerId) }
    });

    assert.equal(summary.status, 200);
    assert.deepEqual(
      summary.body.summary.records.map((record) => record.id),
      [publish.body.record.id]
    );
    assert.deepEqual(
      summary.body.summary.memories.map((memory) => memory.id),
      [sharedMemory.body.memory.id]
    );
    assert.equal(summary.body.summary.changedProposals.length, 1);
    assert.equal(summary.body.summary.changedProposals[0]?.id, proposal.body.proposal.id);
    assert.equal(summary.body.summary.changedProposals[0]?.title, "河边散步支线");
    assert.equal(summary.body.summary.changedProposals[0]?.status, "completed");
    assert.ok(summary.body.summary.partnerSignals.some((line) => line.includes("压力")));
    assert.ok(summary.body.summary.followUpTopics.length > 0);
    assert.equal(
      JSON.stringify(summary.body.summary).includes("不会进入摘要的私密卡片"),
      false
    );
    assert.equal(
      JSON.stringify(summary.body.summary).includes("不会进入摘要的个人建议"),
      false
    );
  });

  it("V2 低打扰摘要保留一周内的多条共享记录", async () => {
    const { spaceId, ownerId, partnerId } = await createTwoMemberSpace();
    const publishedRecordIds: string[] = [];

    for (const index of [1, 2, 3, 4]) {
      const draft = await post<{ draft: { id: string } }>(
        `/api/v2/spaces/${spaceId}/drafts`,
        { content: `本周第 ${index} 条共享小记录，后来的内容不应该冲掉它。` },
        partnerId
      );
      const publish = await post<{ record: { id: string } }>(
        `/api/v2/spaces/${spaceId}/records`,
        { draftId: draft.body.draft.id },
        partnerId
      );
      publishedRecordIds.push(publish.body.record.id);
    }

    const summary = await request<{
      summary: {
        records: Array<{ id: string; content: string }>;
      };
    }>(`/api/v2/spaces/${spaceId}/summary`, {
      headers: { ...memberSession(ownerId) }
    });

    assert.equal(summary.status, 200);
    assert.deepEqual(
      summary.body.summary.records.map((record) => record.id).sort(),
      [...publishedRecordIds].sort()
    );
  });

  it("低打扰摘要偏好只影响当前成员并随 V2 备份恢复", async () => {
    const { spaceId, ownerId, partnerId } = await createTwoMemberSpace();

    const ownerInitial = await request<{
      content: {
        summaryPreference: {
          spaceId: string;
          memberId: string;
          cadence: string;
          paused: boolean;
        };
      };
    }>(`/api/v2/spaces/${spaceId}/content`, {
      headers: { ...memberSession(ownerId) }
    });
    assert.equal(ownerInitial.status, 200);
    assert.equal(ownerInitial.body.content.summaryPreference.memberId, ownerId);
    assert.equal(ownerInitial.body.content.summaryPreference.cadence, "weekly");
    assert.equal(ownerInitial.body.content.summaryPreference.paused, false);

    const updated = await request<{
      summaryPreference: { memberId: string; cadence: string; paused: boolean };
    }>(`/api/v2/spaces/${spaceId}/summary-preference`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...memberSession(ownerId) },
      body: JSON.stringify({ cadence: "manual", paused: true })
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.summaryPreference.memberId, ownerId);
    assert.equal(updated.body.summaryPreference.cadence, "manual");
    assert.equal(updated.body.summaryPreference.paused, true);

    const partnerView = await request<{
      content: {
        summaryPreference: { memberId: string; cadence: string; paused: boolean };
      };
    }>(`/api/v2/spaces/${spaceId}/content`, {
      headers: { ...memberSession(partnerId) }
    });
    assert.equal(partnerView.status, 200);
    assert.equal(partnerView.body.content.summaryPreference.memberId, partnerId);
    assert.equal(partnerView.body.content.summaryPreference.cadence, "weekly");
    assert.equal(partnerView.body.content.summaryPreference.paused, false);

    const backup = store.exportBackup() as unknown as {
      snapshot: { summaryPreferences: Array<{ spaceId: string; memberId: string; cadence: string; paused: boolean }> };
    };
    const currentSpacePreferences = backup.snapshot.summaryPreferences.filter(
      (preference) => preference.spaceId === spaceId
    );
    assert.equal(currentSpacePreferences.length, 2);
    assert.ok(
      currentSpacePreferences.some(
        (preference) => preference.memberId === ownerId && preference.cadence === "manual" && preference.paused
      )
    );

    const imported = store.restoreBackup({
          version: 1,
          exportedAt: new Date().toISOString(),
          confirmReplace: true,
          snapshot: backup.snapshot
        });
    assert.equal(imported.ok, true);
    assert.equal(imported.validation.issues.length, 0);
    assert.equal(imported.counts.summaryPreferences >= 2, true);
  });

  it("明确提醒只属于当前成员视角并可安静收起", async () => {
    const { spaceId, ownerId, partnerId } = await createTwoMemberSpace();
    const sharedMemory = await post<{ memory: { id: string; title: string } }>(
      `/api/v2/spaces/${spaceId}/memories`,
      {
        visibility: "shared",
        title: "旅行计划",
        content: "下周可以一起看看路线。",
        tags: ["计划"]
      },
      ownerId
    );
    const created = await post<{
      reminder: {
        id: string;
        ownerId: string;
        title: string;
        note: string;
        sourceMemoryId: string;
        status: string;
      };
    }>(
      `/api/v2/spaces/${spaceId}/reminders`,
      {
        title: "下周看看旅行计划",
        note: "只提醒我自己，不打扰 TA。",
        remindAt: "2026-07-10T12:00:00.000Z",
        sourceMemoryId: sharedMemory.body.memory.id
      },
      ownerId
    );

    assert.equal(created.status, 201);
    assert.equal(created.body.reminder.ownerId, ownerId);
    assert.equal(created.body.reminder.status, "active");
    assert.equal(created.body.reminder.sourceMemoryId, sharedMemory.body.memory.id);

    const ownerView = await request<{
      content: { reminders: Array<{ id: string; title: string; sourceMemoryId?: string }> };
    }>(`/api/v2/spaces/${spaceId}/content`, {
      headers: { ...memberSession(ownerId) }
    });
    assert.equal(ownerView.status, 200);
    assert.deepEqual(ownerView.body.content.reminders.map((reminder) => reminder.title), ["下周看看旅行计划"]);
    assert.equal(ownerView.body.content.reminders[0]?.sourceMemoryId, sharedMemory.body.memory.id);

    const partnerView = await request<{ content: { reminders: Array<{ id: string }> } }>(
      `/api/v2/spaces/${spaceId}/content`,
      { headers: { ...memberSession(partnerId) } }
    );
    assert.equal(partnerView.status, 200);
    assert.deepEqual(partnerView.body.content.reminders, []);

    const partnerDismiss = await request<{ code: string }>(
      `/api/v2/spaces/${spaceId}/reminders/${created.body.reminder.id}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...memberSession(partnerId) },
        body: JSON.stringify({ status: "dismissed" })
      }
    );
    assert.equal(partnerDismiss.status, 404);
    assert.equal(partnerDismiss.body.code, "REMINDER_NOT_FOUND");
    const edit = (actor:string) => request<{reminder:{title:string; sourceMemoryId:string}}>(
      `/api/v2/spaces/${spaceId}/reminders/${created.body.reminder.id}`, {
        method:"PATCH", headers:{"Content-Type":"application/json",...memberSession(actor)},
        body:JSON.stringify({status:"active",title:"出行准备",note:"查天气",remindAt:"2026-07-11T12:00:00.000Z"})
      });
    assert.equal((await edit(partnerId)).status,404);
    const changed=await edit(ownerId);
    assert.equal(changed.status,200);
    assert.equal(changed.body.reminder.title,"出行准备");
    assert.equal(changed.body.reminder.sourceMemoryId,sharedMemory.body.memory.id);

    const dismissed = await request<{ reminder: { id: string; status: string } }>(
      `/api/v2/spaces/${spaceId}/reminders/${created.body.reminder.id}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...memberSession(ownerId) },
        body: JSON.stringify({ status: "dismissed" })
      }
    );
    assert.equal(dismissed.status, 200);
    assert.equal(dismissed.body.reminder.status, "dismissed");

    const ownerAfterDismiss = await request<{ content: { reminders: Array<{ id: string }> } }>(
      `/api/v2/spaces/${spaceId}/content`,
      { headers: { ...memberSession(ownerId) } }
    );
    assert.equal(ownerAfterDismiss.status, 200);
    assert.deepEqual(ownerAfterDismiss.body.content.reminders, []);
  });

  it("成员视角导出只包含自己的私密内容和双方共享内容", async () => {
    const { spaceId, ownerId, partnerId } = await createTwoMemberSpace();
    await post(
      `/api/v2/spaces/${spaceId}/drafts`,
      { content: "我自己的私密草稿可以导出。" },
      ownerId
    );
    await post(
      `/api/v2/spaces/${spaceId}/drafts`,
      { content: "TA 的私密草稿不能被我导出。" },
      partnerId
    );
    await post(
      `/api/v2/spaces/${spaceId}/memories`,
      {
        visibility: "private",
        title: "我的私密卡片",
        content: "这张属于我。",
        tags: ["导出"]
      },
      ownerId
    );
    await post(
      `/api/v2/spaces/${spaceId}/memories`,
      {
        visibility: "private",
        title: "TA 的私密卡片",
        content: "这张不应该进入我的导出。",
        tags: ["隐私"]
      },
      partnerId
    );
    await post(
      `/api/v2/spaces/${spaceId}/memories`,
      {
        visibility: "shared",
        title: "共享卡片可以导出",
        content: "双方都能看到。",
        tags: ["共享"]
      },
      partnerId
    );
    await post(
      `/api/v2/spaces/${spaceId}/suggestions`,
      {
        source: "weekly",
        title: "TA 的个人建议",
        content: "不应该出现在我的导出里。",
        tags: ["建议"]
      },
      partnerId
    );
    await post(
      `/api/v2/spaces/${spaceId}/reminders`,
      {
        title: "TA 的个人提醒",
        note: "不应该出现在我的导出里。",
        remindAt: "2026-07-10T12:00:00.000Z"
      },
      partnerId
    );
    const ownerInspirations = await post<{ inspirations: Array<{ id: string; ownerId: string }> }>(
      `/api/v2/spaces/${spaceId}/today-inspirations/generate`,
      { city: "杭州", preference: "我的导出灵感" },
      ownerId
    );
    assert.equal(ownerInspirations.status, 201);
    const partnerInspirations = await post<{ inspirations: Array<{ id: string; ownerId: string }> }>(
      `/api/v2/spaces/${spaceId}/today-inspirations/generate`,
      { city: "苏州", preference: "TA 的导出灵感不应该出现" },
      partnerId
    );
    assert.equal(partnerInspirations.status, 201);
    const ownerMode = await request<{ footprintMode: { mode: string } }>(
      `/api/v2/spaces/${spaceId}/footprint-mode`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...memberSession(ownerId) },
        body: JSON.stringify({ mode: "manual" })
      }
    );
    assert.equal(ownerMode.status, 200);
    await post(
      `/api/v2/spaces/${spaceId}/footprint-areas`,
      {
        visibility: "private",
        name: "我的私密足迹可以导出",
        center: { lat: 30.25, lng: 120.16 },
        radiusMeters: 300,
        source: "manual"
      },
      ownerId
    );
    await post(
      `/api/v2/spaces/${spaceId}/footprint-areas`,
      {
        visibility: "private",
        name: "TA 的私密足迹不能被我导出",
        center: { lat: 30.26, lng: 120.17 },
        radiusMeters: 300,
        source: "manual"
      },
      partnerId
    );
    await post(
      `/api/v2/spaces/${spaceId}/footprint-areas`,
      {
        visibility: "shared",
        name: "共享足迹可以导出",
        center: { lat: 30.27, lng: 120.18 },
        radiusMeters: 300,
        source: "simulatedMeetup",
        confirmShared: true
      },
      partnerId
    );

    const exported = await request<{
      version: 1;
      scope: string;
      currentMemberId: string;
      content: {
        drafts: Array<{ content: string }>;
        memories: Array<{ title: string }>;
        suggestions: Array<{ title: string }>;
        reminders: Array<{ title: string }>;
        todayInspirations: Array<{ ownerId: string }>;
        footprintMode: { mode: string };
        footprintAreas: Array<{ name: string; visibility: string; creatorId: string }>;
      };
    }>(`/api/v2/spaces/${spaceId}/export`, {
      headers: { ...memberSession(ownerId) }
    });

    assert.equal(exported.status, 200);
    assert.equal(exported.body.version, 1);
    assert.equal(exported.body.scope, "memberVisible");
    assert.equal(exported.body.currentMemberId, ownerId);
    assert.deepEqual(exported.body.content.drafts.map((draft) => draft.content), ["我自己的私密草稿可以导出。"]);
    assert.equal(exported.body.content.memories.some((memory) => memory.title === "我的私密卡片"), true);
    assert.equal(exported.body.content.memories.some((memory) => memory.title === "共享卡片可以导出"), true);
    assert.equal(exported.body.content.todayInspirations.length, ownerInspirations.body.inspirations.length);
    assert.equal(exported.body.content.todayInspirations.every((inspiration) => inspiration.ownerId === ownerId), true);
    assert.equal(exported.body.content.footprintMode.mode, "manual");
    assert.equal(exported.body.content.footprintAreas.some((area) => area.name === "我的私密足迹可以导出"), true);
    assert.equal(exported.body.content.footprintAreas.some((area) => area.name === "共享足迹可以导出"), true);
    assert.equal(exported.body.content.footprintAreas.some((area) => area.name === "TA 的私密足迹不能被我导出"), false);
    assert.equal(JSON.stringify(exported.body).includes("TA 的私密草稿不能被我导出"), false);
    assert.equal(JSON.stringify(exported.body).includes("TA 的私密卡片"), false);
    assert.equal(JSON.stringify(exported.body).includes("TA 的个人建议"), false);
    assert.equal(JSON.stringify(exported.body).includes("TA 的个人提醒"), false);
    assert.equal(JSON.stringify(exported.body).includes("TA 的导出灵感不应该出现"), false);
  });

  it("支持导出和显式替换导入 V2 本地备份", async () => {
    const { spaceId, ownerId, partnerId } = await createTwoMemberSpace();
    const draft = await post<{ draft: { id: string; content: string } }>(
      `/api/v2/spaces/${spaceId}/drafts`,
      { content: "这条私密草稿需要跟随备份恢复。" },
      ownerId
    );
    const memory = await post<{ memory: { id: string; title: string } }>(
      `/api/v2/spaces/${spaceId}/memories`,
      {
        visibility: "shared",
        title: "备份里的共享卡片",
        content: "导入后双方仍能看见。",
        tags: ["备份"]
      },
      ownerId
    );
    const partnerPrivateMemory = await post<{ memory: { id: string; title: string } }>(
      `/api/v2/spaces/${spaceId}/memories`,
      {
        visibility: "private",
        title: "TA 的私密卡片不能被提醒关联",
        content: "坏备份不应该借提醒引用这张卡片。",
        tags: ["隐私"]
      },
      partnerId
    );
    const partnerPrivateDraft = await post<{ draft: { id: string } }>(
      `/api/v2/spaces/${spaceId}/drafts`,
      { content: "TA 的私密草稿不能被坏备份伪装成我的卡片来源。" },
      partnerId
    );
    const ownerPrivateMemoryForDeleteState = await post<{ memory: { id: string } }>(
      `/api/v2/spaces/${spaceId}/memories`,
      {
        visibility: "private",
        title: "私密卡片不能携带共享删除请求",
        content: "坏备份不应该把共享删除请求状态塞到私密卡片上。",
        tags: ["隐私"]
      },
      ownerId
    );
    const reminder = await post<{ reminder: { id: string } }>(
      `/api/v2/spaces/${spaceId}/reminders`,
      {
        title: "备份里的安静提醒",
        note: "这条提醒用于验证备份恢复。",
        remindAt: "2026-07-10T12:00:00.000Z",
        sourceMemoryId: memory.body.memory.id
      },
      ownerId
    );
    const recordMedia = await post<{ mediaAsset: { id: string } }>(
      `/api/v2/spaces/${spaceId}/media-assets`,
      {
        kind: "image",
        url: "https://example.com/backup-record.jpg",
        title: "备份共享记录图片"
      },
      ownerId
    );
    const partnerPrivateMedia = await post<{ mediaAsset: { id: string } }>(
      `/api/v2/spaces/${spaceId}/media-assets`,
      {
        kind: "image",
        url: "https://example.com/partner-private.jpg",
        title: "TA 的私密素材不能被共享记录关联"
      },
      partnerId
    );
    const memoryMedia = await post<{ mediaAsset: { id: string } }>(
      `/api/v2/spaces/${spaceId}/media-assets`,
      {
        kind: "link",
        url: "https://example.com/backup-memory",
        title: "备份记忆卡片素材"
      },
      ownerId
    );
    const privateMemoryWithMedia = await post<{ memory: { id: string; mediaAssetIds: string[] } }>(
      `/api/v2/spaces/${spaceId}/memories`,
      {
        visibility: "private",
        title: "带素材的私密备份卡片",
        content: "这张卡片用于验证记忆卡片媒体导入校验。",
        tags: ["备份"],
        mediaAssetIds: [memoryMedia.body.mediaAsset.id]
      },
      ownerId
    );
    const memoryFromDraft = await post<{ memory: { id: string; sourceDraftId: string } }>(
      `/api/v2/spaces/${spaceId}/memories`,
      {
        visibility: "private",
        title: "从草稿沉淀的备份卡片",
        content: "这张卡片用于验证 sourceDraftId 导入校验。",
        tags: ["备份"],
        sourceDraftId: draft.body.draft.id
      },
      ownerId
    );
    const draftMedia = await post<{ mediaAsset: { id: string } }>(
      `/api/v2/spaces/${spaceId}/media-assets`,
      {
        kind: "link",
        url: "https://example.com/backup-draft",
        title: "备份草稿素材"
      },
      ownerId
    );
    const privateDraftWithMedia = await post<{ draft: { id: string; mediaAssetIds: string[] } }>(
      `/api/v2/spaces/${spaceId}/drafts`,
      {
        content: "这条草稿用于验证草稿媒体导入校验。",
        mediaAssetIds: [draftMedia.body.mediaAsset.id]
      },
      ownerId
    );
    const recordDraft = await post<{ draft: { id: string } }>(
      `/api/v2/spaces/${spaceId}/drafts`,
      {
        content: "这条草稿会发布为备份里的共享记录。",
        mediaAssetIds: [recordMedia.body.mediaAsset.id]
      },
      ownerId
    );
    const record = await post<{ record: { id: string; memoryCardIds: string[]; mediaAssetIds: string[] } }>(
      `/api/v2/spaces/${spaceId}/records`,
      {
        draftId: recordDraft.body.draft.id,
        memoryCardIds: [memory.body.memory.id]
      },
      ownerId
    );
    const organizationJob = await post<{
      job: { id: string; authorizedPrivateMemoryIds: string[]; generatedSuggestionIds: string[] };
    }>(
      `/api/v2/spaces/${spaceId}/organization-jobs/weekly`,
      { useAi: false, authorizedPrivateMemoryIds: [privateMemoryWithMedia.body.memory.id] },
      ownerId
    );
    const partnerSuggestion = await post<{ suggestion: { id: string } }>(
      `/api/v2/spaces/${spaceId}/suggestions`,
      {
        source: "weekly",
        title: "TA 的个人整理建议",
        content: "坏备份不应该借整理任务引用这条个人建议。",
        tags: ["隐私"],
        sheetId: "plans"
      },
      partnerId
    );
    const savedSuggestionSource = await post<{ suggestion: { id: string } }>(
      `/api/v2/spaces/${spaceId}/suggestions`,
      {
        source: "aiQuestion",
        title: "备份里的已保存建议",
        content: "这条建议用于验证 savedAsMemoryId 导入校验。",
        tags: ["备份"],
        sheetId: "preferences"
      },
      ownerId
    );
    const savedSuggestion = await post<{ suggestion: { id: string; savedAsMemoryId: string } }>(
      `/api/v2/spaces/${spaceId}/suggestions/${savedSuggestionSource.body.suggestion.id}/save`,
      { visibility: "private" },
      ownerId
    );

    const status = store.getSnapshotCounts();
    assert.ok(status.spaces >= 1);

    const exported = store.exportBackup() as unknown as {
      version: 1;
      exportedAt: string;
      snapshot: {
        accounts: Array<{ id: string; displayName: string; createdAt: string }>;
        spaces: Array<{
          id: string;
          name: string;
          createdAt: string;
          members: Array<{ id: string; accountId?: string; displayName: string; role: string; joinedAt: string }>;
        }>;
        drafts: Array<{ id: string; authorId: string; mediaAssetIds: string[] }>;
        memories: Array<{
          id: string;
          mediaAssetIds: string[];
          sourceDraftId?: string;
          sourceRecordId?: string;
          deleteRequestedBy?: string;
          deleteRequestedAt?: string;
        }>;
        records: Array<{ id: string; memoryCardIds: string[]; mediaAssetIds: string[] }>;
        reminders: Array<{ id: string; sourceMemoryId?: string }>;
        suggestions: Array<{ id: string; ownerId: string; savedAsMemoryId?: string }>;
        organizationJobs: Array<{
          id: string;
          authorizedPrivateMemoryIds: string[];
          generatedSuggestionIds: string[];
        }>;
        mediaAssets: Array<{ id: string; ownerId: string; visibility: string; parentType?: string; parentId?: string }>;
        sharedCardNotices: Array<{ id: string; memoryCardId: string; createdBy: string; dismissedBy: string[] }>;
      };
    };
    assert.equal(exported.version, 1);
    assert.ok(exported.exportedAt);
    assert.ok(exported.snapshot.drafts.some((item) => item.id === draft.body.draft.id));
    assert.ok(exported.snapshot.drafts.some((item) => item.id === partnerPrivateDraft.body.draft.id));
    assert.ok(
      exported.snapshot.memories.some(
        (item) => item.id === memoryFromDraft.body.memory.id && item.sourceDraftId === draft.body.draft.id
      )
    );
    assert.deepEqual(privateDraftWithMedia.body.draft.mediaAssetIds, [draftMedia.body.mediaAsset.id]);
    assert.ok(
      exported.snapshot.mediaAssets.some(
        (item) =>
          item.id === draftMedia.body.mediaAsset.id &&
          item.visibility === "private" &&
          item.parentType === "draft" &&
          item.parentId === privateDraftWithMedia.body.draft.id
      )
    );
    assert.ok(exported.snapshot.memories.some((item) => item.id === memory.body.memory.id));
    assert.deepEqual(privateMemoryWithMedia.body.memory.mediaAssetIds, [memoryMedia.body.mediaAsset.id]);
    assert.ok(
      exported.snapshot.mediaAssets.some(
        (item) =>
          item.id === memoryMedia.body.mediaAsset.id &&
          item.visibility === "private" &&
          item.parentType === "memory" &&
          item.parentId === privateMemoryWithMedia.body.memory.id
      )
    );
    assert.ok(exported.snapshot.records.some((item) => item.id === record.body.record.id));
    assert.deepEqual(record.body.record.mediaAssetIds, [recordMedia.body.mediaAsset.id]);
    assert.ok(
      exported.snapshot.mediaAssets.some(
        (item) =>
          item.id === recordMedia.body.mediaAsset.id &&
          item.visibility === "shared" &&
          item.parentType === "record" &&
          item.parentId === record.body.record.id
      )
    );
    assert.ok(exported.snapshot.reminders.some((item) => item.id === reminder.body.reminder.id));
    assert.ok(exported.snapshot.suggestions.some((item) => item.id === partnerSuggestion.body.suggestion.id));
    assert.ok(
      exported.snapshot.suggestions.some(
        (item) =>
          item.id === savedSuggestion.body.suggestion.id &&
          item.savedAsMemoryId === savedSuggestion.body.suggestion.savedAsMemoryId
      )
    );
    assert.ok(exported.snapshot.organizationJobs.some((item) => item.id === organizationJob.body.job.id));
    assert.ok(exported.snapshot.sharedCardNotices.some((item) => item.memoryCardId === memory.body.memory.id));

    const rejectedImport = store.restoreBackup(exported);
    assert.equal(rejectedImport.ok, false);
    assert.equal(rejectedImport.code, "INVALID_INPUT");

    const beforeInvalidImportStatus = store.getSnapshotCounts();
    const invalidImport = store.restoreBackup({
      version: 1,
      exportedAt: new Date().toISOString(),
      confirmReplace: true,
      snapshot: {
        spaces: "not-an-array",
        drafts: [],
        memories: []
      }
    });
    assert.equal(invalidImport.ok, false);
    assert.equal(invalidImport.code, "INVALID_INPUT");

    const afterInvalidImportStatus = store.getSnapshotCounts();
    assert.deepEqual(afterInvalidImportStatus, beforeInvalidImportStatus);

    const danglingReferenceBackup = structuredClone(exported);
    danglingReferenceBackup.snapshot.drafts[0] = {
      ...danglingReferenceBackup.snapshot.drafts[0],
      authorId: "missing-member"
    };
    const invalidReferenceImport = store.restoreBackup({
      ...danglingReferenceBackup,
      confirmReplace: true
    });
    assert.equal(invalidReferenceImport.ok, false);
    assert.equal(invalidReferenceImport.code, "INVALID_BACKUP");
    assert.match(invalidReferenceImport.message, /内部引用不一致/);
    assert.ok(invalidReferenceImport.validation.issues.some((issue) => issue.includes("草稿")));

    const afterInvalidReferenceImportStatus = store.getSnapshotCounts();
    assert.deepEqual(afterInvalidReferenceImportStatus, beforeInvalidImportStatus);

    const contentAfterInvalidImport = await request<{
      content: { drafts: Array<{ id: string }>; memories: Array<{ id: string }> };
    }>(`/api/v2/spaces/${spaceId}/content`, {
      headers: { ...memberSession(ownerId) }
    });
    assert.equal(contentAfterInvalidImport.status, 200);
    assert.equal(contentAfterInvalidImport.body.content.drafts.some((item) => item.id === draft.body.draft.id), true);
    assert.equal(contentAfterInvalidImport.body.content.memories.some((item) => item.id === memory.body.memory.id), true);

    const beforeInvisibleReminderImportStatus = store.getSnapshotCounts();
    const invisibleReminderBackup = structuredClone(exported);
    const reminderIndex = invisibleReminderBackup.snapshot.reminders.findIndex((item) => item.id === reminder.body.reminder.id);
    assert.notEqual(reminderIndex, -1);
    invisibleReminderBackup.snapshot.reminders[reminderIndex] = {
      ...invisibleReminderBackup.snapshot.reminders[reminderIndex],
      sourceMemoryId: partnerPrivateMemory.body.memory.id
    };
    const invisibleReminderImport = store.restoreBackup({
      ...invisibleReminderBackup,
      confirmReplace: true
    });
    assert.equal(invisibleReminderImport.ok, false);
    assert.equal(invisibleReminderImport.code, "INVALID_BACKUP");
    assert.ok(invisibleReminderImport.validation.issues.some((issue) => issue.includes("明确提醒")));

    const afterInvisibleReminderImportStatus = store.getSnapshotCounts();
    assert.deepEqual(afterInvisibleReminderImportStatus, beforeInvisibleReminderImportStatus);

    const beforeSuggestionSavedMemoryImportStatus = store.getSnapshotCounts();
    const suggestionSavedMemoryBackup = structuredClone(exported);
    const savedSuggestionIndex = suggestionSavedMemoryBackup.snapshot.suggestions.findIndex(
      (item) => item.id === savedSuggestion.body.suggestion.id
    );
    assert.notEqual(savedSuggestionIndex, -1);
    suggestionSavedMemoryBackup.snapshot.suggestions[savedSuggestionIndex] = {
      ...suggestionSavedMemoryBackup.snapshot.suggestions[savedSuggestionIndex],
      savedAsMemoryId: partnerPrivateMemory.body.memory.id
    };
    const suggestionSavedMemoryImport = store.restoreBackup({
      ...suggestionSavedMemoryBackup,
      confirmReplace: true
    });
    assert.equal(suggestionSavedMemoryImport.ok, false);
    assert.equal(suggestionSavedMemoryImport.code, "INVALID_BACKUP");
    assert.ok(suggestionSavedMemoryImport.validation.issues.some((issue) => issue.includes("整理建议")));

    const afterSuggestionSavedMemoryImportStatus = store.getSnapshotCounts();
    assert.deepEqual(afterSuggestionSavedMemoryImportStatus, beforeSuggestionSavedMemoryImportStatus);

    const beforeSourceDraftImportStatus = store.getSnapshotCounts();
    const sourceDraftBackup = structuredClone(exported);
    const memoryFromDraftIndex = sourceDraftBackup.snapshot.memories.findIndex(
      (item) => item.id === memoryFromDraft.body.memory.id
    );
    assert.notEqual(memoryFromDraftIndex, -1);
    sourceDraftBackup.snapshot.memories[memoryFromDraftIndex] = {
      ...sourceDraftBackup.snapshot.memories[memoryFromDraftIndex],
      sourceDraftId: partnerPrivateDraft.body.draft.id
    };
    const sourceDraftImport = store.restoreBackup({
      ...sourceDraftBackup,
      confirmReplace: true
    });
    assert.equal(sourceDraftImport.ok, false);
    assert.equal(sourceDraftImport.code, "INVALID_BACKUP");
    assert.ok(sourceDraftImport.validation.issues.some((issue) => issue.includes("来源草稿")));

    const afterSourceDraftImportStatus = store.getSnapshotCounts();
    assert.deepEqual(afterSourceDraftImportStatus, beforeSourceDraftImportStatus);

    const beforePrivateMediaDraftImportStatus = store.getSnapshotCounts();
    const privateMediaDraftBackup = structuredClone(exported);
    const draftIndex = privateMediaDraftBackup.snapshot.drafts.findIndex(
      (item) => item.id === privateDraftWithMedia.body.draft.id
    );
    assert.notEqual(draftIndex, -1);
    privateMediaDraftBackup.snapshot.drafts[draftIndex] = {
      ...privateMediaDraftBackup.snapshot.drafts[draftIndex],
      mediaAssetIds: [partnerPrivateMedia.body.mediaAsset.id]
    };
    const privateMediaDraftImport = store.restoreBackup({
      ...privateMediaDraftBackup,
      confirmReplace: true
    });
    assert.equal(privateMediaDraftImport.ok, false);
    assert.equal(privateMediaDraftImport.code, "INVALID_BACKUP");
    assert.ok(privateMediaDraftImport.validation.issues.some((issue) => issue.includes("草稿")));

    const afterPrivateMediaDraftImportStatus = store.getSnapshotCounts();
    assert.deepEqual(afterPrivateMediaDraftImportStatus, beforePrivateMediaDraftImportStatus);

    const beforePrivateMemoryRecordImportStatus = store.getSnapshotCounts();
    const privateMemoryRecordBackup = structuredClone(exported);
    const recordIndex = privateMemoryRecordBackup.snapshot.records.findIndex((item) => item.id === record.body.record.id);
    assert.notEqual(recordIndex, -1);
    privateMemoryRecordBackup.snapshot.records[recordIndex] = {
      ...privateMemoryRecordBackup.snapshot.records[recordIndex],
      memoryCardIds: [partnerPrivateMemory.body.memory.id]
    };
    const privateMemoryRecordImport = store.restoreBackup({
      ...privateMemoryRecordBackup,
      confirmReplace: true
    });
    assert.equal(privateMemoryRecordImport.ok, false);
    assert.equal(privateMemoryRecordImport.code, "INVALID_BACKUP");
    assert.ok(privateMemoryRecordImport.validation.issues.some((issue) => issue.includes("共享记录")));

    const afterPrivateMemoryRecordImportStatus = store.getSnapshotCounts();
    assert.deepEqual(afterPrivateMemoryRecordImportStatus, beforePrivateMemoryRecordImportStatus);

    const beforePrivateMediaRecordImportStatus = store.getSnapshotCounts();
    const privateMediaRecordBackup = structuredClone(exported);
    const mediaRecordIndex = privateMediaRecordBackup.snapshot.records.findIndex((item) => item.id === record.body.record.id);
    assert.notEqual(mediaRecordIndex, -1);
    privateMediaRecordBackup.snapshot.records[mediaRecordIndex] = {
      ...privateMediaRecordBackup.snapshot.records[mediaRecordIndex],
      mediaAssetIds: [partnerPrivateMedia.body.mediaAsset.id]
    };
    const privateMediaRecordImport = store.restoreBackup({
      ...privateMediaRecordBackup,
      confirmReplace: true
    });
    assert.equal(privateMediaRecordImport.ok, false);
    assert.equal(privateMediaRecordImport.code, "INVALID_BACKUP");
    assert.ok(privateMediaRecordImport.validation.issues.some((issue) => issue.includes("共享记录")));

    const afterPrivateMediaRecordImportStatus = store.getSnapshotCounts();
    assert.deepEqual(afterPrivateMediaRecordImportStatus, beforePrivateMediaRecordImportStatus);

    const beforePrivateMediaMemoryImportStatus = store.getSnapshotCounts();
    const privateMediaMemoryBackup = structuredClone(exported);
    const memoryIndex = privateMediaMemoryBackup.snapshot.memories.findIndex(
      (item) => item.id === privateMemoryWithMedia.body.memory.id
    );
    assert.notEqual(memoryIndex, -1);
    privateMediaMemoryBackup.snapshot.memories[memoryIndex] = {
      ...privateMediaMemoryBackup.snapshot.memories[memoryIndex],
      mediaAssetIds: [partnerPrivateMedia.body.mediaAsset.id]
    };
    const privateMediaMemoryImport = store.restoreBackup({
      ...privateMediaMemoryBackup,
      confirmReplace: true
    });
    assert.equal(privateMediaMemoryImport.ok, false);
    assert.equal(privateMediaMemoryImport.code, "INVALID_BACKUP");
    assert.ok(privateMediaMemoryImport.validation.issues.some((issue) => issue.includes("记忆卡片")));

    const afterPrivateMediaMemoryImportStatus = store.getSnapshotCounts();
    assert.deepEqual(afterPrivateMediaMemoryImportStatus, beforePrivateMediaMemoryImportStatus);

    const beforeOrphanSharedRecordMediaImportStatus = store.getSnapshotCounts();
    const orphanSharedRecordMediaBackup = structuredClone(exported);
    const partnerPrivateMediaIndex = orphanSharedRecordMediaBackup.snapshot.mediaAssets.findIndex(
      (item) => item.id === partnerPrivateMedia.body.mediaAsset.id
    );
    assert.notEqual(partnerPrivateMediaIndex, -1);
    orphanSharedRecordMediaBackup.snapshot.mediaAssets[partnerPrivateMediaIndex] = {
      ...orphanSharedRecordMediaBackup.snapshot.mediaAssets[partnerPrivateMediaIndex],
      ownerId,
      visibility: "shared",
      parentType: "record",
      parentId: record.body.record.id
    };
    const orphanSharedRecordMediaImport = store.restoreBackup({
      ...orphanSharedRecordMediaBackup,
      confirmReplace: true
    });
    assert.equal(orphanSharedRecordMediaImport.ok, false);
    assert.equal(orphanSharedRecordMediaImport.code, "INVALID_BACKUP");
    assert.ok(orphanSharedRecordMediaImport.validation.issues.some((issue) => issue.includes("父共享记录")));

    const afterOrphanSharedRecordMediaImportStatus = store.getSnapshotCounts();
    assert.deepEqual(
      afterOrphanSharedRecordMediaImportStatus,
      beforeOrphanSharedRecordMediaImportStatus
    );

    const beforeOrphanMemoryMediaImportStatus = store.getSnapshotCounts();
    const orphanMemoryMediaBackup = structuredClone(exported);
    orphanMemoryMediaBackup.snapshot.mediaAssets[partnerPrivateMediaIndex] = {
      ...orphanMemoryMediaBackup.snapshot.mediaAssets[partnerPrivateMediaIndex],
      ownerId,
      visibility: "private",
      parentType: "memory",
      parentId: privateMemoryWithMedia.body.memory.id
    };
    const orphanMemoryMediaImport = store.restoreBackup({
      ...orphanMemoryMediaBackup,
      confirmReplace: true
    });
    assert.equal(orphanMemoryMediaImport.ok, false);
    assert.equal(orphanMemoryMediaImport.code, "INVALID_BACKUP");
    assert.ok(orphanMemoryMediaImport.validation.issues.some((issue) => issue.includes("父记忆卡片")));

    const afterOrphanMemoryMediaImportStatus = store.getSnapshotCounts();
    assert.deepEqual(afterOrphanMemoryMediaImportStatus, beforeOrphanMemoryMediaImportStatus);

    const beforePrivateMemoryJobImportStatus = store.getSnapshotCounts();
    const privateMemoryJobBackup = structuredClone(exported);
    const jobIndex = privateMemoryJobBackup.snapshot.organizationJobs.findIndex(
      (item) => item.id === organizationJob.body.job.id
    );
    assert.notEqual(jobIndex, -1);
    privateMemoryJobBackup.snapshot.organizationJobs[jobIndex] = {
      ...privateMemoryJobBackup.snapshot.organizationJobs[jobIndex],
      authorizedPrivateMemoryIds: [partnerPrivateMemory.body.memory.id]
    };
    const privateMemoryJobImport = store.restoreBackup({
      ...privateMemoryJobBackup,
      confirmReplace: true
    });
    assert.equal(privateMemoryJobImport.ok, false);
    assert.equal(privateMemoryJobImport.code, "INVALID_BACKUP");
    assert.ok(privateMemoryJobImport.validation.issues.some((issue) => issue.includes("整理任务")));

    const afterPrivateMemoryJobImportStatus = store.getSnapshotCounts();
    assert.deepEqual(afterPrivateMemoryJobImportStatus, beforePrivateMemoryJobImportStatus);

    const beforePartnerSuggestionJobImportStatus = store.getSnapshotCounts();
    const partnerSuggestionJobBackup = structuredClone(exported);
    partnerSuggestionJobBackup.snapshot.organizationJobs[jobIndex] = {
      ...partnerSuggestionJobBackup.snapshot.organizationJobs[jobIndex],
      generatedSuggestionIds: [partnerSuggestion.body.suggestion.id]
    };
    const partnerSuggestionJobImport = store.restoreBackup({
      ...partnerSuggestionJobBackup,
      confirmReplace: true
    });
    assert.equal(partnerSuggestionJobImport.ok, false);
    assert.equal(partnerSuggestionJobImport.code, "INVALID_BACKUP");
    assert.ok(partnerSuggestionJobImport.validation.issues.some((issue) => issue.includes("整理任务")));

    const afterPartnerSuggestionJobImportStatus = store.getSnapshotCounts();
    assert.deepEqual(afterPartnerSuggestionJobImportStatus, beforePartnerSuggestionJobImportStatus);

    const beforeNoticeCreatorImportStatus = store.getSnapshotCounts();
    const noticeCreatorBackup = structuredClone(exported);
    const noticeIndex = noticeCreatorBackup.snapshot.sharedCardNotices.findIndex(
      (item) => item.memoryCardId === memory.body.memory.id
    );
    assert.notEqual(noticeIndex, -1);
    noticeCreatorBackup.snapshot.sharedCardNotices[noticeIndex] = {
      ...noticeCreatorBackup.snapshot.sharedCardNotices[noticeIndex],
      createdBy: partnerId
    };
    const noticeCreatorImport = store.restoreBackup({
      ...noticeCreatorBackup,
      confirmReplace: true
    });
    assert.equal(noticeCreatorImport.ok, false);
    assert.equal(noticeCreatorImport.code, "INVALID_BACKUP");
    assert.ok(noticeCreatorImport.validation.issues.some((issue) => issue.includes("共享卡片告知")));

    const afterNoticeCreatorImportStatus = store.getSnapshotCounts();
    assert.deepEqual(afterNoticeCreatorImportStatus, beforeNoticeCreatorImportStatus);

    const beforeNoticeDismissImportStatus = store.getSnapshotCounts();
    const noticeDismissBackup = structuredClone(exported);
    noticeDismissBackup.snapshot.sharedCardNotices[noticeIndex] = {
      ...noticeDismissBackup.snapshot.sharedCardNotices[noticeIndex],
      dismissedBy: [partnerId, partnerId]
    };
    const noticeDismissImport = store.restoreBackup({
      ...noticeDismissBackup,
      confirmReplace: true
    });
    assert.equal(noticeDismissImport.ok, false);
    assert.equal(noticeDismissImport.code, "INVALID_BACKUP");
    assert.ok(noticeDismissImport.validation.issues.some((issue) => issue.includes("关闭成员")));

    const afterNoticeDismissImportStatus = store.getSnapshotCounts();
    assert.deepEqual(afterNoticeDismissImportStatus, beforeNoticeDismissImportStatus);

    const extraSpace = await createTestSpace<{
      space: {
        id: string;
        name: string;
        createdAt: string;
        members: Array<{ id: string; accountId?: string; displayName: string; role: string; joinedAt: string }>;
      };
      currentMember: { id: string };
    }>({
      creatorName: "临时空间"
    });
    const extraDraft = await post<{ draft: { id: string; authorId: string; mediaAssetIds: string[] } }>(
      `/api/v2/spaces/${extraSpace.body.space.id}/drafts`,
      { content: "额外空间的共享记录不应该成为当前空间卡片来源。" },
      extraSpace.body.currentMember.id
    );
    const extraRecord = await post<{ record: { id: string; memoryCardIds: string[]; mediaAssetIds: string[] } }>(
      `/api/v2/spaces/${extraSpace.body.space.id}/records`,
      { draftId: extraDraft.body.draft.id, memoryCardIds: [] },
      extraSpace.body.currentMember.id
    );
    const beforeSourceRecordImportStatus = store.getSnapshotCounts();
    const sourceRecordBackup = structuredClone(exported);
    const memoryIndexForSourceRecord = sourceRecordBackup.snapshot.memories.findIndex(
      (item) => item.id === privateMemoryWithMedia.body.memory.id
    );
    assert.notEqual(memoryIndexForSourceRecord, -1);
    sourceRecordBackup.snapshot.spaces.push(extraSpace.body.space);
    sourceRecordBackup.snapshot.drafts.push(extraDraft.body.draft);
    sourceRecordBackup.snapshot.records.push(extraRecord.body.record);
    sourceRecordBackup.snapshot.memories[memoryIndexForSourceRecord] = {
      ...sourceRecordBackup.snapshot.memories[memoryIndexForSourceRecord],
      sourceRecordId: extraRecord.body.record.id
    };
    const sourceRecordImport = store.restoreBackup({
      ...sourceRecordBackup,
      confirmReplace: true
    });
    assert.equal(sourceRecordImport.ok, false);
    assert.equal(sourceRecordImport.code, "INVALID_BACKUP");
    assert.ok(sourceRecordImport.validation.issues.some((issue) => issue.includes("来源记录")));

    const afterSourceRecordImportStatus = store.getSnapshotCounts();
    assert.deepEqual(afterSourceRecordImportStatus, beforeSourceRecordImportStatus);

    const beforeAccountBindingImportStatus = store.getSnapshotCounts();
    const accountBindingBackup = structuredClone(exported);
    const importedAccount = {
      id: "backup-account-double-bound",
      displayName: "坏备份账号",
      createdAt: new Date().toISOString()
    };
    accountBindingBackup.snapshot.accounts.push(importedAccount);
    const spaceIndexForAccountBinding = accountBindingBackup.snapshot.spaces.findIndex((item) => item.id === spaceId);
    assert.notEqual(spaceIndexForAccountBinding, -1);
    const memberIndexForAccountBinding = accountBindingBackup.snapshot.spaces[spaceIndexForAccountBinding].members.findIndex(
      (member) => member.id === ownerId
    );
    assert.notEqual(memberIndexForAccountBinding, -1);
    accountBindingBackup.snapshot.spaces[spaceIndexForAccountBinding].members[memberIndexForAccountBinding] = {
      ...accountBindingBackup.snapshot.spaces[spaceIndexForAccountBinding].members[memberIndexForAccountBinding],
      accountId: importedAccount.id
    };
    const extraSpaceForAccountBinding = structuredClone(extraSpace.body.space);
    extraSpaceForAccountBinding.members[0] = {
      ...extraSpaceForAccountBinding.members[0],
      accountId: importedAccount.id
    };
    accountBindingBackup.snapshot.spaces.push(extraSpaceForAccountBinding);
    const accountBindingImport = store.restoreBackup({
      ...accountBindingBackup,
      confirmReplace: true
    });
    assert.equal(accountBindingImport.ok, false);
    assert.equal(accountBindingImport.code, "INVALID_BACKUP");
    assert.ok(accountBindingImport.validation.issues.some((issue) => issue.includes("多个 active 伴侣空间")));

    const afterAccountBindingImportStatus = store.getSnapshotCounts();
    assert.deepEqual(afterAccountBindingImportStatus, beforeAccountBindingImportStatus);

    const beforePrivateMemoryDeleteStateImportStatus = store.getSnapshotCounts();
    const privateMemoryDeleteStateBackup = structuredClone(exported);
    const privateMemoryDeleteStateIndex = privateMemoryDeleteStateBackup.snapshot.memories.findIndex(
      (item) => item.id === ownerPrivateMemoryForDeleteState.body.memory.id
    );
    assert.notEqual(privateMemoryDeleteStateIndex, -1);
    privateMemoryDeleteStateBackup.snapshot.memories[privateMemoryDeleteStateIndex] = {
      ...privateMemoryDeleteStateBackup.snapshot.memories[privateMemoryDeleteStateIndex],
      deleteRequestedBy: ownerId,
      deleteRequestedAt: new Date().toISOString()
    };
    const privateMemoryDeleteStateImport = store.restoreBackup({
      ...privateMemoryDeleteStateBackup,
      confirmReplace: true
    });
    assert.equal(privateMemoryDeleteStateImport.ok, false);
    assert.equal(privateMemoryDeleteStateImport.code, "INVALID_BACKUP");
    assert.ok(privateMemoryDeleteStateImport.validation.issues.some((issue) => issue.includes("私密卡片")));

    const afterPrivateMemoryDeleteStateImportStatus = store.getSnapshotCounts();
    assert.deepEqual(
      afterPrivateMemoryDeleteStateImportStatus,
      beforePrivateMemoryDeleteStateImportStatus
    );

    const importResult = store.restoreBackup({
      ...exported,
      confirmReplace: true
    });
    assert.equal(importResult.ok, true);
    assert.equal(importResult.counts.spaces, exported.snapshot.spaces.length);
    assert.equal(importResult.counts.drafts, exported.snapshot.drafts.length);
    assert.equal(importResult.counts.memories, exported.snapshot.memories.length);
    assert.equal(importResult.counts.sharedCardNotices, exported.snapshot.sharedCardNotices.length);
    assert.deepEqual(importResult.validation.issues, []);
    assert.equal(importResult.validation.counts.mediaAssets, exported.snapshot.mediaAssets.length);
    assert.equal(importResult.validation.counts.sharedCardNotices, exported.snapshot.sharedCardNotices.length);

    const restoredContent = await request<{
      content: { drafts: Array<{ id: string; content: string }>; memories: Array<{ id: string; title: string }> };
    }>(`/api/v2/spaces/${spaceId}/content`, {
      headers: { ...memberSession(ownerId) }
    });
    assert.equal(restoredContent.status, 200);
    assert.equal(restoredContent.body.content.drafts.some((item) => item.id === draft.body.draft.id), true);
    assert.equal(restoredContent.body.content.memories.some((item) => item.id === memory.body.memory.id), true);

    const removedSpaceView = await request<{ code: string }>(`/api/v2/spaces/${extraSpace.body.space.id}`, {
      headers: { ...memberSession(extraSpace.body.currentMember.id) }
    });
    assert.equal(removedSpaceView.status, 401);
    assert.equal(removedSpaceView.body.code, "SESSION_NOT_FOUND");
  });

  it("同一地点两次到访只用一个地图点，双方能回看各自照片和备注", async () => {
    const { spaceId, ownerId, partnerId } = await createTwoMemberSpace();
    const location = {
      placeId: "coffee-fixture",
      name: "河边咖啡",
      address: "河边路 1 号",
      city: "杭州",
      category: "餐饮服务;咖啡厅",
      center: { lat: 30.24, lng: 120.18, coordinateSystem: "bd09" }
    };
    const privateArea = await post<{ footprintArea: { id: string } }>(
      `/api/v2/spaces/${spaceId}/footprint-areas`,
      { ...location, visibility: "private", note: "不公开的地点备注" }, ownerId
    );
    assert.equal(privateArea.status, 201);
    const photo = await post<{ mediaAsset: { id: string } }>(
      `/api/v2/spaces/${spaceId}/media-assets`, { kind: "image", url: "https://example.test/coffee.png" }, ownerId
    );
    const path = `/api/v2/spaces/${spaceId}/footprint-visits`;
    const id = crypto.randomUUID();
    const requestBody = {
      id, destination: { place: location }, visitedOn: "2026-07-25", content: "窗边的光很好",
      rating: 4.5, pricePerPerson: 48, highlights: "桂花拿铁", mediaAssetIds: [photo.body.mediaAsset.id], confirmShared: true
    };
    const first = await post<{
      record: { id: string; visit: { footprintAreaId: string; rating: number }; content: string; mediaAssetIds: string[] };
    }>(path, requestBody, ownerId);
    assert.equal(first.status, 201);
    assert.equal(first.body.record.id, id);
    assert.equal(first.body.record.visit.rating, 4.5);
    assert.notEqual(first.body.record.visit.footprintAreaId, privateArea.body.footprintArea.id);
    assert.deepEqual(first.body.record.mediaAssetIds, [photo.body.mediaAsset.id]);
    assert.equal((await post(path, requestBody, ownerId)).status, 201);
    const second = await post<{ record: { visit: { footprintAreaId: string } } }>(
      path, { id: crypto.randomUUID(), destination: { place: location }, visitedOn: "2026-08-02", content: "雨天又来了", confirmShared: true }, partnerId
    );
    assert.equal(second.status, 201);
    assert.equal(second.body.record.visit.footprintAreaId, first.body.record.visit.footprintAreaId);

    const content = store.listContent(spaceId, partnerId);
    assert.equal(content.footprintAreas.filter((area) => area.placeId === location.placeId).length, 1);
    assert.deepEqual(content.records.map((record) => record.content).sort(), ["窗边的光很好", "雨天又来了"].sort());
    assert.ok(content.mediaAssets.some((asset) => asset.id === photo.body.mediaAsset.id && asset.parentId === id));
    assert.ok(!content.footprintAreas.some((area) => area.note === "不公开的地点备注"));
    const backup = store.exportBackup();
    assert.ok(store.restoreBackup({ ...backup, confirmReplace: true }).ok);
    assert.ok(store.listContent(spaceId, ownerId).records.some((record) => record.visit?.visitedOn === "2026-08-02"));
  });

  it("双方共同编辑到访，保留原作者、照片归属与版本，拒绝过期覆盖", async () => {
    const { spaceId, ownerId, partnerId } = await createTwoMemberSpace();
    const area = store.createFootprintArea({
      spaceId, memberId: ownerId, visibility: "shared", confirmShared: true, name: "安静书店",
      center: { lat: 30.25, lng: 120.16 }, radiusMeters: 120, source: "manual"
    });
    const path = `/api/v2/spaces/${spaceId}/footprint-visits`;
    const id = crypto.randomUUID();
    const photos = [];
    for (const filename of ["keep.png", "remove.png", "add.png", "partner.png"]) {
      const upload = await post<{ mediaAsset: { id: string; filename: string } }>(
        `/api/v2/spaces/${spaceId}/media-assets/upload`, {
          kind: "image", filename, mimeType: "image/png",
          dataBase64: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p6kAAAAASUVORK5CYII="
        }, filename === "partner.png" ? partnerId : ownerId
      );
      assert.equal(upload.status, 201);
      photos.push(upload.body.mediaAsset);
    }
    const [kept, removed, added, partnerPhoto] = photos;
    const fields = {
      visitedOn: "2026-08-02", visitedTime: "15:30", category: "购物", subcategory: "书店",
      tags: ["约会", "安静"], shopUrl: "https://example.test/bookshop", revisit: "yes",
      outingName: "周末书店之旅", rating: 4.5, content: "一起挑了两本书。", mediaAssetIds: [kept.id, removed.id]
    };
    const created = await post<{ record: { id: string; visit: typeof fields } }>(
      path, { ...fields, id, destination: { areaId: area.id }, confirmShared: true }, ownerId
    );
    assert.equal(created.status, 201);
    assert.equal(created.body.record.visit.visitedTime, "15:30");
    assert.equal(created.body.record.visit.outingName, "周末书店之旅");

    const update = {
      ...fields, visitedTime: "16:00", tags: ["逛书店"], content: "改正了实际到访时间。",
      shopUrl: undefined, mediaAssetIds: [kept.id, added.id]
    };
    const patch = (memberId: string, expectedRevision: number, mediaAssetIds = update.mediaAssetIds) => request<{ record: { id: string; authorId: string; visit: { revision: number; visitedTime: string; tags: string[]; shopUrl?: string }; content: string } }>(`${path}/${id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json", ...memberSession(memberId) },
      body: JSON.stringify({ ...update, rating: memberId === partnerId ? 3.5 : 4.5, expectedRevision, mediaAssetIds })
    });
    const both = [...fields.mediaAssetIds, partnerPhoto.id];
    assert.equal((await patch(partnerId, 0, [kept.id])).status, 403);
    const contribution = await patch(partnerId, 0, both);
    assert.equal(contribution.status, 200);
    assert.equal(contribution.body.record.authorId, ownerId);
    assert.equal(contribution.body.record.visit.revision, 1);
    assert.equal((await patch(ownerId, 0, both)).status, 409);
    assert.equal((await patch(ownerId, 1)).status, 403);
    const edited = await patch(ownerId, 1, [...update.mediaAssetIds, partnerPhoto.id]);
    assert.equal(edited.status, 200);
    assert.equal(edited.body.record.id, id);
    assert.equal(edited.body.record.visit.visitedTime, "16:00");
    assert.deepEqual(edited.body.record.visit.tags, ["逛书店"]);
    assert.equal(edited.body.record.visit.shopUrl, undefined);
    const shared = store.listContent(spaceId, partnerId);
    assert.equal(shared.records[0].content, "改正了实际到访时间。");
    assert.deepEqual(shared.records[0].visit?.ratings, { [ownerId]: 4.5, [partnerId]: 3.5 });
    assert.equal(shared.records[0].visit?.rating, 4);
    assert.deepEqual(shared.records[0].mediaAssetIds, [kept.id, added.id, partnerPhoto.id]);
    assert.equal(existsSync(join(mediaDirectory, kept.filename)), true);
    assert.equal(existsSync(join(mediaDirectory, removed.filename)), false);
    assert.equal(existsSync(join(mediaDirectory, added.filename)), true);
    const backup = store.exportBackup();
    assert.ok(store.restoreBackup({ ...backup, confirmReplace: true }).ok);
    const invalid = structuredClone(backup);
    invalid.snapshot.records.find(item => item.id === id)!.visit!.rating = 5;
    assert.equal(store.restoreBackup({ ...invalid, confirmReplace: true }).ok, false);
    assert.equal((await patch(partnerId, 1)).status, 409);
    assert.equal((await patch(partnerId, 2)).status, 200);
    assert.equal(existsSync(join(mediaDirectory, partnerPhoto.filename)), false);
  });

  it("只有作者能删除到访，并清理专属照片和关联", async () => {
    const { spaceId, ownerId, partnerId } = await createTwoMemberSpace();
    const area = store.createFootprintArea({
      spaceId, memberId: ownerId, visibility: "shared", confirmShared: true,
      name: "河畔书屋", center: { lat: 30.25, lng: 120.16 }, radiusMeters: 120, source: "manual"
    });
    const photo = await post<{ mediaAsset: { id: string; url: string; filename: string } }>(
      `/api/v2/spaces/${spaceId}/media-assets/upload`, {
        kind: "image", filename: "visit.png", mimeType: "image/png",
        dataBase64: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p6kAAAAASUVORK5CYII="
      }, ownerId
    );
    assert.equal(photo.status, 201);
    const visit = store.recordFootprintVisit({
      id: crypto.randomUUID(), spaceId, memberId: ownerId, destination: { areaId: area.id },
      visitedOn: "2026-08-02", content: "第一次在这里读书。",
      mediaAssetIds: [photo.body.mediaAsset.id], confirmShared: true
    });
    const otherVisit = store.recordFootprintVisit({
      id: crypto.randomUUID(), spaceId, memberId: partnerId, destination: { areaId: area.id },
      visitedOn: "2026-08-04", content: "周末再来了一次。", mediaAssetIds: [], confirmShared: true
    });
    const archive = store.createFootprintArea({
      spaceId, memberId: ownerId, visibility: "shared", confirmShared: true, name: "关联地点",
      center: { lat: 30.24, lng: 120.17 }, radiusMeters: 120, source: "manual", relatedRecordId: visit.id
    });

    const { memory } = store.saveFootprintAreaAsMemory({
      spaceId, memberId: ownerId, areaId: archive.id, title: "一起读过的书",
      content: "把喜欢的一本留下来。", tags: [], visibility: "shared", confirmShared: true
    });
    assert.equal(memory.sourceRecordId, visit.id);
    const photoPath = join(mediaDirectory, photo.body.mediaAsset.filename);
    assert.equal(existsSync(photoPath), true);

    const endpoint = `/api/v2/spaces/${spaceId}/footprint-visits/${visit.id}`;
    const file = `${baseUrl}${photo.body.mediaAsset.url}`;
    assert.equal((await fetch(file, { headers: memberSession(partnerId) })).status, 200);
    assert.equal((await fetch(`${baseUrl}${endpoint}`, { method: "DELETE", headers: memberSession(partnerId) })).status, 403);
    assert.ok(store.listContent(spaceId, ownerId).records.some((record) => record.id === visit.id));

    assert.equal((await fetch(`${baseUrl}${endpoint}`, { method: "DELETE", headers: memberSession(ownerId) })).status, 204);
    const data = store.listContent(spaceId, partnerId);
    assert.deepEqual(data.records.map((record) => record.id), [otherVisit.id]);
    assert.ok(data.footprintAreas.some((item) => item.id === area.id));
    assert.ok(data.footprintAreas.some((item) => item.id === archive.id && item.relatedRecordId === undefined));
    assert.ok(!data.mediaAssets.some((asset) => asset.id === photo.body.mediaAsset.id));
    assert.equal(existsSync(photoPath), false);
    assert.ok(data.memories.some((item) => item.id === memory.id && item.sourceRecordId === undefined));
    assert.equal((await fetch(file, { headers: memberSession(partnerId) })).status, 404);
    const backup = store.exportBackup();
    assert.ok(store.restoreBackup({ ...backup, confirmReplace: true }).ok);
  });

  it("同一地点已存在无私密备注的旧私密足迹时，记到访直接升级合并为共享地点而不重复创建", async () => {
    const { spaceId, ownerId, partnerId } = await createTwoMemberSpace();
    const privateArea = store.createFootprintArea({
      spaceId,
      memberId: ownerId,
      visibility: "private",
      placeId: "place-dedup-coffee",
      name: "梧桐窗边手冲",
      city: "上海市",
      address: "衡山路 182 号",
      note: "通过地图地点选择添加的足迹纪念。",
      center: { lat: 31.2, lng: 121.45 },
      radiusMeters: 120,
      source: "manual"
    });
    assert.equal(privateArea.visibility, "private");

    const visit = store.recordFootprintVisit({
      id: crypto.randomUUID(),
      spaceId,
      memberId: ownerId,
      destination: {
        place: {
          placeId: "place-dedup-coffee",
          name: "梧桐窗边手冲",
          city: "上海市",
          address: "衡山路 182 号",
          center: { lat: 31.2, lng: 121.45 }
        }
      },
      visitedOn: "2027-01-02",
      content: "一起打卡，合并为同一枚共享地点。",
      mediaAssetIds: [],
      confirmShared: true
    });

    assert.equal(visit.visit?.footprintAreaId, privateArea.id);
    const ownerAreas = store.listContent(spaceId, ownerId).footprintAreas.filter((item) => item.placeId === "place-dedup-coffee");
    const partnerAreas = store.listContent(spaceId, partnerId).footprintAreas.filter((item) => item.placeId === "place-dedup-coffee");
    assert.equal(ownerAreas.length, 1);
    assert.equal(ownerAreas[0].visibility, "shared");
    assert.equal(partnerAreas.length, 1);
    assert.equal(partnerAreas[0].id, privateArea.id);
  });

  it("足迹地点详情、封面与游玩备注通过 API 按成员权限维护", async () => {
    const { spaceId, ownerId, partnerId } = await createTwoMemberSpace();
    const media = await post<{ mediaAsset: { id: string } }>(
      `/api/v2/spaces/${spaceId}/media-assets`,
      { kind: "image", url: "https://example.test/coffee-cover.jpg", title: "咖啡店实拍" },
      ownerId
    );
    assert.equal(media.status, 201);

    const unsafeDetailLink = await post<{ code: string }>(
      `/api/v2/spaces/${spaceId}/footprint-areas`,
      {
        visibility: "private",
        name: "无效地点",
        detailUrl: "javascript:alert(1)",
        center: { lat: 30.28, lng: 120.17 },
        radiusMeters: 120,
        source: "manual"
      },
      ownerId
    );
    assert.equal(unsafeDetailLink.status, 400);

    const created = await post<{
      footprintArea: { id: string; address?: string; city?: string; description?: string; category?: string; phoneNumber?: string; detailUrl?: string };
    }>(
      `/api/v2/spaces/${spaceId}/footprint-areas`,
      {
        visibility: "private",
        name: "河边咖啡店",
        address: "河滨路 18 号",
        city: "杭州",
        note: "杭州 河滨路 18 号",
        description: "百度地图返回的地点简介。",
        category: "餐饮",
        phoneNumber: "0571-12345678",
        detailUrl: "https://map.baidu.com/place/coffee",
        center: { lat: 30.28, lng: 120.17, coordinateSystem: "bd09" },
        radiusMeters: 120,
        source: "manual"
      },
      ownerId
    );
    assert.equal(created.status, 201);
    assert.equal(created.body.footprintArea.description, "百度地图返回的地点简介。");
    assert.equal(created.body.footprintArea.category, "餐饮");
    assert.equal(created.body.footprintArea.phoneNumber, "0571-12345678");
    assert.equal(created.body.footprintArea.address, "河滨路 18 号");
    assert.equal(created.body.footprintArea.city, "杭州");

    const areaId = created.body.footprintArea.id;
    const ownerNote = await request<{ footprintArea: { visitNotes: Array<{ memberId: string; content: string }> } }>(
      `/api/v2/spaces/${spaceId}/footprint-areas/${areaId}/visit-note`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...memberSession(ownerId) },
        body: JSON.stringify({ content: "雨天坐在窗边。" })
      }
    );
    assert.equal(ownerNote.status, 200);

    const privateNoteRejected = await request<{ code: string }>(
      `/api/v2/spaces/${spaceId}/footprint-areas/${areaId}/visit-note`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...memberSession(partnerId) },
        body: JSON.stringify({ content: "私密地点备注" })
      }
    );
    assert.equal(privateNoteRejected.status, 404);

    const privateCover = await request(`/api/v2/spaces/${spaceId}/footprint-areas/${areaId}/cover`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...memberSession(ownerId) },
      body: JSON.stringify({ mediaAssetId: media.body.mediaAsset.id })
    });
    assert.equal(privateCover.status, 200);

    const shared = await post(
      `/api/v2/spaces/${spaceId}/footprint-areas/${areaId}/share`,
      { confirmShared: true },
      ownerId
    );
    assert.equal(shared.status, 200);

    const partnerNote = await request<{ footprintArea: { visitNotes: Array<{ memberId: string; content: string }> } }>(
      `/api/v2/spaces/${spaceId}/footprint-areas/${areaId}/visit-note`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...memberSession(partnerId) },
        body: JSON.stringify({ content: "店里很安静，下次还想来。" })
      }
    );
    assert.equal(partnerNote.status, 200);
    assert.deepEqual(
      partnerNote.body.footprintArea.visitNotes.map((note) => note.memberId).sort(),
      [ownerId, partnerId].sort()
    );
    assert.equal(partnerNote.body.footprintArea.visitNotes.some((note) => note.content === "雨天坐在窗边。"), true);

    const partnerCoverRejected = await request<{ code: string }>(
      `/api/v2/spaces/${spaceId}/footprint-areas/${areaId}/cover`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...memberSession(partnerId) },
        body: JSON.stringify({ mediaAssetId: null, confirmShared: true })
      }
    );
    assert.equal(partnerCoverRejected.status, 404);
  });

  it("地点收藏接口只返回并允许操作当前成员的私密收藏", async () => {
    const { spaceId, ownerId, partnerId } = await createTwoMemberSpace();
    const place = {
      placeId: "baidu-poi-favorite-1",
      name: "河边咖啡店",
      address: "杭州 河滨路 18 号",
      city: "杭州",
      category: "餐饮",
      representativeImageUrl: "https://map.baidu.com/images/coffee.jpg",
      center: { lat: 30.28, lng: 120.17, coordinateSystem: "bd09" }
    };
    const ownerFavorite = await post<{ footprintFavorite: { id: string; placeId: string; memberId: string } }>(
      `/api/v2/spaces/${spaceId}/footprint-favorites`,
      place,
      ownerId
    );
    assert.equal(ownerFavorite.status, 201);
    assert.equal(ownerFavorite.body.footprintFavorite.memberId, ownerId);

    const duplicateFavorite = await post<{ footprintFavorite: { id: string } }>(
      `/api/v2/spaces/${spaceId}/footprint-favorites`,
      place,
      ownerId
    );
    assert.equal(duplicateFavorite.status, 200);
    assert.equal(duplicateFavorite.body.footprintFavorite.id, ownerFavorite.body.footprintFavorite.id);

    const partnerFavorite = await post<{ footprintFavorite: { id: string; memberId: string } }>(
      `/api/v2/spaces/${spaceId}/footprint-favorites`,
      place,
      partnerId
    );
    assert.equal(partnerFavorite.status, 201);
    assert.notEqual(partnerFavorite.body.footprintFavorite.id, ownerFavorite.body.footprintFavorite.id);

    const ownerContent = await request<{ content: { footprintFavorites: Array<{ id: string }> } }>(
      `/api/v2/spaces/${spaceId}/content`,
      { headers: { ...memberSession(ownerId) } }
    );
    const partnerContent = await request<{ content: { footprintFavorites: Array<{ id: string }> } }>(
      `/api/v2/spaces/${spaceId}/content`,
      { headers: { ...memberSession(partnerId) } }
    );
    assert.deepEqual(ownerContent.body.content.footprintFavorites.map((favorite) => favorite.id), [ownerFavorite.body.footprintFavorite.id]);
    assert.deepEqual(partnerContent.body.content.footprintFavorites.map((favorite) => favorite.id), [partnerFavorite.body.footprintFavorite.id]);

    const partnerDeleteRejected = await request<{ code: string }>(
      `/api/v2/spaces/${spaceId}/footprint-favorites/${ownerFavorite.body.footprintFavorite.id}`,
      { method: "DELETE", headers: { ...memberSession(partnerId) } }
    );
    assert.equal(partnerDeleteRejected.status, 404);
    const ownerDelete = await request(
      `/api/v2/spaces/${spaceId}/footprint-favorites/${ownerFavorite.body.footprintFavorite.id}`,
      { method: "DELETE", headers: { ...memberSession(ownerId) } }
    );
    assert.equal(ownerDelete.status, 204);
  });

  it("同一空间共用想去清单，双方可以标为必去或移出", async () => {
    const { spaceId, ownerId, partnerId } = await createTwoMemberSpace();
    const path = `/api/v2/spaces/${spaceId}/footprint-favorites`;
    const place = {
      placeId: "quiet-bookshop", name: "梧桐书店", address: "北京 海淀区", city: "北京",
      center: { lat: 39.97, lng: 116.3, coordinateSystem: "bd09" }
    };
    type Favorite = { id: string; memberId: string; wishlistPriority?: string };
    const added = await post<{ footprintFavorite: Favorite }>(path, { ...place, wishlistPriority: "want" }, ownerId);
    assert.equal(added.status, 201);
    const favorite = added.body.footprintFavorite;
    assert.equal(favorite.wishlistPriority, "want");

    const read = async (memberId: string) => {
      const response = await request<{ content: { footprintFavorites: Favorite[] } }>(
        `/api/v2/spaces/${spaceId}/content`, { headers: memberSession(memberId) }
      );
      return response.body.content.footprintFavorites;
    };
    assert.deepEqual((await read(partnerId)).map((entry) => entry.id), [favorite.id]);

    const promoted = await post<{ footprintFavorite: Favorite }>(path, { ...place, wishlistPriority: "must" }, partnerId);
    assert.equal(promoted.status, 200);
    assert.equal(promoted.body.footprintFavorite.id, favorite.id);
    assert.equal(promoted.body.footprintFavorite.memberId, ownerId);
    assert.equal((await read(ownerId))[0].wishlistPriority, "must");
    const backup = store.exportBackup();
    assert.ok(store.restoreBackup({ ...backup, confirmReplace: true }).ok);
    assert.equal((await read(ownerId))[0].wishlistPriority, "must");

    const deleted = await request(`${path}/${favorite.id}`, { method: "DELETE", headers: memberSession(partnerId) });
    assert.equal(deleted.status, 204);
    assert.deepEqual(await read(ownerId), []);
  });

  it("分页检索、未读隔离和延迟已读请求不吞新留言", async () => {
    const { spaceId, ownerId, partnerId } = await createTwoMemberSpace();
    const base = `/api/v2/spaces/${spaceId}`;
    const draft = await post<{ draft: { id: string } }>(base + "/drafts", { content: "看海" }, ownerId);
    const published = await post<{ record: { id: string } }>(base + "/records", { draftId: draft.body.draft.id }, ownerId);
    const path = base + "/records/" + published.body.record.id;
    await post(path + "/comments", { content: "周六" }, partnerId);
    const { recordVersions } = await import("../shared/recordBrowsing.js");
    const records = store.listContent(spaceId, ownerId).records;
    const versions = await recordVersions(records);
    const unchanged = await post(base + "/records/sync", { versions }, ownerId);
    assert.deepEqual(unchanged.body, { size: 1, blocks: [] });
    const first = records[0].comments![0];
    assert.deepEqual(first.unreadBy, [ownerId]);
    await post(path + "/comments", { content: "上午" }, partnerId);
    for (let n = 0; n < 2; n++) assert.equal((await post(path + "/read", { ids: [first.id] }, ownerId)).status, 200);
    const changed = await post(base + "/records/sync", { versions }, ownerId);
    assert.deepEqual(changed.body, { size: 1, blocks: [{ start: 0, records: JSON.parse(JSON.stringify(store.listRecords(spaceId, ownerId))) }] });
    const restored = new InMemoryPartnerSpaceStore();
    restored.importSnapshot(store.exportSnapshot());
    assert.deepEqual(restored.listContent(spaceId, ownerId).records[0].comments!.map(c => c.unreadBy), [[], [ownerId]]);
    const result = await post<{ ids: string[]; total: number }>(base + "/records/page", { query: "看海" }, ownerId);
    assert.equal(result.body.total, 1);
    assert.deepEqual(result.body.ids, [published.body.record.id]);
    const stranger = await createTwoMemberSpace();
    assert.equal((await post(path + "/read", { ids: [first.id] }, stranger.ownerId)).status, 403);
  });

  async function createTwoMemberSpace() {
    const created = await createTestSpace<{
      space: { id: string };
      currentMember: { id: string };
    }>({
      creatorName: "我"
    });
    const invitation = await inviteTestMember<{ invitation: { code: string } }>({
      spaceId: created.body.space.id,
      memberId: created.body.currentMember.id
    });
    const accepted = await joinTestSpace<{
      member: { id: string };
    }>({
      code: invitation.body.invitation.code,
      displayName: "TA"
    });

    return {
      spaceId: created.body.space.id,
      ownerId: created.body.currentMember.id,
      partnerId: accepted.body.member.id
    };
  }

  function memberSession(memberId: string) {
    const token = tokens.get(memberId);
    assert.ok(token, "测试成员必须通过账号会话建立");
    return { Authorization: `Bearer ${token}` };
  }

  async function createTestSpace<T>({ creatorName, spaceName }: { creatorName: string; spaceName?: string }): Promise<JsonResponse<T>> {
    const account = await post<{ session: { token: string } }>("/api/v2/accounts", { displayName: creatorName });
    assert.equal(account.status, 201);
    const result = await request<{ currentMember: { id: string } }>("/api/v2/spaces", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${account.body.session.token}` },
      body: JSON.stringify({ spaceName })
    });
    if (result.status === 201) tokens.set(result.body.currentMember.id, account.body.session.token);
    return result as JsonResponse<T>;
  }

  function inviteTestMember<T>({ spaceId, memberId }: { spaceId: string; memberId: string }): Promise<JsonResponse<T>> {
    return post<T>("/api/v2/invitations", { spaceId }, memberId);
  }

  async function joinTestSpace<T>({ code, displayName }: { code: string; displayName: string }): Promise<JsonResponse<T>> {
    const account = await post<{ session: { token: string } }>("/api/v2/accounts", { displayName });
    assert.equal(account.status, 201);
    const result = await request<{ member: { id: string } }>("/api/v2/invitations/accept", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${account.body.session.token}` },
      body: JSON.stringify({ code })
    });
    if (result.status === 200) tokens.set(result.body.member.id, account.body.session.token);
    return result as JsonResponse<T>;
  }

  async function post<T = unknown>(path: string, body: unknown, memberId?: string): Promise<JsonResponse<T>> {
    return request<T>(path, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(memberId ? memberSession(memberId) : {}) },
      body: JSON.stringify(body)
    });
  }

  async function request<T = unknown>(path: string, init?: RequestInit): Promise<JsonResponse<T>> {
    const response = await fetch(`${baseUrl}${path}`, init);
    const text = await response.text();
    return {
      status: response.status,
      body: (text ? JSON.parse(text) : null) as T
    };
  }

  it("自动准备按天去重，忙闲变化只更新候选，已接下的步骤不改期", async () => {
    const { spaceId, ownerId, partnerId } = await createTwoMemberSpace();
    const root = `/api/v2/spaces/${spaceId}`;
    const generate = () =>
      post<{ inspirations: { id: string; plan?: { memoryId: string } }[] }>(
        root + "/today-inspirations/generate",
        { automatic: true, providerMode: "online" },
        ownerId
      );
    store.createMemoryCard({
      spaceId,
      memberId: ownerId,
      title: "看海",
      visibility: "shared",
      sheetId: "plans",
      content: "海边散步",
      journal: { steps:"订车票\n收拾行李" },
      tags: [],
      mediaAssetIds: []
    });
    const first = await generate();
    const id = first.body.inspirations[0].id;
    assert.equal((await generate()).status, 204);
    const take = () =>
      post(
        root + "/today-inspirations/" + id + "/plan",
        { shared: true, when: "2031-01-01T12:00", title: "订车票", project: "看海" },
        ownerId
      );
    assert.equal((await take()).status, 201);
    assert.notEqual((await take()).status, 201);
    const before = store.listContent(spaceId, ownerId).reminders;
    assert.equal(before.length, 1);
    assert.equal(store.listContent(spaceId, partnerId).proposals[0].stages![0].steps.length, 1);
    const second=await generate();
    assert.equal((await generate()).status, 204);
    assert.equal(store.listContent(spaceId,ownerId).todayInspirations.find(i=>i.id===second.body.inspirations[0].id)?.title,"收拾行李");
    await post(
      root + "/schedule",
      { zone: "UTC", rules: [{ day: 1, start: "08:00", end: "11:00", busy: false }] },
      partnerId
    );
    assert.equal((await generate()).status, 201);
    assert.deepEqual(store.listContent(spaceId, ownerId).reminders, before);
    assert.equal(store.listContent(spaceId, ownerId).todayInspirations.find((i) => i.id === id)?.status, "accepted");
    const restored = new InMemoryPartnerSpaceStore();
    restored.importSnapshot(store.exportSnapshot());
    assert.equal(restored.listContent(spaceId, partnerId).schedule?.rules.length, 1);
    assert.equal(restored.listContent(spaceId, ownerId).schedule?.rules.length, 0);
  });

  it("计划候选隔离私密信息，个人接下不建副本，共享接下复用对方的步骤", async () => {
    const { spaceId, ownerId, partnerId } = await createTwoMemberSpace();
    const root = `/api/v2/spaces/${spaceId}`;
    const settings = {
      zone: "Asia/Shanghai",
      rules: [{ day: 1, start: "09:00", end: "10:00", busy: true, title: "秘密日程" }]
    };
    assert.equal((await post(root + "/schedule", settings, ownerId)).status, 200);
    const make = (id: string) =>
      post<{ inspirations: { id: string; plan?: { memoryId: string; stepId?: string } }[] }>(
        root + "/today-inspirations/generate",
        {},
        id
      );
    const card = store.createMemoryCard({
      spaceId,
      memberId: ownerId,
      title: "生日惊喜",
      visibility: "private",
      sheetId: "plans",
      content: "订蛋糕",
      tags: [],
      mediaAssetIds: []
    });
    const first = (await make(ownerId)).body.inspirations[0];
    assert.equal(first.plan?.memoryId, card.id);
    assert.doesNotMatch(JSON.stringify((await make(partnerId)).body), /生日惊喜|秘密日程/);
    assert.doesNotMatch(JSON.stringify(store.listContent(spaceId, partnerId)), /生日惊喜|秘密日程/);
    const take = (id: string, shared: boolean) =>
      post(
        root + "/today-inspirations/" + id + "/plan",
        { shared, when: "2030-01-01T12:00", title: "订蛋糕" },
        ownerId
      );
    assert.equal((await take(first.id, false)).status, 201);
    assert.equal(store.listContent(spaceId, ownerId).proposals.length, 0);
    assert.equal(store.listContent(spaceId, partnerId).reminders.length, 0);
    const proposal = store.createProposal({
      spaceId,
      memberId: partnerId,
      title: "旅行",
      kind: "main",
      stages: [{ title: "准备", steps: [{ title: "订蛋糕" }] }]
    });
    const next = (await make(ownerId)).body.inspirations[0];
    assert.equal(next.plan?.stepId, proposal.stages![0].steps[0].id);
    assert.equal((await take(next.id, true)).status, 201);
    assert.equal(store.listContent(spaceId, ownerId).proposals.length, 1);
    assert.equal(store.listContent(spaceId, ownerId).reminders.length, 2);
    assert.deepEqual(validateV2StoreSnapshot(store.exportSnapshot()).issues, []);
  });

  it("副本支持从记忆计划发布、双人协同勾选阶段步骤、AI 拆解预览并与安静提醒同步完成", async () => {
    const { spaceId, ownerId, partnerId } = await createTwoMemberSpace();
    const memory = await post<{ memory: { id: string } }>(
      `/api/v2/spaces/${spaceId}/memories`,
      {
        visibility: "private",
        title: "秋天去京都看枫叶",
        content: "想慢慢逛几条小巷和咖啡馆。",
        sheetId: "plans",
        tags: ["计划"]
      },
      ownerId
    );
    assert.equal(memory.status, 201);

    const created = await post<{
      proposal: {
        id: string;
        sourceMemoryId?: string;
        stages?: Array<{ id: string; title: string; steps: Array<{ id: string; title: string; done: boolean }> }>;
      };
    }>(
      `/api/v2/spaces/${spaceId}/proposals`,
      {
        kind: "main",
        title: "秋天去京都看枫叶",
        note: "想慢慢逛几条小巷和咖啡馆。",
        sourceMemoryId: memory.body.memory.id,
        stages: [
          {
            title: "前期准备",
            steps: [
              { title: "定下请假日期", done: false },
              { title: "机票".repeat(60), done: false }
            ]
          }
        ]
      },
      ownerId
    );
    assert.equal(created.status, 201);
    const proposalId = created.body.proposal.id;
    assert.equal(created.body.proposal.sourceMemoryId, memory.body.memory.id);
    assert.equal(created.body.proposal.stages?.length, 1);
    const firstStage = created.body.proposal.stages![0];
    const [step1, step2] = firstStage.steps;
    const firstReminder = await post<{ reminder: { id: string } }>(
      `/api/v2/spaces/${spaceId}/reminders`,
      { title: step1.title, remindAt: "2026-12-29", sourceProposalId: proposalId, sourceStepId: step1.id },
      ownerId
    );
    assert.equal(firstReminder.status, 201);

    const patched = await request<{
      proposal: {
        id: string;
        stages: Array<{ id: string; title: string; steps: Array<{ id: string; done: boolean; doneBy?: string }> }>;
      };
    }>(`/api/v2/spaces/${spaceId}/proposals/${proposalId}/stages`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...memberSession(partnerId) },
      body: JSON.stringify({
        stages: [
          {
            id: firstStage.id,
            title: firstStage.title,
            steps: [
              { id: step1.id, title: step1.title, done: true },
              { id: step2.id, title: step2.title, done: false }
            ]
          }
        ]
      })
    });
    assert.equal(patched.status, 200);
    assert.equal(patched.body.proposal.stages[0].steps[0].done, true);
    assert.equal(patched.body.proposal.stages[0].steps[0].doneBy, partnerId);
    assert.equal(store.exportSnapshot().reminders.find(item => item.id === firstReminder.body.reminder.id)?.status, "dismissed");

    const reminder = await post<{ reminder: { id: string; sourceProposalId?: string; sourceStepId?: string } }>(
      `/api/v2/spaces/${spaceId}/reminders`,
      {
        title: step2.title,
        note: "主线「秋天去京都看枫叶」· 前期准备",
        remindAt: "2026-12-29",
        sourceProposalId: proposalId,
        sourceStepId: step2.id
      },
      ownerId
    );
    assert.equal(reminder.status, 201);
    assert.equal(reminder.body.reminder.sourceProposalId, proposalId);
    assert.equal(reminder.body.reminder.sourceStepId, step2.id);

    const other = await post<{reminder:{id:string}}>(`/api/v2/spaces/${spaceId}/reminders`,
      {title:step2.title,remindAt:"2026-12-30",sourceProposalId:proposalId,sourceStepId:step2.id},partnerId);
    const removed = await request<{proposal:{stages:{steps:{done:boolean}[]}[]}}>(
      `/api/v2/spaces/${spaceId}/reminders/${other.body.reminder.id}`, {
        method:"PATCH",headers:{"Content-Type":"application/json",...memberSession(partnerId)},
        body:JSON.stringify({status:"dismissed",onlyReminder:true})
      });
    assert.equal(removed.status,200);
    assert.equal(removed.body.proposal.stages[0].steps[1].done,false);

    const dismissed = await request<{
      reminder: { status: string };
      proposal?: { stages: Array<{ steps: Array<{ id: string; done: boolean; doneBy?: string }> }> };
    }>(`/api/v2/spaces/${spaceId}/reminders/${reminder.body.reminder.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...memberSession(ownerId) },
      body: JSON.stringify({ status: "dismissed" })
    });
    assert.equal(dismissed.status, 200);
    assert.equal(dismissed.body.reminder.status, "dismissed");
    assert.equal(dismissed.body.proposal?.stages[0].steps[1].done, true);
    assert.equal(dismissed.body.proposal?.stages[0].steps[1].doneBy, ownerId);

    const missingAi = await post<{ code: string }>(`/api/v2/spaces/${spaceId}/proposals/${proposalId}/breakdown`, {}, ownerId);
    assert.equal(missingAi.status, 503);
    assert.equal(missingAi.body.code, "MISSING_API_KEY");

    const restoreAi = stubAiEnvironment(() => ({
      choices: [
        {
          message: {
            content: JSON.stringify({
              stages: [
                { title: "旅途清单", steps: ["挑两家喜欢的咖啡馆", "准备相机备用电池"] }
              ]
            })
          }
        }
      ]
    }));
    try {
      const broken = await post<{ stages: Array<{ title: string; steps: string[] }> }>(
        `/api/v2/spaces/${spaceId}/proposals/${proposalId}/breakdown`,
        {},
        ownerId
      );
      assert.equal(broken.status, 200);
      assert.equal(broken.body.stages.length, 1);
      assert.equal(broken.body.stages[0].title, "旅途清单");
    } finally {
      restoreAi();
    }

    const removedMemory = await request(`/api/v2/spaces/${spaceId}/memories/${memory.body.memory.id}`, {
      method: "DELETE",
      headers: { ...memberSession(ownerId) }
    });
    assert.equal(removedMemory.status, 204);

    const content = await request<{ content: { proposals: Array<{ id: string; sourceMemoryId?: string }> } }>(
      `/api/v2/spaces/${spaceId}/content`,
      { headers: { ...memberSession(ownerId) } }
    );
    assert.equal(content.body.content.proposals.find((item) => item.id === proposalId)?.sourceMemoryId, undefined);
    const snapshot = store.exportSnapshot();
    assert.deepEqual(validateV2StoreSnapshot(snapshot).issues, []);
  });

  function stubAiEnvironment(buildResponse: (body: unknown) => unknown) {
    const oldApiKey = process.env.AI_API_KEY;
    const oldFetch = globalThis.fetch;
    process.env.AI_API_KEY = "test-key";
    Object.defineProperty(globalThis, "fetch", {
      configurable: true,
      writable: true,
      value: async (url: string | URL | Request, init?: RequestInit) => {
        const urlText = typeof url === "string" ? url : url instanceof URL ? url.toString() : url.url;
        if (!urlText.includes("/chat/completions")) {
          return oldFetch(url, init);
        }
        const body = init?.body ? JSON.parse(String(init.body)) : {};
        return new Response(JSON.stringify(buildResponse(body)), {
          status: 200,
          headers: { "Content-Type": "application/json" }
        });
      }
    });

    return () => {
      if (oldApiKey === undefined) {
        delete process.env.AI_API_KEY;
      } else {
        process.env.AI_API_KEY = oldApiKey;
      }
      Object.defineProperty(globalThis, "fetch", {
        configurable: true,
        writable: true,
        value: oldFetch
      });
    };
  }
});

describe("file-backed partner space store", () => {
  it("重启 store 后仍能读取 V2 空间和内容", () => {
    const dir = mkdtempSync(join(tmpdir(), "v2-partner-store-"));
    try {
      const filePath = join(dir, "store.json");
      const store = new FileBackedPartnerSpaceStore(filePath);
      const space = store.createSpace({ creatorName: "阿叶", spaceName: "北极星存档" });
      const memberId = space.members[0]?.id;
      assert.ok(memberId);
      const draft = store.createDraft({
        spaceId: space.id,
        memberId,
        content: "重启后也应该还在的私密草稿。",
        mediaAssetIds: []
      });
      const memory = store.createMemoryCard({
        spaceId: space.id,
        memberId,
        visibility: "shared",
        title: "重启后的共享卡片",
        content: "这张卡片验证文件持久化。",
        tags: ["持久化"],
        mediaAssetIds: []
      });

      const reloadedStore = new FileBackedPartnerSpaceStore(filePath);
      const reloadedSpace = reloadedStore.getSpace(space.id, memberId);
      const reloadedContent = reloadedStore.listContent(space.id, memberId);

      assert.equal(reloadedSpace.name, "北极星存档");
      assert.equal(reloadedContent.drafts[0]?.id, draft.id);
      assert.equal(reloadedContent.drafts[0]?.content, "重启后也应该还在的私密草稿。");
      assert.equal(reloadedContent.memories[0]?.id, memory.id);
      assert.equal(reloadedContent.memories[0]?.title, "重启后的共享卡片");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

it("记录归档在空列表和千条同日记录中按游标完整读取，末页可以检索", async () => {
  const { recordPage, recordVersions } = await import("../shared/recordBrowsing.js");
  for (const count of [0, 1, 4, 10, 30, 100, 500, 1000]) {
    const records = Array.from({length: count}, (_, i) => ({
      id: String(i).padStart(4,"0"), authorId: "甲", spaceId: "测试", createdAt: "2026-12-28T00:00:00Z",
      content: "日记" + i, memoryCardIds: [], mediaAssetIds: []
    }));
    let page = recordPage(records, [], "");
    const ids = [...page.ids];
    while (page.next) {
      page = recordPage(records, [], "", page.next);
      ids.push(...page.ids);
    }
    assert.deepEqual(ids, records.map(r => r.id));
    if (!count) continue;
    const before = await recordVersions(records);
    records[count - 1].content = "末页目标";
    const after = await recordVersions(records);
    assert.equal(before.filter((v,i) => v !== after[i]).length, 1);
    assert.deepEqual(recordPage(records, [], "末页目标").ids, [records[count - 1].id]);
  }
});

it("归档页尾被编辑或移除后仍按时间和编号继续翻页", async () => {
  const { recordPage } = await import("../shared/recordBrowsing.js");
  const rows = Array.from({ length: 23 }, (_, i) => ({
    id: String(i).padStart(2, "0"), authorId: "甲", spaceId: "测试", content: "散步",
    createdAt: i === 22 ? "2026-12-01T00:00:00Z" : "2026-12-02T00:00:00Z",
    memoryCardIds: [], mediaAssetIds: []
  })).reverse();
  const first = recordPage(rows, [], "散步");
  assert.equal(first.ids.at(-1), "19");
  for (const remaining of [rows.filter(r => r.id !== "19"), rows.map(r => r.id === "19" ? { ...r, content: "下雨" } : r)]) {
    const next = recordPage(remaining, [], "散步", first.next);
    assert.deepEqual(next.ids, ["20", "21", "22"]);
    assert.equal(next.next, undefined);
  }
});
