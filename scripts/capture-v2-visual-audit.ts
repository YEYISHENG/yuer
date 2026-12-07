import { chromium, type Page } from "@playwright/test";
import { spawn, type ChildProcess } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";

const baseUrl = process.env.VISUAL_AUDIT_BASE_URL ?? "http://127.0.0.1:5173";
const screenshotDir = "docs/screenshots";
const sessionStorageKey = "shared-memory-space:v2-session";
const titleStress = "LongUnbrokenTitle_1234567890_ABCDEFGH";
const stressText =
  "LongUnbrokenMemoryTitle_2026_07_01_V2Beta_visual_audit_extreme_filename_and_link_without_spaces_1234567890";

type ApiOptions = {
  method?: string;
  token?: string;
  body?: unknown;
};

type AccountSession = {
  account: { id: string; displayName: string };
  session: { token: string };
};

type SpaceResponse = {
  space: {
    id: string;
    name: string;
    members: Array<{ id: string; displayName: string }>;
  };
  currentMember: { id: string; displayName: string };
};

type InvitationResponse = {
  invitation: { code: string };
};

type AcceptInvitationResponse = {
  space: SpaceResponse["space"];
  member: { id: string; displayName: string };
};

type DraftResponse = {
  draft: { id: string };
};

type MemoryResponse = {
  memory: { id: string };
};

type MediaResponse = {
  mediaAsset: { id: string };
};

type SuggestionResponse = {
  suggestion: { id: string };
};

type ProposalResponse = {
  proposal: { id: string };
};

async function main() {
  let server: ChildProcess | null = null;
  const serverWasRunning = await canReachApp();
  if (!serverWasRunning) {
    server = spawn("npm", ["run", "dev:all"], {
      cwd: process.cwd(),
      env: process.env,
      stdio: "pipe",
      detached: true
    });
    server.stdout?.on("data", (chunk) => process.stdout.write(chunk));
    server.stderr?.on("data", (chunk) => process.stderr.write(chunk));
  }

  try {
    await waitForApp();
    await mkdir(screenshotDir, { recursive: true });
    const scenario = await seedV2VisualScenario();
    await captureScenario(scenario);
    console.log("\nV2 视觉验收截图已生成：");
    console.log(`- ${join(screenshotDir, "v2-mobile-visual-audit.png")}`);
    console.log(`- ${join(screenshotDir, "v2-tablet-visual-audit.png")}`);
    console.log(`- ${join(screenshotDir, "v2-desktop-visual-audit.png")}`);
  } finally {
    if (server) {
      await stopServer(server);
    }
  }
}

async function stopServer(server: ChildProcess) {
  if (!server.pid) return;
  const exited = new Promise<void>((resolve) => {
    server.once("exit", () => resolve());
  });
  try {
    process.kill(-server.pid, "SIGINT");
  } catch {
    server.kill("SIGINT");
  }
  await Promise.race([exited, new Promise((resolve) => setTimeout(resolve, 2_000))]);
  if (!server.killed) {
    try {
      process.kill(-server.pid, "SIGKILL");
    } catch {
      server.kill("SIGKILL");
    }
  }
}

async function canReachApp() {
  try {
    const response = await fetch(`${baseUrl}/api/health`);
    return response.ok;
  } catch {
    return false;
  }
}

async function waitForApp() {
  const deadline = Date.now() + 30_000;
  let lastError: unknown = null;
  while (Date.now() < deadline) {
    try {
      const [webResponse, apiResponse] = await Promise.all([fetch(baseUrl), fetch(`${baseUrl}/api/health`)]);
      if (webResponse.ok && apiResponse.ok) return;
    } catch (error) {
      lastError = error;
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`本地应用没有在 30 秒内可用：${String(lastError ?? "unknown")}`);
}

async function api<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const response = await fetch(`${baseUrl}${path}`, {
    method: options.method ?? "GET",
    headers: {
      "Content-Type": "application/json",
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {})
    },
    body: options.body ? JSON.stringify(options.body) : undefined
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(`${options.method ?? "GET"} ${path} failed: ${payload.message ?? response.statusText}`);
  }
  return payload as T;
}

async function seedV2VisualScenario() {
  const suffix = Date.now().toString(36);
  const ownerAccount = await api<AccountSession>("/api/v2/accounts", {
    method: "POST",
    body: { displayName: `阿叶-${suffix}` }
  });
  const created = await api<SpaceResponse>("/api/v2/spaces", {
    method: "POST",
    token: ownerAccount.session.token,
    body: { spaceName: `星港视觉验收-${suffix}` }
  });
  const invitation = await api<InvitationResponse>("/api/v2/invitations", {
    method: "POST",
    token: ownerAccount.session.token,
    body: { spaceId: created.space.id }
  });
  const partnerAccount = await api<AccountSession>("/api/v2/accounts", {
    method: "POST",
    body: { displayName: `小林-${suffix}` }
  });
  const accepted = await api<AcceptInvitationResponse>("/api/v2/invitations/accept", {
    method: "POST",
    token: partnerAccount.session.token,
    body: { code: invitation.invitation.code, displayName: partnerAccount.account.displayName }
  });

  const ownerId = created.currentMember.id;
  const partnerId = accepted.member.id;
  const spaceId = created.space.id;
  const draftMedia = await api<MediaResponse>(`/api/v2/spaces/${spaceId}/media-assets`, {
    method: "POST",
    token: ownerAccount.session.token,
    body: {
      kind: "link",
      url: `https://example.com/${stressText}/${stressText}`,
      title: `很长很长的餐厅链接标题-${titleStress}`
    }
  });

  const firstDraft = await api<DraftResponse>(`/api/v2/spaces/${spaceId}/drafts`, {
    method: "POST",
    token: ownerAccount.session.token,
    body: {
      content: `这是一条会发布的 V2 视觉验收草稿，里面有比较长的句子，用来确认草稿箱横向卡片不会被文字撑坏。${stressText}`,
      mediaAssetIds: [draftMedia.mediaAsset.id]
    }
  });

  const memoryMedia = await api<MediaResponse>(`/api/v2/spaces/${spaceId}/media-assets`, {
    method: "POST",
    token: ownerAccount.session.token,
    body: {
      kind: "link",
      url: `https://example.com/another/${stressText}/${stressText}`,
      title: `另一个很长的卡片素材标题-${titleStress}`
    }
  });

  const sharedMemory = await api<MemoryResponse>(`/api/v2/spaces/${spaceId}/memories`, {
    method: "POST",
    token: ownerAccount.session.token,
    body: {
      visibility: "private",
      title: `海边旅行住宿偏好-${titleStress}`,
      content: `住宿不用太贵，但最好离海近一点；这张卡片会跟随共享记录进入双方可见状态。${stressText}`,
      tags: ["计划", "偏好", "主线"],
      sheetId: "plans",
      mediaAssetIds: [memoryMedia.mediaAsset.id]
    }
  });

  await api(`/api/v2/spaces/${spaceId}/records`, {
    method: "POST",
    token: ownerAccount.session.token,
    body: { draftId: firstDraft.draft.id, memoryCardIds: [sharedMemory.memory.id] }
  });

  for (let index = 1; index <= 4; index += 1) {
    await api<DraftResponse>(`/api/v2/spaces/${spaceId}/drafts`, {
      method: "POST",
      token: ownerAccount.session.token,
      body: {
        content: `第 ${index} 条还在背包里的私密草稿：保留一个稍后再决定是否共享的小想法，测试草稿箱横向滑动。${index === 1 ? stressText : ""}`,
        mediaAssetIds: []
      }
    });
  }

  const sheets = ["preferences", "plans", "anniversaries", "insideJokes"] as const;
  for (let index = 0; index < 6; index += 1) {
    await api<MemoryResponse>(`/api/v2/spaces/${spaceId}/memories`, {
      method: "POST",
      token: ownerAccount.session.token,
      body: {
        visibility: index % 2 === 0 ? "private" : "shared",
        title: `视觉验收记忆卡片 ${index + 1}${index === 0 ? `-${titleStress}` : ""}`,
        content: `这张卡片带有较长内容，用来检查记忆卡片库、关系 Sheet 和详情面板在手机宽度下是否稳定。${index === 1 ? stressText : ""}`,
        tags: ["视觉验收", index % 2 === 0 ? "私密" : "共享"],
        sheetId: sheets[index % sheets.length]
      }
    });
  }

  for (let index = 1; index <= 4; index += 1) {
    await api<SuggestionResponse>(`/api/v2/spaces/${spaceId}/suggestions`, {
      method: "POST",
      token: ownerAccount.session.token,
      body: {
        source: index % 2 === 0 ? "weekly" : "aiQuestion",
        title: `整理建议 ${index}：一条不催促的低打扰建议${index === 1 ? `-${titleStress}` : ""}`,
        content: `建议内容保持克制，但文本足够长，用来检查建议卡片在移动端不会挤压按钮或溢出屏幕。${index === 2 ? stressText : ""}`,
        tags: ["低打扰", "视觉验收"],
        sheetId: sheets[index % sheets.length]
      }
    });
  }

  const proposalKinds = ["main", "side", "dlc"] as const;
  for (let index = 0; index < 7; index += 1) {
    const proposal = await api<ProposalResponse>(`/api/v2/spaces/${spaceId}/proposals`, {
      method: "POST",
      token: index % 2 === 0 ? ownerAccount.session.token : partnerAccount.session.token,
      body: {
        kind: proposalKinds[index % proposalKinds.length],
        title: `视觉验收${index + 1}号${proposalKinds[index % proposalKinds.length].toUpperCase()}${index === 6 ? `-${titleStress}` : ""}`,
        note: `完成后可以安静回看，放弃后从当前列表退场。${index === 5 ? stressText : ""}`
      }
    });
    if (index < 3) {
      await api(`/api/v2/spaces/${spaceId}/proposals/${proposal.proposal.id}/status`, {
        method: "POST",
        token: partnerAccount.session.token,
        body: { status: "completed" }
      });
    }
  }

  return {
    spaceId,
    currentMemberId: ownerId,
    partnerMemberId: partnerId,
    activeMemberId: ownerId,
    inviteCode: invitation.invitation.code,
    sessionTokensByMemberId: {
      [ownerId]: ownerAccount.session.token,
      [partnerId]: partnerAccount.session.token
    },
    updatedAt: new Date().toISOString()
  };
}

async function captureScenario(session: unknown) {
  const browser = await chromium.launch({ headless: true });
  try {
    await captureViewport(browser, session, {
      name: "mobile",
      viewport: { width: 393, height: 852 },
      isMobile: true,
      hasTouch: true,
      output: join(screenshotDir, "v2-mobile-visual-audit.png")
    });
    await captureViewport(browser, session, {
      name: "tablet",
      viewport: { width: 820, height: 1180 },
      isMobile: true,
      hasTouch: true,
      output: join(screenshotDir, "v2-tablet-visual-audit.png")
    });
    await captureViewport(browser, session, {
      name: "desktop",
      viewport: { width: 1280, height: 900 },
      isMobile: false,
      hasTouch: false,
      output: join(screenshotDir, "v2-desktop-visual-audit.png")
    });
  } finally {
    await browser.close();
  }
}

async function captureViewport(
  browser: Awaited<ReturnType<typeof chromium.launch>>,
  session: unknown,
  options: {
    name: string;
    viewport: { width: number; height: number };
    isMobile: boolean;
    hasTouch: boolean;
    output: string;
  }
) {
  const page = await browser.newPage({
    viewport: options.viewport,
    isMobile: options.isMobile,
    hasTouch: options.hasTouch
  });
  try {
    await page.addInitScript(
      ({ key, value }) => {
        window.localStorage.setItem(key, JSON.stringify(value));
      },
      { key: sessionStorageKey, value: session }
    );
    await page.goto(baseUrl, { waitUntil: "networkidle" });
    await expandUsefulPanels(page);
    await assertNoPageOverflow(page, options.name);
    await assertScrollableSections(page, options.name);
    await assertNoTextContainerOverflow(page, options.name);
    await page.screenshot({ path: options.output, fullPage: true });
  } finally {
    await page.close();
  }
}

async function expandUsefulPanels(page: Page) {
  const suggestionButton = page.getByRole("button", { name: /整理建议箱|建议箱/ }).first();
  if ((await suggestionButton.count()) > 0 && (await suggestionButton.isVisible().catch(() => false))) {
    await suggestionButton.click().catch(() => undefined);
  }
  const summaryButton = page.getByRole("button", { name: /生成.*摘要|生成 V2 本周摘要/ }).first();
  if ((await summaryButton.count()) > 0 && (await summaryButton.isVisible().catch(() => false))) {
    await summaryButton.click().catch(() => undefined);
    await page.waitForTimeout(350);
  }
}

async function assertNoPageOverflow(page: Page, name: string) {
  const overflow = await page.evaluate(() => {
    const root = document.documentElement;
    return {
      scrollWidth: root.scrollWidth,
      clientWidth: root.clientWidth,
      bodyScrollWidth: document.body.scrollWidth
    };
  });
  const extra = Math.max(overflow.scrollWidth, overflow.bodyScrollWidth) - overflow.clientWidth;
  if (extra > 2) {
    throw new Error(`${name} 页面出现横向溢出：${JSON.stringify(overflow)}`);
  }
}

async function assertScrollableSections(page: Page, name: string) {
  const sections = await page.evaluate(() =>
    [".draft-list", ".proposal-strip", ".v2-proposal-strip", ".v2-media-list", ".suggestion-list", ".memory-grid"]
      .map((selector) => {
        const element = document.querySelector(selector);
        if (!element) return { selector, exists: false };
        const style = window.getComputedStyle(element);
        return {
          selector,
          exists: true,
          overflowX: style.overflowX,
          scrollWidth: element.scrollWidth,
          clientWidth: element.clientWidth
        };
      })
      .filter((item) => item.exists)
  );

  const scrollable = sections.filter((section) => section.scrollWidth > section.clientWidth + 2);
  console.log(`\n${name} 视觉验收滚动区域：`);
  sections.forEach((section) => {
    console.log(
      `- ${section.selector}: overflowX=${section.overflowX}, scrollWidth=${section.scrollWidth}, clientWidth=${section.clientWidth}`
    );
  });

  const unsafe = scrollable.filter((section) => !/auto|scroll/.test(section.overflowX));
  if (unsafe.length) {
    throw new Error(`${name} 存在不可滚动的内部横向溢出：${JSON.stringify(unsafe)}`);
  }
}

async function assertNoTextContainerOverflow(page: Page, name: string) {
  const overflowing = await page.evaluate(() => {
    const selectors = [
      ".draft-card",
      ".memory-card",
      ".suggestion-card",
      ".proposal-card",
      ".v2-proposal-card",
      ".v2-media-item",
      ".weekly-card",
      ".sheet-item"
    ];
    return selectors.flatMap((selector) =>
      Array.from(document.querySelectorAll<HTMLElement>(selector))
        .map((element, index) => {
          const extra = element.scrollWidth - element.clientWidth;
          return {
            selector,
            index,
            extra,
            scrollWidth: element.scrollWidth,
            clientWidth: element.clientWidth,
            text: element.textContent?.trim().slice(0, 80) ?? ""
          };
        })
        .filter((item) => item.extra > 2)
    );
  });
  if (overflowing.length) {
    throw new Error(`${name} 文本容器被长内容撑开：${JSON.stringify(overflowing.slice(0, 5))}`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
