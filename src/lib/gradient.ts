import { mixColors } from "@/lib/color";

/** `at` goes from 0 to 1. */
export interface GradientStop {
  at: number;
  color: string;
}
export type GradientStops = readonly GradientStop[];

export const sortStops = (stops: GradientStops): GradientStop[] =>
  [...stops].sort((left, right) => left.at - right.at);

/** The list of stops to put inside any CSS gradient. */
export const stopsCss = (stops: GradientStops) =>
  sortStops(stops)
    .map(({ at, color }) => `${color} ${Number((at * 100).toFixed(2))}%`)
    .join(", ");

export const gradientCss = (stops: GradientStops, angle = 90) =>
  `linear-gradient(in oklab ${angle}deg, ${stopsCss(stops)})`;

/** The color a gradient has there. */
export function colorAt(stops: GradientStops, at: number): string {
  const sorted = sortStops(stops);
  const next = sorted.findIndex((stop) => stop.at > at);
  const to = sorted[next];
  const from = sorted[next - 1];
  if (!to) return sorted.at(-1)?.color ?? "#000000";
  return from ? mixColors(from.color, to.color, (at - from.at) / (to.at - from.at)) : to.color;
}
