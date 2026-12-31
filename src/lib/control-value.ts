import { clamp } from "@/lib/number";

/** A drag moves this much of its travel while Shift is held. */
export const FINE_DRAG_FACTOR = 0.1;
/** How far a detent pulls, in pixels to each side. */
const DETENT_PULL = 8;

/** A value that holds a drag for a moment. */
export type ValueDetent = number | { value: number; strength?: number; label?: string };

export interface NormalizedDetent {
  value: number;
  strength: number;
  label?: string;
}

/** A range that something else moves the value in. It is only drawn. */
export interface ValueModulation {
  min: number;
  max: number;
  /** Where it is now. */
  value?: number;
  /** `signal` (default), `info`, `success`, `warning`, `destructive`, `muted`, or a `var(--...)`. */
  tone?: string;
}

/** What a press away from the handle does: go there, move from where it is, or wait until the pointer passes over it. */
export type ValuePickup = "jump" | "relative" | "catch";

export type ValueReturnTarget = number | "origin";

/** From a value to its place on the travel, a ratio from 0 to 1, and back. */
export interface TaperFunctions {
  toRatio: (value: number, min: number, max: number) => number;
  fromRatio: (ratio: number, min: number, max: number) => number;
}

/**
 * How the travel maps to the value. `linear` is even. `log` gives each decade the same travel, for frequency and time,
 * and needs a `min` above 0. An `exponent` above 1 gives the low end more room. `center` puts that value in the middle.
 */
export type ValueTaper =
  | "linear"
  | "log"
  | { exponent: number }
  | { center: number }
  | TaperFunctions;

function taperFunctions(taper: ValueTaper | undefined): TaperFunctions | null {
  if (!taper || taper === "linear") return null;
  if (taper === "log") {
    return {
      toRatio: (value, min, max) => {
        if (!(min > 0)) throw new RangeError("A log taper needs min > 0.");
        return Math.log(value / min) / Math.log(max / min);
      },
      fromRatio: (ratio, min, max) => {
        if (!(min > 0)) throw new RangeError("A log taper needs min > 0.");
        return min * (max / min) ** ratio;
      },
    };
  }
  if ("exponent" in taper) {
    const exponent = taper.exponent;
    if (!(exponent > 0)) throw new RangeError("A taper exponent must be greater than 0.");
    return {
      toRatio: (value, min, max) => ((value - min) / (max - min)) ** (1 / exponent),
      fromRatio: (ratio, min, max) => min + ratio ** exponent * (max - min),
    };
  }
  if ("center" in taper) {
    const center = taper.center;
    return {
      toRatio: (value, min, max) => {
        const mid = clamp(center, min, max);
        if (value <= mid) return mid > min ? ((value - min) / (mid - min)) * 0.5 : 0.5;
        return max > mid ? 0.5 + ((value - mid) / (max - mid)) * 0.5 : 0.5;
      },
      fromRatio: (ratio, min, max) => {
        const mid = clamp(center, min, max);
        return ratio <= 0.5
          ? min + (ratio / 0.5) * (mid - min)
          : mid + ((ratio - 0.5) / 0.5) * (max - mid);
      },
    };
  }
  return taper;
}

/** The nearest step, counted from `min`. Both ends can be reached, also when they are not on a step. */
export function snapValue(value: number, min: number, max: number, step: number) {
  const bounded = clamp(value, min, max);
  if (bounded === min || bounded === max || !(step > 0)) return bounded;
  const snapped = min + Math.round((bounded - min) / step) * step;
  return Number(clamp(snapped, min, max).toPrecision(12));
}

export function valueToRatio(value: number, min: number, max: number, taper?: ValueTaper) {
  if (!(max > min)) return 0;
  const bounded = clamp(value, min, max);
  const curve = taperFunctions(taper);
  return clamp(curve ? curve.toRatio(bounded, min, max) : (bounded - min) / (max - min), 0, 1);
}

export function ratioToValue(
  ratio: number,
  min: number,
  max: number,
  step: number,
  taper?: ValueTaper,
) {
  const bounded = clamp(ratio, 0, 1);
  const curve = taperFunctions(taper);
  const raw = curve ? curve.fromRatio(bounded, min, max) : min + bounded * (max - min);
  return snapValue(raw, min, max, step);
}

function decimalPlaces(value: number) {
  const [mantissa = "", exponent = "0"] = String(value).toLowerCase().split("e");
  return Math.max(0, (mantissa.split(".")[1]?.length ?? 0) - Number(exponent));
}

/** The text of a value. The steps start at `min`, so the decimals come from both. */
export function formatSteppedValue(
  value: number,
  step: number,
  quantize: readonly number[],
  min = 0,
) {
  const text = value.toFixed(Math.min(8, Math.max(decimalPlaces(step), decimalPlaces(min))));
  return quantize.length && Number(text) !== value ? String(value) : text;
}

/** Normalizes detent entries into sorted, deduplicated entries within `[min, max]`. */
export function normalizeDetents(
  detents: readonly ValueDetent[] | undefined,
  min: number,
  max: number,
): NormalizedDetent[] {
  if (!detents || detents.length === 0) return [];
  const lo = Math.min(min, max);
  const hi = Math.max(min, max);
  const byValue = new Map<number, NormalizedDetent>();
  for (const item of detents) {
    const rawValue = typeof item === "number" ? item : item.value;
    if (!Number.isFinite(rawValue) || rawValue < lo || rawValue > hi) continue;
    const rawStrength = typeof item === "number" ? undefined : item.strength;
    const strength =
      rawStrength !== undefined && Number.isFinite(rawStrength) && rawStrength >= 0
        ? rawStrength
        : DETENT_PULL;
    const label = typeof item === "number" ? undefined : item.label;
    const prev = byValue.get(rawValue);
    if (!prev) {
      byValue.set(rawValue, {
        value: rawValue,
        strength,
        ...(label !== undefined ? { label } : {}),
      });
    } else {
      byValue.set(rawValue, {
        value: rawValue,
        strength: Math.max(prev.strength, strength),
        ...(label !== undefined || prev.label !== undefined ? { label: label ?? prev.label } : {}),
      });
    }
  }
  return [...byValue.values()].sort((a, b) => a.value - b.value);
}

/** Normalizes a `quantize` list into unique sorted finite numbers within `[min, max]`. */
export function normalizeQuantize(
  quantize: readonly number[] | undefined,
  min?: number,
  max?: number,
): number[] {
  if (!quantize || quantize.length === 0) return [];
  const finite = quantize.filter(Number.isFinite);
  if (finite.length === 0) return [];
  if (min !== undefined && max !== undefined) {
    const lo = Math.min(min, max);
    const hi = Math.max(min, max);
    const inRange = finite.filter((v) => v >= lo && v <= hi);
    const source = inRange.length > 0 ? inRange : finite.map((v) => clamp(v, lo, hi));
    return [...new Set(source)].sort((a, b) => a - b);
  }
  return [...new Set(finite)].sort((a, b) => a - b);
}

/** Snaps `value` to the closest entry in `quantize`. */
export function quantizeValue(
  value: number,
  quantize: readonly number[],
  min?: number,
  max?: number,
): number {
  const list = normalizeQuantize(quantize, min, max);
  if (list.length === 0) {
    return min !== undefined && max !== undefined
      ? clamp(value, Math.min(min, max), Math.max(min, max))
      : value;
  }
  let best = list[0]!;
  let bestDist = Math.abs(value - best);
  for (let i = 1; i < list.length; i += 1) {
    const candidate = list[i]!;
    const dist = Math.abs(value - candidate);
    if (dist < bestDist) {
      best = candidate;
      bestDist = dist;
    }
  }
  return best;
}

/** Steps by `delta` entries through a `quantize` list and stops at the ends. */
export function stepQuantized(
  current: number,
  delta: number,
  quantize: readonly number[],
  range?: { min: number; max: number },
): number {
  const list = normalizeQuantize(quantize, range?.min, range?.max);
  if (list.length === 0) return current;
  let index = 0;
  let bestDist = Math.abs(current - list[0]!);
  for (let i = 1; i < list.length; i += 1) {
    const dist = Math.abs(current - list[i]!);
    if (dist < bestDist) {
      index = i;
      bestDist = dist;
    }
  }
  return list[clamp(index + delta, 0, list.length - 1)]!;
}

/** Where a fill starts: the origin, or `min` without one. */
export const resolveOrigin = (origin: number | undefined, min: number, max: number) =>
  origin !== undefined && Number.isFinite(origin) ? clamp(origin, min, max) : min;

/** Resolves the spring-return target value on pointer release, or `null` when disabled. */
export function resolveReturnTarget(
  returnTo: ValueReturnTarget | undefined,
  min: number,
  max: number,
  origin?: number,
  quantize?: readonly number[],
): number | null {
  if (returnTo === undefined) return null;
  const lo = Math.min(min, max);
  const hi = Math.max(min, max);
  const resolvedOrigin = resolveOrigin(origin, lo, hi);
  const raw =
    returnTo === "origin"
      ? resolvedOrigin
      : Number.isFinite(returnTo)
        ? clamp(returnTo, lo, hi)
        : resolvedOrigin;
  if (quantize && quantize.length > 0) return quantizeValue(raw, quantize, lo, hi);
  return raw;
}

export interface DetentMatch {
  value: number;
  detent: NormalizedDetent | null;
}

/**
 * Evaluates a ratio on `[0, 1]` against normalized detents (magnetic pull in pixels) and falls
 * back to `quantize` or `step` snapping outside detent zones.
 */
export function applyDetent(
  ratio: number,
  detents: readonly NormalizedDetent[],
  options: {
    min: number;
    max: number;
    step?: number;
    taper?: ValueTaper;
    travel: number;
    quantize?: readonly number[];
  },
): DetentMatch {
  const lo = Math.min(options.min, options.max);
  const hi = Math.max(options.min, options.max);
  const travel = Math.max(1, options.travel);
  const clamped = clamp(ratio, 0, 1);

  let matched: NormalizedDetent | null = null;
  let bestPx = Infinity;
  for (const detent of detents) {
    const dRatio = valueToRatio(detent.value, lo, hi, options.taper);
    const distPx = Math.abs(clamped - dRatio) * travel;
    if (distPx <= detent.strength && distPx < bestPx) {
      bestPx = distPx;
      matched = detent;
    }
  }

  if (matched) {
    const value =
      options.quantize && options.quantize.length > 0
        ? quantizeValue(matched.value, options.quantize, lo, hi)
        : matched.value;
    return { value, detent: matched };
  }

  if (options.quantize && options.quantize.length > 0) {
    const raw = ratioToValue(clamped, lo, hi, 0, options.taper);
    return { value: quantizeValue(raw, options.quantize, lo, hi), detent: null };
  }

  return {
    value: ratioToValue(clamped, lo, hi, options.step ?? 1, options.taper),
    detent: null,
  };
}

/** Resolves a modulation tone name or CSS var token into a token color expression. */
export function resolveModulationTone(tone: string | undefined): string {
  switch (tone) {
    case undefined:
    case "default":
    case "signal":
      return "var(--signal)";
    case "info":
      return "var(--info)";
    case "warning":
      return "var(--warning)";
    case "success":
      return "var(--success)";
    case "destructive":
      return "var(--destructive)";
    case "muted":
      return "var(--muted-foreground)";
    default:
      return tone.startsWith("var(") ? tone : `var(--${tone}, var(--signal))`;
  }
}
