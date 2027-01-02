/** Any CSS color with its real channels, and gradients of colors. For the whole editor of ColorPicker. */
import { clamp } from "@/lib/number";

export type ColorPickerFormat = "hex" | "rgb" | "hsl" | "oklch";
/** `color` is `#rrggbb`; `position` and `alpha` are 0..1. */
export type GradientStop = { id: string; position: number; color: string; alpha: number };
export type GradientValue = { stops: GradientStop[] };
export type GradientSample = { r: number; g: number; b: number; alpha: number };

export type Rgba = { r: number; g: number; b: number; a: number };
type Rgb = Pick<Rgba, "r" | "g" | "b">;
export type Hsv = { h: number; s: number; v: number };
/**
 * A color as sRGB channels that may pass 0..255: a wide-gamut color keeps its real values. `own`
 * holds the numbers of the format it was written in, so an edit in that format starts from them.
 */
export type Color = Rgba & {
  own?: readonly [format: ColorPickerFormat, channels: readonly number[]];
};

export const clamp01 = (value: number) => clamp(value, 0, 1);
const round6 = (value: number) => Number(value.toFixed(6));
export const percent = (value: number) => `${Math.round(value * 100)}%`;

/** Anything a CSS `color` takes. The server reads none, as it resolves none. */
export function isValidCssColor(value: string): boolean {
  if (typeof Option === "undefined") return false;
  const { style } = new Option();
  style.color = value;
  return style.color !== "";
}

const toHexByte = (value: number) =>
  Math.round(clamp(value, 0, 255))
    .toString(16)
    .padStart(2, "0");

export function rgbToHex({ r, g, b }: Rgb) {
  return `#${toHexByte(r)}${toHexByte(g)}${toHexByte(b)}`;
}

export function hexToRgb(hex: string): [r: number, g: number, b: number] {
  const byte = (index: number) => Number.parseInt(hex.slice(index, index + 2), 16);
  return [byte(1), byte(3), byte(5)];
}

/** The nearest color an sRGB screen shows. */
export const toSrgb = <T extends Rgb>(color: T): T => ({
  ...color,
  r: clamp(color.r, 0, 255),
  g: clamp(color.g, 0, 255),
  b: clamp(color.b, 0, 255),
});

/** Outside sRGB, past what the four decimals of a printed `oklch()` round away. */
export const isWide = ({ r, g, b }: Rgb) => Math.min(r, g, b) < -4 || Math.max(r, g, b) > 256;

/** The same color but for what `hsl()` rounds away. */
export const isNear = (one: Rgb, other: Rgb) =>
  Math.max(Math.abs(one.r - other.r), Math.abs(one.g - other.g), Math.abs(one.b - other.b)) < 1.5;

/** Hue, the largest and the smallest channel (0..1): what HSV and HSL share. */
function hueOf({ r, g, b }: Rgb): [h: number, max: number, min: number] {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  const h =
    // Under half a step between channels is rounding, not a hue.
    delta < 0.5
      ? 0
      : max === r
        ? (g - b) / delta
        : max === g
          ? (b - r) / delta + 2
          : (r - g) / delta + 4;
  return [(h * 60 + 360) % 360, max / 255, min / 255];
}

export function rgbToHsv(rgb: Rgb): Hsv {
  const [h, max, min] = hueOf(rgb);
  return { h, s: max === 0 ? 0 : (max - min) / max, v: max };
}

/** Shared sector math for HSV and HSL: chroma `c` and lightness offset `m`. */
function chromaToRgb(h: number, c: number, m: number): Rgb {
  const channel = (offset: number) => {
    const k = (offset + h / 60) % 6;
    return (m + c * clamp01(Math.abs(k - 3) - 1)) * 255;
  };
  return { r: channel(0), g: channel(4), b: channel(2) };
}

export const hsvToRgb = ({ h, s, v }: Hsv) => chromaToRgb(h, v * s, v - v * s);

/** Linear sRGB channels (0..1, or past it for a wide-gamut color) to OKLab `[L, a, b]`. */
function linearRgbToOklab(
  red: number,
  green: number,
  blue: number,
): [l: number, a: number, b: number] {
  // Björn Ottosson, https://bottosson.github.io/posts/oklab/
  const l = Math.cbrt(0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue);
  const m = Math.cbrt(0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue);
  const s = Math.cbrt(0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

// Both transfer functions mirror around 0, so channels outside 0..255 survive the round trip.

function srgbToLinear(channel: number) {
  const n = Math.abs(channel) / 255;
  return Math.sign(channel) * (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4);
}

function linearToSrgb(channel: number) {
  const n = Math.abs(channel);
  return Math.sign(channel) * 255 * (n <= 0.0031308 ? 12.92 * n : 1.055 * n ** (1 / 2.4) - 0.055);
}

function rgbToOklch({ r, g, b }: Rgb) {
  const [l, x, y] = linearRgbToOklab(srgbToLinear(r), srgbToLinear(g), srgbToLinear(b));
  const c = Math.hypot(x, y);
  // A grey has no hue; its leftover chroma is rounding.
  return c < 1e-4 ? [l, 0, 0] : [l, c, ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360];
}

function oklchToRgb(l: number, c: number, h: number): Rgb {
  // The inverse of `linearRgbToOklab`, unclipped.
  const angle = (h * Math.PI) / 180;
  const x = c * Math.cos(angle);
  const y = c * Math.sin(angle);
  const lp = (l + 0.3963377774 * x + 0.2158037573 * y) ** 3;
  const mp = (l - 0.1055613458 * x - 0.0638541728 * y) ** 3;
  const sp = (l - 0.0894841775 * x - 1.291485548 * y) ** 3;
  return {
    r: linearToSrgb(4.0767416621 * lp - 3.3077115913 * mp + 0.2309699292 * sp),
    g: linearToSrgb(-1.2684380046 * lp + 2.6097574011 * mp - 0.3413193965 * sp),
    b: linearToSrgb(-0.0041960863 * lp - 0.7034186147 * mp + 1.707614701 * sp),
  };
}

/** The numbers a format shows for a color: R G B, H S% L% or L C H. */
export function channelsOf(format: ColorPickerFormat, color: Color): readonly number[] {
  if (color.own?.[0] === format) return color.own[1];
  if (format === "oklch") return rgbToOklch(color);
  if (format !== "hsl") return [color.r, color.g, color.b];
  const [h, max, min] = hueOf(color);
  const room = 1 - Math.abs(max + min - 1);
  return [h, room && ((max - min) / room) * 100, (max + min) * 50];
}

export function fromChannels(format: ColorPickerFormat, own: readonly number[], a: number): Color {
  const [x = 0, y = 0, z = 0] = own;
  const chroma = ((1 - Math.abs(z / 50 - 1)) * y) / 100;
  const rgb =
    format === "oklch"
      ? oklchToRgb(x, y, z)
      : format === "hsl"
        ? chromaToRgb(x, chroma, z / 100 - chroma / 2)
        : { r: x, g: y, b: z };
  return { ...rgb, a, own: [format, own] };
}

/**
 * Writes a color. Hex, rgb() and hsl() hold only sRGB, so a wide-gamut color is written as
 * `oklch()` in every format instead of being clipped.
 */
export function formatColor(format: ColorPickerFormat, color: Color, showAlpha: boolean) {
  const alpha = showAlpha ? Math.round(color.a * 100) : 100;
  const tail = alpha < 100 ? ` / ${alpha}%` : "";
  if (format === "oklch" || isWide(color)) {
    const [l = 0, c = 0, h = 0] = channelsOf("oklch", color);
    return `oklch(${l.toFixed(4)} ${c.toFixed(4)} ${h.toFixed(1)}${tail})`;
  }
  const safe = toSrgb(color);
  if (format === "hex") return rgbToHex(safe) + (tail && toHexByte(alpha * 2.55));
  if (format === "rgb") return `rgb(${[safe.r, safe.g, safe.b].map(Math.round).join(" ")}${tail})`;
  const [h, s, l] = channelsOf(format, safe).map((value) => Number(value.toFixed(1)));
  return `hsl(${h} ${s}% ${l}%${tail})`;
}

export function inferFormat(color: string): ColorPickerFormat {
  return (/^(?:#|hsl|oklch)/i.exec(color.trim())?.[0].toLowerCase().replace("#", "hex") ??
    "rgb") as ColorPickerFormat;
}

export const isToken = (text: string) => /var\(/i.test(text);

/** What 100 % means for each channel of the syntaxes read here. */
const FULL = {
  rgb: [255, 255, 255],
  color: [1, 1, 1],
  hsl: [360, 100, 100],
  oklch: [1, 0.4, 360],
};

/**
 * Reads the syntaxes the picker writes (`#hex`, `rgb()`, `hsl()`, `oklch()`) and the one its probe
 * answers with (`color(srgb …)`) with no DOM work. Anything else returns null.
 */
function parseColor(text: string): Color | null {
  const hex = /^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(text);
  if (hex) {
    const digits = text.length < 6 ? text.slice(1).replace(/./g, "$&$&") : text.slice(1);
    const [r, g, b] = hexToRgb(`#${digits}`);
    const a = digits.length > 6 ? Number.parseInt(digits.slice(6), 16) : 255;
    return { r, g, b, a: Number((a / 255).toFixed(3)) };
  }
  const match =
    /^(rgb|hsl|oklch|color(?=\(srgb ))a?\((?:srgb )?([-+\d.\se%,/]+?)(?:deg([-+\d.\s%,/]+))?\)$/i.exec(
      text,
    );
  if (!match?.[1]) return null;
  const syntax = match[1].toLowerCase() as keyof typeof FULL;
  const read = (part: string, full: number) =>
    part.endsWith("%") ? (parseFloat(part) / 100) * full : parseFloat(part);
  const parts = `${match[2]} ${match[3] ?? ""}`.split(/[\s,/]+/).filter(Boolean);
  const alpha = Number(clamp01(read(parts[3] ?? "1", 1)).toFixed(3));
  const [x = 0, y = 0, z = 0] = FULL[syntax].map((full, index) => {
    const value = read(parts[index] ?? "0", full);
    // CSS itself clips the sRGB notations, and turns a hue around.
    if (full === 360) return value < 0 || value > 360 ? ((value % 360) + 360) % 360 : value;
    return syntax === "color" ? value * 255 : syntax === "oklch" ? value : clamp(value, 0, full);
  });
  return syntax === "color"
    ? { r: x, g: y, b: z, a: alpha }
    : fromChannels(syntax, [x, y, z], alpha);
}

/**
 * Reads any CSS color with its real channels, inside sRGB or not. Literals the picker writes never
 * touch the DOM; tokens, `color-mix()`, keywords, `lab()` or `display-p3` ask the browser through
 * one hidden probe in `scope`.
 */
export function readColor(value: string, scope: Element | null): Color | null {
  const text = value.trim();
  const literal = parseColor(text);
  // The server has no scope to ask, and the first client render must match its HTML.
  if (literal || !scope || !isValidCssColor(text)) return literal;
  const probe = document.createElement("span");
  probe.style.display = "none";
  probe.style.color = text;
  // The relative form answers in sRGB channels that keep what lies outside 0..1. A browser without
  // it ignores the line and answers in the color's own syntax.
  probe.style.color = `color(from ${text} srgb r g b / alpha)`;
  scope.appendChild(probe);
  // An undefined token computes to the inherited text color, as CSS itself does.
  const computed = window.getComputedStyle(probe).color;
  probe.remove();
  return parseColor(computed);
}

/** Resolves any CSS color to sRGB channels (0..255, alpha 0..1); a wide-gamut color is clipped. */
export function resolveCssColor(value: string, scope?: Element | null): Rgba | null {
  const color = readColor(value, scope ?? document.documentElement);
  if (!color) return null;
  const { r, g, b, a } = toSrgb(color);
  return { r, g, b, a };
}

export function contrastRatio(base: Rgba, backdrop: 0 | 255) {
  const blend = (value: number) => srgbToLinear(value * base.a + backdrop * (1 - base.a));
  const luminance = 0.2126 * blend(base.r) + 0.7152 * blend(base.g) + 0.0722 * blend(base.b);
  const other = backdrop / 255;
  return (Math.max(luminance, other) + 0.05) / (Math.min(luminance, other) + 0.05);
}

export const MAX_STOPS = 32;
const HEX = /^#[\da-f]{6}$/i;
/** Gradients `normalizeGradient` made: a drag hands the same one back several times a frame. */
const normalized = new WeakSet<GradientValue>();
/** Where an uncontrolled gradient starts without a `defaultValue`. */
export const PLAIN_GRADIENT: GradientValue = {
  stops: [
    { id: "start", position: 0, color: "#000000", alpha: 1 },
    { id: "end", position: 1, color: "#ffffff", alpha: 1 },
  ],
};

/** Validates colors and IDs, bounds position/alpha to 0..1, and sorts stops by position. */
export function normalizeGradient(value: GradientValue): GradientValue {
  if (normalized.has(value)) return value;
  if (value.stops.length < 2) throw new RangeError("A gradient requires at least 2 stops.");
  const ids = new Set<string>();
  const stops = value.stops
    .map((stop) => {
      if (ids.has(stop.id)) throw new Error(`Duplicate gradient stop ID: ${stop.id}`);
      if (!HEX.test(stop.color)) throw new TypeError(`Stop color must be #rrggbb: ${stop.color}`);
      ids.add(stop.id);
      return {
        id: stop.id,
        position: round6(clamp01(stop.position)),
        color: stop.color.toLowerCase(),
        alpha: round6(clamp01(stop.alpha ?? 1)),
      };
    })
    .sort((a, b) => a.position - b.position);
  const result = { stops };
  normalized.add(result);
  return result;
}

/**
 * Samples the gradient at `t` (clamped to 0..1) with premultiplied-alpha sRGB interpolation.
 * RGB channels are 0..255; a fully transparent result returns RGB 0.
 */
export function sampleGradient(value: GradientValue, t: number): GradientSample {
  const { stops } = normalizeGradient(value);
  const x = clamp01(t);
  let index = 1;
  while (index < stops.length - 1 && (stops[index]?.position ?? 1) < x) index++;
  const a = stops[index - 1];
  const b = stops[index];
  // normalizeGradient already refuses fewer than 2 stops.
  if (!a || !b) throw new RangeError("A gradient requires at least 2 stops.");
  const span = b.position - a.position;
  const local = span > 0 ? clamp01((x - a.position) / span) : x >= b.position ? 1 : 0;
  const alpha = a.alpha + (b.alpha - a.alpha) * local;
  const from = hexToRgb(a.color);
  const to = hexToRgb(b.color);
  const mix = (channel: 0 | 1 | 2) =>
    alpha > 0 ? (from[channel] * a.alpha * (1 - local) + to[channel] * b.alpha * local) / alpha : 0;
  return { r: mix(0), g: mix(1), b: mix(2), alpha };
}

/** CSS `linear-gradient()`; rgba() stops keep the browser on premultiplied sRGB interpolation. */
export function gradientToCss(value: GradientValue, angle = 90) {
  const stops = normalizeGradient(value).stops.map((stop) => {
    const [r, g, b] = hexToRgb(stop.color);
    return `rgba(${r}, ${g}, ${b}, ${stop.alpha}) ${Number((stop.position * 100).toFixed(4))}%`;
  });
  return `linear-gradient(${angle}deg, ${stops.join(", ")})`;
}

/** Mirrors every stop to `1 - position`, keeping IDs, colors, and alpha. */
export function reverseGradient(value: GradientValue): GradientValue {
  return normalizeGradient({
    stops: value.stops.map((stop) => ({ ...stop, position: 1 - stop.position })),
  });
}

export function updateStop(source: GradientValue, id: string, patch: Partial<GradientStop>) {
  return normalizeGradient({
    stops: source.stops.map((stop) => (stop.id === id ? { ...stop, ...patch } : stop)),
  });
}
