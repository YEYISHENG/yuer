// 在元素移除前采样可见笔画。只绘制文字和按钮轮廓，不读取照片或页面截图。
export function sandMask(element: Element, box: DOMRect) {
  const canvas = document.createElement("canvas");
  const left = Math.max(0, box.left), top = Math.max(0, box.top);
  canvas.width = Math.max(0, Math.ceil(Math.min(innerWidth, box.right) - left));
  canvas.height = Math.max(0, Math.ceil(Math.min(innerHeight, box.bottom) - top));
  const ctx = canvas.getContext("2d");
  if (!ctx || !canvas.width || !canvas.height) return [];
  ctx.translate(-left, -top);
  ctx.textBaseline = "middle";
  const range = document.createRange();
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const parent = node.parentElement;
    if (!parent || !node.textContent?.trim() || parent.closest("svg,script,style,[hidden]")) continue;
    range.selectNodeContents(node);
    const rect = range.getBoundingClientRect();
    if (!rect.width || rect.bottom < top || rect.top > top + canvas.height) continue;
    const style = getComputedStyle(parent);
    if (style.visibility !== "visible" || style.opacity === "0") continue;
    ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    ctx.fillStyle = style.color;
    let offset = 0;
    for (const char of node.textContent) {
      range.setStart(node, offset);
      offset += char.length;
      range.setEnd(node, offset);
      const glyph = range.getBoundingClientRect();
      if (glyph.top > top + canvas.height) break;
      if (glyph.width && glyph.bottom >= top)
        ctx.fillText(char, glyph.left, glyph.top + glyph.height / 2);
    }
  }
  for (const button of element.querySelectorAll("button,time")) {
    const { x, y, width, height } = button.getBoundingClientRect();
    if (!width || !height) continue;
    ctx.strokeStyle = getComputedStyle(button).color;
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, height / 2);
    ctx.stroke();
  }
  const { data, width } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const points: { x: number; y: number; tint: string }[] = [];
  // 蓄水池抽样使长提案的末行和首行有同样机会保留。
  let count = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 25) continue;
    const index = count < 3200 ? count : Math.floor(Math.random() * (count + 1));
    count++;
    if (index >= 3200) continue;
    points[index] = {
      x: left + (i / 4) % width,
      y: top + Math.floor(i / 4 / width),
      tint: `rgb(${data[i]} ${data[i+1]} ${data[i+2]})`
    };
  }
  return points;
}
