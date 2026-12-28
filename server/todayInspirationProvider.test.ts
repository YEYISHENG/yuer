import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { resolveTodayInspirationProvider, upcomingWeekend, type TodayInspirationSeed } from "./todayInspirationProvider.js";

const fallbackSeeds: Array<Omit<TodayInspirationSeed, "source">> = [
  {
    title: "附近小店支线",
    content: "在附近挑一家没去过的小店，只负责一起尝一份新东西。",
    reason: "没有真实外部 API 时使用本地规则生成的低打扰候选。",
    kindHint: "side",
    tags: ["附近探索", "本地规则"]
  },
  {
    title: "随机美食 DLC",
    content: "把今天的晚饭当成随机事件，挑一个平时会犹豫的口味。",
    reason: "没有天气/活动/美食 provider 时使用本地规则回退。",
    kindHint: "dlc",
    tags: ["随机事件", "美食"]
  }
];

it("周末范围按用户时区计算，周日晚上切到下一周", () => {
  assert.deepEqual(upcomingWeekend(new Date("2026-12-06T09:59:00Z"), "Asia/Shanghai"),
    { start: "2026-12-06", end: "2026-12-06" });
  assert.deepEqual(upcomingWeekend(new Date("2026-12-06T10:00:00Z"), "Asia/Shanghai"),
    { start: "2026-12-12", end: "2026-12-13" });
  assert.deepEqual(upcomingWeekend(new Date("2026-12-03T10:00:00Z"), "Asia/Shanghai"),
    { start: "2026-12-05", end: "2026-12-06" });
});

describe("todayInspirationProvider", () => {
  it("解析外部 provider 的结构化候选并保留候选边界", () => {
    const result = resolveTodayInspirationProvider({
      limit: 5,
      city: "杭州",
      fallbackSeeds,
      rawOutput: {
        candidates: [
          {
            title: "雨后茶馆支线",
            content: "天气转晴后找一家安静茶馆，只记录一件今天想保留的小事。",
            reason: "结合了杭州天气和本地茶馆线索。",
            kindHint: "side",
            tags: ["天气", "本地活动", "茶馆"]
          },
          {
            title: "民俗小故事 DLC",
            content: "出门前互相讲一个和今天节气有关的小故事，再决定要不要散步。",
            reason: "来自节日和民俗 provider。",
            kindHint: "dlc",
            tags: ["节日", "民俗", "节日"]
          }
        ]
      }
    });

    assert.equal(result.provider.engine, "ai");
    assert.equal(result.provider.status, "ready");
    assert.equal(result.seeds.length, 2);
    assert.equal(result.seeds.every((seed) => seed.source === "ai"), true);
    assert.deepEqual(result.seeds[1]?.tags, ["节日", "民俗"]);
  });

  it("限制数量并按标题正文去重", () => {
    const result = resolveTodayInspirationProvider({
      limit: 2,
      city: "杭州",
      fallbackSeeds,
      rawOutput: JSON.stringify({
        candidates: [
          {
            title: "河边新闻散步",
            content: "沿河走 20 分钟，聊一条今天看到的轻新闻。",
            reason: "来自当日要闻 provider。",
            kindHint: "side",
            tags: ["新闻"]
          },
          {
            title: "河边新闻散步",
            content: "沿河走 20 分钟，聊一条今天看到的轻新闻。",
            reason: "重复候选应该被去掉。",
            kindHint: "side",
            tags: ["新闻"]
          },
          {
            title: "夜市美食 DLC",
            content: "选一个没吃过的小摊，只尝第一口。",
            reason: "来自美食 provider。",
            kindHint: "dlc",
            tags: ["美食"]
          },
          {
            title: "展览主线回看",
            content: "把最近想看的展览当成主线回看入口。",
            reason: "超过上限不进入本批次。",
            kindHint: "main",
            tags: ["展览"]
          }
        ]
      })
    });

    assert.equal(result.seeds.length, 2);
    assert.deepEqual(
      result.seeds.map((seed) => seed.title),
      ["河边新闻散步", "夜市美食 DLC"]
    );
  });

  it("provider 输出不可用时回退到本地规则", () => {
    const result = resolveTodayInspirationProvider({
      limit: 3,
      city: "杭州",
      fallbackSeeds,
      rawOutput: "{not-json"
    });

    assert.equal(result.provider.engine, "aiFallback");
    assert.equal(result.provider.status, "fallback");
    assert.match(result.provider.message, /内置周末建议/);
    assert.equal(result.seeds.length, fallbackSeeds.length);
    assert.equal(result.seeds.every((seed) => seed.source === "localRule"), true);
  });

  it("无城市信息时仍可解析通用候选且不出现空城市文本", () => {
    const result = resolveTodayInspirationProvider({
      limit: 3,
      fallbackSeeds,
      rawOutput: {
        candidates: [
          {
            title: "通用附近支线",
            content: "挑一个 30 分钟以内的小区域，回来后再决定要不要保存。",
            kindHint: "side",
            tags: ["附近探索"]
          }
        ]
      }
    });

    assert.equal(result.provider.engine, "ai");
    assert.match(result.provider.message, /缺少城市信息/);
    assert.equal(JSON.stringify(result).includes("undefined"), false);
    assert.equal(JSON.stringify(result).includes("null"), false);
  });
});
