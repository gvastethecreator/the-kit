"use client";
import "@/lib/material.css";
import "./number-field.css";
import * as React from "react";
import { useFieldControl } from "@ui-sdk/react/field";
import { useGesture, type GestureProps } from "@/hooks/use-gesture";
import { useLatest } from "@/hooks/use-latest";
import type { AnimationEngine } from "@/lib/animation/engine";
import { useEngineTransitions } from "@/lib/animation/engine-transitions";
import type { MotionPreference } from "@/lib/animation/motion";
import { useMotion } from "@/lib/animation/runtime";
import { useControlSkin, type ControlSkin } from "@/lib/control-skin";
import { evaluateExpression, ExpressionError } from "@/lib/expression";
import { clamp, logKeys, logRatio, logStep, plain, readNumber, snap } from "@/lib/number";

/** Pixels to drag for each step. */
const PIXELS = 4;
/** What a press moves before it is a drag, in pixels. */
const CLICK = 3;
/** How far the number goes past an end, in pixels. */
const GIVE = 8;
/** A button held down waits, and then goes on by itself. In milliseconds. */
const WAIT = 380;
const REPEAT = 55;
/** Numbers of a stepper that are drawn on each side of the one it shows. */
const ROLL = 60;

export type NumberFieldSize = "sm" | "md" | "lg";
export type NumberFieldSurface = "default" | "outline" | "ghost" | "raised" | "display" | "glass";
export type NumberFieldMeter = "none" | "fill" | "marker";
export type NumberFieldUnit = "ms" | "s" | "Hz" | "kHz" | "px" | "%";
export type NumberFieldVariant = "field" | "inline" | "slider";
export type NumberFieldStepperVariant = "default" | "quiet" | "outlined";
export interface NumberRangeValue {
  start: number;
  end: number;
}

const UNITS: Record<NumberFieldUnit, { of: string; is: number }> = {
  ms: { of: "time", is: 0.001 },
  s: { of: "time", is: 1 },
  Hz: { of: "frequency", is: 1 },
  kHz: { of: "frequency", is: 1000 },
  px: { of: "length", is: 1 },
  "%": { of: "length", is: 0.01 },
};
const isUnit = (unit: string | undefined): unit is NumberFieldUnit =>
  unit !== undefined && Object.hasOwn(UNITS, unit);

/** `NaN` when one cannot become the other. `reference` is the length that is 100 %. */
export function convertNumberUnit(
  value: number,
  from: NumberFieldUnit,
  to: NumberFieldUnit,
  reference?: number,
) {
  if (from === to) return value;
  if (UNITS[from].of !== UNITS[to].of) return NaN;
  if ((from === "%" || to === "%") && !(reference && reference > 0)) return NaN;
  const size = (unit: NumberFieldUnit) => UNITS[unit].is * (unit === "%" ? reference! : 1);
  return (value * size(from)) / size(to);
}

type KeyProps = React.ComponentProps<"button">;
export interface NumberFieldOptions extends Omit<
  React.ComponentProps<"div">,
  "children" | "defaultValue" | "onChange" | "prefix" | "ref"
> {
  ref?: React.Ref<HTMLDivElement>;
  label?: React.ReactNode;
  min?: number;
  max?: number;
  step?: number;
  /** For Shift and an arrow, Page Up and Page Down. Ten steps by default. */
  largeStep?: number;
  /**
   * `log` gives each decade the same room, for a frequency or a time, and needs a `min` above 0. There a key and a
   * drag move a part of a decade, or the step when that is more.
   */
  taper?: "linear" | "log";
  /** Goes right after the number: "px", "%". */
  unit?: string;
  /** The ones a person can change to. The value stays in `unit`. */
  units?: readonly NumberFieldUnit[];
  displayUnit?: NumberFieldUnit;
  onUnitChange?: (unit: NumberFieldUnit) => void;
  /** The length that is 100 %, to go from "px" to "%". */
  unitReference?: number;
  /** How it is written while nobody types: "1,35". It has to read back as the same number. */
  formatValue?: (value: number) => string;
  /** The same, with the format of the language: `{ style: "currency", currency: "EUR" }`. */
  formatOptions?: Intl.NumberFormatOptions;
  prefix?: React.ReactNode;
  suffix?: React.ReactNode;
  disabled?: boolean;
  readOnly?: boolean;
  /** Its value cannot change yet. Without a value it keeps its place. */
  loading?: boolean;
  required?: boolean;
  name?: string;
  form?: string;
  error?: React.ReactNode;
  increaseLabel?: string;
  decreaseLabel?: string;
  unitLabel?: string;
  /** What it says when it cannot read what was typed. By default, what is wrong and where. */
  invalidLabel?: string;
  /** `flat` is the look of the-kit. `instrument` has a machined key on each side. */
  skin?: ControlSkin;
  size?: NumberFieldSize;
  surface?: NumberFieldSurface;
  /** `stepper` is for a few whole units: its digits roll. */
  appearance?: "input" | "stepper";
  /** `inline` has no box until it is used, and `slider` fills it up to the value. A `stepper` has its own three. */
  variant?: NumberFieldVariant | NumberFieldStepperVariant;
  /** Reads arithmetic: "120 / 3", "+10%". */
  expression?: boolean;
  /** The number can be dragged sideways too: finer with Shift and coarser with Ctrl. */
  scrub?: boolean;
  /** Pixels for each step. */
  scrubSensitivity?: number;
  /** The give at the ends of a drag. On by default with `scrub`. */
  limitFeedback?: boolean;
  onLimitHit?: (edge: "min" | "max") => void;
  /** Where it is between `min` and `max`. `fill` by default with `scrub`. */
  meter?: NumberFieldMeter;
  /** The meter starts from the middle. */
  bipolar?: boolean;
  /** What moves its digits and its meter: `gsap` for one. The nearest `AnimationProvider` by default. */
  animationEngine?: AnimationEngine;
  motion?: MotionPreference;
  slotProps?: {
    decrement?: KeyProps;
    value?: React.ComponentProps<"span">;
    track?: React.ComponentProps<"span">;
    increment?: KeyProps;
    error?: React.ComponentProps<"p">;
  };
}
export type NumberFieldSingleProps = Partial<GestureProps<number>> &
  NumberFieldOptions & { range?: false; defaultValue?: number };
export type NumberFieldRangeProps = Partial<GestureProps<NumberRangeValue>> &
  Omit<NumberFieldOptions, "appearance" | "bipolar"> & {
    /** A start and an end, which do not cross. */
    range: true;
    /** From `min` to `max` by default. */
    defaultValue?: NumberRangeValue;
    startLabel?: string;
    endLabel?: string;
  };
export type NumberFieldProps = NumberFieldSingleProps | NumberFieldRangeProps;

/** An exact number: type it, use the arrows, hold a button down, or drag its label sideways. */
export function NumberField(props: NumberFieldProps) {
  return props.range ? <RangeField {...props} /> : <SingleField {...props} />;
}

/** The further it is pulled, the less it gives. */
const give = (pixels: number) => {
  const far = Math.abs(pixels) * 0.55;
  return (Math.sign(pixels) * GIVE * far) / (GIVE + far);
};

/** Goes back to its first value with the form around it. */
function useFormReset(ref: React.RefObject<HTMLElement | null>, reset: () => void) {
  const latest = useLatest(reset);
  React.useEffect(() => {
    const form = ref.current?.closest("form");
    if (!form) return;
    let timer = 0;
    // The browser says it before it puts the fields back.
    const wait = () => {
      timer = window.setTimeout(() => latest.current());
    };
    form.addEventListener("reset", wait);
    return () => {
      form.removeEventListener("reset", wait);
      window.clearTimeout(timer);
    };
  }, [ref, latest]);
}

const ids = (...all: unknown[]) => all.filter(Boolean).join(" ") || undefined;
const isPart = (min: number, max: number) => Number.isFinite(max - min) && max > min;
/** Where a value is between the ends, from 0 to 1. */
const partOf = (value: number, min: number, max: number, log: boolean) =>
  clamp(log ? logRatio(value, min, max) : (value - min) / (max - min), 0, 1);

function SingleField({
  range: _range,
  label,
  value,
  defaultValue,
  onValueChange,
  onValueCommit,
  min: givenMin,
  max: givenMax,
  step = 1,
  largeStep = step * 10,
  taper,
  unit: givenUnit,
  units,
  displayUnit,
  onUnitChange,
  unitReference,
  formatValue,
  formatOptions,
  prefix,
  suffix,
  disabled: ownDisabled,
  readOnly,
  loading,
  required,
  name: ownName,
  form,
  error,
  id,
  increaseLabel = "Increase",
  decreaseLabel = "Decrease",
  unitLabel = "Unit",
  invalidLabel,
  skin: ownSkin,
  size,
  surface: ownSurface,
  appearance,
  variant,
  expression,
  scrub,
  scrubSensitivity = PIXELS,
  limitFeedback = scrub,
  onLimitHit,
  meter: ownMeter,
  bipolar,
  animationEngine,
  motion,
  slotProps,
  onScrub,
  ref,
  className,
  style,
  "aria-label": ariaLabel,
  "aria-labelledby": labelledBy,
  "aria-describedby": describedBy,
  "aria-invalid": invalid,
  ...props
}: NumberFieldSingleProps & { onScrub?: (scrubbing: boolean) => void }) {
  const own = React.useId();
  const field = useFieldControl();
  const inputId = id ?? own;
  const disabled = ownDisabled || field?.disabled;
  const name = ownName ?? field?.name;
  const stepper = appearance === "stepper";
  const min = givenMin ?? (stepper ? 0 : -Infinity);
  const max = givenMax ?? (stepper ? 99 : Infinity);
  const log = taper === "log";
  if (log && !(min > 0)) throw new RangeError("A log taper needs min > 0.");
  const skin = useControlSkin(ownSkin) === "instrument" ? "instrument" : "flat";
  /** A key on each side, and not two arrows at the end. */
  const sides = stepper || skin === "instrument";
  const { motion: timing, motionStyle } = useMotion(motion);
  const { root, drive } = useEngineTransitions(animationEngine, ref);

  const first = clamp(defaultValue ?? (stepper ? 1 : 0), min, max);
  const [kept, setKept] = React.useState(first);
  const change = (next: number) => {
    if (value === undefined) setKept(next);
    onValueChange?.(next);
  };
  const gesture = useGesture({ value: value ?? kept, onValueChange: change, onValueCommit });
  const now = gesture.value;
  /** Nothing to show yet. */
  const waiting = loading && value === undefined && defaultValue === undefined;
  const locked = disabled || readOnly || loading;

  const [text, setText] = React.useState<string | null>(null);
  const [problem, setProblem] = React.useState<string | null>(null);
  const [focused, setFocused] = React.useState(false);
  const [scrubbing, setScrubbing] = React.useState(false);
  const input = React.useRef<HTMLInputElement>(null);
  const readout = React.useRef<HTMLSpanElement>(null);
  const drag = React.useRef<{
    x: number;
    from: number;
    moved: number;
    travel: number;
    edge: "min" | "max" | null;
    readout: boolean;
  } | null>(null);
  const dragged = React.useRef(false);
  const stop = React.useRef<(() => void) | null>(null);
  React.useEffect(() => () => stop.current?.(), []);
  useFormReset(input, () => {
    setText(null);
    setProblem(null);
    if (value === undefined && kept !== first) change(first);
  });

  const base = givenUnit ?? units?.[0];
  const choices =
    units && isUnit(base)
      ? [...new Set([base, ...units])].filter((other) =>
          Number.isFinite(convertNumberUnit(1, base, other, unitReference)),
        )
      : [];
  const [chosen, setChosen] = React.useState(displayUnit);
  const wanted = displayUnit ?? chosen;
  const unit = wanted && choices.includes(wanted) ? wanted : base;
  const converted = isUnit(base) && isUnit(unit) && base !== unit;
  const show = (number: number) =>
    converted ? convertNumberUnit(number, base, unit, unitReference) : number;
  const lang = props.lang;
  const format = React.useMemo(
    () => formatOptions && new Intl.NumberFormat(lang || undefined, formatOptions),
    [formatOptions, lang],
  );
  const bare = converted ? String(Number(show(now).toPrecision(12))) : plain(now, step);
  // What Intl writes does not always read back, so it leaves while somebody types.
  const shown = formatValue
    ? formatValue(show(now))
    : format && !focused
      ? format.format(show(now))
      : bare;

  /** The value that a text stands for. It throws what is wrong with an expression. */
  const read = (source: string): number | null => {
    let rest = source.trim();
    if (expression && /^[+-].*%$/.test(rest)) {
      return now * (1 + evaluateExpression(rest));
    }
    let typed = unit;
    const end = /(ms|kHz|Hz|s|px|%)$/.exec(rest)?.[1] as NumberFieldUnit | undefined;
    if (
      end &&
      isUnit(base) &&
      Number.isFinite(convertNumberUnit(1, end, base, unitReference)) &&
      !/[a-zA-Z]$/.test(rest.slice(0, -end.length))
    ) {
      typed = end;
      rest = rest.slice(0, -end.length).trim();
    }
    const number =
      expression && !/^-?\d*[.,]?\d+$/.test(rest) ? evaluateExpression(rest) : readNumber(rest);
    if (number === null) return null;
    if (!Number.isFinite(number)) throw new ExpressionError("Not a number", 0);
    return isUnit(base) && isUnit(typed)
      ? convertNumberUnit(number, typed, base, unitReference)
      : number;
  };
  const typed = () => {
    if (text === null) return now;
    try {
      const number = read(text);
      return number === null ? now : snap(number, min, max, step);
    } catch {
      return now;
    }
  };
  /** A key or a button: `amount` on a linear scale, and on a log one a part of a decade or that, whichever is more. */
  const by = (amount: number, large = false) => {
    const from = typed();
    const to = log
      ? logStep(from, Math.sign(amount) * (large ? 10 : 1), Math.abs(amount), min, max)
      : from + amount;
    gesture.move(snap(to, min, max, step));
    setText(null);
    setProblem(null);
  };
  const settle = () => {
    // Not touched: a value between two steps stays as it is.
    if (text !== null && text !== shown) {
      try {
        const number = read(text);
        if (number !== null) gesture.move(snap(number, min, max, step));
      } catch (wrong) {
        // It stays as it was typed, to put it right.
        const { message, position } = wrong as ExpressionError;
        setProblem(invalidLabel ?? `${message} (${position + 1})`);
        return;
      }
    }
    setText(null);
    setProblem(null);
    gesture.end();
  };

  const rest = () => {
    drag.current = null;
    readout.current?.style.removeProperty("--_past");
    if (!scrubbing) return;
    setScrubbing(false);
    onScrub?.(false);
  };
  const release = () => {
    const was = drag.current;
    if (!was) return;
    rest();
    gesture.end();
    if (was.readout && !dragged.current) input.current?.focus();
  };
  const press = (event: React.PointerEvent<HTMLElement>, onReadout: boolean) => {
    if (locked || event.button !== 0 || drag.current) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      x: event.clientX,
      from: typed(),
      moved: 0,
      travel: 0,
      edge: null,
      readout: onReadout,
    };
    dragged.current = false;
  };
  const pull = (event: React.PointerEvent<HTMLElement>) => {
    const at = drag.current;
    if (!at) return;
    const pixels = event.clientX - at.x;
    at.x = event.clientX;
    at.travel += Math.abs(pixels);
    at.moved += pixels * (event.shiftKey ? 0.1 : event.ctrlKey ? 10 : 1);
    const each = Math.max(1, scrubSensitivity);
    const steps = Math.trunc(at.moved / each);
    if (!dragged.current && steps === 0 && !(at.readout && at.travel >= CLICK)) return;
    if (!dragged.current) {
      dragged.current = true;
      setScrubbing(true);
      onScrub?.(true);
    }
    setText(null);
    setProblem(null);
    const to = log
      ? logStep(at.from, steps, Math.abs(steps) * step, min, max)
      : at.from + steps * step;
    gesture.move(snap(to, min, max, step));
    // In steps, how far the hand is past an end.
    const keys = at.moved / each;
    const past = log
      ? keys - clamp(keys, logKeys(at.from, min), logKeys(at.from, max))
      : keys - clamp(keys, (min - at.from) / step, (max - at.from) / step);
    const edge = past < 0 ? "min" : past > 0 ? "max" : null;
    if (edge && edge !== at.edge) {
      onLimitHit?.(edge);
      if (limitFeedback && !timing.config.reducedMotion && readout.current) {
        const transformOrigin = edge === "min" ? "0% 50%" : "100% 50%";
        drive(
          readout.current.animate(
            [
              { scale: "0.9 1", transformOrigin },
              { scale: "1 1", transformOrigin },
            ],
            { duration: timing.scaleDuration(280), easing: timing.easeCss },
          ),
        );
      }
    }
    at.edge = edge;
    if (limitFeedback && !timing.config.reducedMotion) {
      readout.current?.style.setProperty("--_past", `${give(past * each)}px`);
    }
  };

  // The field does not have the focus while its name is dragged, so nobody else hears the key.
  const dragging = gesture.active || scrubbing;
  const cancel = useLatest(() => {
    rest();
    gesture.cancel();
  });
  React.useEffect(() => {
    if (!dragging) return;
    const leave = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !drag.current) return;
      event.stopPropagation();
      cancel.current();
    };
    window.addEventListener("keydown", leave, true);
    return () => window.removeEventListener("keydown", leave, true);
  }, [dragging, cancel]);

  const next = useLatest(by);
  /** One step now, and more while it stays down. All of them are one change. */
  const hold = (way: number) => {
    stop.current?.();
    by(way * step);
    const listeners = new AbortController();
    let timer = window.setTimeout(function again() {
      next.current(way * step);
      timer = window.setTimeout(again, REPEAT);
    }, WAIT);
    stop.current = () => {
      stop.current = null;
      window.clearTimeout(timer);
      listeners.abort();
      gesture.end();
    };
    // On the window: at its end the button is off and hears nothing.
    for (const end of ["pointerup", "pointercancel", "blur"])
      window.addEventListener(end, () => stop.current?.(), { signal: listeners.signal });
  };

  // A number that gets wider or narrower moves the unit after it: it slides there, from where it is.
  const placed = React.useRef(new WeakMap<Element, { left: number; glide?: Animation }>());
  const written = waiting ? "" : (text ?? shown);
  React.useLayoutEffect(() => {
    const box = readout.current?.parentElement?.getBoundingClientRect().left ?? 0;
    for (const mark of readout.current?.querySelectorAll<HTMLElement>(
      ':scope > [data-slot="number-field-unit"]',
    ) ?? []) {
      const before = placed.current.get(mark);
      const moving = before?.glide?.playState === "running";
      const at = moving ? parseFloat(getComputedStyle(mark).translate) || 0 : 0;
      const left = mark.getBoundingClientRect().left - box - at;
      placed.current.set(mark, { left, glide: before?.glide });
      if (!before || Math.abs(before.left - left) < 0.5 || timing.config.reducedMotion) continue;
      before.glide?.cancel();
      const glide = mark.animate(
        { translate: [`${before.left + at - left}px 0`, "0 0"] },
        { duration: timing.scaleDuration(160), easing: timing.easeCss },
      );
      placed.current.set(mark, { left, glide });
      drive(glide);
    }
  }, [written, timing, drive]);

  const between = isPart(min, max);
  const meter = between ? (ownMeter ?? (scrub || variant === "slider" ? "fill" : "none")) : "none";
  const surface =
    ownSurface ??
    (variant === "inline" || variant === "quiet"
      ? "ghost"
      : variant === "outlined"
        ? "outline"
        : "default");
  const wrong = invalid ?? (error || problem !== null ? true : undefined);
  const errorId = `${own}error`;
  const problemId = `${own}problem`;
  const joined: Record<string, unknown> = field
    ? field.props({
        id: inputId,
        "aria-label": ariaLabel,
        "aria-labelledby": labelledBy,
        "aria-describedby": describedBy,
        "aria-invalid": wrong,
      })
    : {
        id: inputId,
        "aria-label": ariaLabel,
        "aria-labelledby": labelledBy,
        "aria-describedby": describedBy,
        "aria-invalid": wrong,
      };
  const said = suffix ?? unit;

  const key = (way: 1 | -1) => {
    const slot = way > 0 ? slotProps?.increment : slotProps?.decrement;
    return (
      <button
        key={way}
        {...slot}
        type="button"
        // The arrow keys do this from the field.
        tabIndex={-1}
        data-way={way > 0 ? "up" : "down"}
        aria-label={way > 0 ? increaseLabel : decreaseLabel}
        aria-controls={inputId}
        disabled={locked || (way > 0 ? now >= max : now <= min)}
        onPointerDown={(event) => {
          slot?.onPointerDown?.(event);
          if (event.defaultPrevented) return;
          event.preventDefault();
          if (event.button === 0) hold(way);
        }}
        onClick={(event) => {
          slot?.onClick?.(event);
          // The press already did it. Only a click without one, like the one of an assistant, comes with zero.
          if (event.defaultPrevented || event.detail > 0) return;
          by(way * step);
          gesture.end();
        }}
      >
        {sides ? (
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d={way > 0 ? "M3 8h10M8 3v10" : "M3 8h10"} />
          </svg>
        ) : (
          <svg viewBox="0 0 9 6" aria-hidden="true">
            <path d={way > 0 ? "M1.5 4.5l3-3 3 3" : "M1.5 1.5l3 3 3-3"} />
          </svg>
        )}
      </button>
    );
  };
  // A stepper rolls its digits over all of its place, so there they go beside it.
  const after = (
    <>
      {!units && unit && (
        <span data-slot="number-field-unit" aria-hidden="true">
          {unit}
        </span>
      )}
      {suffix !== null && suffix !== undefined && (
        <span data-slot="number-field-unit" aria-hidden="true">
          {suffix}
        </span>
      )}
    </>
  );

  return (
    <div
      {...props}
      data-slot="number-field"
      data-moving={gesture.active || undefined}
      data-scrubbing={scrubbing || undefined}
      data-disabled={disabled || undefined}
      data-readonly={readOnly || undefined}
      data-loading={loading || undefined}
      data-waiting={waiting || undefined}
      data-invalid={error || problem !== null ? "" : undefined}
      data-skin={skin === "flat" ? undefined : skin}
      data-machined={skin === "flat" ? undefined : ""}
      data-size={size}
      data-surface={surface === "default" ? undefined : surface}
      data-appearance={stepper ? appearance : undefined}
      data-variant={variant}
      data-sides={sides || undefined}
      data-meter={meter === "none" ? undefined : meter}
      data-scrub={(scrub && !locked) || undefined}
      className={className}
      style={
        {
          ...motionStyle,
          ...style,
          ...(between && { "--part": partOf(now, min, max, log) }),
        } as React.CSSProperties
      }
      {...root}
    >
      {label !== null && label !== undefined && (
        <label
          data-slot="number-field-label"
          htmlFor={joined.id as string}
          onPointerDown={(event) => press(event, false)}
          onPointerMove={pull}
          onPointerUp={release}
          onLostPointerCapture={release}
          // Only stops the label from passing on the click at the end of a drag. A plain click still focuses the field.
          onClickCapture={(event) => {
            if (event.detail > 0 && dragged.current) event.preventDefault();
          }}
        >
          {label}
        </label>
      )}
      <div
        data-slot="number-field-control"
        onPointerDown={(event) => {
          // All of the box is the field.
          const { target } = event;
          if ((target !== event.currentTarget && target !== readout.current) || disabled) return;
          if (event.defaultPrevented) return;
          event.preventDefault();
          input.current?.focus();
        }}
      >
        {sides && key(-1)}
        <span
          {...slotProps?.value}
          ref={readout}
          data-slot="number-field-value"
          {...(scrub && {
            onPointerDown: (event: React.PointerEvent<HTMLElement>) => {
              // While somebody types, the pointer is for the text.
              if (document.activeElement === input.current) return;
              if (!locked) event.preventDefault();
              press(event, true);
            },
            onPointerMove: pull,
            onPointerUp: release,
            onLostPointerCapture: release,
          })}
        >
          {prefix !== null && prefix !== undefined && (
            <span data-slot="number-field-prefix" aria-hidden="true">
              {prefix}
            </span>
          )}
          <input
            {...joined}
            data-slot="number-field-input"
            ref={input}
            name={choices.length > 1 || expression ? undefined : name}
            form={form}
            required={required}
            readOnly={readOnly || loading}
            role="spinbutton"
            inputMode={
              min < 0 || expression || units ? undefined : step % 1 ? "decimal" : "numeric"
            }
            autoComplete="off"
            spellCheck={false}
            aria-describedby={ids(
              joined["aria-describedby"] as string,
              error && errorId,
              problem !== null && problemId,
            )}
            aria-busy={loading || undefined}
            aria-valuenow={waiting ? undefined : show(now)}
            aria-valuemin={Number.isFinite(min) ? show(min) : undefined}
            aria-valuemax={Number.isFinite(max) ? show(max) : undefined}
            aria-valuetext={
              waiting
                ? undefined
                : typeof said === "string" && said
                  ? `${shown} ${said}`
                  : (formatValue || format) && shown
            }
            disabled={disabled}
            value={waiting ? "" : (text ?? shown)}
            onFocus={(event) => {
              setFocused(true);
              event.currentTarget.select();
            }}
            onChange={(event) => {
              const next = event.currentTarget.value;
              setText(next);
              setProblem(null);
              if (expression) return;
              // What can be kept as it is shows at once. The rest waits for Enter.
              const number = read(next);
              if (number !== null && snap(number, min, max, step) === number) gesture.move(number);
            }}
            onBlur={() => {
              setFocused(false);
              settle();
            }}
            onKeyDown={(event) => {
              const up = event.key === "ArrowUp" || event.key === "PageUp";
              if (event.key === "Escape" && (text !== null || gesture.active)) {
                event.stopPropagation();
                setText(null);
                setProblem(null);
                gesture.cancel();
              } else if (locked) return;
              else if (up || event.key === "ArrowDown" || event.key === "PageDown") {
                event.preventDefault();
                const large = event.shiftKey || event.key.startsWith("Page");
                by((up ? 1 : -1) * (large ? largeStep : step), large);
              } else if (event.key === "Enter") settle();
              else if (sides && text === null && (event.key === "Home" || event.key === "End")) {
                const end = event.key === "Home" ? min : max;
                if (!Number.isFinite(end)) return;
                event.preventDefault();
                gesture.move(end);
              }
            }}
            onKeyUp={(event) => {
              if (/^(Arrow|Page|Home|End)/.test(event.key)) gesture.end();
            }}
          />
          {!stepper && after}
          {stepper && !waiting && <Digits {...slotProps?.track} {...{ now, min, max, step }} />}
          {loading && !waiting && <span data-slot="number-field-lamp" aria-hidden="true" />}
          {meter !== "none" && (
            <Meter kind={meter} to={partOf(now, min, max, log)} {...{ bipolar }} />
          )}
        </span>
        {stepper && after}
        {units && isUnit(unit) && (
          <span data-slot="number-field-units">
            {choices.length > 1 ? (
              <>
                <select
                  aria-label={unitLabel}
                  value={unit}
                  disabled={locked || problem !== null}
                  onChange={(event) => {
                    const next = event.currentTarget.value as NumberFieldUnit;
                    setChosen(next);
                    onUnitChange?.(next);
                  }}
                >
                  {choices.map((choice) => (
                    <option key={choice}>{choice}</option>
                  ))}
                </select>
                <svg viewBox="0 0 9 6" aria-hidden="true">
                  <path d="M1.5 1.5l3 3 3-3" />
                </svg>
              </>
            ) : (
              unit
            )}
          </span>
        )}
        {sides ? key(1) : <span data-slot="number-field-steps">{([1, -1] as const).map(key)}</span>}
      </div>
      {name && (choices.length > 1 || expression) && (
        <input type="hidden" name={name} form={form} disabled={disabled || waiting} value={now} />
      )}
      {problem !== null && (
        <p id={problemId} role="alert" data-slot="number-field-error">
          {problem}
        </p>
      )}
      {error && (
        <p {...slotProps?.error} id={errorId} role="alert" data-slot="number-field-error">
          {error}
        </p>
      )}
    </div>
  );
}

/** The numbers of a stepper, one above the other. The one it is on shows. */
function Digits({
  now,
  min,
  max,
  step,
  ...props
}: { now: number; min: number; max: number; step: number } & React.ComponentProps<"span">) {
  const origin = Number.isFinite(min) ? min : 0;
  const row = Math.round((now - origin) / step);
  // The ones it has been on stay, so that a change on the way does not find an empty place.
  const [seen, setSeen] = React.useState([row, row] as const);
  if (row < seen[0] || row > seen[1]) {
    setSeen([Math.min(row, seen[0]), Math.max(row, seen[1])]);
  }
  const last = Number.isFinite(max) ? Math.floor((max - origin) / step) : Infinity;
  // A value that the app gives past an end shows too.
  const from = Math.min(
    row,
    Math.max(Number.isFinite(min) ? 0 : -Infinity, seen[0] - 1, row - ROLL),
  );
  const to = Math.max(row, Math.min(last, seen[1] + 1, row + ROLL));
  return (
    <span
      {...props}
      aria-hidden="true"
      data-slot="number-field-track"
      style={{ ...props.style, "--_row": row } as React.CSSProperties}
    >
      {Array.from({ length: Math.max(1, to - from + 1) }, (_, index) => from + index).map((at) => (
        <span
          key={at}
          data-now={at === row || undefined}
          style={{ "--_at": at } as React.CSSProperties}
        >
          {plain(at === row ? now : origin + at * step, step)}
        </span>
      ))}
    </span>
  );
}

function Meter({
  kind,
  from,
  to: given,
  bipolar,
}: {
  kind: "fill" | "marker";
  /** The start of a range. */
  from?: number;
  to: number;
  bipolar?: boolean;
}) {
  const to = clamp(given, 0, 1);
  const start = from ?? (bipolar ? 0.5 : 0);
  const at = (part: number) => ({ "--_at": part }) as React.CSSProperties;
  return (
    <span aria-hidden="true" data-slot="number-field-meter" data-kind={kind}>
      {bipolar && <span data-slot="number-field-meter-origin" />}
      {kind === "fill" && (
        <span
          data-slot="number-field-meter-fill"
          style={
            {
              "--_from": Math.min(start, to),
              "--_size": Math.abs(to - start),
            } as React.CSSProperties
          }
        />
      )}
      {from !== undefined && <span data-slot="number-field-meter-marker" style={at(from)} />}
      <span data-slot="number-field-meter-marker" style={at(to)} />
    </span>
  );
}

function RangeField({
  range: _range,
  label,
  value,
  defaultValue,
  onValueChange,
  onValueCommit,
  startLabel = "Minimum",
  endLabel = "Maximum",
  meter: ownMeter,
  error,
  id,
  name,
  ref,
  className,
  style,
  "aria-label": ariaLabel,
  "aria-labelledby": labelledBy,
  "aria-describedby": describedBy,
  "aria-invalid": invalid,
  ...props
}: NumberFieldRangeProps) {
  const own = React.useId();
  const { min = -Infinity, max = Infinity, scrub, loading, disabled, motion } = props;
  const order = ({ start, end }: NumberRangeValue) => {
    const low = clamp(start, min, max);
    return { start: low, end: clamp(end, low, max) };
  };
  const first = order(
    defaultValue ?? {
      start: Number.isFinite(min) ? min : 0,
      end: Number.isFinite(max) ? max : 0,
    },
  );
  const [kept, setKept] = React.useState(first);
  const [scrubbing, setScrubbing] = React.useState(false);
  const pair = value ? order(value) : kept;
  const waiting = loading && value === undefined && defaultValue === undefined;
  const skin = useControlSkin(props.skin) === "instrument" ? "instrument" : "flat";
  const { motionStyle } = useMotion(motion);
  const group = React.useRef<HTMLDivElement>(null);
  const { root } = useEngineTransitions(props.animationEngine, ref);
  const change = (next: NumberRangeValue) => {
    if (value === undefined) setKept(next);
    onValueChange?.(next);
  };
  useFormReset(group, () => {
    if (value === undefined) change(first);
  });
  const meter = isPart(min, max) ? (ownMeter ?? (scrub ? "fill" : "none")) : "none";
  const part = (at: number) => partOf(at, min, max, props.taper === "log");
  const labelId = `${own}label`;
  const errorId = `${own}error`;
  const end = (edge: "start" | "end") => (
    <SingleField
      {...(props as NumberFieldOptions)}
      {...(waiting ? {} : { value: pair[edge] })}
      aria-label={edge === "start" ? startLabel : endLabel}
      aria-describedby={ids(describedBy, error && errorId)}
      aria-invalid={invalid ?? (error ? true : undefined)}
      name={name && `${name}-${edge}`}
      // The limit of each one is the other.
      min={edge === "start" ? min : pair.start}
      max={edge === "start" ? pair.end : max}
      meter="none"
      onScrub={setScrubbing}
      onValueChange={(next) => change({ ...pair, [edge]: next })}
      onValueCommit={(next) => onValueCommit?.({ ...pair, [edge]: next })}
    />
  );
  return (
    <div
      id={id}
      role="group"
      aria-label={ariaLabel}
      aria-labelledby={labelledBy ?? (label && !ariaLabel ? labelId : undefined)}
      data-slot="number-field-range"
      data-scrubbing={scrubbing || undefined}
      data-disabled={disabled || undefined}
      data-skin={skin === "flat" ? undefined : skin}
      data-machined={skin === "flat" ? undefined : ""}
      className={className}
      style={{ ...motionStyle, ...style }}
      {...root}
    >
      {label !== null && label !== undefined && (
        <span id={labelId} data-slot="number-field-label">
          {label}
        </span>
      )}
      <div ref={group} data-slot="number-field-ends">
        {end("start")}
        <span aria-hidden="true" data-slot="number-field-to" />
        {end("end")}
      </div>
      {meter !== "none" && !waiting && (
        <Meter kind={meter} from={part(pair.start)} to={part(pair.end)} />
      )}
      {error && (
        <p id={errorId} role="alert" data-slot="number-field-error">
          {error}
        </p>
      )}
    </div>
  );
}
