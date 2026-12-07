import { statSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import { dirname, join } from "node:path";
import process from "node:process";
import { promisify } from "node:util";
import { trialDocumentPaths } from "./v2-trial-documents.js";

type CheckStatus = "pass" | "warn" | "fail";

type CheckResult = {
  label: string;
  status: CheckStatus;
  detail: string;
};

const root = process.cwd();
const isTrialMode = process.argv.includes("--trial") || process.argv.includes("--strict");
const execFileAsync = promisify(execFile);

const generatedDocs = [
  {
    label: "V2 真实试用交付包新鲜度",
    path: trialDocumentPaths.packet,
    relevantInputs: [
      "package.json",
      "scripts/generate-v2-trial-packet.ts",
      "scripts/v2-trial-documents.ts",
      "scripts/rehearse-v2-trial.ts",
      "docs/prd-v2.md",
      "docs/v2-beta-acceptance-checklist.md",
      "docs/v2-beta-trial-guide.md",
      "docs/v2-beta-validation-report.md",
      "docs/v2-mobile-visual-audit.md",
      "docs/v2-ai-evaluation-report.md",
      "docs/pwa-notes.md"
    ]
  },
  {
    label: "V2 试用期检查记录新鲜度",
    path: trialDocumentPaths.checkin,
    relevantInputs: ["scripts/generate-v2-trial-checkin.ts", "scripts/v2-trial-documents.ts"]
  },
  {
    label: "V2 真实试用复盘新鲜度",
    path: trialDocumentPaths.retro,
    relevantInputs: ["scripts/generate-v2-trial-retro.ts", "scripts/v2-trial-documents.ts"]
  }
] as const;

const generatedDocPaths = Object.values(trialDocumentPaths);

async function main() {
  const packageJson = await readJson<{ scripts?: Record<string, string> }>("package.json");
  const envValues = await readEnvValues(".env");
  const exampleEnvValues = await readEnvValues(".env.example");
  const results: CheckResult[] = [];

  results.push(...checkRequiredDocs());
  results.push(...checkPwaAssets());
  results.push(...checkPackageScripts(packageJson.scripts ?? {}));
  results.push(...checkEnvFiles(envValues, exampleEnvValues));
  results.push(await checkWorktreeState());
  results.push(...(await checkGeneratedDocsFreshness()));
  results.push(await checkGeneratedDocsSecretSafety(envValues));

  printResults(results);

  const failed = results.filter((result) => result.status === "fail");
  const warned = results.filter((result) => result.status === "warn");
  if (failed.length) {
    console.log(`\n${preflightTitle()}未通过：${failed.length} 项失败，${warned.length} 项提醒。`);
    process.exitCode = 1;
    return;
  }

  console.log(`\n${preflightTitle()}通过：${results.length - warned.length} 项通过，${warned.length} 项提醒。`);
  if (warned.length) {
    console.log(
      isTrialMode
        ? "提醒项不阻止连续试用，但建议在邀请真实伴侣前确认并记录边界。"
        : "提醒项不阻止本地 Demo，但真实伴侣连续试用前建议处理。"
    );
  }
}

function checkRequiredDocs(): CheckResult[] {
  const docs = [
    ["第二版 PRD", "docs/prd-v2.md"],
    ["V2 实施计划", "docs/v2-implementation-plan.md"],
    ["V2 Beta 验收清单", "docs/v2-beta-acceptance-checklist.md"],
    ["V2 真实伴侣试用指南", "docs/v2-beta-trial-guide.md"],
    ["V2 验收复跑报告", "docs/v2-beta-validation-report.md"],
    ["V2 AI 评估报告", "docs/v2-ai-evaluation-report.md"],
    ["V2 移动端视觉验收报告", "docs/v2-mobile-visual-audit.md"],
    ["PWA 说明", "docs/pwa-notes.md"]
  ] as const;

  return docs.map(([label, path]) => requiredFile(label, path));
}

function checkPwaAssets(): CheckResult[] {
  return [
    requiredFile("PWA manifest", "public/manifest.webmanifest"),
    requiredFile("PWA 基础图标", "public/app-icon.svg"),
    requiredFile("Service worker", "public/sw.js"),
    requiredFile("移动端视觉截图", "docs/screenshots/v2-mobile-visual-audit.png"),
    requiredFile("平板视觉截图", "docs/screenshots/v2-tablet-visual-audit.png"),
    requiredFile("桌面视觉截图", "docs/screenshots/v2-desktop-visual-audit.png")
  ];
}

function checkPackageScripts(scripts: Record<string, string>): CheckResult[] {
  const requiredScripts = [
    ["开发环境一键启动", "dev:all"],
    ["V2 Beta 交付预检", "check:v2-beta"],
    ["V2 真实试用严格预检", "check:v2-trial"],
    ["V2 真实试用环境准备", "prepare:v2-trial"],
    ["V2 真实试用彩排", "rehearse:v2-trial"],
    ["V2 真实试用文档刷新", "refresh:v2-trial-docs"],
    ["V2 真实试用交付包生成", "generate:v2-trial-packet"],
    ["V2 试用期检查记录生成", "generate:v2-trial-checkin"],
    ["V2 真实试用复盘生成", "generate:v2-trial-retro"],
    ["完整自动化验收", "test:all"],
    ["真实 AI 样例评估", "eval:ai"],
    ["V2 视觉验收截图", "capture:v2-visual"]
  ] as const;

  return requiredScripts.map(([label, scriptName]) =>
    scripts[scriptName]
      ? pass(label, `已配置 npm run ${scriptName}`)
      : fail(label, `package.json 缺少 scripts.${scriptName}`)
  );
}

function checkEnvFiles(envValues: Map<string, string>, exampleEnvValues: Map<string, string>): CheckResult[] {
  const results: CheckResult[] = [];
  const hasEnv = fileExists(".env");
  const hasExample = fileExists(".env.example");

  results.push(hasExample ? pass(".env.example", "示例配置文件存在。") : fail(".env.example", "缺少 .env.example。"));
  results.push(hasEnv ? pass(".env", "本地配置文件存在；预检只检查 key，不读取或输出密钥值。") : fail(".env", "缺少 .env。"));

  results.push(checkKey(envValues, exampleEnvValues, "API_PORT", "API 端口"));
  results.push(checkKey(envValues, exampleEnvValues, "AI_BASE_URL", "AI 服务地址"));
  results.push(checkKey(envValues, exampleEnvValues, "AI_MODEL", "AI 模型名"));

  if (hasNonEmptyValue(envValues, "AI_API_KEY")) {
    results.push(pass("AI_API_KEY", "已配置 key；预检不会输出具体值。"));
  } else if (envValues.has("AI_API_KEY")) {
    results.push(warn("AI_API_KEY", "本地 .env 里 AI_API_KEY 为空；真实 AI 会不可用，V2 会使用本地规则回退。"));
  } else if (exampleEnvValues.has("AI_API_KEY")) {
    results.push(warn("AI_API_KEY", "本地 .env 未填写 AI_API_KEY；真实 AI 会不可用，V2 会使用本地规则回退。"));
  } else {
    results.push(fail("AI_API_KEY", ".env.example 缺少 AI_API_KEY。"));
  }

  if (hasNonEmptyValue(envValues, "V2_STORE_FILE")) {
    results.push(pass("V2_STORE_FILE", "已配置 V2 文件持久化，适合连续试用前保存本地 Beta 数据。"));
    const storePath = envValues.get("V2_STORE_FILE");
    if (storePath) results.push(checkParentDirectory("V2_STORE_FILE 目录", storePath));
  } else if (envValues.has("V2_STORE_FILE")) {
    results.push(
      trialFailOrWarn("V2_STORE_FILE", "本地 .env 里 V2_STORE_FILE 为空；API 会退回内存 store。")
    );
  } else {
    results.push(trialFailOrWarn("V2_STORE_FILE", "未配置 V2 文件持久化；API 重启后可能丢失 V2 store。"));
  }

  if (hasNonEmptyValue(envValues, "V2_MEDIA_UPLOAD_DIR")) {
    results.push(pass("V2_MEDIA_UPLOAD_DIR", "已显式配置 V2 本地媒体目录。"));
    const mediaPath = envValues.get("V2_MEDIA_UPLOAD_DIR");
    if (mediaPath) results.push(checkDirectoryOrParent("V2_MEDIA_UPLOAD_DIR", mediaPath));
  } else if (envValues.has("V2_MEDIA_UPLOAD_DIR")) {
    results.push(
      trialFailOrWarn("V2_MEDIA_UPLOAD_DIR", "本地 .env 里 V2_MEDIA_UPLOAD_DIR 为空，将使用默认 data/v2-media。")
    );
    results.push(checkDirectoryOrParent("默认媒体目录", "data/v2-media"));
  } else {
    results.push(
      trialFailOrWarn("V2_MEDIA_UPLOAD_DIR", "未显式配置，将使用默认 data/v2-media；真实试用前建议写入 .env。")
    );
    results.push(checkDirectoryOrParent("默认媒体目录", "data/v2-media"));
  }

  return results;
}

async function checkGeneratedDocsFreshness(): Promise<CheckResult[]> {
  if (!(await hasGitRepository())) {
    return generatedDocs.map((doc) => warn(doc.label, "当前目录无法读取 git 仓库信息，跳过生成文档新鲜度检查。"));
  }

  return Promise.all(generatedDocs.map((doc) => checkGeneratedDocFreshness(doc)));
}

async function checkWorktreeState(): Promise<CheckResult> {
  if (!(await hasGitRepository())) {
    return warn("工作区状态", "当前目录无法读取 git 仓库信息，跳过未提交改动检查。");
  }

  const changedPaths = await listChangedWorktreePaths();
  if (!changedPaths.length) return pass("工作区状态", "没有未提交修改。");

  const detail = `存在未提交修改：${changedPaths.join("、")}。真实伴侣连续试用前请先提交或处理这些改动。`;
  return isTrialMode ? fail("工作区状态", detail) : warn("工作区状态", detail);
}

async function checkGeneratedDocFreshness(doc: (typeof generatedDocs)[number]): Promise<CheckResult> {
  const requiredForTrial = isTrialMode && doc.path !== trialDocumentPaths.retro;
  const report = requiredForTrial ? fail : warn;
  if (!fileExists(doc.path)) return report(doc.label, `缺少 ${doc.path}。按试用指南生成。`);

  const content = await readFile(join(root, doc.path), "utf8");
  const commit = parseGeneratedCommit(content);
  if (!commit || !(await isKnownCommit(commit))) {
    return report(doc.label, `${doc.path} 的生成提交不在当前 Git 历史。请重新生成。`);
  }

  const { stdout } = await execFileAsync(
    "git", ["diff", "--name-only", commit, "--", ...doc.relevantInputs], { cwd: root }
  );
  const changed = stdout.trim().split(/\r?\n/).filter(Boolean);
  if (changed.length) {
    return report(doc.label, `${doc.path} 生成后有关键输入变更：${changed.join("、")}。请重新生成。`);
  }

  return pass(doc.label, `${doc.path} 与当前关键输入一致。`);
}

async function checkGeneratedDocsSecretSafety(envValues: Map<string, string>): Promise<CheckResult> {
  const apiKey = envValues.get("AI_API_KEY")?.trim();
  if (!apiKey) return pass("生成文档密钥检查", "本地 .env 未配置可检查的 AI_API_KEY，跳过具体值扫描。");

  const leakedDocs: string[] = [];
  for (const path of generatedDocPaths) {
    if (!fileExists(path)) continue;
    const content = await readFile(join(root, path), "utf8");
    if (content.includes(apiKey)) leakedDocs.push(path);
  }

  return leakedDocs.length
    ? fail("生成文档密钥检查", `生成文档中出现本地 AI_API_KEY 具体值：${leakedDocs.join("、")}。`)
    : pass("生成文档密钥检查", "试用交付文档未包含本地 AI_API_KEY 具体值。");
}

function parseGeneratedCommit(content: string): string | null {
  const match = content.match(/生成时最近提交：`([0-9a-f]{7,40})(?:\s|`)/);
  return match?.[1] ?? null;
}

async function hasGitRepository(): Promise<boolean> {
  try {
    await execFileAsync("git", ["rev-parse", "--is-inside-work-tree"], { cwd: root });
    return true;
  } catch {
    return false;
  }
}

async function isKnownCommit(commit: string): Promise<boolean> {
  try {
    await execFileAsync("git", ["cat-file", "-e", `${commit}^{commit}`], { cwd: root });
    return true;
  } catch {
    return false;
  }
}

async function listChangedWorktreePaths(): Promise<string[]> {
  const { stdout } = await execFileAsync("git", ["status", "--short"], { cwd: root });
  return stdout
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => line.slice(3).trim())
    .map((path) => path.split(" -> ").at(-1)?.trim() ?? path)
    .filter(Boolean);
}

function checkKey(
  envValues: Map<string, string>,
  exampleEnvValues: Map<string, string>,
  key: string,
  label: string
): CheckResult {
  if (hasNonEmptyValue(envValues, key)) return pass(label, `.env 已配置 ${key}。`);
  if (envValues.has(key)) return warn(label, `.env 里 ${key} 为空。`);
  if (exampleEnvValues.has(key)) return warn(label, `.env 未配置 ${key}，但 .env.example 已给出示例。`);
  return fail(label, `.env 和 .env.example 都缺少 ${key}。`);
}

function checkParentDirectory(label: string, path: string): CheckResult {
  const parent = dirname(path);
  return directoryExists(parent)
    ? pass(label, `${parent} 已存在。`)
    : warn(label, `${parent} 尚不存在；启动 API 或首次写入前请确认可创建。`);
}

function checkDirectoryOrParent(label: string, path: string): CheckResult {
  if (directoryExists(path)) return pass(label, `${path} 已存在。`);
  const parent = dirname(path);
  return directoryExists(parent)
    ? warn(label, `${path} 尚不存在；首次上传媒体时应能在 ${parent} 下创建。`)
    : warn(label, `${path} 及父目录 ${parent} 尚不存在；真实试用前请确认本地可写。`);
}

function requiredFile(label: string, path: string): CheckResult {
  return fileExists(path) ? pass(label, `${path} 存在。`) : fail(label, `缺少 ${path}。`);
}

async function readJson<T>(path: string): Promise<T> {
  return JSON.parse(await readFile(join(root, path), "utf8")) as T;
}

async function readEnvValues(path: string): Promise<Map<string, string>> {
  if (!fileExists(path)) return new Map();
  const content = await readFile(join(root, path), "utf8");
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

function hasNonEmptyValue(values: Map<string, string>, key: string): boolean {
  return Boolean(values.get(key)?.trim());
}

function fileExists(path: string) {
  try {
    return statSync(join(root, path)).isFile();
  } catch {
    return false;
  }
}

function directoryExists(path: string) {
  try {
    return statSync(join(root, path)).isDirectory();
  } catch {
    return false;
  }
}

function pass(label: string, detail: string): CheckResult {
  return { label, status: "pass", detail };
}

function warn(label: string, detail: string): CheckResult {
  return { label, status: "warn", detail };
}

function fail(label: string, detail: string): CheckResult {
  return { label, status: "fail", detail };
}

function trialFailOrWarn(label: string, detail: string): CheckResult {
  return isTrialMode ? fail(label, `${detail} 真实伴侣连续试用前必须显式配置。`) : warn(label, detail);
}

function preflightTitle() {
  return isTrialMode ? "V2 真实试用严格预检" : "V2 Beta 交付预检";
}

function printResults(results: CheckResult[]) {
  console.log(`${preflightTitle()}\n`);
  results.forEach((result) => {
    const icon = result.status === "pass" ? "PASS" : result.status === "warn" ? "WARN" : "FAIL";
    console.log(`[${icon}] ${result.label}: ${result.detail}`);
  });
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
