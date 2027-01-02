import { useLayoutEffect, useRef } from "react";
import { motionAllowed } from "./feedback";

/**
 * 逐位数字滚筒计数器（借鉴 React Bits Counter + Stringers 3D Drum）。
 * 支持数值变化平滑滚动，以及可选的入场仪式感轻滚（animateOnMount）。
 */
export function RollingCount({
  value,
  animateOnMount = false
}: {
  value: number;
  animateOnMount?: boolean;
}) {
  const previous = useRef<number | null>(animateOnMount ? null : value);
  const slotRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const text = String(value);

  useLayoutEffect(() => {
    const prev = previous.current;
    previous.current = value;
    if (!motionAllowed()) return;

    const isMount = prev === null;
    const direction = isMount ? 1 : Math.sign(value - prev);
    if (!direction) return;

    const prevText = prev === null ? "" : String(prev);
    const chars = text.split("");
    chars.forEach((char, index) => {
      const node = slotRefs.current[index];
      if (!node) return;
      const fromRight = chars.length - 1 - index;
      const prevChar = prevText[prevText.length - 1 - fromRight];
      if (!isMount && prevChar === char) return;
      const delay = isMount ? Math.min(index * 36, 140) : Math.min(fromRight * 24, 96);
      node.animate(
        [
          { transform: `translateY(${direction * 88}%)`, opacity: 0.2 },
          { transform: "translateY(0%)", opacity: 1 }
        ],
        {
          duration: isMount ? 340 : 260,
          delay,
          fill: "backwards",
          easing: "cubic-bezier(0.22, 1, 0.36, 1)"
        }
      );
    });
  }, [value, text]);

  return (
    <span className="rolling-count" aria-label={text}>
      {text.split("").map((char, index) => (
        <span key={index} className="rolling-digit-slot" aria-hidden="true">
          <span
            ref={(node) => {
              slotRefs.current[index] = node;
            }}
            className="rolling-digit-char"
          >
            {char}
          </span>
        </span>
      ))}
    </span>
  );
}
