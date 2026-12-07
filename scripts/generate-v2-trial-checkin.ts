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
  const content = buildCheckin(env, store, commit);
  const outputPath = await writeTrialDocument("checkin", content);
  console.log(`V2 试用期检查记录已生成：${outputPath}`);
  console.log("提示：检查记录只写入 V2 store 元信息和实体数量，不输出记录正文、草稿正文或 AI_API_KEY。");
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

function buildCheckin(
  env: EnvSnapshot,
  store: Awaited<ReturnType<typeof readStoreSummary>>,
  commit: string
) {
  const generatedAt = new Date().toISOString();
  return `# V2 Beta 试用期检查记录

## 记录信息

- 生成时间：${generatedAt}
- 生成时最近提交：\`${commit}\`
- V2_STORE_FILE：${env.storeFile}
- V2_MEDIA_UPLOAD_DIR：${env.mediaDir}
- AI_API_KEY 是否已配置：${yesNo(env.hasAiKey)}

> 这份记录用于真实伴侣连续试用期间的阶段性检查。它只记录 V2 store 文件元信息和实体数量，不输出私密草稿、记忆卡片、共享记录、整理建议、媒体链接或 API Key。

## V2 Store 快照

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

## 每日 / 阶段性检查

| 检查项 | 记录 |
| --- | --- |
| 检查日期 |  |
| 第几天 / 第几次检查 |  |
| 双方是否仍能进入同一空间 |  |
| 我方恢复码是否仍可用 |  |
| TA 恢复码是否仍可用 |  |
| 是否已导出今日 V2 store 备份 |  |
| 是否已导出当前成员视角数据 |  |
| 重启 API 后数据是否仍在 |  |
| 手机桌面图标启动是否仍正常 |  |
| AI 整理是否可用或是否有本地规则回退 |  |
| 是否出现数据丢失、重复、错位或权限异常 |  |
| 是否出现打扰感、催促感或任务感 |  |
| 今日最值得保留的观察 |  |

## 备份提醒

- 连续试用期间，建议每天或每次重要记录后导出一次 V2 store 备份。
- 导入 V2 备份会替换当前本地 API 的 V2 store，不会自动合并。
- 清空浏览器本地数据会移除本设备 V2 会话索引，但不会删除本地 API 的 V2 store 文件。
- 这仍然不是正式云同步；换设备、换浏览器和离线场景需要恢复码或备份辅助。
`;
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
