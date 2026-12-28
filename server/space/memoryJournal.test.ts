import assert from "node:assert/strict";
import { test } from "node:test";
import { anniversaryClock, workActions } from "../../shared/memoryJournal.js";
import { findBilibiliPlay, searchWorks } from "./workCatalog.js";

test("纪念日用本地日历日切换正计时和周年倒计时", () => {
  const day = (year: number, month: number, date: number) => new Date(year, month - 1, date);
  assert.deepEqual(anniversaryClock("2025-01-04", true, day(2026, 12, 21)), { mode: "countdown", days: 14 });
  assert.deepEqual(anniversaryClock("2025-01-04", true, day(2027, 1, 4)), { mode: "countdown", days: 0 });
  assert.deepEqual(anniversaryClock("2025-01-04", true, day(2027, 1, 5)), { mode: "elapsed", days: 731 });
  assert.deepEqual(anniversaryClock("2025-01-04", false, day(2026, 12, 21)), { mode: "elapsed", days: 716 });
});

test("B站播放链接需要匹配完整标题且不得跨季", () => {
  const html = '<a title="葬送的芙莉莲 第二季" class="text_ellipsis" href="https://www.bilibili.com/bangumi/play/ss123">第二季</a>'
    + '<a title="葬送的芙莉莲" class="text_ellipsis" href="https://www.bilibili.com/bangumi/play/ss456">第一季</a>';
  assert.equal(findBilibiliPlay(html, "葬送的芙莉莲"), "https://www.bilibili.com/bangumi/play/ss456");
  assert.equal(findBilibiliPlay(html, "找不到的电影"), undefined);
});

test("书籍匹配只使用服务商给出的真实阅读页", async () => {
  const result = await searchWorks("悉达多", "book", async () => Response.json({
    books: [{ bookInfo: { bookId: "855327", title: "悉达多", author: "赫尔曼·黑塞",
      readerLink: "https://weread.qq.com/web/reader/3a832f705d0d1f3a8ec72ff" } }]
  }));
  assert.equal(result[0]?.links[0]?.url, "https://weread.qq.com/web/reader/3a832f705d0d1f3a8ec72ff");
});


test("旧影视卡只取一个播放直链，优先 B 站，保留豆瓣条目", () => {
  const work = { kind: "movie" as const, title: "样片", links: [
    { label: "B站搜索", url: "https://search.bilibili.com/all?keyword=test" },
    { label: "腾讯视频", url: "https://v.qq.com/x/cover/a/b.html" },
    { label: "豆瓣", url: "https://movie.douban.com/subject/123/" },
    { label: "B站播放", url: "https://www.bilibili.com/bangumi/play/ss123" }
  ] };
  assert.equal(workActions(work).primary?.url, work.links[3].url);
  assert.equal(workActions(work).douban, work.links[2].url);
  assert.equal(workActions({ ...work, links: work.links.slice(0, 2) }).primary?.url, work.links[1].url);
  assert.equal(workActions({ ...work, links: work.links.slice(0, 1) }).primary, undefined);
});

test("番剧目录不可达时仍可关联备用目录中的动画作品", async () => {
  const result = await searchWorks("星空", "anime", async url => {
    if (!String(url).startsWith("https://itunes.apple.com/")) return new Response("", {status: 503});
    return Response.json({results: [
      {collectionName: "星空", primaryGenreName: "Animation", artistName: "工作室"},
      {collectionName: "星空访谈", primaryGenreName: "Talk Show"}
    ]});
  });
  assert.deepEqual(result.map(work => [work.title, work.kind]), [["星空", "anime"]]);
});


test("番剧主目录不可达时可按中文片名选择豆瓣分集条目", async () => {
  const result = await searchWorks("星空", "anime", async url => {
    if (String(url).includes("subject_suggest")) return Response.json([
      {title: "星空", id: "123", episode: "12"}, {title: "星空访谈", id: "124", episode: "5"}
    ]);
    return new Response("", {status: 503});
  });
  assert.deepEqual(result.map(work => [work.title, work.total, work.kind]), [["星空", 12, "anime"]]);
});
