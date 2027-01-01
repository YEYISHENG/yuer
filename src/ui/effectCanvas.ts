let release: (() => void) | undefined;
type Paint = (
  ctx: CanvasRenderingContext2D,
  t: number,
  dt: number,
  quality: number,
) => void;
export function animate(
  name: string,
  duration: number,
  paint: Paint,
  ghost?: HTMLElement,
  onFinish?: () => void,
) {
  release?.();
  const layer = document.createElement("canvas");
  const ctx = layer.getContext("2d");
  if (!ctx) {
    onFinish?.();
    return;
  }
  const ratio = Math.min(devicePixelRatio, name === "sand" ? 1.6 : 1.25);
  layer.width = Math.ceil(innerWidth * ratio);
  layer.height = Math.ceil(innerHeight * ratio);
  layer.dataset.effect = name;
  layer.ariaHidden = "true";
  layer.style.cssText =
    "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:2147483646";
  if (name !== "sand") layer.style.viewTransitionName = "motif";
  ctx.scale(ratio, ratio);
  if (ghost) document.body.append(ghost);
  document.body.append(layer);
  let frame = 0,
    previous = performance.now(),
    quality = 1;
  const start = previous;
  function finish() {
    cancelAnimationFrame(frame);
    layer.remove();
    ghost?.remove();
    document.removeEventListener("visibilitychange", finish);
    window.removeEventListener("pagehide", finish);
    if (release === finish) release = undefined;
    onFinish?.();
  }
  release = finish;
  document.addEventListener("visibilitychange", finish);
  window.addEventListener("pagehide", finish);
  const draw = (now: number) => {
    const t = (now - start) / duration,
      dt = Math.max(0, now - previous);
    previous = now;
    if (t >= 1 || document.hidden) {
      finish();
      return;
    }
    if (dt > 38) quality = Math.max(0.42, quality * 0.85);
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    paint(ctx, Math.max(0, t), Math.min(dt, 45) / 1000, quality);
    frame = requestAnimationFrame(draw);
  };
  draw(start);
  return finish;
}
