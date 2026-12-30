// 预览图与原件共用同一素材编号、可见范围和删除生命周期。
export const previewMaxBytes = 64 * 1024;
export const previewFilename = (original: string) => original + ".preview.webp";
