import { previewMaxBytes } from "../../shared/mediaPreview";

const SERVER_IMAGE_MIME = /^image\/(jpeg|png|webp|gif)$/;
const MAX_EDGE = 1920;

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("无法读取图片"));
    };
    image.src = url;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, mimeType: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, mimeType, quality));
}

function replaceExt(name: string, ext: string): string {
  const base = name.replace(/\.[^.]+$/, "") || "photo";
  return `${base}.${ext}`;
}

/**
 * 将用户选择的照片准备为服务端支持的格式与大小（默认 <= 2MB）：
 * - 已是 JPG/PNG/WebP/GIF 且未超限时直接原样返回；
 * - 手机大图或其他浏览器可解码格式自动按比例缩放并压缩为 JPEG/WebP。
 */
export async function preparePhotoFile(file: File, maxBytes = 2 * 1024 * 1024): Promise<File> {
  const isSupportedMime = SERVER_IMAGE_MIME.test(file.type);
  if (isSupportedMime && file.size > 0 && file.size <= maxBytes) {
    return file;
  }
  if (file.type && !file.type.startsWith("image/")) {
    throw new Error("请选择图片文件。");
  }

  let image: HTMLImageElement;
  try {
    image = await loadImage(file);
  } catch {
    throw new Error(
      isSupportedMime
        ? `照片超过 ${Math.max(1, Math.round(maxBytes / 1024 / 1024))} MB 且无法在当前浏览器压缩，请换一张较小的图片。`
        : "当前浏览器不支持该图片格式（如部分 HEIC 原图），请转为 JPG 或 PNG 后重试。"
    );
  }

  const naturalWidth = image.naturalWidth || image.width;
  const naturalHeight = image.naturalHeight || image.height;
  if (!naturalWidth || !naturalHeight) {
    throw new Error("无法读取图片尺寸，请换一张照片试试。");
  }

  const attempts = [
    { maxEdge: MAX_EDGE, quality: 0.86 },
    { maxEdge: 1600, quality: 0.78 },
    { maxEdge: 1280, quality: 0.7 },
    { maxEdge: 1024, quality: 0.6 },
    { maxEdge: 800, quality: 0.52 }
  ];

  for (const { maxEdge, quality } of attempts) {
    const scale = Math.min(1, maxEdge / Math.max(naturalWidth, naturalHeight));
    const width = Math.max(1, Math.round(naturalWidth * scale));
    const height = Math.max(1, Math.round(naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) break;
    context.drawImage(image, 0, 0, width, height);

    const blob =
      (await canvasToBlob(canvas, "image/webp", quality)) ??
      (await canvasToBlob(canvas, "image/jpeg", quality));
    if (blob && blob.size <= maxBytes) {
      const ext = blob.type === "image/webp" ? "webp" : "jpg";
      return new File([blob], replaceExt(file.name, ext), {
        type: blob.type || "image/jpeg",
        lastModified: file.lastModified
      });
    }
  }

  throw new Error(`照片体积过大，压缩后仍超过 ${Math.floor(maxBytes / 1024)} KB，请换一张图片。`);
}

export async function preparePhotoFiles(
  selected: File[],
  options: { maxCount: number; maxBytes?: number }
): Promise<{ files: File[]; error: string }> {
  const maxBytes = options.maxBytes ?? 2 * 1024 * 1024;
  const limited = selected.slice(0, Math.max(0, options.maxCount));
  const files: File[] = [];
  let firstError = "";

  for (const raw of limited) {
    try {
      files.push(await preparePhotoFile(raw, maxBytes));
    } catch (caught) {
      if (!firstError) {
        firstError = caught instanceof Error ? caught.message : "部分照片处理失败，请重试。";
      }
    }
  }

  if (!firstError && selected.length > limited.length) {
    firstError = `最多只能再添加 ${options.maxCount} 张照片，超出的已忽略。`;
  }

  return { files, error: firstError };
}

// 只为明显大于预览图的照片生成派生文件，详情和备份仍使用原件。
export async function photoPreview(file: File) {
  if (file.size <= previewMaxBytes || !SERVER_IMAGE_MIME.test(file.type)) return;
  try {
    const image = await loadImage(file);
    const scale = Math.min(1, 384 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await canvasToBlob(canvas, "image/webp", 0.68);
    if (blob?.type === "image/webp" && blob.size && blob.size <= previewMaxBytes) {
      return new File([blob], "预览.webp", { type: blob.type });
    }
  } catch {
    // 浏览器无法解码时继续使用已通过上传检查的文件。
  }
}
