import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const devHttpsKeyPath = resolve(".dev-certs/weixin-ext-dev.key");
const devHttpsCertPath = resolve(".dev-certs/weixin-ext-dev.crt");
const devHttps =
  existsSync(devHttpsKeyPath) && existsSync(devHttpsCertPath)
    ? {
        key: readFileSync(devHttpsKeyPath),
        cert: readFileSync(devHttpsCertPath)
      }
    : undefined;

export default defineConfig(({ mode }) => {
  const apiPort = process.env.API_PORT ?? loadEnv(mode, process.cwd(), "").API_PORT ?? "8787";
  return {
    plugins: [react()],
    server: {
      https: devHttps,
      allowedHosts: ["localhost", "weixin-ext-dev.local", ".loca.lt", ".ts.net"],
      port: 5173,
      proxy: {
        "/api": {
          target: `http://127.0.0.1:${apiPort}`,
          changeOrigin: true
        }
      }
    }
  };
});
