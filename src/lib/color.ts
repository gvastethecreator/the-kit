import { clamp } from "@/lib/number";

/** Hue 0–360, the rest 0–1. */
export interface Hsva {
  h: number;
  s: number;
  v: number;
  a: number;
}
/** Channels 0–1. */
export type Rgba = readonly [red: number, green: number, blue: number, alpha: number];
export type ColorFormat = "hex" | "rgb" | "hsl" | "oklch";

const byte = (channel: number) =>
  Math.round(clamp(channel, 0, 1) * 255)
    .toString(16)
    .padStart(2, "0");

/** #rrggbb, or #rrggbbaa when it is not opaque. */
export const rgbaToHex = ([r, g, b, a]: Rgba) =>
  `#${byte(r)}${byte(g)}${byte(b)}${Math.round(a * 255) < 255 ? byte(a) : ""}`;

export function hexToRgba(hex: string): Rgba | null {
  const digits = /^#?([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.exec(hex.trim())?.[1];
  if (!digits) return null;
  const full = digits.length < 6 ? digits.replace(/./g, "$&$&") : digits;
  const at = (index: number) => Number.parseInt(full.slice(index * 2, index * 2 + 2), 16) / 255;
  return [at(0), at(1), at(2), full.length === 8 ? at(3) : 1];
}

export function hsvaToRgba({ h, s, v, a }: Hsva): Rgba {
  const channel = (offset: number) => {
    const k = (offset + h / 60) % 6;
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
  };
  return [channel(5), channel(3), channel(1), a];
}

/** A gray has no hue and black has no saturation: `keep` gives them, so a handle does not jump. */
export function rgbaToHsva([r, g, b, a]: Rgba, keep?: Hsva): Hsva {
  const v = Math.max(r, g, b);
  const range = v - Math.min(r, g, b);
  if (range === 0) return { h: keep?.h ?? 0, s: v === 0 ? (keep?.s ?? 0) : 0, v, a };
  const h =
    v === r ? ((g - b) / range + 6) % 6 : v === g ? (b - r) / range + 2 : (r - g) / range + 4;
  return { h: h * 60, s: range / v, v, a };
}

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

const fromLinear = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);

function rgbaToOklab([r, g, b]: Rgba) {
  const [lr, lg, lb] = [toLinear(r), toLinear(g), toLinear(b)];
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ] as const;
}

function rgbaToOklch(rgba: Rgba) {
  const [l, x, y] = rgbaToOklab(rgba);
  const chroma = Math.hypot(x, y);
  return {
    l,
    c: chroma,
    h: chroma < 0.0005 ? 0 : ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360,
  };
}

/** Between two hex colors, as CSS does it `in oklab`: a see-through color weighs less. */
export function mixColors(from: string, to: string, amount: number): string {
  const [start, end] = [hexToRgba(from), hexToRgba(to)];
  if (!start || !end) return from;
  const alpha = start[3] + (end[3] - start[3]) * amount;
  const weight = alpha === 0 ? amount : (end[3] * amount) / alpha;
  const [first, second] = [rgbaToOklab(start), rgbaToOklab(end)];
  const part = (index: 0 | 1 | 2) => first[index] + (second[index] - first[index]) * weight;
  const [light, x, y] = [part(0), part(1), part(2)];
  const l = (light + 0.3963377774 * x + 0.2158037573 * y) ** 3;
  const m = (light - 0.1055613458 * x - 0.0638541728 * y) ** 3;
  const s = (light - 0.0894841775 * x - 1.291485548 * y) ** 3;
  return rgbaToHex([
    fromLinear(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    fromLinear(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    fromLinear(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
    alpha,
  ]);
}

const tidy = (value: number, decimals = 0) => Number(value.toFixed(decimals));

/** The way to write a hex color in another format. */
export function formatColor(hex: string, format: ColorFormat): string {
  const rgba = hexToRgba(hex);
  if (!rgba || format === "hex") return hex;
  const alpha = rgba[3] < 1 ? ` / ${tidy(rgba[3] * 100)}%` : "";
  if (format === "rgb")
    return `rgb(${rgba
      .slice(0, 3)
      .map((channel) => Math.round(channel * 255))
      .join(" ")}${alpha})`;
  if (format === "hsl") {
    const { h, s, v } = rgbaToHsva(rgba);
    const l = v * (1 - s / 2);
    const saturation = l === 0 || l === 1 ? 0 : (v - l) / Math.min(l, 1 - l);
    return `hsl(${tidy(h)} ${tidy(saturation * 100)}% ${tidy(l * 100)}%${alpha})`;
  }
  const { l, c, h } = rgbaToOklch(rgba);
  return `oklch(${tidy(l * 100, 1)}% ${tidy(c, 3)} ${tidy(h, 1)}${alpha})`;
}

/** Any CSS color, or hex without its #, as hex. The browser reads what is not hex. Null if it is not a color. */
export function parseColor(text: string): string | null {
  const wanted = text.trim();
  const hex = hexToRgba(wanted);
  if (hex) return rgbaToHex(hex);
  if (!wanted || typeof CSS === "undefined" || !CSS.supports("color", wanted)) return null;
  // They have no color of their own to read here.
  if (/var\(|currentcolor|^(inherit|initial|unset|revert|revert-layer)$/i.test(wanted)) return null;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  context.fillStyle = wanted;
  context.fillRect(0, 0, 1, 1);
  const [r = 0, g = 0, b = 0, a = 0] = context.getImageData(0, 0, 1, 1).data;
  return rgbaToHex([r / 255, g / 255, b / 255, a / 255]);
}
