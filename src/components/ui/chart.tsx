"use client";
import "./chart.css";
import * as React from "react";
type Point = { label: string; value: number };
export function Chart({
  data,
  label,
  type = "bar",
  format = String,
  empty = "No data",
  ...p
}: Omit<React.ComponentProps<"figure">, "children"> & {
  data: Point[];
  type?: "line" | "bar";
  label: string;
  format?: (n: number) => string;
  empty?: React.ReactNode;
}) {
  const [current, set] = React.useState<number | null>(null);
  const points = data.filter((d) => Number.isFinite(d.value)),
    n = points.length;
  const min = Math.min(0, ...points.map((d) => d.value)),
    max = Math.max(0, ...points.map((d) => d.value));
  const y = (v: number) => 152 - (140 * (v - min)) / (max - min || 1),
    w = 400 / n;
  const item = current === null ? undefined : points[current];
  const line = points.map((d, i) => `${i ? "L" : "M"}${(i + 0.5) * w} ${y(d.value)}`).join("");
  return (
    <figure data-slot="chart" {...p}>
      <figcaption>
        {label}
        <output>{item ? item.label + " · " + format(item.value) : null}</output>
      </figcaption>
      {!n ? (
        empty
      ) : (
        <>
          <svg viewBox="0 0 400 164" role="group" aria-label={label}>
            {[0, 0.5, 1].map((k) => (
              <path key={k} d={"M0 " + y(min + k * (max - min)) + "h400"} />
            ))}
            <path data-part="base" d={"M0 " + y(0) + "h400"} />
            {type === "line" && (
              <>
                <path data-part="area" d={`${line}V${y(0)}H${w / 2}Z`} />
                <path data-part="line" d={line} />
              </>
            )}
            {points.map(({ label, value }, i) => (
              <g
                key={i}
                data-current={current === i || undefined}
                style={{ "--i": i } as React.CSSProperties}
                tabIndex={0}
                role="img"
                aria-label={label + ": " + format(value)}
                onPointerEnter={() => set(i)}
                onPointerLeave={() => set(null)}
                onFocus={() => set(i)}
                onBlur={() => set(null)}
              >
                <rect x={i * w} width={w} height={164} fill="transparent" />
                {type === "line" ? (
                  <circle
                    data-part="dot"
                    cx={(i + 0.5) * w}
                    cy={y(value)}
                    r={current === i ? 7 : 5}
                  />
                ) : (
                  <rect
                    data-part="bar"
                    data-under={value < 0 || undefined}
                    x={(i + 0.18) * w}
                    y={Math.min(y(0), y(value))}
                    width={w * 0.64}
                    height={Math.max(1, Math.abs(y(value) - y(0)))}
                    rx={Math.min(w / 8, 5)}
                  />
                )}
              </g>
            ))}
          </svg>
          <dl>
            {points.map((d, i) => (
              <div key={i} data-current={current === i || undefined}>
                <dt>{d.label}</dt>
                <dd>{format(d.value)}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
    </figure>
  );
}
