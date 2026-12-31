"use client";
import "./material.css";
import "./skin-slider.css";
import * as React from "react";
import {
  Slider as Root,
  SliderControl,
  SliderIndicator,
  SliderThumb,
  SliderTrack,
  createSliderController,
  type SliderOptions,
  type SliderValueChangeDetails,
  type SliderValueChangeReason,
  type SliderValueCommitDetails,
} from "@ui-sdk/react/slider";
import { useLatest } from "@/hooks/use-latest";
import { useRafCallback } from "@/hooks/use-raf-callback";
import { useWheelRun } from "@/hooks/use-wheel-run";
import type { AnimationEngine } from "@/lib/animation/engine";
import { useEngineTransitions } from "@/lib/animation/engine-transitions";
import type { MotionPreference } from "@/lib/animation/motion";
import { withMotionStyle } from "@/lib/animation/motion-style";
import { useMotion } from "@/lib/animation/runtime";
import type { ControlSkin } from "@/lib/control-skin";
import {
  FINE_DRAG_FACTOR,
  applyDetent,
  formatSteppedValue,
  normalizeDetents,
  normalizeQuantize,
  quantizeValue,
  resolveModulationTone,
  resolveReturnTarget,
  snapValue,
  stepQuantized,
  valueToRatio,
  type NormalizedDetent,
  type ValueDetent,
  type ValueModulation,
  type ValuePickup,
  type ValueReturnTarget,
} from "@/lib/control-value";
import { clamp } from "@/lib/number";
import { cn } from "@/lib/utils";

/** The handle of a console, for the `instrument` skin. */
export type SliderCapStyle = "sculpted" | "flat" | "block" | "t-bar" | "line" | "dome" | "clear";
export type SliderMaterial = "theme" | "metal" | "plastic" | "rubber" | "glass";
export type SliderCapColor = "default" | "dark" | "light" | "signal";
export type SliderThumbVariant =
  | "square"
  | "pill"
  | "circular"
  | "rectangular"
  | "solid"
  | "ring"
  | "glass"
  | "diamond"
  | "notch"
  | "capsule";
export type SliderTrackVariant = "solid" | "gradient" | "segmented" | "rail";
export type SliderMark = { value: number; label?: React.ReactNode };
/** One every so many units, or a list of them. */
export type SliderDetents = number | readonly ValueDetent[];
type Value = number | number[];
type Slot<Tag extends "span" | "div" | "p"> = Omit<React.ComponentProps<Tag>, "children" | "ref">;

export type SkinSliderOptions<V extends Value = Value> = {
  /** `flat` is the look of the-kit. The behavior below works with every skin. */
  skin?: ControlSkin;
  /** `panel` puts the label and the value inside a tall rail. */
  appearance?: "default" | "panel";
  trackVariant?: SliderTrackVariant;
  /** For a `segmented` track. */
  segmentCount?: number;
  trackSize?: "sm" | "md" | "lg";
  /** Pixels, instead of `trackSize`. */
  fillThickness?: number;
  thumbVariant?: SliderThumbVariant;
  capStyle?: SliderCapStyle;
  material?: SliderMaterial;
  capColor?: SliderCapColor;
  /** From 0 to 2, the light on the handle. */
  highlight?: number;
  /** Pixels across the track and along it. Each `capStyle` has its limits. */
  capWidth?: number;
  capLength?: number;
  renderThumb?: (thumb: {
    value: number;
    isDragging: boolean;
    variant: "theme" | SliderThumbVariant;
    formattedValue: string;
  }) => React.ReactNode;
  /** A bubble over the handle. A panel has it inside, and shows it by default. */
  showValue?: boolean;
  valueFormat?: (value: number) => string;
  marks?: readonly SliderMark[];
  /** Values that hold a drag for a moment. */
  detents?: SliderDetents;
  /** How far they pull, in units of the value. 8 pixels by default. */
  detentPull?: number;
  onDetentHit?: (detent: NormalizedDetent) => void;
  /** The only values it can have. */
  quantize?: readonly number[];
  /** Where the fill starts, instead of `min`. */
  origin?: number;
  /** Where it goes back to when it is released. */
  returnTo?: ValueReturnTarget;
  /** A range that something else moves the value in. It is only drawn. */
  modulation?: ValueModulation;
  /** It keeps the focus and says its value, and nobody can move it. */
  locked?: boolean;
  /** What a press on the track does. */
  pickup?: ValuePickup;
  /** Where a double click goes. `defaultValue` or the first value by default. */
  resetValue?: V;
  wheel?: boolean;
  onLimitHit?: (edge: "min" | "max") => void;
  /** The pulse and the pull at the ends. */
  limitFeedback?: boolean;
  elastic?: boolean;
  /** What a handle does to the next one of a range. */
  thumbCollisionBehavior?: "push" | "swap" | "none";
  /** For a panel. */
  label?: React.ReactNode;
  tone?: "default" | "quiet" | "contrast";
  size?: "sm" | "md" | "lg";
  ticks?: boolean | number;
  renderValue?: (context: {
    value: V;
    formattedValue: string;
    isActive: boolean;
  }) => React.ReactNode;
  loading?: boolean;
  error?: React.ReactNode;
  labels?: string[];
  motion?: MotionPreference;
  /** What moves it: `gsap` for one. The nearest `AnimationProvider` by default. */
  animationEngine?: AnimationEngine;
  trackClassName?: string;
  sliderThumbClassName?: string;
  slotProps?: {
    track?: Slot<"div">;
    range?: Slot<"div">;
    thumb?: Slot<"div">;
    value?: Slot<"span">;
    label?: Slot<"span">;
    message?: Slot<"p">;
  };
};

/** Across the track and along it: the usual one, the least and the most. */
const CAPS: Record<SliderCapStyle, [width: number[], length: number[]]> = {
  sculpted: [
    [20, 28],
    [12, 20],
  ],
  flat: [
    [16, 24],
    [16, 24],
  ],
  block: [
    [20, 28],
    [12, 20],
  ],
  "t-bar": [
    [24, 32],
    [4, 12],
  ],
  line: [
    [20, 28],
    [4, 12],
  ],
  dome: [
    [20, 28],
    [20, 28],
  ],
  clear: [
    [20, 28],
    [12, 20],
  ],
};
/** A cap keeps to a grid of 4 pixels. */
const capSize = (size: number | undefined, [low = 0, high = 0]: number[]) =>
  size === undefined ? undefined : `${clamp(Math.round(size / 4) * 4, low, high)}px`;
const listed = (value: Value) => (Array.isArray(value) ? value : [value]);
const same = (a: readonly number[], b: readonly number[]) =>
  a.length === b.length && a.every((value, index) => value === b[index]);
/** How far a handle goes past an end, in pixels. */
const OVERSHOOT = 8;
/** What a panel gives, and how far outside it starts to. */
const STRETCH = 8;
const DEAD_ZONE = 32;

/** A step that lands on every one of these values, since the slider below only knows steps. */
function sharedStep(step: number, min: number, values: readonly number[]) {
  if (!(step > 0) || !values.length) return step;
  const SCALE = 1e6;
  let common = Math.round(step * SCALE);
  for (const value of values) {
    let rest = Math.round(Math.abs(value - min) * SCALE);
    while (rest) [common, rest] = [rest, common % rest];
  }
  return Math.max(1, common) / SCALE;
}

type Press = {
  pointer: number;
  index: number;
  /** The value of each handle before the press. */
  from: number[];
  length: number;
  /** The ratio at a point of the screen. */
  at: (event: { clientX: number; clientY: number }) => number;
  offset: number;
  /** For a press that does not jump: where the hand is, and where the value is. */
  hand: number;
  ratio: number;
  /** The side the hand comes from until it catches the value. */
  side: number;
  loose: boolean;
  reason: SliderValueChangeReason;
};

export type SkinSliderProps<V extends Value = Value> = SkinSliderOptions<V> &
  SliderOptions<V> &
  Omit<React.ComponentProps<typeof Root<V>>, keyof SliderOptions | "children"> & {
    skin: ControlSkin;
  };

export function SkinSlider<V extends Value = Value>({
  skin,
  appearance = "default",
  trackSize: givenSize,
  fillThickness,
  // A rail is a line. A size that is asked for needs a body.
  trackVariant = skin === "minimal" &&
  appearance !== "panel" &&
  givenSize === undefined &&
  fillThickness === undefined
    ? "rail"
    : "solid",
  segmentCount = 12,
  thumbVariant,
  capStyle: givenCap,
  material,
  capColor,
  highlight,
  capWidth,
  capLength,
  renderThumb,
  showValue,
  valueFormat,
  marks,
  detents,
  detentPull,
  onDetentHit,
  quantize,
  origin,
  returnTo,
  modulation,
  locked = false,
  pickup = "jump",
  resetValue,
  wheel = false,
  onLimitHit,
  limitFeedback = true,
  elastic = true,
  thumbCollisionBehavior = skin === "flat" ? "none" : "push",
  label,
  tone,
  size = "md",
  ticks = true,
  renderValue,
  loading = false,
  error,
  labels,
  motion,
  animationEngine,
  ref,
  trackClassName,
  sliderThumbClassName,
  slotProps,
  value: given,
  defaultValue,
  onValueChange,
  onValueCommit,
  min = 0,
  max = 100,
  step = 1,
  largeStep = step * 10,
  minStepsBetweenThumbs = 0,
  orientation = "horizontal",
  thumbAlignment = skin === "flat" && appearance !== "panel" ? "center" : "edge",
  disabled = false,
  readOnly = false,
  format,
  controller: outside,
  className,
  style,
  onKeyDownCapture,
  onKeyUpCapture,
  onBlurCapture,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  "aria-describedby": ariaDescribedBy,
  ...props
}: SkinSliderProps<V>) {
  const vertical = orientation === "vertical";
  const panel = appearance === "panel";
  const trackSize =
    givenSize ?? (skin === "minimal" || skin === "neon" || skin === "hardware" ? "sm" : undefined);
  const capStyle = givenCap ?? "sculpted";
  // The handle of a console is there in every skin for the one who asks for it.
  const shaped = [capColor, material, highlight, capWidth, capLength].some(
    (option) => option !== undefined && option !== "default" && option !== "theme",
  );
  const handle: ControlSkin =
    givenCap !== undefined || (shaped && skin !== "hardware") ? "instrument" : skin;
  const still = readOnly || locked || loading;
  const off = disabled || loading;
  const { motion: timing, motionStyle } = useMotion(motion);
  const reduced = timing.config.reducedMotion;
  const { root, drive } = useEngineTransitions(animationEngine, ref);

  const allowed = React.useMemo(() => normalizeQuantize(quantize, min, max), [quantize, min, max]);
  const stops = React.useMemo(() => {
    if (typeof detents !== "number") return normalizeDetents(detents, min, max);
    if (!(detents > 0)) return [];
    const count = Math.floor((max - min) / detents + 1e-9);
    return normalizeDetents(
      Array.from({ length: count + 1 }, (_, index) => min + index * detents),
      min,
      max,
    );
  }, [detents, min, max]);
  const nativeStep = React.useMemo(
    () =>
      sharedStep(allowed.length ? max - min : step, min, [
        ...allowed,
        ...stops.map((stop) => stop.value),
      ]),
    [allowed, stops, step, min, max],
  );
  const top = allowed.at(-1) ?? min + Math.floor((max - min) / nativeStep + 1e-9) * nativeStep;
  const settle = (value: number) =>
    allowed.length ? quantizeValue(value, allowed, min, max) : clamp(value, min, top);

  const [own, setOwn] = React.useState<Value>(
    () => defaultValue ?? (allowed.length ? allowed[0]! : min),
  );
  const raw: Value = given ?? own;
  const range = Array.isArray(raw);
  const values = listed(raw).map(settle);
  const shape = (list: readonly number[]) => (range ? [...list] : list[0]!) as V;
  const [first] = React.useState(values);
  const [controllerOwn] = React.useState(() => createSliderController<V>());
  const controller = outside ?? controllerOwn;

  const track = React.useRef<HTMLDivElement>(null);
  const control = React.useRef<HTMLDivElement>(null);
  const shell = React.useRef<HTMLDivElement>(null);
  const { root: panelRoot } = useEngineTransitions(animationEngine, shell);
  const thumbs = React.useRef<(HTMLElement | null)[]>([]);
  const press = React.useRef<Press | null>(null);
  const keys = React.useRef<{ from: number[]; thumb: number } | null>(null);
  const [held, setHeld] = React.useState<number | null>(null);
  const [springing, setSpringing] = React.useState(false);

  const text = (value: number) =>
    valueFormat?.(value) ??
    (typeof format === "function" ? format(value) : formatSteppedValue(value, step, allowed, min));

  /** Where every handle of a range is when one of them goes to `target`. */
  function place(list: readonly number[], index: number, target: number) {
    const next = [...list];
    const gap = minStepsBetweenThumbs * step;
    const last = next.length - 1;
    let at = index;
    if (thumbCollisionBehavior === "swap") {
      for (; at < last && target > next[at + 1]!; at++) next[at] = next[at + 1]!;
      for (; at > 0 && target < next[at - 1]!; at--) next[at] = next[at - 1]!;
    }
    const pushes = thumbCollisionBehavior === "push";
    const low = pushes ? min + gap * at : at ? next[at - 1]! + gap : min;
    const high = pushes ? top - gap * (last - at) : at < last ? next[at + 1]! - gap : top;
    if (low > high) return { list: [...list], index };
    next[at] = clamp(target, low, high);
    if (pushes) {
      for (let i = at + 1; i <= last; i++) next[i] = Math.max(next[i]!, next[i - 1]! + gap);
      for (let i = at - 1; i >= 0; i--) next[i] = Math.min(next[i]!, next[i + 1]! - gap);
    }
    return { list: next.map(settle), index: at };
  }

  const pulse = (index: number, edge: "min" | "max") => {
    const thumb = thumbs.current[index];
    if (reduced || !thumb) return;
    const way = (edge === "max" ? 1 : -1) * (vertical ? -1 : 1);
    drive(
      thumb.animate(
        {
          transform: ["none", vertical ? `translateY(${way * 3}px)` : `translateX(${way * 3}px)`],
          easing: "ease-out",
        },
        { duration: 90, iterations: 2, direction: "alternate" },
      ),
    );
  };
  const flash = (value: number) => {
    const light = track.current?.querySelector(
      `[data-slot="slider-detent"][data-value="${value}"] > span`,
    );
    if (light && !reduced)
      drive(
        light.animate(
          { opacity: [1, 0], scale: ["1.4", "1"] },
          { duration: 260, easing: "cubic-bezier(0.16, 1, 0.3, 1)" },
        ),
      );
  };

  /** Everything that moves it goes through here. */
  function move(
    list: readonly number[],
    index: number,
    reason: SliderValueChangeReason,
    event: Event,
  ) {
    const before = listed(controller.getValue());
    if (same(list, before)) return false;
    if (!controller.setValue(shape(list), { reason, event })) return false;
    const now = list[index]!;
    if (now !== before[index]) {
      const stop = stops.find((entry) => entry.value === now);
      if (stop) {
        flash(now);
        onDetentHit?.(stop);
      }
      const edge = now <= min ? "min" : now >= top ? "max" : null;
      if (edge) {
        if (limitFeedback) pulse(index, edge);
        onLimitHit?.(edge);
      }
    }
    return true;
  }
  const commit = (
    list: readonly number[],
    thumb: number,
    reason: SliderValueChangeReason,
    event: Event | undefined,
    source: "mouse" | "touch" | "pen" | "keyboard",
  ) =>
    onValueCommit?.(shape(list), {
      reason,
      event,
      thumb,
      source,
    } as unknown as SliderValueCommitDetails);

  // ── The hand ──
  const stretch = (past: number) => {
    const element = panel ? shell.current : thumbs.current[press.current?.index ?? 0];
    element?.style.setProperty("--slider-band", `${past}px`);
  };
  const drag = useRafCallback((event: PointerEvent, fine: boolean) => {
    const now = press.current;
    if (!now) return;
    const hand = now.at(event);
    let ratio: number;
    if (now.loose) {
      const moved = (hand - now.hand) * (fine ? FINE_DRAG_FACTOR : 1);
      now.hand = hand;
      now.ratio += moved;
      if (now.side) {
        // `ratio` follows the hand until it goes over the value.
        const there = valueToRatio(now.from[now.index]!, min, max);
        if (Math.sign(now.ratio - there) === now.side) return;
        now.side = 0;
      }
      now.ratio = clamp(now.ratio, 0, 1);
      ratio = now.ratio;
    } else ratio = hand - now.offset;
    const list = listed(controller.getValue());
    const wanted =
      now.reason === "drag" && stops.length
        ? applyDetent(
            ratio,
            detentPull === undefined
              ? stops
              : stops.map((stop) => ({
                  ...stop,
                  strength: (detentPull / (max - min)) * now.length,
                })),
            { min, max, step, travel: now.length, quantize: allowed },
          ).value
        : settle(
            allowed.length
              ? min + ratio * (max - min)
              : snapValue(min + ratio * (max - min), min, max, step),
          );
    const next = place(list, now.index, wanted);
    if (move(next.list, next.index, now.reason, event) && next.index !== now.index) {
      stretch(0);
      now.index = next.index;
      setHeld(next.index);
      controller.focus(next.index);
    }
    if (!elastic || !limitFeedback || reduced) return;
    const past = (ratio < 0 ? ratio : Math.max(0, ratio - 1)) * now.length;
    const far = Math.max(0, Math.abs(past) - (panel ? DEAD_ZONE : 0));
    const give = panel
      ? STRETCH * Math.sqrt(Math.min(far / 200, 1))
      : OVERSHOOT * (1 - 1 / (1 + far / 60));
    const mirrored = !vertical && getComputedStyle(track.current!).direction === "rtl";
    stretch(Math.sign(past) * give * (vertical || mirrored ? -1 : 1));
  });

  function begin(event: React.PointerEvent<HTMLDivElement>) {
    const box = track.current;
    if (event.button !== 0 || still || off || !box) return;
    if (event.currentTarget.querySelector("input:disabled")) return;
    event.stopPropagation();
    if (press.current) return;
    const { left, right, bottom, width, height } = box.getBoundingClientRect();
    const rtl = !vertical && getComputedStyle(box).direction === "rtl";
    const thumb = thumbs.current[0];
    const inset =
      thumbAlignment === "center" || !thumb
        ? 0
        : (vertical ? thumb.offsetHeight : thumb.offsetWidth) / 2;
    const length = Math.max(1, (vertical ? height : width) - inset * 2);
    const at = (point: { clientX: number; clientY: number }) =>
      ((vertical ? bottom - point.clientY : rtl ? right - point.clientX : point.clientX - left) -
        inset) /
      length;
    const from = listed(controller.getValue());
    const hand = at(event);
    const grabbed = thumbs.current.findIndex((one) => one?.contains(event.target as Node));
    let index = grabbed;
    if (index < 0) {
      const away = from.map((value) => Math.abs(valueToRatio(value, min, max) - hand));
      index = away.indexOf(Math.min(...away));
      // Stacked handles: the one on the side of the press.
      if (hand > valueToRatio(from[index]!, min, max)) index = away.lastIndexOf(away[index]!);
    }
    const there = valueToRatio(from[index]!, min, max);
    // A handle still on its way to its value is caught where it is seen, like a press on the rail.
    let taken = grabbed >= 0;
    if (taken) {
      const seen = thumbs.current[index]!.getBoundingClientRect();
      const center = at({
        clientX: seen.left + seen.width / 2,
        clientY: seen.top + seen.height / 2,
      });
      taken = Math.abs(center - there) * length <= (vertical ? seen.height : seen.width) / 2;
    }
    const loose = !taken && pickup !== "jump";
    press.current = {
      pointer: event.pointerId,
      index,
      from,
      length,
      at,
      offset: taken ? hand - there : 0,
      hand,
      ratio: pickup === "catch" ? hand : there,
      side: pickup === "catch" && Math.abs(hand - there) > 0.005 ? Math.sign(hand - there) : 0,
      loose,
      reason: !taken && !loose ? "track-press" : "drag",
    };
    notches.finish();
    setSpringing(false);
    event.preventDefault();
    controller.focus(index);
    event.currentTarget.setPointerCapture(event.pointerId);
    if (press.current.reason === "track-press") {
      // The handle travels to a press, and from there it goes with the hand.
      drag(event.nativeEvent, false);
      drag.flush();
      press.current.reason = "drag";
    } else setHeld(index);
  }
  function follow(event: React.PointerEvent<HTMLDivElement>) {
    if (press.current?.pointer !== event.pointerId) return;
    event.stopPropagation();
    if (held === null) setHeld(press.current.index);
    drag(event.nativeEvent, event.shiftKey);
  }
  function end(event: React.PointerEvent<HTMLDivElement>, cancelled = false) {
    const now = press.current;
    if (now?.pointer !== event.pointerId) return;
    event.stopPropagation();
    if (cancelled) drag.cancel();
    else drag.flush();
    stretch(0);
    press.current = null;
    setHeld(null);
    if (cancelled) {
      move(now.from, now.index, "restore", event.nativeEvent);
      return;
    }
    const target = resolveReturnTarget(returnTo, min, max, origin, allowed);
    if (target !== null) {
      setSpringing(true);
      move(
        place(listed(controller.getValue()), now.index, target).list,
        now.index,
        "drag",
        event.nativeEvent,
      );
    }
    const list = listed(controller.getValue());
    if (target !== null || !same(list, now.from))
      commit(
        list,
        now.index,
        "drag",
        event.nativeEvent,
        event.pointerType === "touch" || event.pointerType === "pen" ? event.pointerType : "mouse",
      );
  }
  function reset(event: React.MouseEvent) {
    if (still || off) return;
    const target = listed(resetValue ?? defaultValue ?? shape(first)).map(settle);
    const list = values.map((value, index) => target[index] ?? value);
    if (move(list, 0, "reset", event.nativeEvent))
      commit(list, 0, "reset", event.nativeEvent, "mouse");
  }

  // ── The wheel ──
  const wheeled = React.useRef<{ thumb: number; event: Event }>(undefined);
  const notches = useWheelRun<readonly number[]>(
    values,
    (list) =>
      commit(list, wheeled.current?.thumb ?? 0, "imperative", wheeled.current?.event, "mouse"),
    same,
  );
  const turn = useLatest((event: WheelEvent) => {
    const delta = event.deltaY || event.deltaX;
    if (event.ctrlKey || !delta || still || off || press.current) return;
    event.preventDefault();
    const list = listed(controller.getValue());
    const index = Math.max(
      0,
      thumbs.current.findIndex((thumb) => thumb?.contains(document.activeElement)),
    );
    const next = place(list, index, along(list[index]!, delta < 0 ? 1 : -1, event.shiftKey)).list;
    if (!move(next, index, "imperative", event)) return;
    wheeled.current = { thumb: index, event };
    notches.notch(next);
  });
  React.useEffect(() => {
    const element = control.current;
    if (!wheel || !element) return;
    const listener = (event: WheelEvent) => turn.current(event);
    element.addEventListener("wheel", listener, { passive: false });
    return () => element.removeEventListener("wheel", listener);
  }, [wheel, turn]);

  // ── The keys ──
  function along(value: number, way: number, far: boolean) {
    if (allowed.length)
      return stepQuantized(
        value,
        way * (far ? Math.max(1, Math.round(largeStep / step)) : 1),
        allowed,
      );
    const amount = far ? largeStep : step;
    // From between two steps it goes to the next one.
    const places = (value - min) / amount;
    const on = Math.abs(places - Math.round(places)) < 1e-6;
    return on || far
      ? snapValue(value + way * amount, min, max, step)
      : snapValue(
          min + (way > 0 ? Math.ceil(places) : Math.floor(places)) * amount,
          min,
          max,
          step,
        );
  }
  function onKey(event: React.KeyboardEvent<HTMLDivElement>) {
    onKeyDownCapture?.(event);
    const index = thumbs.current.findIndex((thumb) => thumb?.contains(event.target as Node));
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || index < 0)
      return;
    const rtl = !vertical && getComputedStyle(event.currentTarget).direction === "rtl";
    const list = listed(controller.getValue());
    const value = list[index]!;
    const targets: Record<string, () => number> = {
      ArrowUp: () => along(value, 1, event.shiftKey),
      ArrowDown: () => along(value, -1, event.shiftKey),
      ArrowRight: () => along(value, rtl ? -1 : 1, event.shiftKey),
      ArrowLeft: () => along(value, rtl ? 1 : -1, event.shiftKey),
      PageUp: () => along(value, 1, true),
      PageDown: () => along(value, -1, true),
      Home: () => (index ? list[index - 1]! : min),
      End: () => (index < list.length - 1 ? list[index + 1]! : top),
    };
    const target = targets[event.key];
    if (!target) return;
    event.preventDefault();
    event.stopPropagation();
    if (still || off || press.current) return;
    notches.finish();
    setSpringing(false);
    keys.current ??= { from: list, thumb: index };
    // From the keyboard a handle stops at the next one.
    const low = index ? list[index - 1]! + minStepsBetweenThumbs * step : min;
    const high = index < list.length - 1 ? list[index + 1]! - minStepsBetweenThumbs * step : top;
    const next = [...list];
    next[index] = settle(clamp(target(), Math.min(low, high), Math.max(low, high)));
    move(next, index, "step-key", event.nativeEvent);
  }
  function endKeys(event: React.SyntheticEvent) {
    const run = keys.current;
    if (!run) return;
    keys.current = null;
    const list = listed(controller.getValue());
    if (!same(list, run.from)) commit(list, run.thumb, "step-key", event.nativeEvent, "keyboard");
  }

  // ── What is drawn ──
  const span = Math.max(Number.EPSILON, max - min);
  const percent = (value: number) => clamp(((value - min) / span) * 100, 0, 100);
  const placed = (value: number): React.CSSProperties =>
    vertical ? { bottom: `${percent(value)}%` } : { insetInlineStart: `${percent(value)}%` };
  const between = (a: number, b: number): React.CSSProperties => {
    const amount = `${Math.abs(percent(b) - percent(a))}%`;
    return {
      ...placed(Math.min(a, b)),
      ...(vertical ? { height: amount } : { width: amount }),
    };
  };
  const zero = origin === undefined ? null : clamp(origin, min, max);
  const segments = clamp(Math.round(segmentCount) || 12, 2, 80);
  const variant = thumbVariant ?? "theme";
  const formatted = values.map(text).join("–");
  const name = ariaLabel ?? (typeof label === "string" ? label : undefined);
  const [errorId, labelId] = [React.useId(), React.useId()];
  const count = panel && ticks !== false ? (ticks === true ? panelTicks(span, step) : ticks) : 0;
  const { track: trackProps, range: rangeProps, thumb: thumbProps } = slotProps ?? {};

  const look = {
    ...motionStyle,
    "--fader-highlight": highlight === undefined ? undefined : clamp(highlight, 0, 2),
    "--fader-cap-width": capSize(capWidth, CAPS[capStyle][0]),
    "--fader-cap-length": capSize(capLength, CAPS[capStyle][1]),
    "--slider-track-size": fillThickness === undefined ? undefined : `${fillThickness}px`,
    "--slider-segments": segments,
  } as React.CSSProperties;

  const slider = (
    <Root<V>
      {...(props as object)}
      {...root}
      data-slot="slider"
      data-skin={skin}
      data-machined={skin === "flat" && handle === "flat" ? undefined : ""}
      data-handle={handle}
      data-cap-style={capStyle}
      data-material={material === "theme" ? undefined : material}
      data-cap-color={capColor === "default" ? undefined : capColor}
      data-track-size={trackSize}
      data-track-variant={trackVariant}
      data-marks={marks?.length ? "" : undefined}
      data-detents={stops.length ? "" : undefined}
      data-bubble={showValue && !panel ? "" : undefined}
      data-locked={locked || undefined}
      data-held={held === null ? undefined : ""}
      data-springing={springing || undefined}
      className={panel ? undefined : className}
      style={panel ? look : withMotionStyle(look, style)}
      value={shape(values)}
      onValueChange={(next, details: SliderValueChangeDetails) => {
        let list = listed(next).map(settle);
        // A screen reader moves it by the step of the native input, which can be finer than a value.
        if (details.reason === "accessibility-adjust" && details.thumb !== null) {
          const at = details.thumb;
          const way = Math.sign(listed(next)[at]! - values[at]!);
          list = values.map((value, index) => (index === at ? along(value, way, false) : value));
        }
        if (same(list, values)) {
          details.cancel();
          return;
        }
        if (given === undefined) setOwn(range ? list : list[0]!);
        onValueChange?.(shape(list), details);
      }}
      onValueCommit={(next, details: SliderValueCommitDetails) =>
        details.reason === "accessibility-adjust" && onValueCommit?.(next, details)
      }
      controller={controller}
      min={min}
      max={max}
      step={nativeStep}
      largeStep={largeStep}
      orientation={orientation}
      thumbAlignment={thumbAlignment}
      disabled={off}
      readOnly={readOnly || locked}
      format={text}
      onKeyDownCapture={onKey}
      onKeyUpCapture={(event: React.KeyboardEvent<HTMLDivElement>) => {
        onKeyUpCapture?.(event);
        endKeys(event);
      }}
      onBlurCapture={(event: React.FocusEvent<HTMLDivElement>) => {
        onBlurCapture?.(event);
        endKeys(event);
      }}
      aria-label={values.length > 1 && !ariaLabelledBy ? name : undefined}
      aria-labelledby={values.length > 1 ? ariaLabelledBy : undefined}
    >
      <SliderControl
        ref={control}
        onPointerDownCapture={begin}
        onPointerMoveCapture={follow}
        onPointerUpCapture={end}
        onPointerCancelCapture={(event: React.PointerEvent<HTMLDivElement>) => end(event, true)}
        onLostPointerCapture={(event: React.PointerEvent<HTMLDivElement>) => end(event, true)}
        onDoubleClick={reset}
      >
        <SliderTrack
          {...trackProps}
          ref={track}
          className={cn(trackClassName, trackProps?.className)}
        >
          <span aria-hidden="true" data-slot="slider-range-clip">
            {zero === null || values.length > 1 ? (
              <SliderIndicator {...rangeProps} />
            ) : (
              <span
                {...rangeProps}
                data-slot="slider-indicator"
                data-origin=""
                style={{ ...between(zero, values[0]!), ...rangeProps?.style }}
              />
            )}
          </span>
          {zero !== null && (
            <span aria-hidden="true" data-slot="slider-origin" style={placed(zero)} />
          )}
          {modulation && (
            <>
              <span
                aria-hidden="true"
                data-slot="slider-modulation"
                style={{
                  background: resolveModulationTone(modulation.tone),
                  ...between(modulation.min, modulation.max),
                }}
              />
              {modulation.value !== undefined && (
                <span
                  aria-hidden="true"
                  data-slot="slider-modulation-value"
                  style={{
                    background: resolveModulationTone(modulation.tone),
                    ...placed(modulation.value),
                  }}
                />
              )}
            </>
          )}
          {marks?.map(
            (mark) =>
              mark.value >= min &&
              mark.value <= max && (
                <span
                  key={mark.value}
                  aria-hidden="true"
                  data-slot="slider-mark"
                  data-end={
                    percent(mark.value) <= 2 ? "min" : percent(mark.value) >= 98 ? "max" : undefined
                  }
                  style={placed(mark.value)}
                >
                  <span>{mark.label ?? mark.value}</span>
                </span>
              ),
          )}
          {stops.map((stop) => (
            <span
              key={stop.value}
              aria-hidden="true"
              data-slot="slider-detent"
              data-value={stop.value}
              style={placed(stop.value)}
            >
              <span />
            </span>
          ))}
          {values.map((value, index) => (
            <SliderThumb
              key={index}
              {...thumbProps}
              index={index}
              ref={(thumb: HTMLDivElement | null) => {
                thumbs.current[index] = thumb;
              }}
              data-thumb-variant={variant}
              data-dragging={held === index ? "" : undefined}
              className={cn(sliderThumbClassName, thumbProps?.className)}
              aria-label={
                labels?.[index] ??
                (values.length > 1 && name
                  ? `${name} ${index + 1}`
                  : ariaLabelledBy
                    ? undefined
                    : name)
              }
              aria-labelledby={values.length === 1 ? ariaLabelledBy : undefined}
              aria-describedby={error ? errorId : ariaDescribedBy}
            >
              {variant === "theme" && <span aria-hidden="true" data-slot="slider-thumb-cast" />}
              <span aria-hidden="true" data-slot="slider-thumb-adornment">
                {renderThumb?.({
                  value,
                  isDragging: held === index,
                  variant,
                  formattedValue: text(value),
                })}
              </span>
              <span aria-hidden="true" data-slot="slider-thumb-sheen" />
              {showValue && !panel && (
                <span {...slotProps?.value} aria-hidden="true" data-slot="slider-value-bubble">
                  {text(value)}
                </span>
              )}
            </SliderThumb>
          ))}
          {locked && (
            <svg aria-hidden="true" data-slot="slider-lock" viewBox="0 0 24 24">
              <rect x="6" y="11" width="12" height="8" rx="1.5" />
              <path d="M9 11V8.5a3 3 0 0 1 6 0V11" />
            </svg>
          )}
        </SliderTrack>
      </SliderControl>
    </Root>
  );
  if (!panel) return slider;
  return (
    <div
      {...panelRoot}
      data-slot="slider-panel"
      data-skin={skin}
      data-machined={skin === "flat" ? undefined : ""}
      data-tone={tone}
      data-size={size}
      data-loading={loading || undefined}
      data-invalid={error ? "" : undefined}
      data-held={held === null ? undefined : ""}
      aria-busy={loading || undefined}
      className={typeof className === "function" ? undefined : className}
      data-orientation={orientation}
      style={
        {
          ...motionStyle,
          "--slider-at": percent(values.at(-1)!) / 100,
          "--slider-near": percent(values.at(-1)!) > 75 ? 1 : 0,
          "--slider-label": typeof label === "string" ? label.length : 0,
          "--slider-value": showValue === false ? 0 : formatted.length,
          ...(typeof style === "function" ? undefined : style),
        } as React.CSSProperties
      }
    >
      <div data-slot="slider-panel-visual">
        {slider}
        {count > 0 && (
          <span aria-hidden="true" data-slot="slider-panel-ticks">
            {Array.from({ length: Math.min(9, count) }, (_, index) => {
              const at = (index + 1) / (Math.min(9, count) + 1);
              return (
                <span
                  key={index}
                  style={
                    vertical
                      ? { bottom: `${at * 100}%` }
                      : ({ insetInlineStart: `${at * 100}%`, "--_x": at } as React.CSSProperties)
                  }
                />
              );
            })}
          </span>
        )}
        {label != null && (
          <span
            {...slotProps?.label}
            id={labelId}
            aria-hidden="true"
            data-slot="slider-panel-label"
          >
            {label}
          </span>
        )}
        {showValue !== false && (
          <span {...slotProps?.value} aria-hidden="true" data-slot="slider-panel-value">
            {renderValue?.({
              value: shape(values),
              formattedValue: formatted,
              isActive: held !== null,
            }) ?? formatted}
          </span>
        )}
      </div>
      {error && (
        <p {...slotProps?.message} id={errorId} role="alert" data-slot="slider-panel-message">
          {error}
        </p>
      )}
    </div>
  );
}

/** One for each step when there are few, and nine when there are many. */
function panelTicks(span: number, step: number) {
  const steps = span / step;
  return steps <= 10 ? Math.floor(steps) - 1 : 9;
}
