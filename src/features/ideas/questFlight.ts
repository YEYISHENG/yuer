import { feedback, motionAllowed } from "../../ui/feedback";

export async function questFlight(id: string, signal?: AbortSignal) {
  feedback("confirm", "action");
  const target = document.querySelector<HTMLElement>(".rail-tools button:first-child");
  const source = document.querySelector<HTMLElement>(`[data-inspiration="${CSS.escape(id)}"]`);
  if (!target || !source || !motionAllowed()) return;

  const rect = source.getBoundingClientRect();
  const sheet = source.closest(".rail-sheet")!.getBoundingClientRect();
  const end = target.getBoundingClientRect();
  const layer = document.createElement("div");
  layer.className = "quest-flight";
  layer.setAttribute("aria-hidden","true");
  layer.style.color = getComputedStyle(target).color;
  document.body.append(layer);
  const glow = document.createElement("div");
  Object.assign(glow.style, {
    position: "absolute", left: rect.left + "px", top: rect.top + "px",
    width: rect.width + "px", height: rect.height + "px",
    background: "currentColor", borderRadius: "var(--radius-panel)"
  });
  layer.append(glow);
  const animations = Array.from({length: 64}, () => {
    const dot = document.createElement("i");
    layer.append(dot);
    const x = rect.left + Math.random() * rect.width;
    const top = Math.max(sheet.top, rect.top);
    const y = top + Math.random() * (Math.min(sheet.bottom, rect.bottom) - top);
    const dx = end.left + end.width / 2 - x;
    const dy = end.top + end.height / 2 - y;
    const bend = Math.random() * 120 - 60;
    const size = .4 + Math.random();
    return dot.animate(Array.from({length: 25}, (_, index) => {
      const t = index / 24;
      const arc = Math.sin(t * Math.PI);
      return {
        transform: `translate(${x + dx*t + bend*arc}px,${y + dy*t*t - arc*48}px) scale(${size*(1-t*.7)})`,
        opacity: Math.min(1,t*6,(1-t)*9)
      };
    }), {duration: 600 + Math.random()*140, delay: 100 + Math.random()*110, easing: "cubic-bezier(.24,.04,.55,1)"});
  });
  animations.push(glow.animate([{opacity:.18}, {opacity:0, transform:"scale(.94)"}],
    {duration:180,fill:"both"}));
  const cancel = () => animations.forEach(animation => animation.cancel());
  signal?.addEventListener("abort", cancel);
  await Promise.allSettled(animations.map(animation => animation.finished));
  signal?.removeEventListener("abort", cancel);
  layer.remove();
  if (signal?.aborted || !target.isConnected || !motionAllowed()) return;
  feedback("snap","task");
  target.animate([{transform:"scale(.9)"},{transform:"scale(1.14)"},{transform:"scale(1)"}],{duration:240});
}
