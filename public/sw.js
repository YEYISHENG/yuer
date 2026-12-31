const scope = new URL(self.registration.scope);
const CACHE_PREFIX = `shared-memory-space-${encodeURIComponent(scope.pathname)}-`;
const CACHE_NAME = CACHE_PREFIX + "v3";
const CORE_ASSETS = ["./", "./manifest.webmanifest", "./app-icon.svg"].map((path) => new URL(path, scope).href);

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(CORE_ASSETS);
    // 首次访问时入口脚本已先于服务工作线程加载，要一并缓存才能离线刷新。
    const html = await (await cache.match(CORE_ASSETS[0])).text();
    const assets = [...html.matchAll(/(?:src|href)="([^"]+\.(?:css|js))"/g)]
      .map(([, path]) => new URL(path, scope))
      .filter(url => url.origin === scope.origin && url.pathname.startsWith(scope.pathname + "assets/"));
    await cache.addAll(assets.map(url => url.href));
  })());
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME).map((key) => caches.delete(key))
    ))
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname) || url.pathname.startsWith("/api/")) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(event.request);
    // 带内容哈希的构建产物（JS/CSS/字体分片）优先直接命中本地缓存，消除二次打开等待。
    if (url.pathname.startsWith(scope.pathname + "assets/") && cached) return cached;

    if (event.request.mode === "navigate") {
      try {
        const fresh = await fetch(event.request);
        if (fresh.ok) await cache.put(event.request, fresh.clone()).catch(() => undefined);
        return fresh;
      } catch {
        return cached ?? (await cache.match(new URL("./", scope).href)) ?? Response.error();
      }
    }

    if (cached) {
      event.waitUntil(
        fetch(event.request)
          .then((response) => (response.ok ? cache.put(event.request, response.clone()) : undefined))
          .catch(() => undefined)
      );
      return cached;
    }

    try {
      const response = await fetch(event.request);
      if (response.ok) await cache.put(event.request, response.clone()).catch(() => undefined);
      return response;
    } catch {
      return Response.error();
    }
  })());
});
