import { defineConfig, devices } from "@playwright/test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const apiPort = "8788";
const webPort = "5181";
const baseURL = `https://127.0.0.1:${webPort}`;

export default defineConfig({
  testDir: "./tests",
  timeout: 30_000,
  expect: { timeout: 8_000 },
  use: { baseURL, ignoreHTTPSErrors: true, trace: "on-first-retry" },
  projects: [
    {
      name: "mobile-chromium",
      use: { ...devices["Pixel 5"], viewport: { width: 393, height: 852 } }
    }
  ],
  webServer: [
    {
      command: "npm exec -- tsx server/index.ts",
      url: `http://127.0.0.1:${apiPort}/api/health`,
      env: {
        API_PORT: apiPort,
        V2_STORE_FILE: "",
        V2_MEDIA_UPLOAD_DIR: mkdtempSync(join(tmpdir(), "weixin-e2e-media-")),
        AI_API_KEY: ""
      }
    },
    {
      command: `npm run prepare:https && npm exec -- vite --host 127.0.0.1 --port ${webPort} --strictPort`,
      url: baseURL,
      env: { API_PORT: apiPort },
      ignoreHTTPSErrors: true
    }
  ]
});
