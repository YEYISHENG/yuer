import { z } from "zod";
import { type CatalogWork, type WorkKind, workSchema } from "../../shared/memoryJournal.js";

const browserAgent = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36";
const catalogAgent = "YEYISHENG/yuer (https://github.com/YEYISHENG/yuer)";
const providerText = z.string().nullish().transform(value => value ?? undefined);
const positive = z.coerce.number().int().positive().max(10000).optional().catch(undefined);
const enc = encodeURIComponent;
const clean = (text = "") => text.replace(/<[^>]*>/g, "").replace(/&amp;/g, "&")
  .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").trim();
const titleKey = (title: string) => clean(title).normalize("NFKC").toLowerCase().replace(/[\p{P}\p{Z}\s]/gu, "");
const limit = (value: string | undefined, size: number) => clean(value).slice(0, size) || undefined;

async function request(url: string, fetcher: typeof fetch, body?: unknown) {
  const response = await fetcher(url, {
    signal: AbortSignal.timeout(4500),
    headers: { "User-Agent": /(?:api\.bgm\.tv|wikipedia\.org|wikidata\.org)\//.test(url) ? catalogAgent : browserAgent,
      ...(body ? { "Content-Type": "application/json" } : {}) },
    ...(body ? { method: "POST", body: JSON.stringify(body) } : {})
  });
  if (!response.ok) throw new Error(`目录服务返回 HTTP ${response.status}`);
  return response;
}

export function findBilibiliPlay(html: string, ...titles: string[]) {
  const keys = new Set(titles.map(titleKey));
  const links = new Set<string>();
  for (const anchor of html.matchAll(/<a\s[^>]*>/gi)) {
    const tag = anchor[0];
    const title = tag.match(/\stitle="([^"]+)"/i)?.[1];
    const url = tag.match(/\shref="(https:\/\/www\.bilibili\.com\/bangumi\/play\/ss\d+)(?:[?#][^"]*)?"/i)?.[1];
    if (title && url && keys.has(titleKey(title))) links.add(url);
  }
  return links.size === 1 ? [...links][0] : undefined;
}

const subjectList = z.object({ data: z.array(z.object({
  id: z.number().int().positive(), name: z.string(), name_cn: providerText, date: providerText,
  images: z.object({ large: providerText, medium: providerText }).nullish(),
  eps: positive, total_episodes: positive,
  infobox: z.array(z.object({ key: z.string(), value: z.unknown() })).nullish()
})) });

const movies = z.array(z.object({
  id: z.string().regex(/^\d+$/), title: z.string(), sub_title: providerText,
  year: providerText, img: providerText, episode: positive
}));

const bookList = z.object({ books: z.array(z.object({ bookInfo: z.object({
  title: z.string(), author: providerText, cover: providerText, readerLink: providerText
}) })).default([]) });

const songs = z.object({ data: z.object({ song: z.object({ list: z.array(z.object({
  songname: z.string(), songmid: z.string().regex(/^[a-z0-9]+$/i),
  albummid: z.string().regex(/^[a-z0-9]*$/i), singer: z.array(z.object({ name: z.string() })),
  pubtime: z.number().optional()
})) }) }) });
const albums = z.object({ results: z.array(z.object({
  collectionName: z.string(), artistName: providerText, artworkUrl100: providerText,
  releaseDate: providerText, collectionViewUrl: z.url({ protocol: /^https$/, hostname: /^(music|itunes)\.apple\.com$/ })
})) });

function filmLinks(work: CatalogWork, bili: string) {
  const direct = findBilibiliPlay(bili, work.title, ...(work.originalTitle ? [work.originalTitle] : []));
  return direct ? [{ label: "B站播放", url: direct }, ...work.links] : work.links;
}

const wikiPages = z.object({ query: z.object({ pages: z.record(z.string(), z.object({
  pageprops: z.object({ wikibase_item: z.string().regex(/^Q\d+$/) }).optional()
})) }) });
const wikiClaims = z.object({ entities: z.record(z.string(), z.object({
  claims: z.record(z.string(), z.array(z.object({
    mainsnak: z.object({ datavalue: z.object({ value: z.unknown() }).optional() })
  }))).default({})
})) });
const wikiLabels = z.object({ entities: z.record(z.string(), z.object({
  labels: z.record(z.string(), z.object({ value: z.string() })).default({})
})) });
const wikiItem = z.object({ id: z.string().regex(/^Q\d+$/) });
const wikiDate = z.object({ time: z.string().regex(/^\+\d{4}-\d{2}-\d{2}T/), precision: z.number().min(11) });

async function filmCredits(titles: string[], fetcher: typeof fetch) {
  const details = new Map<string, { released?: string; creators?: string }>();
  if (!titles.length) return details;
  try {
    const wiki = async (host: string, parameters: Record<string, string>) =>
      (await request(`https://${host}/w/api.php?${new URLSearchParams({ format: "json", ...parameters })}`, fetcher)).json();
    const { query } = wikiPages.parse(await wiki("zh.wikipedia.org", {
      action: "query", prop: "pageprops", ppprop: "wikibase_item", redirects: "1", converttitles: "1", titles: titles.join("|")
    }));
    const ids = Object.values(query.pages).flatMap(page => page.pageprops?.wikibase_item ?? []);
    if (!ids.length) return details;
    const { entities } = wikiClaims.parse(await wiki("www.wikidata.org", { action: "wbgetentities", ids: ids.join("|"), props: "claims" }));
    const credits = Object.values(entities).flatMap(({ claims }) => {
      const values = (property: string) => (claims[property] ?? []).map(claim => claim.mainsnak.datavalue?.value);
      const doubanId = values("P4529").find(value => typeof value === "string");
      if (typeof doubanId !== "string") return [];
      const people = ["P57", "P58", "P161"].flatMap(property => values(property).slice(0, 2)).flatMap(value => {
        const person = wikiItem.safeParse(value);
        return person.success ? [person.data.id] : [];
      }).slice(0, 4);
      const dates = [...values("P577"), ...values("P580")].flatMap(value => {
        const release = wikiDate.safeParse(value);
        return release.success ? [release.data.time.slice(1, 11)] : [];
      }).sort();
      return [{ doubanId, people, released: dates[0] }];
    });
    const people = [...new Set(credits.flatMap(item => item.people))];
    for (const credit of credits) details.set(credit.doubanId, { released: credit.released });
    if (people.length) {
      const labels = wikiLabels.parse(await wiki("www.wikidata.org", {
        action: "wbgetentities", ids: people.join("|"), props: "labels", languages: "zh-hans|zh|en"
      })).entities;
      for (const credit of credits) {
        const names = credit.people.flatMap(id => {
          const label = labels[id]?.labels;
          return label?.["zh-hans"]?.value || label?.zh?.value || label?.en?.value || [];
        });
        details.set(credit.doubanId, { released: credit.released, creators: limit([...new Set(names)].join("、"), 180) });
      }
    }
  } catch {
    // 条目主体与跳转来自豆瓣和 B 站，影人资料缺失时仍可记录。
  }
  return details;
}

async function searchVideo(query: string, kind: "movie" | "series" | "anime", fetcher: typeof fetch) {
  const biliRequest = request(`https://search.bilibili.com/${kind === "anime" ? "bangumi" : "all"}?keyword=${enc(query)}`, fetcher)
    .then(r => r.text()).catch(() => "");
  if (kind === "anime") {
    const [bili, subjects] = await Promise.all([
      biliRequest,
      request("https://api.bgm.tv/v0/search/subjects?limit=8", fetcher, {
        keyword: query, filter: { type: [2], nsfw: false }
      }).then(r => r.json()).then(data => subjectList.parse(data)).catch(() => ({ data: [] }))
    ]);
    if (subjects.data.length) return subjects.data.map(item => {
      const work: CatalogWork = {
        kind, title: item.name_cn || item.name, originalTitle: item.name,
        released: item.date, poster: item.images?.large || item.images?.medium,
        creators: limit(item.infobox?.map(row =>
          row.key === "导演" && typeof row.value === "string" ? row.value : "").filter(Boolean).join("、"), 180),
        total: item.eps ?? item.total_episodes,
        links: [{ label: "Bangumi", url: `https://bgm.tv/subject/${item.id}` }]
      };
      return { ...work, links: filmLinks(work, bili) };
    });
  }

  const [bili, items] = await Promise.all([
    biliRequest,
    request(`https://movie.douban.com/j/subject_suggest?q=${enc(query)}`, fetcher)
      .then(r => r.json()).then(data => movies.parse(data))
  ]);
  const matches = items.filter(item => {
    if (kind === "anime") return !!item.episode && [item.title, item.sub_title].some(title => title && titleKey(title) === titleKey(query));
    return kind === "series" ? !!item.episode : !item.episode;
  }).slice(0, 6);
  const credits = await filmCredits(matches.map(item => item.title), fetcher);
  return matches.map(item => {
    const details = credits.get(item.id);
    const work: CatalogWork = {
      kind, title: item.title, originalTitle: item.sub_title, creators: details?.creators,
      released: details?.released || item.year, poster: item.img, total: item.episode,
      links: [{ label: "豆瓣", url: `https://movie.douban.com/subject/${item.id}/` }]
    };
    return { ...work, links: filmLinks(work, bili) };
  });
}

async function searchBook(query: string, fetcher: typeof fetch): Promise<CatalogWork[]> {
  const response = await request(`https://weread.qq.com/web/search/global?keyword=${enc(query)}&maxIdx=0&count=8`, fetcher);
  return bookList.parse(await response.json()).books.flatMap(({ bookInfo }) => {
    if (!bookInfo.readerLink || !/^https:\/\/weread\.qq\.com\/web\/reader\/[a-z0-9]+$/i.test(bookInfo.readerLink)) return [];
    return [{ kind: "book", title: bookInfo.title, creators: bookInfo.author, poster: bookInfo.cover,
      links: [{ label: "微信读书", url: bookInfo.readerLink }] }];
  });
}

async function searchMusic(query: string, fetcher: typeof fetch): Promise<CatalogWork[]> {
  const [qq, apple] = await Promise.allSettled([
    request(`https://c.y.qq.com/soso/fcgi-bin/client_search_cp?format=json&n=6&w=${enc(query)}`, fetcher)
      .then(r => r.json()).then(value => songs.parse(value)),
    request(`https://itunes.apple.com/search?country=us&media=music&entity=album&limit=4&term=${enc(query)}`, fetcher)
      .then(r => r.json()).then(value => albums.parse(value))
  ]);
  if (qq.status === "rejected" && apple.status === "rejected") throw new Error("音乐目录暂时不可用。");
  const tracks: CatalogWork[] = qq.status === "fulfilled" ? qq.value.data.song.list.map(row => ({
    kind: "music", title: row.songname, creators: row.singer.map(artist => artist.name).join("、"),
    released: row.pubtime ? new Date(row.pubtime * 1000).toISOString().slice(0, 10) : undefined,
    poster: row.albummid ? `https://y.gtimg.cn/music/photo_new/T002R500x500M000${row.albummid}.jpg` : undefined,
    links: [{ label: "QQ 音乐", url: `https://y.qq.com/n/ryqq/songDetail/${row.songmid}` }]
  })) : [];
  const collections: CatalogWork[] = apple.status === "fulfilled" ? apple.value.results.map(row => ({
    kind: "music", title: row.collectionName, creators: row.artistName, released: row.releaseDate?.slice(0, 10),
    poster: row.artworkUrl100?.replace(/100x100bb/, "600x600bb"),
    links: [{ label: "Apple Music", url: row.collectionViewUrl }]
  })) : [];
  return [...tracks, ...collections];
}

const secondaryItem = z.object({
  trackName: providerText, collectionName: providerText, artistName: providerText,
  artworkUrl100: providerText, releaseDate: providerText, primaryGenreName: providerText,
  genres: z.array(z.string()).optional()
});

async function secondaryCatalog(query: string, kind: WorkKind, fetcher: typeof fetch): Promise<CatalogWork[]> {
  const entity = { book: "ebook", movie: "movie", series: "tvSeason", anime: "tvSeason", music: "album" }[kind];
  const params = new URLSearchParams({ term: query, country: "hk", entity, limit: "10" });
  const response = await request(`https://itunes.apple.com/search?${params}`, fetcher);
  const { results } = z.object({ results: z.array(z.unknown()) }).parse(await response.json());
  return results.flatMap(row => {
    const parsed = secondaryItem.safeParse(row);
    if (!parsed.success) return [];
    const item = parsed.data;
    const title = item.trackName || item.collectionName;
    const genres = [item.primaryGenreName, ...(item.genres ?? [])].join(" ");
    if (!title || (kind === "anime" && !/anime|animation|動畫|动漫/i.test(genres))) return [];
    return [{ kind, title, creators: item.artistName, released: item.releaseDate?.slice(0, 10),
      poster: item.artworkUrl100, links: [] }];
  });
}

export async function searchWorks(query: string, kind: WorkKind, fetcher: typeof fetch = fetch) {
  const primary = kind === "book" ? searchBook(query, fetcher) : kind === "music"
    ? searchMusic(query, fetcher) : searchVideo(query, kind, fetcher);
  let list: CatalogWork[];
  try {
    list = await primary;
  } catch {
    return normalizeWorks(await secondaryCatalog(query, kind, fetcher));
  }
  const matches = normalizeWorks(list);
  if (matches.length) return matches;
  return normalizeWorks(await secondaryCatalog(query, kind, fetcher).catch(() => []));
}

function normalizeWorks(list: CatalogWork[]) {
  return list.slice(0, 10).flatMap(work => {
    const result = workSchema.safeParse({ ...work, title: limit(work.title, 160),
      originalTitle: limit(work.originalTitle, 160), creators: limit(work.creators, 180),
      poster: posterSource(work.poster)?.href });
    return result.success ? [result.data] : [];
  });
}

export function posterSource(raw?: string) {
  try {
    const url = new URL(raw ?? "");
    if (url.protocol !== "https:" || url.username || url.password || url.port) return undefined;
    if (["lain.bgm.tv", "cdn.weread.qq.com", "y.gtimg.cn"].includes(url.hostname)
      || /^img\d+\.doubanio\.com$/.test(url.hostname) || /^is\d+-ssl\.mzstatic\.com$/.test(url.hostname)) return url;
  } catch {
    return undefined;
  }
  return undefined;
}

export async function fetchWorkPoster(raw: string) {
  const url = posterSource(raw);
  if (!url) return undefined;
  const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(4500), headers: {
    "User-Agent": browserAgent, ...(url.hostname.endsWith(".doubanio.com") ? { Referer: "https://movie.douban.com/" } : {})
  } });
  const mimeType = response.headers.get("content-type")?.split(";")[0];
  const maxBytes = 2 * 1024 * 1024;
  if (!response.ok || !mimeType || !/^image\/(jpeg|png|webp|gif)$/.test(mimeType)
      || Number(response.headers.get("content-length")) > maxBytes || !response.body) return undefined;
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) { await reader.cancel(); return undefined; }
    chunks.push(value);
  }
  return size ? { mimeType, dataBase64: Buffer.concat(chunks).toString("base64") } : undefined;
}
