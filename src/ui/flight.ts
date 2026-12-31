import { feedback, motionAllowed } from "./feedback";

// 四片纸面共用折痕，收拢后按飞行曲线的切线转向。
export function flyToRecords(panel: HTMLElement | null, receive: () => void) {
  feedback("achievement", "task");
  const dock = document.querySelector('[data-nav-icon="records"]');
  if (!panel || !dock || !motionAllowed()) return () => {};
  const box = panel.getBoundingClientRect();
  const sheet = document.createElement("div");
  sheet.dataset.effect = "flight";
  sheet.ariaHidden = "true";
  const style = getComputedStyle(panel);
  Object.assign(sheet.style, {
    position:"fixed", left:"0", top:"0", pointerEvents:"none", zIndex:"10000",
    width:box.width+"px", height:box.height+"px", overflow:"hidden",
    filter:"drop-shadow(0 6px 9px #211a3129)"
  });
  const faces = [
    ["0 0,100 0,50 50","0 5,100 50,26 46"],
    ["0 0,50 50,0 100","26 46,100 50,19 67"],
    ["0 100,50 50,100 100","19 67,100 50,32 57"],
    ["100 100,50 50,100 0","0 95,32 57,100 50"]
  ].map(([from,to],index)=>{
    const face = document.createElement("div");
    Object.assign(face.style,{position:"absolute", inset:"0",
      background:"linear-gradient(135deg, color-mix(in srgb, "+style.color+" 18%, #fff), color-mix(in srgb, var(--accent) 40%, #fff))",
      filter:"brightness("+[1,.76,.61,.91][index]+")"});
    face.animate([from,to].map(points=>({clipPath:"polygon("+points.replace(/\d+/g,"$&%")+")"})),
      {duration:420,delay:60,easing:"cubic-bezier(.4,0,.2,1)",fill:"both"});
    sheet.append(face);
    return face;
  });
  document.body.append(sheet);
  const start = performance.now();
  const x = box.left+box.width/2, y = box.top+box.height/2;
  let frame = 0;
  function draw(now:number) {
    const elapsed = Math.max(0,now-start);
    if (!dock?.isConnected || !motionAllowed()) return sheet.remove();
    const end = dock.getBoundingClientRect();
    const fold = Math.min(1,elapsed/480);
    const shrink = fold*fold*(3-2*fold);
    const t = Math.min(1,Math.max(0,(elapsed-480)/840));
    const p = t*t*(2-t), q = 1-p;
    const dx = end.left+end.width/2-x, dy = end.top+end.height/2-y;
    const lift = Math.min(y*.46,130);
    const bow = Math.min(110,(innerWidth-x)*.55);
    const left = x + 3*q*q*p*bow + p*p*(3-2*p)*dx;
    const top = y - 3*q*q*p*lift + p*p*dy;
    const angle = Math.atan2(-3*q*(1-3*p)*lift+2*p*dy,3*q*(1-3*p)*bow+6*q*p*dx);
    const size = 1-.93*p**4;
    sheet.style.transform = `translate(${left}px,${top}px) translate(-50%,-50%) rotate(${angle*shrink}rad) scale(${(1-shrink+shrink*86/box.width)*size},${(1-shrink+shrink*58/box.height)*size})`;
    sheet.style.borderRadius = (1-shrink)*24+"px";
    faces.forEach((face,i)=>{face.style.opacity=String(.82+.18*fold);face.style.transform="perspective(480px) rotateX("+((i<2?1:-1)*Math.sin(fold*Math.PI)*32)+"deg)"});
    if(t<1) frame=requestAnimationFrame(draw);
    else { sheet.remove(); receive(); feedback("confirm","task"); }
  }
  draw(start);
  return () => { cancelAnimationFrame(frame); sheet.remove(); };
}
