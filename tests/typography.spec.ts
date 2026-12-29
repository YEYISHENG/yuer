import postcss from "postcss";
import { expect, test } from "@playwright/test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { openPrototypeTab } from "./helpers/v3JourneyPrototype";

const LOADED_SANS_WEIGHTS = ["400", "500", "700"];

function cssFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return cssFiles(path);
    return entry.name.endsWith(".css") ? [path] : [];
  });
}

test("样式只通过字重变量引用已加载的字重", () => {
  const offenders = cssFiles("src").flatMap(file =>
    readFileSync(file, "utf8").split("\n").flatMap((text, index) =>
      /(^|[\s;{])font-weight:\s*\d|(^|[\s;{])font:\s*\d/.test(text) ? [`${file}:${index + 1} ${text.trim()}`] : []
    )
  );
  expect(offenders).toEqual([]);
});

test("各主页面渲染的字重都有对应字体文件，正文不混入未打包字体", async ({ page }) => {
  await page.goto("/");
  const declaredWeights = await page.evaluate(() => [...document.fonts]
    .filter(face => face.family.replaceAll("\"", "") === "Noto Sans SC")
    .map(face => face.weight));
  expect([...new Set(declaredWeights)].sort()).toEqual(LOADED_SANS_WEIGHTS);
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontFamily)).not.toContain("Inter");

  for (const tab of ["记录", "想法", "记忆", "足迹", "设置"] as const) {
    await openPrototypeTab(page, tab);
    const weights = await page.evaluate(() => {
      const used = new Set<string>();
      for (const element of document.querySelectorAll<HTMLElement>("body *")) {
        if (!element.checkVisibility?.() || !element.textContent?.trim()) continue;
        const style = getComputedStyle(element);
        if (style.fontFamily.includes("Serif")) continue;
        used.add(style.fontWeight);
      }
      return [...used].sort();
    });
    expect(weights.filter(weight => !LOADED_SANS_WEIGHTS.includes(weight)), `${tab}页`).toEqual([]);
  }
});

test("共享控件、设置与周回顾通过变量选用字号与间距", () => {
  const errors: string[] = [];
  for (const file of ["src/ui/primitives.css", "src/ui/glass.css", "src/components/settings.css", "src/features/records/weeklyReview.css"]) {
    const stylesheet = postcss.parse(readFileSync(file, "utf8"), { from: file });
    stylesheet.walkDecls(/^(font-size|font|gap|row-gap|column-gap|padding(?:-.+)?)$/, declaration => {
      if (/\d(?:px|rem|em)\b/.test(declaration.value)) {
        errors.push(`${file}:${declaration.source?.start?.line} ${declaration}`);
      }
    });
  }
  expect(errors).toEqual([]);
});
