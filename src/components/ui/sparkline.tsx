import "./sparkline.css";
import type * as React from "react";

export type SparklineProps = Omit<React.ComponentProps<"span">, "children"> & {
  /** From the first to the last one. When there are too many to be seen, each mark is the mean of a few. */
  values: readonly number[];
  variant?: "bar" | "line";
  /** What it shows. Without it, a screen reader skips it: the number beside it already says the last one. */
  label?: string;
};

/** As many as can be seen. The last one is always itself. */
function gather(values: readonly number[], most: number) {
  const clean = values.map((value) => (Number.isFinite(value) ? value : 0));
  if (clean.length <= most) return clean;
  const step = (clean.length - 1) / (most - 1);
  const means = Array.from({ length: most - 1 }, (_, index) => {
    const some = clean.slice(Math.floor(index * step), Math.max(1, Math.floor((index + 1) * step)));
    return some.reduce((sum, value) => sum + value, 0) / some.length;
  });
  return [...means, clean.at(-1)!];
}

/** A soft line through every point that never goes past one of them. */
function soft(points: readonly (readonly [number, number])[]) {
  const slopes = points.slice(1).map(([x, y], index) => {
    const [x0, y0] = points[index]!;
    return (y - y0) / (x - x0);
  });
  const lean = points.map((_, index) => {
    const before = slopes[index - 1];
    const after = slopes[index];
    if (before === undefined || after === undefined) return before ?? after ?? 0;
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  });
  const at = (x: number, y: number) => `${x.toFixed(2)} ${y.toFixed(2)}`;
  return points
    .map(([x, y], index) => {
      if (!index) return `M${at(x, y)}`;
      const [x0, y0] = points[index - 1]!;
      const third = (x - x0) / 3;
      return `C${at(x0 + third, y0 + lean[index - 1]! * third)} ${at(x - third, y - lean[index]! * third)} ${at(x, y)}`;
    })
    .join("");
}

/** A few values in the room of a word, without axes. The last one stands out. */
export function Sparkline({ values, variant = "bar", label, ...props }: SparklineProps) {
  const name = label ? { role: "img", "aria-label": label } : { "aria-hidden": true };
  const shared = { ...name, "data-slot": "sparkline", "data-variant": variant } as const;
  if (variant === "bar") {
    const some = gather(values, 24);
    const top = Math.max(0, ...some);
    const low = Math.min(0, ...some);
    const room = top - low || 1;
    return (
      <span {...props} {...shared}>
        {some.map((value, index) => (
          // Below zero a bar hangs from the line of the zero.
          <i
            key={index}
            data-below={value < 0 || undefined}
            style={{
              height: `${Math.max(6, (Math.abs(value) / room) * 100)}%`,
              marginBottom:
                low < 0
                  ? `calc(var(--spark-height) * ${Math.min(0.94, (value < 0 ? value - low : -low) / room)})`
                  : undefined,
            }}
          />
        ))}
      </span>
    );
  }
  const some = gather(values, 48);
  const low = Math.min(...some);
  const room = Math.max(...some) - low;
  // One value, or all the same, is a level line in the middle.
  const level = (value: number) => (room ? 92 - ((value - low) / room) * 84 : 50);
  const points =
    some.length === 1
      ? ([0, 100] as const).map((x) => [x, 50] as const)
      : some.map((value, index) => [(index * 100) / (some.length - 1), level(value)] as const);
  return (
    <svg
      {...(props as React.ComponentProps<"svg">)}
      {...shared}
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
    >
      {points.length > 0 && <path d={soft(points)} />}
    </svg>
  );
}
