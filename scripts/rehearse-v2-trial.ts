import assert from "node:assert/strict";
import type { Server } from "node:http";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../server/index.js";
import { InMemoryPartnerSpaceStore } from "../server/partnerSpace.js";

type JsonResponse<T> = {
  status: number;
  body: T;
};

type TrialContext = {
  baseUrl: string;
  ownerToken: string;
  partnerToken: string;
  spaceId: string;
  ownerMemberId: string;
  partnerMemberId: string;
};

const mediaDir = mkdtempSync(join(tmpdir(), "v2-trial-rehearsal-media-"));
const store = new InMemoryPartnerSpaceStore();
const app = createApp({
  partnerSpaceStore: store,
  mediaUpload: {
    directory: mediaDir,
    directoryConfigured: true,
    maxBytes: 2 * 1024 * 1024
  }
});

let server: Server | null = null;
let baseUrl = "";
const checks: string[] = [];

async function main() {
  server = app.listen(0);
  await new Promise<void>((resolve) => server?.once("listening", resolve));
  const address = server.address();
  assert.ok(address && typeof address === "object");
  baseUrl = `http://127.0.0.1:${address.port}`;

  const context = await createRealTwoPersonSpace();
  await rehearsePrivacyAndPublishing(context);
  await rehearseSuggestionsAndSummary(context);
  await rehearseQuietReminders(context);
  await rehearseBackupAndRestore(context);

  console.log("V2 真实试用彩排通过");
  for (const check of checks) {
    console.log(`[PASS] ${check}`);
  }
  console.log("说明：彩排使用临时内存 store 和临时媒体目录，不读取 AI_API_KEY，也不会修改 data/v2-store.json。");
}

async function createRealTwoPersonSpace(): Promise<TrialContext> {
  const ownerAccount = await post<{ account: { id: string }; session: { token: string } }>("/api/v2/accounts", {
    displayName: "试用我方"
  });
  assert.equal(ownerAccount.status, 201);

  const created = await request<{
    space: { id: string; members: Array<{ id: string; accountId?: string; displayName: string }> };
    currentMember: { id: string; accountId?: string; displayName: string };
  }>("/api/v2/spaces", {
    method: "POST",
    headers: bearerJson(ownerAccount.body.session.token),
    body: JSON.stringify({ spaceName: "V2 试用彩排空间" })
  });
  assert.equal(created.status, 201);
  assert.equal(created.body.currentMember.displayName, "试用我方");

  const invitation = await request<{ invitation: { code: string; status: string } }>("/api/v2/invitations", {
    method: "POST",
    headers: bearerJson(ownerAccount.body.session.token),
    body: JSON.stringify({ spaceId: created.body.space.id })
  });
  assert.equal(invitation.status, 201);
  assert.equal(invitation.body.invitation.status, "pending");

  const partnerAccount = await post<{ account: { id: string }; session: { token: string } }>("/api/v2/accounts", {
    displayName: "试用 TA"
  });
  assert.equal(partnerAccount.status, 201);

  const accepted = await request<{
    space: { members: Array<{ id: string; accountId?: string; displayName: string }> };
    member: { id: string; accountId?: string; displayName: string };
  }>("/api/v2/invitations/accept", {
    method: "POST",
    headers: bearerJson(partnerAccount.body.session.token),
    body: JSON.stringify({ code: invitation.body.invitation.code })
  });
  assert.equal(accepted.status, 200);
  assert.equal(accepted.body.space.members.length, 2);
  assert.equal(accepted.body.member.displayName, "试用 TA");

  checks.push("真实账号 session、创建空间、邀请 TA 加入和两人成员上限链路可用。");

  return {
    baseUrl,
    ownerToken: ownerAccount.body.session.token,
    partnerToken: partnerAccount.body.session.token,
    spaceId: created.body.space.id,
    ownerMemberId: created.body.currentMember.id,
    partnerMemberId: accepted.body.member.id
  };
}

async function rehearsePrivacyAndPublishing(context: TrialContext) {
  const ownerDraft = await request<{ draft: { id: string; authorId: string; content: string } }>(
    `/api/v2/spaces/${context.spaceId}/drafts`,
    {
      method: "POST",
      headers: bearerJson(context.ownerToken),
      body: JSON.stringify({ content: "彩排：我方私密草稿，TA 不应该看到。" })
    }
  );
  assert.equal(ownerDraft.status, 201);
  assert.equal(ownerDraft.body.draft.authorId, context.ownerMemberId);

  const partnerDraft = await request<{ draft: { id: string; authorId: string; content: string } }>(
    `/api/v2/spaces/${context.spaceId}/drafts`,
    {
      method: "POST",
      headers: bearerJson(context.partnerToken),
      body: JSON.stringify({ content: "彩排：TA 的私密草稿，我方不应该看到。" })
    }
  );
  assert.equal(partnerDraft.status, 201);
  assert.equal(partnerDraft.body.draft.authorId, context.partnerMemberId);

  const ownerMemory = await request<{ memory: { id: string; ownerId: string; visibility: string } }>(
    `/api/v2/spaces/${context.spaceId}/memories`,
    {
      method: "POST",
      headers: bearerJson(context.ownerToken),
      body: JSON.stringify({
        visibility: "private",
        title: "彩排私密偏好",
        content: "我方提到最近喜欢晚一点散步。",
        tags: ["偏好"],
        sheetId: "preferences"
      })
    }
  );
  assert.equal(ownerMemory.status, 201);
  assert.equal(ownerMemory.body.memory.visibility, "private");

  const partnerBeforePublish = await getContent(context.spaceId, context.partnerToken);
  assert.deepEqual(partnerBeforePublish.drafts.map((draft) => draft.id), [partnerDraft.body.draft.id]);
  assert.equal(partnerBeforePublish.memories.some((memory) => memory.id === ownerMemory.body.memory.id), false);

  const published = await request<{ record: { id: string; memoryCardIds: string[] }; memories: Array<{ id: string; visibility: string }> }>(
    `/api/v2/spaces/${context.spaceId}/records`,
    {
      method: "POST",
      headers: bearerJson(context.ownerToken),
      body: JSON.stringify({
        draftId: ownerDraft.body.draft.id,
        memoryCardIds: [ownerMemory.body.memory.id]
      })
    }
  );
  assert.equal(published.status, 201);
  assert.deepEqual(published.body.record.memoryCardIds, [ownerMemory.body.memory.id]);
  assert.equal(published.body.memories[0].visibility, "shared");

  const partnerAfterPublish = await getContent(context.spaceId, context.partnerToken);
  assert.equal(partnerAfterPublish.records.some((record) => record.id === published.body.record.id), true);
  assert.equal(partnerAfterPublish.memories.some((memory) => memory.id === ownerMemory.body.memory.id), true);

  checks.push("私密草稿和私密卡片只对 owner 可见，发布后共享记录和跟随卡片对双方可见。");
}

async function rehearseSuggestionsAndSummary(context: TrialContext) {
  const suggestion = await request<{ suggestion: { id: string; ownerId: string; status: string } }>(
    `/api/v2/spaces/${context.spaceId}/suggestions`,
    {
      method: "POST",
      headers: bearerJson(context.ownerToken),
      body: JSON.stringify({
        source: "weekly",
        title: "彩排整理建议",
        content: "把散步偏好放进偏好 Sheet。",
        tags: ["偏好"],
        sheetId: "preferences"
      })
    }
  );
  assert.equal(suggestion.status, 201);
  assert.equal(suggestion.body.suggestion.ownerId, context.ownerMemberId);

  const partnerView = await getContent(context.spaceId, context.partnerToken);
  assert.equal(partnerView.suggestions.some((item) => item.id === suggestion.body.suggestion.id), false);

  const saved = await request<{ memory: { id: string; visibility: string }; suggestion: { status: string } }>(
    `/api/v2/spaces/${context.spaceId}/suggestions/${suggestion.body.suggestion.id}/save`,
    {
      method: "POST",
      headers: bearerJson(context.ownerToken),
      body: JSON.stringify({ visibility: "shared" })
    }
  );
  assert.equal(saved.status, 201);
  assert.equal(saved.body.memory.visibility, "shared");
  assert.equal(saved.body.suggestion.status, "saved");

  const proposal = await request<{ proposal: { id: string; status: string } }>(
    `/api/v2/spaces/${context.spaceId}/proposals`,
    {
      method: "POST",
      headers: bearerJson(context.partnerToken),
      body: JSON.stringify({
        kind: "side",
        title: "彩排周末支线",
        note: "如果有空就去河边走走。"
      })
    }
  );
  assert.equal(proposal.status, 201);

  const completedProposal = await request<{ proposal: { id: string; status: string; statusChangedBy: string } }>(
    `/api/v2/spaces/${context.spaceId}/proposals/${proposal.body.proposal.id}/status`,
    {
      method: "POST",
      headers: bearerJson(context.ownerToken),
      body: JSON.stringify({ status: "completed" })
    }
  );
  assert.equal(completedProposal.status, 200);
  assert.equal(completedProposal.body.proposal.status, "completed");

  const summary = await request<{
    summary: {
      records: unknown[];
      memories: unknown[];
      changedProposals: Array<{ id: string; status: string }>;
      followUpTopics: string[];
    };
  }>(`/api/v2/spaces/${context.spaceId}/summary`, {
    headers: bearer(context.ownerToken)
  });
  assert.equal(summary.status, 200);
  assert.equal(summary.body.summary.records.length > 0, true);
  assert.equal(summary.body.summary.memories.length > 0, true);
  assert.equal(summary.body.summary.changedProposals.some((item) => item.id === proposal.body.proposal.id), true);
  assert.equal(summary.body.summary.followUpTopics.length > 0, true);

  checks.push("整理建议个人可见，保存为共享卡片后进入共同记忆；已完成提案会进入低打扰摘要。");
}

async function rehearseQuietReminders(context: TrialContext) {
  const sharedMemory = await request<{ memory: { id: string; title: string; visibility: string } }>(
    `/api/v2/spaces/${context.spaceId}/memories`,
    {
      method: "POST",
      headers: bearerJson(context.ownerToken),
      body: JSON.stringify({
        visibility: "shared",
        title: "彩排共享旅行卡片",
        content: "这张共享卡片用于彩排安静提醒关联。",
        tags: ["计划"],
        sheetId: "plans"
      })
    }
  );
  assert.equal(sharedMemory.status, 201);
  assert.equal(sharedMemory.body.memory.visibility, "shared");

  const reminder = await request<{
    reminder: { id: string; ownerId: string; title: string; sourceMemoryId?: string; status: string };
  }>(`/api/v2/spaces/${context.spaceId}/reminders`, {
    method: "POST",
    headers: bearerJson(context.ownerToken),
    body: JSON.stringify({
      title: "彩排下周回看旅行计划",
      note: "只提醒我方，不打扰 TA。",
      remindAt: "2026-07-12T12:00:00.000Z",
      sourceMemoryId: sharedMemory.body.memory.id
    })
  });
  assert.equal(reminder.status, 201);
  assert.equal(reminder.body.reminder.ownerId, context.ownerMemberId);
  assert.equal(reminder.body.reminder.sourceMemoryId, sharedMemory.body.memory.id);
  assert.equal(reminder.body.reminder.status, "active");

  const ownerView = await getContent(context.spaceId, context.ownerToken);
  assert.deepEqual(ownerView.reminders.map((item) => item.id), [reminder.body.reminder.id]);

  const partnerView = await getContent(context.spaceId, context.partnerToken);
  assert.deepEqual(partnerView.reminders, []);

  const dismissed = await request<{ reminder: { id: string; status: string } }>(
    `/api/v2/spaces/${context.spaceId}/reminders/${reminder.body.reminder.id}`,
    {
      method: "PATCH",
      headers: bearerJson(context.ownerToken),
      body: JSON.stringify({ status: "dismissed" })
    }
  );
  assert.equal(dismissed.status, 200);
  assert.equal(dismissed.body.reminder.status, "dismissed");

  const ownerAfterDismiss = await getContent(context.spaceId, context.ownerToken);
  assert.deepEqual(ownerAfterDismiss.reminders, []);

  checks.push("安静提醒可关联当前可见记忆卡片，只在当前成员视角出现，并可由本人收起。");
}

async function rehearseBackupAndRestore(context: TrialContext) {
  const memberExport = await request<{
    scope: string;
    currentMemberId: string;
    content: { drafts: unknown[]; records: unknown[]; memories: unknown[]; suggestions: unknown[]; reminders: unknown[] };
  }>(`/api/v2/spaces/${context.spaceId}/export`, {
    headers: bearer(context.ownerToken)
  });
  assert.equal(memberExport.status, 200);
  assert.equal(memberExport.body.scope, "memberVisible");
  assert.equal(memberExport.body.currentMemberId, context.ownerMemberId);
  assert.equal(memberExport.body.content.records.length > 0, true);
  assert.equal(memberExport.body.content.drafts.length, 0);
  assert.equal(memberExport.body.content.reminders.length, 0);

  const storeExport = store.exportBackup();
  assert.equal(storeExport.version, 1);
  assert.equal(storeExport.snapshot.spaces.length, 1);
  assert.equal(storeExport.snapshot.reminders.length, 1);

  const imported = store.restoreBackup({ ...storeExport, confirmReplace: true });
  assert.equal(imported.ok, true);
  assert.equal(imported.validation.issues.length, 0);
  assert.equal(imported.counts.spaces, 1);
  assert.equal(imported.counts.records > 0, true);
  assert.equal(imported.counts.memories > 0, true);
  assert.equal(imported.counts.reminders, 1);

  checks.push("成员视角导出、整库备份导出和显式替换导入可以完成，备份结构校验通过。");
}

async function getContent(spaceId: string, token: string) {
  const response = await request<{
    content: {
      drafts: Array<{ id: string }>;
      records: Array<{ id: string }>;
      memories: Array<{ id: string }>;
      suggestions: Array<{ id: string }>;
      proposals: Array<{ id: string }>;
      reminders: Array<{ id: string }>;
    };
  }>(`/api/v2/spaces/${spaceId}/content`, {
    headers: bearer(token)
  });
  assert.equal(response.status, 200);
  return response.body.content;
}

async function post<T>(path: string, body: unknown): Promise<JsonResponse<T>> {
  return request<T>(path, {
    method: "POST",
    headers: jsonHeaders(),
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

function bearer(token: string) {
  return { Authorization: `Bearer ${token}` };
}

function bearerJson(token: string) {
  return { ...jsonHeaders(), ...bearer(token) };
}

function jsonHeaders() {
  return { "Content-Type": "application/json" };
}

async function cleanup() {
  if (server) {
    await new Promise<void>((resolve, reject) => {
      server?.close((error) => (error ? reject(error) : resolve()));
    });
  }
  rmSync(mediaDir, { recursive: true, force: true });
}

main()
  .catch((error) => {
    console.error("V2 真实试用彩排失败");
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => {
    void cleanup();
  });
