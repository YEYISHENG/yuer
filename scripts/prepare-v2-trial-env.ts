import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import process from "node:process";

const envPath = ".env";
const requiredDefaults = [
  ["V2_STORE_FILE", "data/v2-store.json"],
  ["V2_MEDIA_UPLOAD_DIR", "data/v2-media"],
  ["V2_MEDIA_UPLOAD_MAX_BYTES", "2097152"]
] as const;

async function main() {
  const original = existsSync(envPath) ? await readFile(envPath, "utf8") : "";
  const lines = original.split(/\r?\n/);
  const existingKeys = new Set(
    lines
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("#"))
      .map((line) => line.split("=", 1)[0]?.trim())
      .filter((key): key is string => Boolean(key))
  );

  const additions = requiredDefaults.filter(([key]) => !existingKeys.has(key));
  const nextContent = buildEnvContent(original, additions);
  if (nextContent !== original) {
    await writeFile(envPath, nextContent, "utf8");
  }

  await mkdir("data/v2-media", { recursive: true });

  console.log("V2 真实试用环境准备完成");
  console.log(`- ${envPath}: ${additions.length ? `已补充 ${additions.map(([key]) => key).join("、")}` : "无需修改"}`);
  console.log("- data/v2-media: 已确认存在");
  console.log("提示：脚本不会读取、输出或修改 AI_API_KEY。下一步可运行 npm run check:v2-trial。");
}

function buildEnvContent(original: string, additions: ReadonlyArray<readonly [string, string]>) {
  if (!additions.length) return original;
  const trimmedEnd = original.replace(/\s+$/u, "");
  const prefix = trimmedEnd ? `${trimmedEnd}\n\n` : "";
  const additionBlock = [
    "# V2 local beta trial persistence. Safe to keep local; do not commit .env.",
    ...additions.map(([key, value]) => `${key}=${value}`)
  ].join("\n");
  return `${prefix}${additionBlock}\n`;
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
