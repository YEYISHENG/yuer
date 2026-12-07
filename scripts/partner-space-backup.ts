import "dotenv/config";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { FileBackedPartnerSpaceStore } from "../server/filePartnerSpaceStore.js";

const [action, filename, confirmation, ...extra] = process.argv.slice(2);
const storeFile = process.env.V2_STORE_FILE?.trim();

try {
  if (!storeFile || !filename || extra.length ||
      !(action === "export" && !confirmation || action === "restore" && confirmation === "--replace")) {
    throw new Error("配置 V2_STORE_FILE。用法：npm run backup -- export <文件> 或 npm run backup -- restore <文件> --replace");
  }
  if (resolve(filename) === resolve(storeFile)) throw new Error("备份文件和服务数据文件必须使用不同路径。");
  if (action === "export" && !existsSync(storeFile)) throw new Error("未找到配置的空间数据文件。");
  const store = new FileBackedPartnerSpaceStore(storeFile);

  if (action === "export") {
    writeFileSync(filename, `${JSON.stringify(store.exportBackup(), null, 2)}\n`, { flag: "wx", mode: 0o600 });
    console.log("已导出伴侣空间备份。");
  } else {
    const backup = JSON.parse(readFileSync(filename, "utf8")) as Record<string, unknown>;
    const result = store.restoreBackup({ ...backup, confirmReplace: true });
    if (!result.ok) throw new Error(result.message);
    console.log("已校验并恢复伴侣空间备份。");
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : "备份操作失败。");
  process.exitCode = 1;
}
