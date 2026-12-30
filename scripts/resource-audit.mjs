import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
const dir = mkdtempSync(join(tmpdir(), "yuer-audit-"));
try {
  const run = spawnSync("playwright", ["test", "tests/resource-audit.spec.ts", "--workers=1"], {
    stdio: "inherit",
    env: {
      ...process.env,
      TEST_EMAIL_AUTH: "0",
      YUER_AUDIT_FILE: join(dir, "snapshot.json"),
      YUER_AUDIT_MEDIA: join(dir, "media")
    }
  });
  process.exitCode = run.status ?? 1;
} finally {
  rmSync(dir, { recursive: true, force: true });
}
