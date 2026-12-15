const databaseName = "weixin-ext-footprint-media";
const storeName = "covers";

function openMediaDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.addEventListener("upgradeneeded", () => {
      request.result.createObjectStore(storeName);
    });
    request.addEventListener("success", () => resolve(request.result), { once: true });
    request.addEventListener("error", () => reject(request.error ?? new Error("无法打开本地足迹照片库。")), { once: true });
  });
}

export async function saveLocalFootprintCover(file: File): Promise<string> {
  const [id] = await saveLocalFootprintPhotos([file]);
  return id;
}

export async function saveLocalFootprintPhotos(files: readonly File[]): Promise<string[]> {
  if (files.length === 0) return [];
  const ids = files.map(() => crypto.randomUUID());
  const database = await openMediaDatabase();

  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(storeName, "readwrite");
    const photos = transaction.objectStore(storeName);
    files.forEach((file, index) => photos.put(file, ids[index]));
    transaction.addEventListener("complete", () => resolve(), { once: true });
    transaction.addEventListener("error", () => reject(transaction.error ?? new Error("无法保存本地足迹照片。")), { once: true });
    transaction.addEventListener("abort", () => reject(transaction.error ?? new Error("本地足迹照片保存已取消。")), { once: true });
  }).finally(() => database.close());

  return ids;
}

export async function loadLocalFootprintCover(id: string): Promise<Blob | null> {
  const database = await openMediaDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(storeName, "readonly");
    const request = transaction.objectStore(storeName).get(id);
    request.addEventListener("success", () => resolve(request.result instanceof Blob ? request.result : null), { once: true });
    request.addEventListener("error", () => reject(request.error ?? new Error("无法读取本地足迹照片。")), { once: true });
    transaction.addEventListener("complete", () => database.close(), { once: true });
    transaction.addEventListener("abort", () => database.close(), { once: true });
  });
}

export function deleteLocalFootprintCover(id: string): Promise<void> {
  return removeLocalFootprintPhotos(id);
}

export function clearLocalFootprintPhotos(): Promise<void> {
  return removeLocalFootprintPhotos();
}

async function removeLocalFootprintPhotos(id?: string): Promise<void> {
  const database = await openMediaDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(storeName, "readwrite");
    const photos = transaction.objectStore(storeName);
    if (id) photos.delete(id);
    else photos.clear();
    transaction.addEventListener("complete", () => resolve(), { once: true });
    transaction.addEventListener("error", () => reject(transaction.error ?? new Error("无法删除本地足迹照片。")), { once: true });
    transaction.addEventListener("abort", () => reject(transaction.error ?? new Error("本地足迹照片删除已取消。")), { once: true });
  }).finally(() => database.close());
}
