import { useLayoutEffect, useRef } from "react";
import { motionAllowed } from "./feedback";

export function RollingCount({ value }: { value: number }) {
  const previous = useRef(value);
  const digits = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const direction = Math.sign(value - previous.current);
    previous.current = value;
    if (!direction || !motionAllowed()) return;
    digits.current?.animate(
      [
        { transform: `translateY(${direction * 100}%)` },
        { transform: "translateY(0)" },
      ],
      { duration: 260, easing: "cubic-bezier(.2,.8,.2,1)" },
    );
  }, [value]);
  return (
    <span
      style={{
        display: "inline-flex",
        overflow: "hidden",
        verticalAlign: "bottom",
        fontVariantNumeric: "tabular-nums",
      }}
    >
      <span ref={digits}>{value}</span>
    </span>
  );
}
