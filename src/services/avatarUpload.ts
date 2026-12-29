import { readFileAsBase64 } from "./partnerSpaceClient";

const AVATAR_SIZE = 256;
const SUPPORTED_IMAGE_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
  "image/heic",
  "image/heif"
]);

export type PreparedAvatar = {
  filename: string;
  mimeType: string;
  dataBase64: string;
};

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("无法读取所选图片，请换一张照片试试。"));
    };
    image.src = url;
  });
}

function encodeCanvas(canvas: HTMLCanvasElement): { dataUrl: string; mimeType: string; ext: string } | null {
  const webp = canvas.toDataURL("image/webp", 0.86);
  if (webp.startsWith("data:image/webp;base64,")) {
    return { dataUrl: webp, mimeType: "image/webp", ext: "webp" };
  }
  const jpeg = canvas.toDataURL("image/jpeg", 0.88);
  if (jpeg.startsWith("data:image/jpeg;base64,")) {
    return { dataUrl: jpeg, mimeType: "image/jpeg", ext: "jpg" };
  }
  return null;
}

export async function prepareAvatarUpload(file: File): Promise<PreparedAvatar> {
  if (!file.type.startsWith("image/")) {
    throw new Error("请选择图片文件作为头像。");
  }
  try {
    const image = await loadImageElement(file);
    const side = Math.min(image.naturalWidth || image.width, image.naturalHeight || image.height);
    if (side > 0) {
      const sx = Math.floor(((image.naturalWidth || image.width) - side) / 2);
      const sy = Math.floor(((image.naturalHeight || image.height) - side) / 2);
      const canvas = document.createElement("canvas");
      canvas.width = AVATAR_SIZE;
      canvas.height = AVATAR_SIZE;
      const context = canvas.getContext("2d");
      if (context) {
        context.drawImage(image, sx, sy, side, side, 0, 0, AVATAR_SIZE, AVATAR_SIZE);
        const encoded = encodeCanvas(canvas);
        if (encoded) {
          const comma = encoded.dataUrl.indexOf(",");
          if (comma !== -1) {
            return {
              filename: `avatar.${encoded.ext}`,
              mimeType: encoded.mimeType,
              dataBase64: encoded.dataUrl.slice(comma + 1)
            };
          }
        }
      }
    }
  } catch {
    // 浏览器无法解码（如 HEIC 原图或极简测试图）时回退为原始受支持格式上传。
  }

  if (!SUPPORTED_IMAGE_MIME.has(file.type)) {
    throw new Error("不支持的图片格式，请选择 JPG、PNG 或 WebP 图片。");
  }
  return {
    filename: file.name || "avatar.png",
    mimeType: file.type,
    dataBase64: await readFileAsBase64(file)
  };
}
