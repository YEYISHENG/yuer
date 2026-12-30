import { test, expect } from "@playwright/test";
import { readFileSync, writeFileSync } from "node:fs";
import { joinTwoPersonSpace } from "./helpers/settings";
import { openPrototypeTab } from "./helpers/v3JourneyPrototype";

test("资源审计：双人首页、空闲同步与反复查看到访照片", async ({ page, browser }, info) => {
  test.skip(!process.env.YUER_AUDIT_FILE, "使用 npm run audit:resources 启动隔离的本地样本");
  test.setTimeout(240000);
  const partner = await joinTwoPersonSpace(page, browser, "用量样本");
  await partner.context().close();
  const session = await page.evaluate(() => JSON.parse(localStorage.getItem("shared-memory-space:v2-session")!));
  const root = "/api/v2/spaces/" + session.spaceId;
  async function post(path: string, data: object) {
    const response = await page.request.post(root + path, {
      headers: { Authorization: "Bearer " + session.token },
      data
    });
    expect(response.ok(), path).toBeTruthy();
    return response.json();
  }
  const area = (
    await post("/footprint-areas", {
      visibility: "shared",
      confirmShared: true,
      name: "用量样本店",
      category: "餐饮",
      city: "北京市",
      address: "北京市海淀区",
      center: { lat: 39.91, lng: 116.28 },
      source: "manual"
    })
  ).footprintArea;
  const dataBase64 = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 768;
    const ctx = canvas.getContext("2d")!,
      image = ctx.createImageData(canvas.width, canvas.height);
    let seed = 7;
    for (let i = 0; i < image.data.length; i++)
      image.data[i] = i % 4 === 3 ? 255 : (seed = Math.imul(seed, 1664525) + 1013904223) >>> 24;
    ctx.putImageData(image, 0, 0);
    return canvas.toDataURL("image/jpeg", 0.83).split(",")[1];
  });
  const photo = process.env.AUDIT_PREVIEW
    ? await page.evaluate(
        async ({ session, dataBase64 }) => {
          const path = "/src/services/partnerSpaceClient.ts";
          const { uploadSpacePhoto } = await import(path);
          const blob = await (await fetch("data:image/jpeg;base64," + dataBase64)).blob();
          return uploadSpacePhoto(
            session.spaceId,
            new File([blob], "样本.jpg", { type: blob.type }),
            session.token
          );
        },
        { session, dataBase64 }
      )
    : (
        await post("/media-assets/upload", {
          kind: "image",
          filename: "样本.jpg",
          mimeType: "image/jpeg",
          dataBase64
        })
      ).mediaAsset;
  await post("/footprint-visits", {
    id: crypto.randomUUID(),
    destination: { areaId: area.id },
    visitedOn: "2026-12-12",
    content: "到访样本",
    mediaAssetIds: [photo.id],
    confirmShared: true
  });
  const phases: { name: string; start: number }[] = [{ name: "首页", start: 0 }];
  async function phase(name: string) {
    phases.push({ name, start: await page.evaluate(() => performance.now()) });
  }
  await page.reload();
  await expect(page.getByLabel("空间视图")).toBeVisible();
  await page.waitForTimeout(2500);
  await phase("首页静置");
  if (!process.env.AUDIT_MEDIA_ONLY) await page.waitForTimeout(62000);
  await phase("进入足迹");
  await openPrototypeTab(page, "足迹");
  await page.getByRole("tab", { name: "到访记录" }).click();
  const visit = page.getByRole("button", { name: /用量样本店/ }).first();
  await expect(visit).toBeVisible();
  if (process.env.AUDIT_PREVIEW) {
    expect(photo.hasPreview).toBe(true);
    await expect
      .poll(() => visit.locator("img").evaluateAll((images) => (images[0] as HTMLImageElement)?.naturalWidth))
      .toBe(384);
  }
  await page.waitForTimeout(1500);
  await phase("足迹静置");
  if (!process.env.AUDIT_MEDIA_ONLY) await page.waitForTimeout(62000);
  await phase("回看三次");
  for (let n = 0; n < 3; n++) {
    await visit.click();
    await expect
      .poll(() =>
        page
          .locator(".visit-detail-gallery img")
          .evaluateAll((images) => (images[0] as HTMLImageElement)?.naturalWidth)
      )
      .toBe(1024);
    await page.getByRole("button", { name: "返回到访列表" }).click();
    await expect(visit).toBeVisible();
  }
  await page.waitForTimeout(800);
  const rows = await page.evaluate((phases) => {
    const totals: Record<string, { count: number; received: number; cancelled: number }> = {};
    for (const entry of performance.getEntriesByType("resource") as PerformanceResourceTiming[]) {
      const path = new URL(entry.name).pathname;
      if (!path.startsWith("/api/")) continue;
      const phase = phases.filter((p) => p.start <= entry.startTime).at(-1)!;
      const key =
        phase.name +
        " " +
        path.replace(/[a-f0-9-]{32,}/gi, ":id") +
        (new URL(entry.name).searchParams.get("preview") === "1" ? "?preview=1" : "");
      const row = (totals[key] ??= { count: 0, received: 0, cancelled: 0 });
      if (entry.responseStatus === 0 && !entry.encodedBodySize) {
        row.cancelled++;
        continue;
      }
      row.count++;
      row.received += entry.encodedBodySize;
    }
    return totals;
  }, phases);
  expect(Object.entries(rows).some(([path, row]) => path.endsWith("/file") && row.received > 0)).toBeTruthy();
  const { snapshot } = JSON.parse(readFileSync(process.env.YUER_AUDIT_FILE!, "utf8"));
  const groups = Object.fromEntries(
    Object.entries(snapshot).map(([k, v]) => [
      k,
      { count: (v as unknown[]).length, bytes: Buffer.byteLength(JSON.stringify(v)) }
    ])
  );
  const report = {
    photoBytes: Buffer.from(dataBase64, "base64").length,
    snapshotBytes: Buffer.byteLength(JSON.stringify(snapshot)),
    groups,
    rows
  };
  console.log(JSON.stringify(report));
  writeFileSync(info.outputPath("用量.json"), JSON.stringify(report, null, 2));
});
