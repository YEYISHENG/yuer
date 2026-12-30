import { LRUCache } from "lru-cache";

// 实例只属于当前登录会话，缓存文件内容。组件自行管理对象地址的生命周期。
export class MediaCache {
  private readonly pending = new Map<string, AbortSignal>();
  private readonly blobs: LRUCache<string, Blob>;
  constructor(download: (url: string, signal: AbortSignal) => Promise<Blob>, maxSize = 24 * 1024 * 1024) {
    this.blobs = new LRUCache({
      maxSize,
      max: 128,
      ttl: 5 * 60_000,
      sizeCalculation: (blob) => Math.max(1, blob.size),
      fetchMethod: async (url, _, { signal }) => {
        this.pending.set(url, signal);
        try {
          return await download(url, signal);
        } finally {
          if (this.pending.get(url) === signal) this.pending.delete(url);
        }
      }
    });
  }

  get(url: string) {
    return this.blobs.forceFetch(url);
  }

  retain(visible: Set<string>) {
    // LRU 的 keys() 不包含首次加载中的条目。
    for (const url of [...this.blobs.keys(), ...this.pending.keys()]) {
      if (!visible.has(url.split("?")[0])) this.blobs.delete(url);
    }
  }

  clear() {
    this.blobs.clear();
  }
}
