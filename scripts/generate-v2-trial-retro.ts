import { readFile, stat } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { writeTrialDocument } from "./v2-trial-documents.js";

type EnvSnapshot = {
  storeFile: string;
  hasAiKey: boolean;
  mediaDir: string;
};

type PersistedStore = {
  version?: number;
  savedAt?: string;
  snapshot?: Record<string, unknown>;
};

const execFileAsync = promisify(execFile);
const snapshotKeys = [
  "accounts",
  "sessions",
  "spaces",
  "invitations",
  "drafts",
  "memories",
  "records",
  "suggestions",
  "organizationJobs",
  "summaryPreferences",
  "proposals",
  "mediaAssets",
  "sharedCardNotices",
  "reminders"
] as const;

async function main() {
  const [env, commit] = await Promise.all([readEnvSnapshot(), readGitCommit()]);
  const store = await readStoreSummary(env.storeFile);
  const content = buildRetro(env, store, commit);
  const outputPath = await writeTrialDocument("retro", content);
  console.log(`V2 试用复盘模板已生成：${outputPath}`);
  console.log("提示：复盘模板只写入配置状态和实体数量，不输出记录正文、草稿正文、媒体链接或 AI_API_KEY。");
}

async function readEnvSnapshot(): Promise<EnvSnapshot> {
  const values = await readEnvValues(".env");
  return {
    storeFile: values.get("V2_STORE_FILE")?.trim() || "data/v2-store.json",
    hasAiKey: Boolean(values.get("AI_API_KEY")?.trim()),
    mediaDir: values.get("V2_MEDIA_UPLOAD_DIR")?.trim() || "data/v2-media"
  };
}

async function readEnvValues(path: string): Promise<Map<string, string>> {
  if (!(await fileExists(path))) return new Map();
  const content = await readFile(path, "utf8");
  return new Map(
    content
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("#"))
      .map((line) => {
        const separatorIndex = line.indexOf("=");
        if (separatorIndex === -1) return [line, ""] as const;
        return [line.slice(0, separatorIndex).trim(), line.slice(separatorIndex + 1).trim()] as const;
      })
      .filter(([key]) => Boolean(key))
  );
}

async function readStoreSummary(storeFile: string) {
  if (!(await fileExists(storeFile))) {
    return {
      exists: false,
      sizeBytes: 0,
      modifiedAt: "",
      version: "",
      savedAt: "",
      counts: Object.fromEntries(snapshotKeys.map((key) => [key, 0])) as Record<(typeof snapshotKeys)[number], number>,
      parseIssue: ""
    };
  }

  const [fileStat, raw] = await Promise.all([stat(storeFile), readFile(storeFile, "utf8")]);
  try {
    const parsed = JSON.parse(raw) as PersistedStore;
    const snapshot = parsed.snapshot ?? {};
    return {
      exists: true,
      sizeBytes: fileStat.size,
      modifiedAt: fileStat.mtime.toISOString(),
      version: String(parsed.version ?? "未知"),
      savedAt: parsed.savedAt ?? "未知",
      counts: Object.fromEntries(
        snapshotKeys.map((key) => {
          const value = snapshot[key];
          return [key, Array.isArray(value) ? value.length : 0];
        })
      ) as Record<(typeof snapshotKeys)[number], number>,
      parseIssue: ""
    };
  } catch (error) {
    return {
      exists: true,
      sizeBytes: fileStat.size,
      modifiedAt: fileStat.mtime.toISOString(),
      version: "",
      savedAt: "",
      counts: Object.fromEntries(snapshotKeys.map((key) => [key, 0])) as Record<(typeof snapshotKeys)[number], number>,
      parseIssue: error instanceof Error ? error.message : "无法解析 V2 store"
    };
  }
}

async function fileExists(path: string) {
  try {
    return (await stat(path)).isFile();
  } catch {
    return false;
  }
}

async function readGitCommit() {
  try {
    const { stdout } = await execFileAsync("git", ["log", "-1", "--pretty=%h %s"]);
    return stdout.trim();
  } catch {
    return "未读取到 git 提交";
  }
}

function yesNo(value: boolean) {
  return value ? "是" : "否";
}

function formatBytes(bytes: number) {
  if (!bytes) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

function buildRetro(env: EnvSnapshot, store: Awaited<ReturnType<typeof readStoreSummary>>, commit: string) {
  const generatedAt = new Date().toISOString();
  return `# V2 Beta 真实试用复盘

## 复盘信息

- 生成时间：${generatedAt}
- 生成时最近提交：\`${commit}\`
- V2_STORE_FILE：${env.storeFile}
- V2_MEDIA_UPLOAD_DIR：${env.mediaDir}
- AI_API_KEY 是否已配置：${yesNo(env.hasAiKey)}

> 这份复盘用于一到两周真实伴侣试用结束后做产品判断。它只记录配置状态和实体数量，不输出私密草稿、记忆卡片、共享记录、整理建议、媒体链接或 API Key。

## Store 终态摘要

| 项目 | 当前状态 |
| --- | --- |
| Store 文件是否存在 | ${yesNo(store.exists)} |
| Store 文件大小 | ${formatBytes(store.sizeBytes)} |
| Store 文件修改时间 | ${store.modifiedAt || "未读取到"} |
| Store 版本 | ${store.version || "未读取到"} |
| Store savedAt | ${store.savedAt || "未读取到"} |
| 解析问题 | ${store.parseIssue || "无"} |

## 实体数量

| 实体 | 数量 |
| --- | ---: |
${snapshotKeys.map((key) => `| ${key} | ${store.counts[key]} |`).join("\n")}

## 试用结论

| 判断项 | 结论 |
| --- | --- |
| 是否完成 1-2 周连续试用 |  |
| 双方是否都自然使用过 |  |
| 是否愿意继续用 1-2 周 |  |
| 是否适合进入下一版 |  |
| 下一版优先方向 |  |

## 关键观察

| 维度 | 观察 |
| --- | --- |
| 低打扰感 |  |
| 双人存在感 |  |
| 隐私边界 |  |
| 记忆回看价值 |  |
| AI 整理体验 |  |
| 主线 / 支线 / DLC |  |
| 媒体与本地 Beta |  |
| PWA / 手机体验 |  |

## 保留 / 调整 / 暂缓

| 类别 | 内容 |
| --- | --- |
| 必须保留的 3 个能力 |  |
| 最需要修的 3 个问题 |  |
| 下一版可以暂缓的能力 |  |
| 需要新增 ADR 的产品边界 |  |

## 下一版路线判断

从真实反馈中选择一个主方向，不要同时扩张所有路线：

- 正式云同步与生产级账号。
- 移动端发布路线：PWA 继续深化、原生 App、或小程序。
- AI 整理深化：更好的建议质量、引用解释、真实 scheduler。
- 游戏外壳深化：角色化表达、音效、委托文案。
- 关系 Sheet 与搜索深化。

## 复盘后的动作

- [ ] 已导出最终 V2 store 备份。
- [ ] 已导出当前成员视角数据。
- [ ] 已记录双方恢复码是否仍可用。
- [ ] 已把阻断问题归类为下一轮工程切片。
- [ ] 已把非本版范围的想法放入 future backlog。
`;
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
