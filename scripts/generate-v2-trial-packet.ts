import { stat, readFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import { networkInterfaces } from "node:os";
import { promisify } from "node:util";
import { trialDocumentPaths, writeTrialDocument } from "./v2-trial-documents.js";

type EnvSnapshot = {
  hasEnv: boolean;
  apiPort: string;
  hasAiBaseUrl: boolean;
  aiModel: string;
  hasAiKey: boolean;
  storeFile: string;
  mediaDir: string;
  mediaMaxBytes: string;
};

const execFileAsync = promisify(execFile);

async function main() {
  const [env, commit] = await Promise.all([readEnvSnapshot(), readGitCommit()]);
  const docs = await readRequiredDocs();
  const content = buildPacket(env, docs, commit);
  const outputPath = await writeTrialDocument("packet", content);
  console.log(`V2 真实试用交付包已生成：${outputPath}`);
  console.log("提示：交付包不会输出 AI_API_KEY 或任何 .env 密钥值。");
}

async function readEnvSnapshot(): Promise<EnvSnapshot> {
  const values = await readEnvValues(".env");
  return {
    hasEnv: await fileExists(".env"),
    apiPort: safeValue(values.get("API_PORT"), "未配置"),
    hasAiBaseUrl: Boolean(values.get("AI_BASE_URL")?.trim()),
    aiModel: safeValue(values.get("AI_MODEL"), "未配置"),
    hasAiKey: Boolean(values.get("AI_API_KEY")?.trim()),
    storeFile: safeValue(values.get("V2_STORE_FILE"), "未配置"),
    mediaDir: safeValue(values.get("V2_MEDIA_UPLOAD_DIR"), "未配置"),
    mediaMaxBytes: safeValue(values.get("V2_MEDIA_UPLOAD_MAX_BYTES"), "未配置")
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

async function readRequiredDocs() {
  const paths = [
    "docs/prd-v2.md",
    "docs/v2-beta-acceptance-checklist.md",
    "docs/v2-beta-trial-guide.md",
    "docs/v2-beta-validation-report.md",
    "docs/v2-mobile-visual-audit.md",
    "docs/v2-ai-evaluation-report.md",
    "docs/pwa-notes.md"
  ];
  return Promise.all(paths.map(async (path) => ({ path, exists: await fileExists(path) })));
}

async function readGitCommit() {
  try {
    const { stdout } = await execFileAsync("git", ["log", "-1", "--pretty=%h %s"]);
    return stdout.trim();
  } catch {
    return "未读取到 git 提交";
  }
}

async function fileExists(path: string) {
  try {
    return (await stat(path)).isFile();
  } catch {
    return false;
  }
}

function safeValue(value: string | undefined, fallback: string) {
  return value?.trim() || fallback;
}

function yesNo(value: boolean) {
  return value ? "是" : "否";
}

function buildPacket(env: EnvSnapshot, docs: Array<{ path: string; exists: boolean }>, commit: string) {
  const generatedDate = new Date().toISOString().slice(0, 10);
  const appUrl = `https://127.0.0.1:5173`;
  const apiUrl = `http://127.0.0.1:${env.apiPort === "未配置" ? "8787" : env.apiPort}`;
  const networkUrls = readNetworkAppUrls();

  return `# V2 Beta 真实试用交付包

## 交付包信息

- 生成日期：${generatedDate}
- 生成时最近提交：\`${commit}\`
- 适用阶段：V2 Beta 真实伴侣连续试用前
- 入口地址：${appUrl}
- API 地址：${apiUrl}
- 手机候选访问地址：${networkUrls.length ? networkUrls.join("、") : "未检测到局域网 IPv4 地址"}
- 说明：这份交付包只整理本地试用材料和预检状态，不代表正式云同步、正式账号体系或公开发布版本已经完成。

## 本地配置快照

| 项目 | 当前状态 |
| --- | --- |
| .env 是否存在 | ${yesNo(env.hasEnv)} |
| API_PORT | ${env.apiPort} |
| AI_BASE_URL | ${env.hasAiBaseUrl ? "已配置" : "未配置"} |
| AI_MODEL | ${env.aiModel} |
| AI_API_KEY 是否已配置 | ${yesNo(env.hasAiKey)} |
| V2_STORE_FILE | ${env.storeFile} |
| V2_MEDIA_UPLOAD_DIR | ${env.mediaDir} |
| V2_MEDIA_UPLOAD_MAX_BYTES | ${env.mediaMaxBytes} |

> 交付包不会输出 AI_API_KEY 的具体值。真实试用前只需要确认它是否已配置。

## 试用前命令

按顺序运行：

\`\`\`bash
npm run prepare:v2-trial
npm run refresh:v2-trial-docs
npm run check:v2-trial
npm run check:v2-beta
npm run rehearse:v2-trial
npm run test:all
npm run capture:v2-visual
\`\`\`

真实模型可用时，再运行：

\`\`\`bash
npm run eval:ai
\`\`\`

启动试用环境：

\`\`\`bash
npm run dev:all
\`\`\`

然后打开：

\`\`\`text
${appUrl}
\`\`\`

如果要用手机真机试用，请保持手机和开发机在同一网络下，优先尝试：

${networkUrls.length ? networkUrls.map((url) => `- ${url}`).join("\n") : "- 当前未检测到可写入交付包的局域网 IPv4 地址；可以在启动日志里查看 Vite 输出的 Network 地址。"}

如果手机打不开页面，先确认：

- npm run dev:all 仍在运行。
- 手机和开发机连接到同一个 Wi-Fi、局域网或可互通的 VPN。
- 防火墙没有拦截开发机的 5173 端口。
- 不要在手机上打开 127.0.0.1，它只代表手机自己。

## 文档齐备状态

${docs.map((doc) => `- [${doc.exists ? "x" : " "}] \`${doc.path}\``).join("\n")}

## 试用前记录

正式邀请 TA 前，建议手动记录：

| 项目 | 记录 |
| --- | --- |
| 试用开始日期 |  |
| 试用结束日期 |  |
| 我方恢复码是否已保存 |  |
| TA 恢复码是否已保存 |  |
| 是否已导出 V2 store 备份 |  |
| 是否已导出当前成员视角数据 |  |
| 是否已确认 PWA 可添加到桌面 |  |
| 手机访问地址 | ${networkUrls[0] ?? ""} |
| 手机是否能打开首页 |  |
| 添加到桌面入口是否出现 |  |
| 桌面图标启动是否正常 |  |
| 从桌面启动后是否仍能读取 V2 会话 |  |
| 是否配置真实 AI | ${yesNo(env.hasAiKey)} |
| 试用设备 / 浏览器 |  |
| 已知风险说明是否已告知 TA |  |

## 手机与 PWA 手工确认

| 检查项 | 记录 |
| --- | --- |
| 手机系统 / 浏览器 |  |
| 使用的访问地址 | ${networkUrls[0] ?? ""} |
| 首页是否打开 |  |
| manifest / 图标是否正常显示 |  |
| 是否出现“添加到主屏幕 / 安装 App / 添加到桌面”入口 |  |
| 从桌面图标启动后是否进入 V2 Beta 页面 |  |
| 刷新或重开后是否保留当前 V2 会话 |  |
| API 不可用时是否能看懂错误状态 |  |
| 备注 |  |

> PWA 只是当前移动端 Web 原型的体验载体，不代表最终发布路线已经绑定 PWA。真机添加到桌面需要手工确认，自动化测试只能证明 manifest、图标和 service worker 基础资源存在。

## 建议试用路径

1. 先运行 npm run rehearse:v2-trial，用临时 store 彩排核心 API 链路。
2. 双方各自创建本地账号会话，并保存各自恢复码。
3. 我创建两人伴侣空间，生成邀请码。
4. TA 用邀请码加入空间，确认空间最多只有两名成员。
5. 双方各写一条私密草稿，确认对方看不到。
6. 发布一条共享记录，确认双方都能在记录流看到。
7. 创建私密卡片和共享卡片，确认私密 / 共享边界清楚。
8. 试一次整理建议或 AI 候选记忆，编辑后再保存。
9. 创建主线 / 支线 / DLC，分别接下和划掉一个提案。
10. 进入关系 Sheet，看偏好、计划、纪念日、我们的梗是否能沉淀内容。
11. 添加图片、视频、语音或链接素材，确认媒体跟随父内容可见性。
12. 创建一条安静提醒，确认只在当前成员视角显示，可关联当前可见记忆卡片，收起后不进入待办。
13. 手动生成本周摘要，确认它是回看卡片，不是通知中心。
14. 导出 V2 store 备份和当前成员视角数据。
15. 试用期间每天或每次重要记录后运行 npm run generate:v2-trial-checkin，记录 V2 store 文件状态、实体数量、备份情况和异常观察。
16. 试用结束后运行 npm run generate:v2-trial-retro，把真实反馈收束为下一版路线判断。

## 试用时重点观察

- 是否真的降低了分享压力，而不是变成打卡任务。
- “我 / TA”双人存在感是否成立。
- 私密草稿、私密卡片和个人建议箱的边界是否容易理解。
- 共享卡片删除需要双方同意的流程是否自然。
- AI 是否只像记忆整理助手，而不是关系裁判。
- 主线 / 支线 / DLC 是否轻松，而不是待办系统。
- 本周摘要是否帮助回看具体内容，而不是制造提醒压力。
- 本地 Beta 的恢复码、备份、换设备限制是否可以接受。

## 明确不承诺

- 不承诺正式云同步。
- 不承诺生产级登录、短信验证、第三方登录或找回密码。
- 不自动读取微信、短信、相册或第三方 App 内容。
- 不长期自动扫描私密内容。
- 不做系统推送、红点通知中心或即时聊天。
- 不做 AI 关系裁判、关系评分、谁对谁错分析或自动回复。
- 不接入支付宝、微信支付或银行账户。
- 不扩展到家人、朋友、多人群组空间。
- 不承诺正式原生 App 或微信小程序发布。

## 反馈模板

\`\`\`text
试用时间：
试用设备 / 浏览器：
是否配置真实 AI：

最有用的 1-3 个功能：

最困惑的地方：

有没有产生隐私不安？具体发生在哪一步：

有没有出现打扰感、催促感或任务感：

哪些内容真的帮你们回看了重要小事：

哪些功能看起来有用，但这次没有自然用起来：

主线 / 支线 / DLC 的表达是否轻松：

AI 整理是否有帮助，是否越界：

是否愿意继续用 1-2 周：

如果只能保留 3 个功能，希望保留：
\`\`\`

试用结束后，再运行：

\`\`\`bash
npm run generate:v2-trial-retro
\`\`\`

然后把双方反馈、阶段性检查记录和最终数据状态整理到 \`${trialDocumentPaths.retro}\`。这份复盘只记录配置状态、实体数量和人工结论，不写入私密正文或密钥。
`;
}

function readNetworkAppUrls() {
  const urls = new Set<string>();
  Object.values(networkInterfaces()).forEach((interfaces) => {
    interfaces?.forEach((item) => {
      if (item.family === "IPv4" && !item.internal) {
        urls.add(`https://${item.address}:5173`);
      }
    });
  });
  return [...urls].sort();
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
