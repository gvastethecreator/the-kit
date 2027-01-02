import "./sparkline.css";
import type * as React from "react";

export type SparklineProps = Omit<React.ComponentProps<"span">, "children"> & {
  /** From the first to the last one. */
  values: readonly number[];
  variant?: "bar" | "line";
  /** What it shows. Without it, a screen reader skips it: the number beside it already says the last one. */
  label?: string;
};

/** A few values in the room of a word, without axes. The last one stands out. */
export function Sparkline({ values, variant = "bar", label, ...props }: SparklineProps) {
  const name = label ? { role: "img", "aria-label": label } : { "aria-hidden": true };
  const shared = { ...name, "data-slot": "sparkline", "data-variant": variant } as const;
  if (variant === "bar") {
    const top = Math.max(...values, 0) || 1;
    return (
      <span {...props} {...shared}>
        {values.map((value, index) => (
          <i key={index} style={{ height: `${Math.max(6, (value / top) * 100)}%` }} />
        ))}
      </span>
    );
  }
  const low = Math.min(...values);
  const room = Math.max(...values) - low || 1;
  const step = 100 / Math.max(1, values.length - 1);
  const path = values
    .map((value, index) => `${index * step} ${(95 - ((value - low) / room) * 90).toFixed(2)}`)
    .join("L");
  return (
    <svg
      {...(props as React.ComponentProps<"svg">)}
      {...shared}
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
    >
      {values.length > 1 && <path d={`M${path}`} />}
    </svg>
  );
}
