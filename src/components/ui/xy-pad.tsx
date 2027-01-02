"use client";
import "./xy-pad.css";
import * as React from "react";
import { NumberField } from "@/components/ui/number-field";
import { useLatest } from "@/hooks/use-latest";
import { useRafCallback } from "@/hooks/use-raf-callback";
import { useWheelRun } from "@/hooks/use-wheel-run";
import { useAnimationPlayer, type AnimationEngine } from "@/lib/animation/engine";
import { useMotion } from "@/lib/animation/runtime";
import type { MotionPreference } from "@/lib/animation/motion";
import { useProvidedControlSkin, type ControlSkin } from "@/lib/control-skin";
import {
  FINE_DRAG_FACTOR,
  applyDetent,
  formatSteppedValue,
  normalizeDetents,
  normalizeQuantize,
  quantizeValue,
  resolveModulationTone,
  resolveOrigin,
  resolveReturnTarget,
  snapValue,
  stepQuantized,
  valueToRatio,
  type NormalizedDetent,
  type ValueDetent,
  type ValueModulation,
  type ValuePickup,
  type ValueReturnTarget,
  type ValueTaper,
} from "@/lib/control-value";
import { clamp, logStep } from "@/lib/number";

export interface XYValue {
  x: number;
  y: number;
}
export type XYPadSize = "sm" | "md" | "lg";

/**
 * `instrument` has a surface and a puck to choose. `hardware` is a rubber slab with a ring over an LED, `neon` a lit
 * outline, `flat` a solid face and `minimal` a hairline frame with a dot.
 */
export type XYPadSkin = ControlSkin;

/**
 * Glass over a light (`backlit`), a printed panel (`etched`), a matrix that lights under the finger (`led`), a vector
 * screen (`scope`), a flat plugin with its values on the axes (`plugin`), or a joystick from above (`gimbal`).
 */
export type XYPadSurface = "backlit" | "etched" | "led" | "scope" | "plugin" | "gimbal";

/** A lit ring with a halo, a dished cap, a thin ring, a spot of light, or the ball of a joystick. */
export type XYPadPuck = "halo" | "sculpted" | "ring" | "beam" | "stick";

/** What the `sculpted` and `stick` pucks are made of. */
export type XYPadMaterial = "metal" | "plastic" | "rubber" | "glass";

export interface XYPadAxis {
  /** Its name, on the pad and for screen readers. */
  label?: string;
  min?: number;
  max?: number;
  step?: number;
  /** For Shift and an arrow, Page Up and Page Down. Ten steps by default. */
  largeStep?: number;
  /** How the travel maps to the value: `log` for a frequency. There a key moves a part of a decade, or its step when that is more. */
  taper?: ValueTaper;
  /** Goes right after the number: "%", "°". */
  unit?: string;
  /** The text of a value, on the pad and for screen readers. It wins over `unit`. */
  formatValue?: (value: number) => string;
  /** Values that hold a drag for a moment. Keys go past them. */
  detents?: readonly ValueDetent[];
  /** The only values it can have. */
  quantize?: readonly number[];
  /** Where its fill starts. */
  origin?: number;
  /** Where it springs back to on release. */
  returnTo?: ValueReturnTarget;
  /** A range that something else moves it in. Only drawn. */
  modulation?: ValueModulation;
  /** It cannot change, but it still has the focus and says its value. */
  locked?: boolean;
  /** What a press away from the handle does. `jump` by default. */
  pickup?: ValuePickup;
  /** It grows the other way: down, as on a screen, or to the left. */
  flip?: boolean;
}

export interface XYPadProps extends Omit<React.ComponentProps<"div">, "defaultValue" | "onChange"> {
  /** What it is a place in: an image or any drawing, under the handle. */
  children?: React.ReactNode;
  value?: XYValue;
  defaultValue?: XYValue;
  /** Every value while it moves, and the one Escape puts back. */
  onValueChange?: (value: XYValue) => void;
  /** Once, when a drag, a key, the wheel or a reset ends: the one step to undo. */
  onValueCommit?: (value: XYValue) => void;
  /** Where a double click goes. By default, where it started. */
  resetValue?: XYValue;
  /** From left to right. */
  xAxis?: XYPadAxis;
  /** From the bottom up. */
  yAxis?: XYPadAxis;
  label?: React.ReactNode;
  skin?: XYPadSkin;
  /** Only for the `instrument` skin, as `puckStyle`. */
  surfaceStyle?: XYPadSurface;
  /** Each surface brings its own. */
  puckStyle?: XYPadPuck;
  material?: XYPadMaterial;
  /** The side of the square: 160, 224 or 288 px, or a number of pixels. `--pad-ratio` changes its shape. */
  size?: XYPadSize | number;
  /** Divisions to each side. 0 hides the grid, as over a picture. */
  grid?: number;
  crosshair?: boolean;
  /** Both values under the pad, or two fields to type them. */
  showValue?: boolean | "fields";
  /** For the buttons of the fields. */
  increaseLabel?: string;
  decreaseLabel?: string;
  /** The names of the axes on the surface. By default, when the values are not under it. */
  axisLabels?: boolean;
  /** 0 to 2. */
  glow?: number;
  /** 0 to 2: the light under the `backlit` glass and the `led` matrix. */
  backlight?: number;
  /** 0 to 2: the shine on the pucks and on the glass. */
  highlight?: number;
  /** 0 to 16 dots that follow the handle in a drag. */
  trail?: number;
  disabled?: boolean;
  readOnly?: boolean;
  /** Locks both axes. */
  locked?: boolean;
  pickup?: ValuePickup;
  /** The wheel moves y, and sideways x. */
  wheel?: boolean;
  onDetentHit?: (axis: "x" | "y", detent: NormalizedDetent) => void;
  onLimitHit?: (axis: "x" | "y", edge: "min" | "max") => void;
  /** The handle gives a little at the ends. */
  limitFeedback?: boolean;
  /** Sends both values with a form, as `<name>-x` and `<name>-y`. */
  name?: string;
  form?: string;
  motion?: MotionPreference;
  /** What moves the handle, its lights and its trail: `gsap` for one. The nearest `AnimationProvider` by default. */
  animationEngine?: AnimationEngine;
  /** For the square. It wins over `size`. */
  areaClassName?: string;
  /** For the handle. A background replaces its face. */
  handleClassName?: string;
}

/** The puck each surface was drawn with, and the dots it leaves behind. */
const SURFACES = {
  backlit: { puck: "halo", trail: 8 },
  etched: { puck: "sculpted", trail: 0 },
  led: { puck: "ring", trail: 8 },
  scope: { puck: "beam", trail: 16 },
  plugin: { puck: "ring", trail: 0 },
  gimbal: { puck: "stick", trail: 0 },
} as const satisfies Record<XYPadSurface, { puck: XYPadPuck; trail: number }>;

/** Half of each handle, in pixels, until it can be measured. */
const HALF = {
  halo: 12,
  sculpted: 14,
  ring: 12,
  beam: 8,
  stick: 22,
  hardware: 14,
  neon: 10,
  flat: 10,
  minimal: 6,
} as const;

const SIDES = { sm: 160, md: 224, lg: 288 } as const satisfies Record<XYPadSize, number>;

/** The folds of the joystick's rubber: how far each one follows the stick, and its size. */
const BOOT = [
  [0.12, 64],
  [0.32, 48],
  [0.56, 34],
  [0.8, 22],
] as const;

/** How far the light of the halo reaches in a drag, for each pixel of its size. */
const HALO_REACH = 0.408;
/** The most the handle goes past an edge, in pixels, and the travel that counts, as a part of the pad. */
const STRETCH = 16;
const PAST = 0.4;
/** A damped spring, 4% over. The same one is in the style sheet. */
const SPRING =
  "linear(0, 0.0244, 0.087, 0.1738, 0.274, 0.3791, 0.4828, 0.5807, 0.6699, 0.7489, 0.8168, 0.8736, 0.92, 0.9567, 0.9848, 1.0055, 1.02, 1.0292, 1.0344, 1.0364, 1.0361, 1.0341, 1.031, 1.0272, 1.0232, 1.0191, 1.0153, 1.0117, 1.0085, 1.0058, 1.0034, 1.0015, 1)";
/** What lights up or gives under a finger. The style sheet fades the same ones. */
const LIGHTS = [
  "led-light",
  "wash",
  "plugin-light",
  "crosshair-clip",
  "tags",
  "halo-light",
  "handle-face",
  "handle-cast",
  "handle-sheen",
  "handle-shade",
]
  .map((name) => `[data-slot="xy-pad-${name}"]`)
  .join(",");
/** A press on one of these alone must not bring the focus ring. */
const MODIFIERS = new Set(["Shift", "Control", "Alt", "Meta"]);

const same = (left: XYValue, right: XYValue) => left.x === right.x && left.y === right.y;
const level = (value: number | undefined, most: number, usual: number) =>
  value === undefined || !Number.isFinite(value) ? usual : clamp(value, 0, most);

/** It gives less and less the further the pointer goes past an edge. */
function stretch(past: number, side: number) {
  const pull = Math.abs(past) * side * 0.55;
  return pull ? Math.sign(past) * ((pull * STRETCH) / (pull + STRETCH)) : 0;
}

/** A time or a size of the style sheet, as a number. */
function token(element: Element, name: string, usual: number) {
  const found = parseFloat(getComputedStyle(element).getPropertyValue(name));
  return Number.isFinite(found) ? found : usual;
}

function readAxis(axis: XYPadAxis = {}, name: string, locked: boolean, pickup: ValuePickup) {
  const min = Math.min(axis.min ?? 0, axis.max ?? 100);
  const max = Math.max(axis.min ?? 0, axis.max ?? 100);
  const step = axis.step ?? 1;
  const quantize = normalizeQuantize(axis.quantize, min, max);
  const format =
    axis.formatValue ??
    ((value: number) => formatSteppedValue(value, step, quantize, min) + (axis.unit ?? ""));
  return {
    label: axis.label ?? name,
    min,
    max,
    step,
    quantize,
    format,
    unit: axis.unit,
    flip: !!axis.flip,
    taper: axis.taper,
    largeStep: axis.largeStep ?? step * 10,
    detents: normalizeDetents(axis.detents, min, max),
    origin: axis.origin === undefined ? null : resolveOrigin(axis.origin, min, max),
    returnTo: resolveReturnTarget(axis.returnTo, min, max, axis.origin, quantize),
    modulation: axis.modulation,
    locked: locked || !!axis.locked,
    pickup: axis.pickup ?? pickup,
    /** Where a value is, from the left or from the bottom. */
    ratio: (value: number) => {
      const part = valueToRatio(value, min, max, axis.taper);
      return axis.flip ? 1 - part : part;
    },
    /** The nearest value it can have. */
    fit: (value: number) =>
      quantize.length ? quantizeValue(value, quantize, min, max) : snapValue(value, min, max, step),
  };
}
type Axis = ReturnType<typeof readAxis>;

/** One axis of a drag. All of it is in parts of the pad, from 0 to 1. */
interface Pull {
  live: boolean;
  at: number;
  /** How far the pointer went past an edge, with its sign. */
  past: number;
  /** With `catch`, the axis waits until the pointer passes over the handle. */
  caught: boolean;
  pointer: number;
  side: number;
}
interface Drag {
  pointer: number;
  from: XYValue;
  last: XYValue;
  changed: boolean;
  clientX: number;
  clientY: number;
  width: number;
  height: number;
  x: Pull;
  y: Pull;
}

function startPull(axis: Axis, live: boolean, onHandle: boolean, at: number, pointer: number) {
  const pull: Pull = { live, at, past: 0, caught: true, pointer, side: 0 };
  if (!live || onHandle || axis.pickup === "relative") return pull;
  if (axis.pickup === "jump") return { ...pull, at: pointer };
  const caught = Math.abs(pointer - at) <= 0.005;
  return { ...pull, at: caught ? pointer : at, caught, side: Math.sign(pointer - at) };
}
function movePull(pull: Pull, by: number) {
  if (!pull.live) return;
  if (!pull.caught) {
    pull.pointer += by;
    const from = pull.at;
    if (pull.side > 0 ? pull.pointer > from : pull.pointer < from) return;
    pull.caught = true;
    pull.at = clamp(pull.pointer, 0, 1);
    return;
  }
  const to = pull.at + pull.past + by;
  pull.at = clamp(to, 0, 1);
  pull.past = clamp(to - pull.at, -PAST, PAST);
}

/** Two values in one hand: drag the handle, or give each axis the focus and use the arrows. */
export function XYPad({
  value: given,
  defaultValue,
  onValueChange,
  onValueCommit,
  resetValue,
  children,
  xAxis,
  yAxis,
  label,
  skin: ownSkin,
  surfaceStyle = "backlit",
  puckStyle,
  material,
  size = "md",
  grid = children ? 0 : 4,
  crosshair = true,
  showValue = true,
  increaseLabel,
  decreaseLabel,
  axisLabels = !showValue,
  glow,
  backlight,
  highlight,
  trail,
  disabled = false,
  readOnly = false,
  locked = false,
  pickup = "jump",
  wheel = false,
  onDetentHit,
  onLimitHit,
  limitFeedback = true,
  name,
  form,
  motion: preference,
  animationEngine,
  areaClassName,
  handleClassName,
  style,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  ...props
}: XYPadProps) {
  const x = readAxis(xAxis, "X", locked, pickup);
  const y = readAxis(yAxis, "Y", locked, pickup);
  const axes = { x, y };
  const live = {
    x: !disabled && !readOnly && !x.locked,
    y: !disabled && !readOnly && !y.locked,
  };
  const interactive = live.x || live.y;

  const [own, setOwn] = React.useState(defaultValue ?? { x: x.min, y: y.min });
  const raw = given ?? own;
  const value = {
    x: x.quantize.length ? x.fit(raw.x) : clamp(raw.x, x.min, x.max),
    y: y.quantize.length ? y.fit(raw.y) : clamp(raw.y, y.min, y.max),
  };
  const [first] = React.useState(value);
  const change = (next: XYValue) => {
    if (!given) setOwn(next);
    onValueChange?.(next);
  };

  const [dragging, setDragging] = React.useState(false);
  const [hovered, setHovered] = React.useState(false);
  const [focused, setFocused] = React.useState<"x" | "y" | null>(null);
  const byHand = React.useRef(false);
  const lastAxis = React.useRef<"x" | "y">("x");
  const drag = React.useRef<Drag | null>(null);
  /** How far past an edge the last drag left it. */
  const pulled = React.useRef({ x: 0, y: 0 });
  const area = React.useRef<HTMLDivElement>(null);
  const face = React.useRef<HTMLSpanElement>(null);
  const dots = React.useRef<HTMLSpanElement>(null);
  const labelId = React.useId();

  const skin = useProvidedControlSkin(ownSkin) ?? "instrument";
  const { motion, motionStyle } = useMotion(preference);
  const player = useAnimationPlayer(animationEngine);
  const still = motion.config.reducedMotion;
  const surface = skin === "instrument" ? surfaceStyle : undefined;
  const puck = surface && (puckStyle ?? SURFACES[surface].puck);
  const cap = puck === "sculpted" || puck === "stick";
  const shine = level(glow, 2, 1);
  const halo =
    shine > 0 && (puck === "halo" || puck === "beam" || skin === "neon" || skin === "hardware");
  const trailCount = still
    ? 0
    : Math.round(level(trail, 16, surface ? SURFACES[surface].trail : Number(skin === "neon") * 8));
  const at = { x: x.ratio(value.x), y: y.ratio(value.y) };
  const text = { x: x.format(value.x), y: y.format(value.y) };

  /** A sign that starts again each time. */
  const cue = (
    element: HTMLElement,
    values: Record<string, readonly [string, string]>,
    time: number,
    ease: string,
  ) => {
    for (const property in values) player.stop(element, property);
    player.play(element, values, { duration: motion.scaleDuration(time), ease });
  };
  /** The light of a detent, when a value lands on it. */
  const hitDetent = (axis: "x" | "y", to: number) => {
    const detent = axes[axis].detents.find((each) => each.value === to);
    if (!detent) return;
    onDetentHit?.(axis, detent);
    if (still) return;
    const light = area.current?.querySelector<HTMLElement>(
      `[data-slot="xy-pad-detent"][data-axis="${axis}"][data-value="${to}"] > span`,
    );
    if (light) cue(light, { opacity: ["1", "0"], scale: ["1.5", "1"] }, 260, motion.easeCss);
  };
  /** The handle gives when an axis gets to an end, or when a key pushes against it. */
  const hitLimit = (from: XYValue, to: XYValue, pushed = false) => {
    if (!limitFeedback) return;
    for (const axis of ["x", "y"] as const) {
      const { min, max } = axes[axis];
      const edge = to[axis] >= max ? "max" : to[axis] <= min ? "min" : null;
      if (!edge || (from[axis] === to[axis] && !pushed)) continue;
      if (!still && face.current) cue(face.current, { scale: ["0.94", "1"] }, 280, SPRING);
      onLimitHit?.(axis, edge);
      return;
    }
  };

  const wheelRun = useWheelRun(raw, (next) => onValueCommit?.(next), same);
  /** A change that is whole at once: a key or a reset. An axis that it does not change keeps what it had. */
  const settle = (wanted: XYValue) => {
    wheelRun.finish();
    const next = {
      x: live.x && wanted.x !== raw.x ? x.fit(wanted.x) : raw.x,
      y: live.y && wanted.y !== raw.y ? y.fit(wanted.y) : raw.y,
    };
    if (same(next, raw)) {
      const past = (["x", "y"] as const).some(
        (axis) => wanted[axis] < axes[axis].min || wanted[axis] > axes[axis].max,
      );
      if (past) hitLimit(raw, next, true);
      return;
    }
    hitLimit(raw, next);
    change(next);
    if (next.x !== raw.x) hitDetent("x", next.x);
    if (next.y !== raw.y) hitDetent("y", next.y);
    onValueCommit?.(next);
  };

  const show = useRafCallback((next: XYValue, detents: [number | null, number | null]) => {
    change(next);
    if (detents[0] !== null) hitDetent("x", detents[0]);
    if (detents[1] !== null) hitDetent("y", detents[1]);
  });
  /** The value of a drag where its pointer is now. */
  const read = (now: Drag, only?: ValuePickup) => {
    const one = (axis: "x" | "y", travel: number) =>
      now[axis].live && now[axis].caught && (!only || axes[axis].pickup === only)
        ? applyDetent(axes[axis].flip ? 1 - now[axis].at : now[axis].at, axes[axis].detents, {
            ...axes[axis],
            travel,
          })
        : { value: raw[axis], detent: null };
    const [left, up] = [one("x", now.width), one("y", now.height)];
    const next = { x: left.value, y: up.value };
    const landed = (axis: "x" | "y", detent: NormalizedDetent | null) =>
      detent && next[axis] !== now.last[axis] ? detent.value : null;
    return {
      next,
      detents: [landed("x", left.detent), landed("y", up.detent)] as [number | null, number | null],
    };
  };

  const press = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || !interactive || drag.current) return;
    const pad = event.currentTarget;
    const box = pad.getBoundingClientRect();
    if (box.width < 1 || box.height < 1) return;
    event.preventDefault();
    wheelRun.finish();
    show.cancel();
    pad.setPointerCapture(event.pointerId);
    const onHandle = !!(event.target as Element).closest('[data-slot="xy-pad-handle"]');
    const across = clamp((event.clientX - box.left) / box.width, 0, 1);
    const up = clamp((box.bottom - event.clientY) / box.height, 0, 1);
    const now: Drag = {
      pointer: event.pointerId,
      from: raw,
      last: raw,
      changed: false,
      clientX: event.clientX,
      clientY: event.clientY,
      width: box.width,
      height: box.height,
      x: startPull(x, live.x, onHandle, at.x, across),
      y: startPull(y, live.y, onHandle, at.y, up),
    };
    if (!onHandle) {
      const { next, detents } = read(now, "jump");
      if (!same(next, raw)) {
        now.changed = true;
        hitLimit(raw, next);
        change(next);
        if (detents[0] !== null) hitDetent("x", detents[0]);
        if (detents[1] !== null) hitDetent("y", detents[1]);
      }
      now.last = next;
    }
    drag.current = now;
    setDragging(true);
    setFocused(null);
    byHand.current = true;
    pad
      .querySelector<HTMLElement>(`[role="slider"][data-axis="${lastAxis.current}"]`)
      ?.focus({ preventScroll: true });
    byHand.current = false;
  };
  const move = (event: React.PointerEvent<HTMLDivElement>) => {
    const now = drag.current;
    if (!now || event.pointerId !== now.pointer) return;
    const fine = event.shiftKey ? FINE_DRAG_FACTOR : 1;
    movePull(now.x, ((event.clientX - now.clientX) / now.width) * fine);
    movePull(now.y, ((now.clientY - event.clientY) / now.height) * fine);
    now.clientX = event.clientX;
    now.clientY = event.clientY;
    if (!still && limitFeedback) {
      const past = { x: stretch(now.x.past, now.width), y: -stretch(now.y.past, now.height) };
      event.currentTarget.style.setProperty("--xy-past-x", `${past.x}px`);
      event.currentTarget.style.setProperty("--xy-past-y", `${past.y}px`);
      pulled.current = past;
    }
    const { next, detents } = read(now);
    if (same(next, now.last)) return;
    hitLimit(now.last, next);
    now.last = next;
    now.changed = true;
    show(next, detents);
  };
  const release = (cancel: boolean) => {
    const now = drag.current;
    if (!now) return;
    if (cancel) show.cancel();
    else show.flush();
    drag.current = null;
    setDragging(false);
    const pad = area.current;
    pad?.style.removeProperty("--xy-past-x");
    pad?.style.removeProperty("--xy-past-y");
    if (pad?.hasPointerCapture(now.pointer)) pad.releasePointerCapture(now.pointer);
    if (cancel) return change(now.from);
    // An axis that was locked in the middle of the drag still springs back.
    const end = {
      x: now.x.live && x.returnTo !== null ? x.returnTo : now.last.x,
      y: now.y.live && y.returnTo !== null ? y.returnTo : now.last.y,
    };
    const back = !same(end, now.last);
    if (back) change(end);
    if (!same(end, now.from) || (back && now.changed)) onValueCommit?.(end);
  };

  /** Up and to the right give less on an axis that grows the other way. */
  const turned = (axis: "x" | "y", way: 1 | -1) => (axes[axis].flip ? (-way as 1 | -1) : way);
  const step = (axis: "x" | "y", from: number, way: 1 | -1, large: boolean) => {
    const { quantize, largeStep, step: small, min, max, taper } = axes[axis];
    const by = large ? largeStep : small;
    if (!quantize.length && taper === "log")
      return logStep(from, way * (large ? 10 : 1), by, min, max);
    if (!quantize.length) return from + way * by;
    const count = large ? Math.max(1, Math.round(largeStep / small)) : 1;
    return stepQuantized(from, way * count, quantize, { min, max });
  };
  /** Page Up and Page Down stop at a detent on their way. */
  const page = (axis: "x" | "y", way: 1 | -1) => {
    const from = value[axis];
    const to = step(axis, from, way, true);
    const stops = axes[axis].detents
      .map((each) => each.value)
      .filter((stop) => (way > 0 ? stop > from && stop < to : stop < from && stop > to));
    if (!stops.length || axes[axis].quantize.length) return to;
    return way > 0 ? Math.min(...stops) : Math.max(...stops);
  };
  const key = (event: React.KeyboardEvent, axis: "x" | "y") => {
    if (event.key === "Escape" && drag.current) {
      event.preventDefault();
      event.stopPropagation();
      return release(true);
    }
    if (drag.current || event.ctrlKey || event.metaKey || event.altKey) return;
    const { min, max } = axes[axis];
    const arrow = (which: "x" | "y", way: 1 | -1) =>
      [which, () => step(which, value[which], turned(which, way), event.shiftKey)] as const;
    const keys: Record<string, readonly ["x" | "y", () => number]> = {
      ArrowRight: arrow("x", 1),
      ArrowLeft: arrow("x", -1),
      ArrowUp: arrow("y", 1),
      ArrowDown: arrow("y", -1),
      PageUp: [axis, () => page(axis, 1)],
      PageDown: [axis, () => page(axis, -1)],
      Home: [axis, () => min],
      End: [axis, () => max],
    };
    const found = keys[event.key];
    if (!found || !live[found[0]]) return;
    event.preventDefault();
    settle({ ...raw, [found[0]]: found[1]() });
  };

  const turn = useLatest((event: WheelEvent) => {
    if (!interactive || drag.current) return;
    const up = Math.abs(event.deltaY) >= Math.abs(event.deltaX);
    const axis = up ? "y" : "x";
    const by = up ? -event.deltaY : event.deltaX;
    if (!by || !live[axis]) return;
    event.preventDefault();
    const from = wheelRun.last() ?? raw;
    const to = axes[axis].fit(
      step(axis, from[axis], turned(axis, by > 0 ? 1 : -1), event.shiftKey),
    );
    const next = { ...from, [axis]: to };
    wheelRun.notch(next);
    hitLimit(from, next, same(next, from));
    if (same(next, from)) return;
    change(next);
    hitDetent(axis, to);
  });
  React.useEffect(() => {
    const pad = area.current;
    if (!pad || !wheel) return;
    // React listens to the wheel in a way that cannot stop the page.
    const listen = (event: WheelEvent) => turn.current(event);
    pad.addEventListener("wheel", listen, { passive: false });
    return () => pad.removeEventListener("wheel", listen);
  }, [wheel, turn]);

  // Room around the square for half of the handle and its focus ring, whatever its size.
  React.useLayoutEffect(() => {
    const handle = face.current!;
    const root = area.current!.parentElement!;
    const measure = () => {
      root.style.setProperty("--xy-half-width", `${handle.offsetWidth / 2}px`);
      root.style.setProperty("--xy-half-height", `${handle.offsetHeight / 2}px`);
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(handle);
    return () => watch.disconnect();
  }, []);

  // The name of an axis goes to the other side while the handle is on it, and one value makes room for the other.
  React.useLayoutEffect(() => {
    const pad = area.current!;
    const { clientWidth: width, clientHeight: height } = pad;
    const left = width * at.x;
    const top = height * (1 - at.y);
    const reach = (face.current?.offsetWidth ?? 0) / 2 + 12;
    for (const each of pad.querySelectorAll<HTMLElement>('[data-slot="xy-pad-axis-label"]')) {
      const under =
        each.dataset.axis === "y"
          ? left < each.offsetWidth + reach && top < each.offsetHeight + reach
          : left > width - each.offsetWidth - reach && top > height - each.offsetHeight - reach;
      each.toggleAttribute("data-dodge", under);
    }
    if (surface !== "plugin") return;
    const tag = pad.querySelector<HTMLElement>('[data-slot="xy-pad-tag"][data-axis="y"]')!;
    pad.style.setProperty("--xy-tag-from", `${top > height - 24 ? tag.offsetWidth + 8 : 4}px`);
  }, [at.x, at.y, axisLabels, surface, text.x, text.y]);

  // With an engine of its own, the style sheet moves nothing: the handle goes from where it was, and each light from
  // what it showed.
  const settled = React.useRef(at);
  React.useLayoutEffect(() => {
    const before = settled.current;
    settled.current = { x: at.x, y: at.y };
    const pad = area.current!;
    if (player.engine === "css") return;
    const { x: pastX, y: pastY } = pulled.current;
    const ways = {
      "--xy-x": [before.x, at.x, ""],
      "--xy-y": [1 - before.y, 1 - at.y, ""],
      "--xy-past-x": [pastX, 0, "px"],
      "--xy-past-y": [pastY, 0, "px"],
    } as const;
    for (const [property, [from, to, unit]] of Object.entries(ways)) {
      if (dragging || still) player.stop(pad, property);
      else if (from !== to) {
        const spring = { duration: motion.scaleDuration(280), ease: SPRING };
        player.play(pad, { [property]: [from + unit, to + unit] }, spring);
      }
    }
    if (!dragging) pulled.current = { x: 0, y: 0 };
  }, [at.x, at.y, dragging, still, player, motion]);
  const shown = React.useRef(new WeakMap<Element, { opacity: string; transform: string }>());
  React.useLayoutEffect(() => {
    if (player.engine === "css") return;
    const time = motion.scaleDuration(dragging ? 120 : hovered || focused ? 180 : 220);
    for (const layer of area.current!.querySelectorAll<HTMLElement>(LIGHTS)) {
      const before = shown.current.get(layer);
      const from = {
        opacity: player.stop(layer, "opacity") ?? before?.opacity,
        transform: player.stop(layer, "transform") ?? before?.transform,
      };
      const { opacity, transform } = getComputedStyle(layer);
      const to = {
        opacity,
        transform: transform === "none" ? "matrix(1, 0, 0, 1, 0, 0)" : transform,
      };
      shown.current.set(layer, to);
      for (const property of ["opacity", "transform"] as const) {
        const start = from[property];
        if (still || start === undefined || start === to[property]) continue;
        player.play(
          layer,
          { [property]: [start, to[property]] },
          { duration: time, ease: motion.easeCss },
        );
      }
    }
  }, [
    hovered,
    dragging,
    focused,
    interactive,
    still,
    player,
    motion,
    skin,
    surface,
    puck,
    crosshair,
  ]);

  // Dot n is where the handle was n steps of time ago, at any refresh rate. A still finger gathers them under it.
  const place = useLatest(at);
  React.useEffect(() => {
    const pad = area.current;
    const trailing = [...(dots.current?.children ?? [])] as HTMLElement[];
    if (!dragging || !pad || !trailing.length) return;
    const every = Math.max(
      8,
      token(pad, surface === "scope" ? "--xy-scope-step" : "--xy-trail-step", 48),
    );
    const strength = token(pad, "--xy-trail-strength", 0.85);
    const fade = token(pad, "--xy-trail-fade", 260);
    const { offsetWidth: width, offsetHeight: height } = pad;
    // On the scope each dot is a line to the one before it. On the matrix they are the diodes the finger went over.
    const line =
      surface === "scope" ? (trailing[0]!.firstElementChild as HTMLElement).offsetWidth : 0;
    const pitch = surface === "led" ? token(pad, "--xy-led-pitch", 16) : 0;
    const diode = (where: number, side: number) => {
      const count = Math.max(1, Math.round(side / pitch));
      return ((clamp(Math.floor((where / side) * count), 0, count - 1) + 0.5) * side) / count;
    };
    for (const dot of trailing) {
      player.stop(dot, "opacity");
      dot.style.transition = "none";
      dot.style.opacity = "0";
    }
    const seen: { time: number; left: number; top: number }[] = [];
    let frame = requestAnimationFrame(function tick(time) {
      const past = (axis: "x" | "y") => parseFloat(pad.style.getPropertyValue(`--xy-past-${axis}`));
      const head = {
        time,
        left: width * place.current.x + (past("x") || 0),
        top: height * (1 - place.current.y) + (past("y") || 0),
      };
      seen.push(head);
      while (seen.length > 2 && seen[1]!.time < time - every * (trailing.length + 1)) seen.shift();
      let after = seen.length - 1;
      let lead = { left: head.left, top: head.top };
      trailing.forEach((dot, index) => {
        const when = time - every * (index + 1);
        while (after > 0 && seen[after - 1]!.time >= when) after -= 1;
        const next = seen[after]!;
        const before = seen[after - 1];
        if (!before) {
          dot.style.opacity = "0";
          return;
        }
        const part = (when - before.time) / Math.max(1, next.time - before.time);
        const left = before.left + (next.left - before.left) * part;
        const top = before.top + (next.top - before.top) * part;
        // Half as big at the tail.
        const scale = 1 - (0.5 * index) / Math.max(1, trailing.length - 1);
        if (line) {
          const [dx, dy] = [lead.left - left, lead.top - top];
          dot.style.transform = `translate(${left + dx / 2}px, ${top + dy / 2}px) rotate(${Math.atan2(dy, dx)}rad) scale(${(Math.hypot(dx, dy) + 2) / line}, ${scale})`;
          lead = { left, top };
        } else if (pitch) {
          dot.style.transform = `translate(${diode(left, width)}px, ${diode(top, height)}px)`;
        } else {
          dot.style.transform = `translate(${left}px, ${top}px) scale(${scale})`;
        }
        dot.style.opacity = String(strength * (1 - index / trailing.length));
      });
      frame = requestAnimationFrame(tick);
    });
    return () => {
      cancelAnimationFrame(frame);
      for (const dot of trailing) {
        const from = dot.style.opacity;
        const own = player.engine !== "css";
        dot.style.transition = own ? "none" : `opacity ${fade}ms var(--motion-ease)`;
        dot.style.opacity = "0";
        if (own)
          player.play(dot, { opacity: [from, "0"] }, { duration: fade, ease: motion.easeCss });
      }
    };
  }, [dragging, trailCount, surface, place, player, motion]);

  const divisions = Math.max(0, Math.floor(grid));
  const lines = Array.from({ length: Math.max(0, divisions - 1) }, (_, i) => (i + 1) / divisions);
  const hasOrigin = x.origin !== null || y.origin !== null;
  const side = typeof size === "number" ? size : SIDES[size];
  // The ball of the joystick grows with the pad.
  const stick = clamp(Math.round((side * 0.2) / 4) * 4, 40, 56);
  const half =
    puck === "stick" ? stick / 2 : HALF[puck ?? (skin as Exclude<typeof skin, "instrument">)];
  // Never less than the halo needs, so its light is not cut.
  const gutter = (measured: string) =>
    `round(up, max(calc(var(${measured}, ${half}px) + var(--focus-ring-offset) + var(--focus-ring-width)), ${halo ? `calc(var(--xy-halo-size) * var(--xy-halo-spread) * ${HALO_REACH})` : "0px"}, var(--_reach, 0px)), 4px)`;

  const span = (axis: Axis) => {
    const { modulation: by } = axis;
    if (!by) return { from: 0, to: 1, at: null };
    const ends = [axis.ratio(by.min), axis.ratio(by.max)];
    return {
      from: Math.min(...ends),
      to: Math.max(...ends),
      at: by.value === undefined ? null : axis.ratio(by.value),
    };
  };
  const spans = { x: span(x), y: span(y) };
  const tone = resolveModulationTone(x.modulation?.tone ?? y.modulation?.tone);

  const fill = <span data-slot="xy-pad-origin-fill" />;
  const slider = (axis: "x" | "y") => (
    <span
      role="slider"
      tabIndex={disabled ? -1 : 0}
      data-slot="xy-pad-axis"
      data-axis={axis}
      aria-label={axes[axis].label}
      aria-valuemin={axes[axis].min}
      aria-valuemax={axes[axis].max}
      aria-valuenow={value[axis]}
      aria-valuetext={`${axes[axis].label} ${text[axis]}`}
      aria-orientation={axis === "x" ? "horizontal" : "vertical"}
      aria-disabled={disabled || undefined}
      aria-readonly={readOnly || axes[axis].locked || undefined}
      onFocus={(event) =>
        setFocused(!byHand.current && event.currentTarget.matches(":focus-visible") ? axis : null)
      }
      onBlur={() => setFocused(null)}
      onKeyDown={(event) => {
        lastAxis.current = axis;
        if (!drag.current && !MODIFIERS.has(event.key)) setFocused(axis);
        key(event, axis);
      }}
    />
  );

  return (
    <div
      {...props}
      data-slot="xy-pad"
      data-skin={skin}
      data-animation-engine={player.engine === "css" ? undefined : player.engine}
      data-surface={surface}
      data-puck={puck}
      data-material={cap ? material : undefined}
      data-state={disabled ? "disabled" : interactive ? "ready" : "readonly"}
      data-locked={x.locked || y.locked || undefined}
      data-picture={children ? "" : undefined}
      data-hot={hovered || dragging || focused ? "" : undefined}
      data-hover={hovered && !dragging ? "" : undefined}
      data-dragging={dragging || undefined}
      style={
        {
          ...motionStyle,
          "--_stick": `${stick}px`,
          "--xy-gutter": gutter("--xy-half-width"),
          "--xy-gutter-y": gutter("--xy-half-height"),
          "--xy-grid": divisions,
          ...(glow !== undefined && { "--xy-glow": shine }),
          ...(backlight !== undefined && { "--xy-backlight": level(backlight, 2, 1) }),
          ...(highlight !== undefined && { "--xy-highlight": level(highlight, 2, 1) }),
          ...style,
        } as React.CSSProperties
      }
    >
      {label && (
        <span id={labelId} data-slot="xy-pad-label">
          {label}
        </span>
      )}
      <div
        ref={area}
        role="group"
        aria-label={ariaLabel}
        aria-labelledby={ariaLabel ? undefined : (ariaLabelledBy ?? (label ? labelId : undefined))}
        data-slot="xy-pad-area"
        className={areaClassName}
        style={
          {
            "--xy-x": at.x,
            "--xy-y": 1 - at.y,
            "--_from-x": x.origin === null ? Number(x.flip) : x.ratio(x.origin),
            "--_from-y": y.origin === null ? Number(!y.flip) : 1 - y.ratio(y.origin),
            "--_side": `${side}px`,
          } as React.CSSProperties
        }
        onPointerDown={press}
        onPointerMove={move}
        onPointerUp={(event) => drag.current?.pointer === event.pointerId && release(false)}
        onPointerCancel={(event) => drag.current?.pointer === event.pointerId && release(true)}
        onDoubleClick={(event) => {
          if (!interactive) return;
          event.preventDefault();
          settle(resetValue ?? defaultValue ?? first);
        }}
        onPointerEnter={(event) => interactive && event.pointerType !== "touch" && setHovered(true)}
        onPointerLeave={() => setHovered(false)}
      >
        {slider("x")}
        {slider("y")}
        <div aria-hidden="true" data-slot="xy-pad-drawing">
          {children && <div data-slot="xy-pad-picture">{children}</div>}
          {surface === "gimbal" && (
            <>
              <span data-slot="xy-pad-gate" />
              {BOOT.map(([follow, width]) => (
                <span
                  key={follow}
                  data-slot="xy-pad-boot"
                  style={{ "--_follow": follow } as React.CSSProperties}
                >
                  <span
                    data-slot="xy-pad-boot-ring"
                    style={{ "--_size": `${width}%` } as React.CSSProperties}
                  />
                </span>
              ))}
            </>
          )}
          {(x.modulation || y.modulation) && (
            <span
              data-slot="xy-pad-modulation"
              style={
                {
                  "--_tone": tone,
                  left: `${spans.x.from * 100}%`,
                  right: `${(1 - spans.x.to) * 100}%`,
                  bottom: `${spans.y.from * 100}%`,
                  top: `${(1 - spans.y.to) * 100}%`,
                } as React.CSSProperties
              }
            />
          )}
          {surface === "led" && (
            <>
              <span data-slot="xy-pad-led" />
              <span data-slot="xy-pad-led-light">
                {(crosshair ? ["column", "row", "pool"] : ["pool"]).map((window) => (
                  <span key={window} data-slot="xy-pad-led-window" data-window={window}>
                    <span data-slot="xy-pad-led-dots" />
                  </span>
                ))}
              </span>
            </>
          )}
          {skin === "flat" && <span data-slot="xy-pad-wash" />}
          {skin !== "neon" && (divisions > 0 || skin === "minimal") && (
            <span data-slot="xy-pad-grid-minor" />
          )}
          {skin !== "minimal" &&
            lines.map((line) => (
              <React.Fragment key={line}>
                <span data-slot="xy-pad-grid" data-axis="x" style={{ left: `${line * 100}%` }} />
                <span data-slot="xy-pad-grid" data-axis="y" style={{ top: `${line * 100}%` }} />
              </React.Fragment>
            ))}
          {surface === "plugin" ? (
            <span data-slot="xy-pad-plugin-light">{fill}</span>
          ) : (
            hasOrigin && fill
          )}
          {x.origin !== null && (
            <span
              data-slot="xy-pad-origin-axis"
              data-axis="x"
              style={{ left: `${x.ratio(x.origin) * 100}%` }}
            />
          )}
          {y.origin !== null && (
            <span
              data-slot="xy-pad-origin-axis"
              data-axis="y"
              style={{ bottom: `${y.ratio(y.origin) * 100}%` }}
            />
          )}
          {(spans.x.at ?? spans.y.at) !== null && (
            <span
              data-slot="xy-pad-modulation-value"
              style={
                {
                  "--_tone": tone,
                  left: `${(spans.x.at ?? at.x) * 100}%`,
                  bottom: `${(spans.y.at ?? at.y) * 100}%`,
                } as React.CSSProperties
              }
            />
          )}
        </div>
        {(["x", "y"] as const).map((axis) =>
          axes[axis].detents.map((detent) => (
            <span
              key={axis + detent.value}
              aria-hidden="true"
              data-slot="xy-pad-detent"
              data-axis={axis}
              data-value={detent.value}
              style={{
                [axis === "x" ? "left" : "bottom"]: `${axes[axis].ratio(detent.value) * 100}%`,
              }}
            >
              <span />
            </span>
          )),
        )}
        {crosshair && (
          <div aria-hidden="true" data-slot="xy-pad-crosshair-clip">
            <span data-slot="xy-pad-crosshair" data-axis="x" />
            <span data-slot="xy-pad-crosshair" data-axis="y" />
          </div>
        )}
        {surface === "plugin" ? (
          <span aria-hidden="true" data-slot="xy-pad-tags">
            {(["x", "y"] as const).map((axis) => (
              <span key={axis} data-slot="xy-pad-tag" data-axis={axis}>
                {axisLabels && <span data-slot="xy-pad-tag-name">{axes[axis].label}</span>}
                {text[axis]}
              </span>
            ))}
          </span>
        ) : (
          axisLabels &&
          (["x", "y"] as const).map((axis) => (
            <span key={axis} aria-hidden="true" data-slot="xy-pad-axis-label" data-axis={axis}>
              {axes[axis].label}
            </span>
          ))
        )}
        {trailCount > 0 && (
          <span ref={dots} aria-hidden="true" data-slot="xy-pad-trail">
            {Array.from({ length: trailCount }, (_, index) => (
              <span key={index}>
                <span data-slot="xy-pad-trail-dot" />
              </span>
            ))}
          </span>
        )}
        <span aria-hidden="true" data-slot="xy-pad-handle">
          {halo && (
            <span data-slot="xy-pad-halo">
              <span data-slot="xy-pad-halo-light" />
            </span>
          )}
          <span
            ref={face}
            data-slot="xy-pad-handle-face"
            data-focus-visible={focused ? "" : undefined}
            data-custom-fill={/(^|\s)bg-/.test(handleClassName ?? "") || undefined}
            className={handleClassName}
          >
            {(cap || skin === "hardware" || skin === "flat") && (
              <span data-slot="xy-pad-handle-cast" />
            )}
            <span data-slot="xy-pad-handle-sheen" />
            <span data-slot="xy-pad-handle-shade" />
            {(surface || skin === "hardware") && <span data-slot="xy-pad-handle-dot" />}
          </span>
        </span>
        {(x.locked || y.locked) && (
          <span aria-hidden="true" data-slot="xy-pad-lock">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
              <rect x="4" y="11" width="16" height="10" rx="2" />
              <path d="M8 11V7a4 4 0 0 1 8 0v4" />
            </svg>
          </span>
        )}
      </div>
      {showValue === "fields" ? (
        <div data-slot="xy-pad-fields">
          {(["x", "y"] as const).map((axis) => (
            <NumberField
              key={axis}
              label={axes[axis].label}
              value={value[axis]}
              min={axes[axis].min}
              max={axes[axis].max}
              step={axes[axis].step}
              largeStep={axes[axis].largeStep}
              taper={axes[axis].taper === "log" ? "log" : undefined}
              unit={axes[axis].unit}
              disabled={!live[axis]}
              increaseLabel={increaseLabel}
              decreaseLabel={decreaseLabel}
              onValueChange={(next) => {
                wheelRun.finish();
                change({ ...raw, [axis]: axes[axis].fit(next) });
              }}
              onValueCommit={(next) => onValueCommit?.({ ...raw, [axis]: axes[axis].fit(next) })}
            />
          ))}
        </div>
      ) : showValue ? (
        <output data-slot="xy-pad-value">
          {(["x", "y"] as const).map((axis) => (
            <span key={axis}>
              {axes[axis].label} <b>{text[axis]}</b>
            </span>
          ))}
        </output>
      ) : null}
      {name &&
        (["x", "y"] as const).map((axis) => (
          <input
            key={axis}
            type="hidden"
            data-slot="xy-pad-input"
            name={`${name}-${axis}`}
            form={form}
            value={value[axis]}
            disabled={disabled}
          />
        ))}
    </div>
  );
}
