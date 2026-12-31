import "@/lib/material.css";
import "./chart-parts.css";
import * as React from "react";
import type { SurfaceSkin } from "@/lib/content-skin";

/** The looks that a chart has. The other ones of a surface draw it as an instrument. */
export type ChartSkin = Extract<SurfaceSkin, "flat" | "instrument" | "editorial">;
export const chartSkin = (skin: SurfaceSkin): ChartSkin =>
  skin === "flat" || skin === "editorial" ? skin : "instrument";

/** One series: the light first, and then quieter tones. No new hues. */
const INKS = {
  flat: [
    "var(--accent)",
    "color-mix(in oklab, var(--ink) 45%, transparent)",
    "color-mix(in oklab, var(--accent) 45%, transparent)",
    "color-mix(in oklab, var(--ink) 22%, transparent)",
  ],
  instrument: [
    "var(--signal)",
    "var(--muted)",
    "color-mix(in oklab, var(--muted) 55%, transparent)",
    "color-mix(in oklab, var(--muted) 32%, transparent)",
  ],
  editorial: ["var(--ink)", "var(--muted)"],
} as const;
export function seriesInk(skin: ChartSkin, index: number): string {
  const inks = INKS[skin];
  return skin === "editorial" ? inks[index % 2]! : inks[Math.min(index, inks.length - 1)]!;
}

/** In print a series is told by its mark and not by its color. */
const MARKS = ["solid", "hatched", "ring", "diamond"] as const;
export type ChartMark = (typeof MARKS)[number];
export const seriesMark = (index: number): ChartMark => MARKS[Math.max(0, index) % MARKS.length]!;
export const MARK_DASH: Record<ChartMark, string | undefined> = {
  solid: undefined,
  hatched: "6 3",
  ring: "2 3",
  diamond: "8 3 2 3",
};

export const chartNumbers = (locale?: string) =>
  new Intl.NumberFormat(locale, { maximumSignificantDigits: 17 });

const inkOf = (color?: string) => ({ "--chart-ink": color }) as React.CSSProperties;

/** What stands for a series beside its name. */
export function ChartSwatch({
  color,
  mark,
  shape = "line",
}: {
  color?: string;
  mark?: ChartMark;
  shape?: "line" | "dot" | "bar" | "dashed";
}) {
  return (
    <span
      aria-hidden="true"
      data-slot="chart-swatch"
      data-mark={mark}
      data-shape={mark ? undefined : shape}
      style={inkOf(color)}
    />
  );
}

/**
 * A line or a dot over the drawing. It appears where it has to be, glides from there to the next place and fades where
 * it was.
 */
export function CrosshairPart({
  slot,
  visible,
  x,
  y,
  mark,
  color,
  style,
}: {
  slot: "chart-crosshair" | "chart-crosshair-dot";
  visible: boolean;
  x: number;
  y: number;
  mark?: ChartMark;
  color?: string;
  style?: React.CSSProperties;
}) {
  const [at, setAt] = React.useState({ x, y, shown: false, glide: false });
  if (visible ? !at.shown || at.x !== x || at.y !== y : at.shown)
    setAt(visible ? { x, y, shown: true, glide: at.shown } : { ...at, shown: false, glide: false });
  return (
    <span
      data-slot={slot}
      data-visible={at.shown || undefined}
      data-glide={at.glide || undefined}
      data-mark={mark}
      style={{ ...inkOf(color), ...style, translate: `${at.x}px ${at.y}px` }}
    />
  );
}

export interface ChartReading {
  key: string;
  label: React.ReactNode;
  value: React.ReactNode;
  color?: string;
  mark?: ChartMark;
}
/** The values of one place: in a card that floats, or in a line over an editorial chart. */
export function ChartReadout({
  title,
  readings,
  shape = "dot",
  ...props
}: Omit<React.ComponentProps<"div">, "title"> & {
  title?: React.ReactNode;
  readings: readonly ChartReading[];
  shape?: "line" | "dot" | "bar" | "dashed" | "none";
}) {
  return (
    <div data-slot="chart-tooltip" {...props}>
      {title == null ? null : <strong data-slot="chart-tooltip-title">{title}</strong>}
      {readings.map((reading) => (
        <span key={reading.key} data-slot="chart-tooltip-row">
          {shape === "none" ? null : (
            <ChartSwatch color={reading.color} mark={reading.mark} shape={shape} />
          )}
          <span data-slot="chart-tooltip-name">{reading.label}</span>
          <span data-slot="chart-tooltip-value">{reading.value}</span>
        </span>
      ))}
    </div>
  );
}

export function ChartKey({
  items,
  ...props
}: React.ComponentProps<"div"> & {
  items: readonly Omit<ChartReading, "value">[];
}) {
  return (
    <div data-slot="chart-legend" {...props}>
      {items.map((item) => (
        <span key={item.key}>
          <ChartSwatch color={item.color} mark={item.mark} />
          {item.label}
        </span>
      ))}
    </div>
  );
}

export type ChartState = "ready" | "loading" | "empty" | "error";
/** `true` says it with its own words. */
export const chartState = (
  error: React.ReactNode,
  loading: React.ReactNode,
  empty: React.ReactNode,
): ChartState =>
  error != null && error !== false
    ? "error"
    : loading != null && loading !== false
      ? "loading"
      : empty != null && empty !== false
        ? "empty"
        : "ready";
export const CHART_LABELS = {
  empty: "No data",
  loading: "Loading chart…",
  error: "Chart unavailable",
};
export function ChartMessage({
  state,
  children,
}: {
  state: Exclude<ChartState, "ready">;
  children: React.ReactNode;
}) {
  return (
    <div data-slot="chart-message" role={state === "error" ? "alert" : "status"}>
      {children === true ? CHART_LABELS[state] : children}
    </div>
  );
}
