import "@/lib/material.css";
import "@/lib/field-skin.css";
import "./color-editor.css";
import * as React from "react";
import { flushSync } from "react-dom";
import { Field as FieldScope, useFieldControl } from "@ui-sdk/react/field";
import { Slider as TrackRoot, SliderControl, SliderThumb, SliderTrack } from "@ui-sdk/react/slider";
import { Button } from "@/components/ui/button";
import { useCopy } from "@/components/ui/copy-button";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { useInStaticPopup } from "@/components/ui/static-popup";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useLatest } from "@/hooks/use-latest";
import { useRafCallback } from "@/hooks/use-raf-callback";
import type { AnimationEngine } from "@/lib/animation/engine";
import { useEngineTransitions } from "@/lib/animation/engine-transitions";
import type { MotionPreference } from "@/lib/animation/motion";
import { useMotion } from "@/lib/animation/runtime";
import { announce } from "@/lib/announce";
import {
  channelsOf,
  clamp01,
  contrastRatio,
  formatColor,
  fromChannels,
  gradientToCss,
  hexToRgb,
  hsvToRgb,
  inferFormat,
  isNear,
  isToken,
  isValidCssColor,
  isWide,
  MAX_STOPS,
  normalizeGradient,
  percent,
  PLAIN_GRADIENT,
  readColor,
  resolveCssColor,
  reverseGradient,
  rgbToHex,
  rgbToHsv,
  sampleGradient,
  toSrgb,
  updateStop,
  type Color,
  type ColorPickerFormat,
  type GradientValue,
  type Hsv,
} from "@/lib/color-css";
import { useComposedRefs } from "@/lib/compose-refs";
import { useControlSkin, type ControlSkin } from "@/lib/control-skin";
import type { FieldSurface } from "@/lib/field-control";
import { clamp } from "@/lib/number";
import { cn } from "@/lib/utils";

/** Everything the editor says. */
export const EDITOR_LABELS = {
  select: "Select color",
  view: "View color",
  editGradient: "Edit gradient",
  viewGradient: "View gradient",
  none: "No color",
  format: "Format",
  area: "Saturation / brightness",
  at: (saturation: string, brightness: string) =>
    `Saturation ${saturation}, brightness ${brightness}`,
  red: "Red",
  green: "Green",
  blue: "Blue",
  hue: "Hue",
  saturation: "Saturation",
  lightness: "Lightness",
  chroma: "Chroma",
  alpha: "Alpha",
  eyedropper: "Pick screen color",
  picked: (color: string) => `Picked ${color}`,
  presets: "Presets",
  use: (name: string) => `Use ${name}`,
  text: "CSS value",
  copy: "Copy",
  copied: "Copied",
  copyError: "Error",
  invalid: "Invalid color",
  readOnly: "Read only",
  onWhite: "on white",
  onBlack: "on black",
  large: "AA large",
  fail: "Fail",
  wide: "P3",
  wideHint: "outside sRGB. Other screens show the nearest color.",
  fit: "Fit to sRGB",
  fitted: "Color fits sRGB",
  stops: (count: number) => `${count} stops`,
  bar: "Gradient bar",
  barAdd: "Gradient bar, add stop",
  stop: "Stop",
  stopAt: (index: number, position: string, color: string, alpha: string) =>
    `Stop ${index}, position ${position}, color ${color}, alpha ${alpha}`,
  hint: "Arrow keys move the focused stop, faster with Shift. Delete removes it while more than two remain. Click the bar, or press Enter on it, to add a stop.",
  hintReadOnly: "Read only. Focus a stop to read its color.",
  add: "Add stop",
  remove: "Remove",
  reverse: "Reverse",
  reversed: "Reversed",
};
export type ColorEditorLabels = typeof EDITOR_LABELS;

export interface ColorPickerPreset {
  name: string;
  /** Any CSS color, and variables of the theme such as `var(--signal)`. */
  value: string;
}
export type ColorPickerLayout = "full" | "compact" | "swatch";
export type ColorPickerSwatchLibrary = (context: {
  value: string;
  select: (color: string) => void;
  readOnly: boolean;
}) => React.ReactNode;

type EditorBase = Omit<
  React.ComponentProps<"div">,
  "children" | "defaultValue" | "onChange" | "color"
> & {
  /** Over the field. It also names the panel. */
  label?: string;
  /** Says the name of the color instead of its value, such as "Clay". */
  valueLabel?: string;
  /** The color of the swatch, when the page draws the value in another way. */
  swatchColor?: string;
  presets?: readonly ColorPickerPreset[];
  /** The same as `presets`, for colors without a name. */
  swatches?: readonly string[];
  /** `compact` has a smaller panel, and `swatch` shows only the color. */
  layout?: ColorPickerLayout;
  /** Draws your own list of colors in the panel. */
  swatchLibrary?: ColorPickerSwatchLibrary;
  eyedropper?: boolean;
  showAlpha?: boolean;
  /** `flat` is the look of the-kit. */
  skin?: ControlSkin;
  variant?: FieldSurface | "glass";
  size?: "sm" | "default" | "lg";
  name?: string;
  form?: string;
  required?: boolean;
  /** Under the field. It marks it as wrong. */
  error?: React.ReactNode;
  disabled?: boolean;
  /** The panel opens to look at the color and copy it. */
  readOnly?: boolean;
  /** How far an arrow key goes, from 0 to 1. */
  step?: number;
  /** With Shift, Page Up and Page Down. */
  largeStep?: number;
  loading?: boolean;
  loadingLabel?: string;
  triggerClassName?: string;
  popoverClassName?: string;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: React.ComponentProps<typeof Popover>["onOpenChange"];
  /** Draws the open panel in a prerendered page, before the page works. */
  staticFrame?: boolean;
  /** What takes the focus when it opens. `none` leaves it where it is. */
  initialFocus?: React.ComponentProps<typeof PopoverContent>["initialFocus"];
  labels?: Partial<ColorEditorLabels>;
  /** What moves it: `gsap` for one. The nearest `AnimationProvider` by default. */
  animationEngine?: AnimationEngine;
  motion?: MotionPreference;
};
export type ColorEditorSolidProps = EditorBase & {
  mode?: "solid";
  /** Any CSS color, and variables of the theme. An empty text is no color. */
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** Once, when a change ends. */
  onValueCommit?: (value: string) => void;
  /** Rewrites every color before it goes out. */
  normalizeValue?: (value: string) => string;
  /** What it says without a color. */
  emptyLabel?: string;
  /** A swatch for no color. */
  clearable?: boolean;
};
export type ColorEditorGradientProps = EditorBase & {
  /** A gradient. Every stop has the whole editor. */
  mode: "gradient";
  value?: GradientValue;
  defaultValue?: GradientValue;
  onValueChange?: (value: GradientValue) => void;
  onValueCommit?: (value: GradientValue) => void;
  /** Of what the swatch shows. */
  angle?: number;
  /** Only the bar with its stops. */
  hideControls?: boolean;
};
export type ColorEditorPickerProps = ColorEditorSolidProps | ColorEditorGradientProps;
type AnyProps = EditorBase & {
  mode?: "solid" | "gradient";
  value?: string | GradientValue;
  defaultValue?: string | GradientValue;
  onValueChange?: (value: never) => void;
  onValueCommit?: (value: never) => void;
} & Pick<ColorEditorSolidProps, "normalizeValue" | "emptyLabel" | "clearable"> &
  Pick<ColorEditorGradientProps, "angle" | "hideControls">;

/** The hues, from red to red. */
const HUES = "linear-gradient(90deg, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)";
/** The OKLCH hues at the lightness of a color, with enough chroma to tell them apart. */
function oklchHues([l = 0, c = 0]: readonly number[]) {
  const color = `oklch(${clamp(l, 0.35, 0.85).toFixed(3)} ${Math.max(c, 0.12).toFixed(3)}`;
  return `linear-gradient(90deg in oklch longer hue, ${color} 0), ${color} 360))`;
}

const Alert = () => (
  <svg viewBox="0 0 16 16" aria-hidden="true">
    <circle cx="8" cy="8" r="6.5" />
    <path d="M8 4.8v3.7m0 2.6v.1" />
  </svg>
);

/** A color, or a gradient, over the squares of what is see-through. */
const Chip = ({ style, none }: { style?: React.CSSProperties; none?: boolean }) => (
  <span data-slot="color-editor-chip">
    <span data-slot={none ? "color-editor-none" : "color-editor-color"} style={style} />
  </span>
);

/**
 * A pointer drag over a box that is read once, at the press: one move a frame, as fractions of the
 * box. `end(true)` cancels: no queued frame lands after it. Both ends free the pointer.
 */
function useDrag(onMove: (x: number, y: number) => void, onEnd: (cancel: boolean) => void) {
  const held = React.useRef<{ element: Element; id: number; box: DOMRect } | null>(null);
  const move = useRafCallback(({ clientX, clientY }: React.PointerEvent) => {
    const box = held.current?.box;
    if (!box?.width) return;
    onMove(clamp01((clientX - box.x) / box.width), clamp01((clientY - box.y) / (box.height || 1)));
  });
  const end = (cancel: boolean) => {
    const drag = held.current;
    if (!drag) return false;
    if (cancel) move.cancel();
    else move.flush();
    held.current = null;
    if (drag.element.hasPointerCapture(drag.id)) drag.element.releasePointerCapture(drag.id);
    onEnd(cancel);
    return true;
  };
  const follow = (event: React.PointerEvent) => {
    const ours = held.current?.id === event.pointerId;
    if (ours) move(event);
    return ours;
  };
  return {
    move,
    end,
    start(event: React.PointerEvent<HTMLElement>, box: DOMRect) {
      const element = event.currentTarget;
      element.setPointerCapture(event.pointerId);
      element.focus({ focusVisible: false } as FocusOptions);
      held.current = { element, id: event.pointerId, box };
    },
    handlers: {
      onPointerMove: follow,
      onPointerUp: (event: React.PointerEvent) => void (follow(event) && end(false)),
      onPointerCancel: (event: React.PointerEvent) =>
        void (held.current?.id === event.pointerId && end(true)),
    },
  };
}

/** How far a key moves a point of the plane or the bar, as fractions; Home and End reach the edges. */
function keyStep({ key, shiftKey }: React.KeyboardEvent, step: number, largeStep: number) {
  const amount = shiftKey ? largeStep : step;
  return (
    {
      ArrowLeft: [-amount, 0],
      ArrowRight: [amount, 0],
      ArrowUp: [0, amount],
      ArrowDown: [0, -amount],
      PageUp: [0, largeStep],
      PageDown: [0, -largeStep],
      Home: [-1, 0],
      End: [1, 0],
    } as Record<string, [x: number, y: number] | undefined>
  )[key];
}

/** Keeps an Escape that ended an edit from closing the panel too. */
function spend(event: React.KeyboardEvent) {
  event.preventDefault();
  event.stopPropagation();
}

/** A color or a gradient: a field with a swatch, and a whole editor in its panel. */
export function ColorEditorPicker(props: ColorEditorPickerProps) {
  const {
    mode = "solid",
    ref,
    value: valueProp,
    defaultValue,
    onValueChange,
    onValueCommit,
    normalizeValue,
    labels: given,
    emptyLabel = given?.none ?? EDITOR_LABELS.none,
    clearable = false,
    angle = 90,
    hideControls = false,
    label,
    valueLabel,
    swatchColor,
    presets,
    swatches,
    layout = "full",
    swatchLibrary,
    eyedropper = true,
    showAlpha = true,
    skin: ownSkin,
    variant = "default",
    size = "default",
    name,
    form,
    required,
    error,
    disabled: ownDisabled = false,
    readOnly = false,
    step = 0.01,
    largeStep = 0.1,
    loading = false,
    loadingLabel = "Loading color",
    triggerClassName,
    popoverClassName,
    open: openProp,
    defaultOpen = false,
    onOpenChange,
    staticFrame,
    initialFocus,
    animationEngine,
    motion,
    style,
    "aria-describedby": describedBy,
    "aria-invalid": ariaInvalid,
    ...rootProps
  } = props as AnyProps;
  const labels = { ...EDITOR_LABELS, ...given };
  const skin: "instrument" | undefined =
    useControlSkin(ownSkin) === "instrument" ? "instrument" : undefined;
  const machined = { "data-machined": skin && "", "data-skin": skin };

  const initial = defaultValue ?? (mode === "gradient" ? PLAIN_GRADIENT : "");
  const [ownValue, setOwnValue] = React.useState(initial);
  const value = valueProp ?? ownValue;
  const gradient = React.useMemo(
    () => (typeof value === "string" ? null : normalizeGradient(value)),
    [value],
  );
  const solid = typeof value === "string" ? value : "";
  const send = (next: string | GradientValue) =>
    (typeof next === "string" && next && normalizeValue ? normalizeValue(next) : next) as never;
  const change = (next: string | GradientValue) => {
    setOwnValue(send(next));
    onValueChange?.(send(next));
  };
  const commit = (next: string | GradientValue) => onValueCommit?.(send(next));

  const [ownOpen, setOwnOpen] = React.useState(defaultOpen);
  const open = openProp ?? ownOpen;
  const id = React.useId();
  const rootRef = React.useRef<HTMLDivElement>(null);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const nativeRef = React.useRef<HTMLInputElement>(null);
  const { motionStyle } = useMotion(motion);
  const { root } = useEngineTransitions<HTMLDivElement>(
    animationEngine,
    useComposedRefs(rootRef, ref),
  );

  const field = useFieldControl();
  const disabled = ownDisabled || Boolean(field?.disabled);
  const said = [describedBy, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  const control = (field?.props({ "aria-describedby": said }) ?? {
    "aria-describedby": said,
  }) as React.ComponentProps<"button">;
  const wrong = ariaInvalid ?? control["aria-invalid"];
  const invalid = Boolean(error) || wrong === true || wrong === "true";
  // The name of a Field goes before the words that the button shows.
  const fieldName = control["aria-labelledby"];

  // The browser says it before it puts the fields back, and a Field around them reads them after.
  const reset = useLatest(() => {
    if (valueProp === undefined || defaultValue !== undefined) change(initial);
  });
  React.useEffect(() => {
    const owner = triggerRef.current?.form;
    let timer = 0;
    const wait = () => {
      timer = window.setTimeout(() => flushSync(() => reset.current()));
    };
    owner?.addEventListener("reset", wait);
    return () => {
      owner?.removeEventListener("reset", wait);
      window.clearTimeout(timer);
    };
  }, [form, reset]);

  // The input of the form speaks for the picker, so a Field around it hears the changes.
  const submitted = gradient ? JSON.stringify(gradient) : solid;
  const told = React.useRef(submitted);
  React.useLayoutEffect(() => {
    if (told.current === submitted) return;
    told.current = submitted;
    nativeRef.current?.dispatchEvent(new Event("change", { bubbles: true }));
  }, [submitted]);

  const named = !loading && Boolean(valueLabel);
  const empty = !gradient && !solid;
  const panel = {
    label,
    presets: presets ?? swatches?.map((color) => ({ name: color, value: color })),
    layout,
    swatchLibrary,
    eyedropper,
    showAlpha,
    readOnly,
    step,
    largeStep,
    labels,
    skin,
    anchor: rootRef,
    animationEngine,
    motion,
  };

  return (
    <div
      {...rootProps}
      {...root}
      {...machined}
      data-slot="color-editor-field"
      data-mode={mode}
      data-layout={layout}
      data-size={size}
      data-state={loading ? "loading" : empty ? "empty" : "ready"}
      data-readonly={readOnly || undefined}
      style={{ ...motionStyle, ...style }}
    >
      <span id={`${id}-label`} data-slot="color-editor-label" hidden={!label}>
        {label ??
          (gradient
            ? readOnly
              ? labels.viewGradient
              : labels.editGradient
            : readOnly
              ? labels.view
              : labels.select)}
      </span>
      <Popover
        open={open}
        staticFrame={staticFrame}
        onOpenChange={(next, details) => {
          if (next && (disabled || loading)) return;
          onOpenChange?.(next, details);
          if (!details.canceled) setOwnOpen(next);
        }}
      >
        <PopoverTrigger
          {...control}
          {...machined}
          aria-labelledby={
            fieldName ? cn(fieldName, label && `${id}-label`) : `${id}-label ${id}-value`
          }
          ref={triggerRef}
          form={form}
          data-name="color-editor-trigger"
          data-field-box=""
          data-size={size}
          data-surface={variant === "default" ? undefined : variant}
          data-readonly={readOnly || undefined}
          data-invalid={invalid || undefined}
          data-disabled={disabled || undefined}
          disabled={disabled}
          aria-invalid={invalid || undefined}
          aria-busy={loading || undefined}
          aria-disabled={loading || undefined}
          className={triggerClassName}
        >
          <span data-slot="color-editor-swatch">
            <Chip
              none={empty}
              style={
                gradient
                  ? { backgroundImage: gradientToCss(gradient, angle) }
                  : { backgroundColor: swatchColor ?? solid }
              }
            />
          </span>
          <span id={`${id}-value`} data-slot="color-editor-value" data-named={named || undefined}>
            <span data-empty={(empty && !named) || undefined}>
              {loading
                ? loadingLabel
                : named
                  ? valueLabel
                  : gradient
                    ? labels.stops(gradient.stops.length)
                    : solid || emptyLabel}
            </span>
            {!loading && !named && !gradient && isToken(solid) ? (
              <TokenReadout value={solid} showAlpha={showAlpha} open={open} />
            ) : null}
          </span>
          {loading && <span aria-hidden="true" data-slot="color-editor-lamp" />}
          <svg viewBox="0 0 16 16" aria-hidden="true" data-slot="color-editor-chevron">
            <path d="m4 6.2 4 4 4-4" />
          </svg>
        </PopoverTrigger>
        <PopoverContent
          {...machined}
          initialFocus={initialFocus}
          align="start"
          motion={motion}
          data-name="color-editor-popup"
          data-layout={layout}
          className={popoverClassName}
        >
          {gradient ? (
            <GradientPanel
              {...panel}
              value={gradient}
              onChange={change}
              onCommit={commit}
              hideControls={hideControls}
            />
          ) : (
            <ColorEditor
              {...panel}
              value={solid}
              emptyLabel={clearable ? emptyLabel : undefined}
              onChange={change}
              onCommit={commit}
            />
          )}
        </PopoverContent>
      </Popover>
      {name || required || field ? (
        // Not a hidden one: the browser skips those when it looks for what is missing in a form.
        <input
          ref={nativeRef}
          data-slot="color-editor-native"
          tabIndex={-1}
          aria-hidden="true"
          name={name ?? field?.name}
          form={form}
          value={submitted}
          required={required}
          disabled={disabled}
          readOnly={readOnly}
          onChange={() => {}}
          onFocus={() => triggerRef.current?.focus()}
        />
      ) : null}
      {error ? (
        <p id={`${id}-error`} role="alert" data-slot="color-editor-error">
          <Alert />
          {error}
        </p>
      ) : null}
      {loading ? (
        <span role="status" data-slot="color-editor-status">
          {loadingLabel}
        </span>
      ) : null}
    </div>
  );
}

/** The color that a variable of the theme has where the picker is. */
function TokenReadout({
  value,
  showAlpha,
  open,
}: {
  value: string;
  showAlpha: boolean;
  open: boolean;
}) {
  const ref = React.useRef<HTMLSpanElement>(null);
  const [text, setText] = React.useState("");
  React.useEffect(() => {
    const color = resolveCssColor(value, ref.current);
    setText(
      color ? rgbToHex(color) + (showAlpha && color.a < 1 ? ` ${percent(color.a)}` : "") : "",
    );
  }, [value, showAlpha, open]);
  return (
    <span ref={ref} data-slot="color-editor-token">
      {" "}
      {text}
    </span>
  );
}

type NameOf = "red" | "green" | "blue" | "hue" | "saturation" | "lightness" | "chroma" | "alpha";
interface Channel {
  key: string;
  name: NameOf;
  max: number;
  step?: number;
}
const RGB: readonly Channel[] = [
  { key: "R", name: "red", max: 255 },
  { key: "G", name: "green", max: 255 },
  { key: "B", name: "blue", max: 255 },
];
const CHANNELS: Record<ColorPickerFormat, readonly Channel[]> = {
  hex: RGB,
  rgb: RGB,
  hsl: [
    { key: "H", name: "hue", max: 360 },
    { key: "S", name: "saturation", max: 100 },
    { key: "L", name: "lightness", max: 100 },
  ],
  oklch: [
    { key: "L", name: "lightness", max: 1, step: 0.001 },
    { key: "C", name: "chroma", max: 0.4, step: 0.001 },
    { key: "H", name: "hue", max: 360 },
  ],
};
const FORMATS = Object.keys(CHANNELS) as ColorPickerFormat[];

interface PanelProps {
  label?: string;
  presets?: readonly ColorPickerPreset[];
  layout: ColorPickerLayout;
  swatchLibrary?: ColorPickerSwatchLibrary;
  eyedropper: boolean;
  showAlpha: boolean;
  readOnly: boolean;
  step: number;
  largeStep: number;
  labels: ColorEditorLabels;
  skin: "instrument" | undefined;
  /** Where the variables of the theme are read. */
  anchor: React.RefObject<Element | null>;
  animationEngine?: AnimationEngine;
  motion?: MotionPreference;
}
interface ColorEditorProps extends PanelProps {
  value: string;
  onChange: (value: string) => void;
  onCommit: (value: string) => void;
  /** The name of the swatch for no color. */
  emptyLabel?: string;
  /** Between the title and the colors: the bar of a gradient. */
  children?: React.ReactNode;
}
type ScreenPicker = new () => {
  open(options: { signal: AbortSignal }): Promise<{ sRGBHex: string }>;
};

function ColorEditor({
  label = "Color",
  value,
  anchor,
  onChange,
  onCommit,
  readOnly,
  step,
  largeStep,
  presets,
  emptyLabel,
  swatchLibrary,
  eyedropper,
  showAlpha,
  labels,
  skin,
  children,
  animationEngine,
  motion,
}: ColorEditorProps) {
  const rootRef = React.useRef<HTMLDivElement>(null);
  const { root } = useEngineTransitions<HTMLDivElement>(animationEngine, rootRef);
  // A panel that is there from the start has no place to read from yet.
  const [scope, setScope] = React.useState(anchor.current);
  React.useLayoutEffect(() => setScope(anchor.current), [anchor]);
  const color = React.useMemo(() => readColor(value, scope), [value, scope]);
  const [format, setFormat] = React.useState(() => inferFormat(value));
  /** What is typed and is not the value yet. A new value drops it. */
  const [draft, setDraft] = React.useState<{ text: string; of: string; invalid?: boolean }>();
  const typed = draft?.of === value ? draft : undefined;
  const id = React.useId();
  const { state: copyState, copy } = useCopy();

  // The hue that somebody picked stays when the color gets to a gray, black or white.
  const [held, setHeld] = React.useState<Hsv>({ h: 0, s: 1, v: 1 });
  const safe = color && toSrgb(color);
  const hsv = !safe || isNear(hsvToRgb(held), safe) ? held : rgbToHsv(safe);
  const current: Color = color ?? { ...hsvToRgb(hsv), a: 1 };
  const alpha = Math.round(current.a * 100);
  const wide = isWide(current);
  const channels = channelsOf(format, current);
  // A color outside sRGB has no hue there, so its rail turns in OKLCH.
  const lch = format === "oklch" || wide ? channelsOf("oklch", current) : null;
  const opaque = rgbToHex(hsvToRgb(hsv));
  const keys = { skin, animationEngine, motion };

  /** What there was before this change. Escape goes back to it. */
  const before = React.useRef<string | null>(null);
  const latest = React.useRef(value);
  const canceling = React.useRef(false);
  const apply = (text: string) => {
    if (canceling.current) return;
    const next = text.trim();
    if (next ? !isValidCssColor(next) : emptyLabel === undefined) {
      setDraft({ text: next, of: value, invalid: true });
      return;
    }
    setDraft(undefined);
    before.current ??= value;
    latest.current = next;
    onChange(next);
  };
  const commit = () => {
    if (canceling.current || before.current === null) return;
    before.current = null;
    onCommit(latest.current);
  };
  const revert = () => {
    const start = before.current;
    before.current = null;
    if (start !== null) onChange(start);
    return start !== null;
  };
  const set = (text: string) => {
    apply(text);
    commit();
  };
  const emit = (next: Color) => apply(formatColor(format, next, showAlpha));
  const place = (patch: Partial<Hsv>) => {
    if (canceling.current) return;
    const next = { ...hsv, ...patch };
    setHeld(next);
    emit({ ...hsvToRgb(next), a: current.a });
  };
  const edit = { empty: !color, none: labels.none, readOnly, onCommit: commit };
  const actions = useLatest({
    set,
    changeFormat(next: ColorPickerFormat) {
      setFormat(next);
      // A variable keeps its name, and read-only changes only the view.
      if (readOnly || !color || isToken(value)) return;
      const text = formatColor(next, color, showAlpha);
      if (text !== value) set(text);
    },
  });

  const speech = {
    "aria-valuenow": Math.round(hsv.s * 100),
    "aria-valuetext": color ? labels.at(percent(hsv.s), percent(hsv.v)) : labels.none,
  };
  // It says nothing in the hand, so a screen reader reads only where it ends.
  const [quiet, setQuiet] = React.useState<typeof speech | null>(null);
  const plane = useDrag(
    (x, y) => place({ s: x, v: 1 - y }),
    (cancel) => {
      setQuiet(null);
      if (cancel) revert();
      else commit();
    },
  );

  const pointer = React.useRef(0);
  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key !== "Escape") return;
    // A rail lets go with `pointercancel`. What it says on its way out does not count.
    const rail = rootRef.current?.querySelector("[data-name=color-editor-rail][data-dragging]");
    canceling.current = true;
    rail?.dispatchEvent(
      new PointerEvent("pointercancel", { bubbles: true, pointerId: pointer.current }),
    );
    canceling.current = false;
    if (plane.end(true) || revert() || rail || event.defaultPrevented) spend(event);
  };

  const dropper = React.useRef<AbortController | null>(null);
  const ScreenPicker =
    typeof window === "undefined"
      ? undefined
      : (window as Window & { EyeDropper?: ScreenPicker }).EyeDropper;
  const inStatic = useInStaticPopup();
  React.useEffect(() => () => dropper.current?.abort(), []);
  const pickScreen = async () => {
    if (!ScreenPicker) return;
    const controller = new AbortController();
    dropper.current?.abort();
    dropper.current = controller;
    try {
      const { sRGBHex } = await new ScreenPicker().open({ signal: controller.signal });
      actions.current.set(sRGBHex);
      announce(labels.picked(sRGBHex));
    } catch {
      // Escape closes it without a color.
    }
  };

  const saved = [
    ...(emptyLabel === undefined ? [] : [{ name: emptyLabel, value: "" }]),
    ...(presets ?? []),
  ];
  const chosen = saved.findIndex((preset) => preset.value === value);

  return (
    <div
      {...root}
      data-slot="color-editor"
      data-readonly={readOnly || undefined}
      onKeyDown={onKeyDown}
      onPointerDownCapture={(event) => {
        pointer.current = event.pointerId;
      }}
    >
      <div data-slot="color-editor-header">
        <PopoverTitle>{label}</PopoverTitle>
        <ToggleGroup
          skin={skin}
          size="sm"
          required
          aria-label={labels.format}
          animationEngine={animationEngine}
          motion={motion}
          value={[format]}
          onValueChange={([next]) => {
            if (next) actions.current.changeFormat(next as ColorPickerFormat);
          }}
        >
          {FORMATS.map((item) => (
            <ToggleGroupItem key={item} value={item}>
              {item === "hex" ? "Hex" : item.toUpperCase()}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>

      {children}

      <div data-slot="color-editor-well">
        <div
          role="slider"
          tabIndex={0}
          data-slot="color-editor-area"
          data-dragging={quiet ? "" : undefined}
          aria-label={labels.area}
          aria-valuemin={0}
          aria-valuemax={100}
          {...(quiet ?? speech)}
          aria-readonly={readOnly || undefined}
          style={{ "--hue": `hsl(${hsv.h} 100% 50%)` } as React.CSSProperties}
          {...plane.handlers}
          onPointerDown={(event) => {
            if (readOnly || event.button) return;
            plane.start(event, event.currentTarget.getBoundingClientRect());
            setQuiet(speech);
            plane.move(event);
            plane.move.flush();
          }}
          onKeyDown={(event) => {
            const move = readOnly ? null : keyStep(event, step, largeStep);
            if (!move) return;
            event.preventDefault();
            place({ s: clamp01(hsv.s + move[0]), v: clamp01(hsv.v + move[1]) });
            commit();
          }}
        >
          {color ? (
            // The outer one is the place, and the one inside grows.
            <span
              aria-hidden="true"
              data-slot="color-editor-place"
              style={{
                translate: `calc(${hsv.s * 100}cqw - 50%) calc(${(1 - hsv.v) * 100}cqh - 50%)`,
              }}
            >
              <span data-slot="color-editor-handle" style={{ backgroundColor: opaque }} />
            </span>
          ) : null}
        </div>
      </div>

      <ChannelRail
        label={labels.hue}
        value={Math.round(lch ? (lch[2] ?? 0) : hsv.h)}
        max={360}
        unit="°"
        background={lch ? oklchHues(lch) : HUES}
        {...edit}
        onChange={(h) => {
          if (lch) emit(fromChannels("oklch", [lch[0] ?? 0, lch[1] ?? 0, h], current.a));
          else place({ h });
        }}
      />
      {showAlpha ? (
        <ChannelRail
          label={labels.alpha}
          value={alpha}
          max={100}
          unit="%"
          background={`linear-gradient(90deg, transparent, ${opaque})`}
          {...edit}
          onChange={(a) => emit({ ...current, a: a / 100 })}
        />
      ) : null}

      {eyedropper && !readOnly && (ScreenPicker || inStatic) ? (
        <Button
          {...keys}
          variant="outline"
          size="sm"
          onClick={pickScreen}
          data-name="color-editor-eyedropper"
        >
          {labels.eyedropper}
        </Button>
      ) : null}
      {swatchLibrary ? (
        <div data-slot="color-editor-library">
          {swatchLibrary({
            value,
            readOnly,
            select: (next) => {
              if (!readOnly) set(next);
            },
          })}
        </div>
      ) : null}
      {saved.length > 0 && (
        <div data-slot="color-editor-presets" aria-label={labels.presets} role="group">
          {saved.map((preset, index) => (
            <button
              key={`${preset.name} ${preset.value}`}
              type="button"
              data-slot="color-editor-preset"
              title={
                preset.value && preset.value !== preset.name
                  ? `${preset.name} · ${preset.value}`
                  : preset.name
              }
              aria-label={preset.value ? labels.use(preset.name) : preset.name}
              aria-pressed={index === chosen}
              disabled={readOnly}
              onClick={() => set(preset.value)}
            >
              <Chip none={!preset.value} style={{ backgroundColor: preset.value }} />
            </button>
          ))}
        </div>
      )}

      <div data-slot="color-editor-channels" data-count={showAlpha ? 4 : 3}>
        {CHANNELS[format].map((channel, index) => (
          <ChannelField
            key={format + channel.key}
            channel={channel}
            name={labels[channel.name]}
            value={channels[index] ?? 0}
            skin={skin}
            {...edit}
            onChange={(next) =>
              emit(
                fromChannels(
                  format,
                  channels.map((old, at) => (at === index ? next : old)),
                  current.a,
                ),
              )
            }
          />
        ))}
        {showAlpha ? (
          <ChannelField
            channel={{ key: "A", name: "alpha", max: 100 }}
            name={labels.alpha}
            value={alpha}
            skin={skin}
            {...edit}
            onChange={(a) => emit({ ...current, a: a / 100 })}
          />
        ) : null}
      </div>

      <div data-slot="color-editor-css">
        <label>
          <span data-slot="color-editor-caption">{labels.text}</span>
          <span
            data-field-box=""
            data-size="sm"
            data-machined={skin && ""}
            data-skin={skin}
            data-readonly={readOnly || undefined}
            data-invalid={typed?.invalid || undefined}
          >
            <input
              data-slot="color-editor-text"
              value={typed?.text ?? value}
              spellCheck={false}
              autoComplete="off"
              aria-invalid={typed?.invalid}
              aria-describedby={typed?.invalid ? id : undefined}
              readOnly={readOnly}
              onChange={(event) => setDraft({ text: event.target.value, of: value })}
              onBlur={() => {
                if (typed && typed.text !== value) set(typed.text);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" && typed) {
                  event.preventDefault();
                  set(typed.text);
                }
                if (event.key !== "Escape" || !typed) return;
                setDraft(undefined);
                event.preventDefault();
              }}
            />
          </span>
        </label>
        <Button
          {...keys}
          variant="secondary"
          size="xs"
          data-name="color-editor-copy"
          onClick={async () => {
            if (await copy(value)) announce(labels.copied);
          }}
        >
          {copyState === "copied"
            ? labels.copied
            : copyState === "error"
              ? labels.copyError
              : labels.copy}
        </Button>
      </div>

      {typed?.invalid ? (
        <p id={id} role="alert" data-slot="color-editor-error">
          <Alert />
          {labels.invalid}
        </p>
      ) : null}

      {value.trim() || readOnly ? (
        <div data-slot="color-editor-readout">
          {readOnly ? <strong>{labels.readOnly}</strong> : null}
          {/* A variable keeps its name in the field, so its color is said here. */}
          {color && isToken(value) ? (
            <span data-slot="color-editor-resolved">{formatColor(format, color, showAlpha)}</span>
          ) : null}
          <Contrast label={labels.onWhite} ratio={safe && contrastRatio(safe, 255)} says={labels} />
          <Contrast label={labels.onBlack} ratio={safe && contrastRatio(safe, 0)} says={labels} />
          {wide ? (
            <span data-slot="color-editor-gamut">
              <span>
                <strong>{labels.wide}</strong>, {labels.wideHint}
              </span>
              {readOnly ? null : (
                <Button
                  {...keys}
                  variant="secondary"
                  size="xs"
                  onClick={(event) => {
                    emit({ ...toSrgb(current), own: undefined });
                    commit();
                    announce(labels.fitted);
                    // The button leaves with the message, so the focus goes to the value.
                    rootRef.current
                      ?.querySelector<HTMLElement>("[data-slot=color-editor-text]")
                      ?.focus({ focusVisible: !event.detail } as FocusOptions);
                  }}
                >
                  {labels.fit}
                </Button>
              )}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function ChannelRail({
  label,
  value,
  max,
  unit,
  background,
  empty,
  none,
  readOnly,
  onChange,
  onCommit,
}: {
  label: string;
  value: number;
  max: number;
  unit: string;
  background: string;
  /** There is no color yet. */
  empty: boolean;
  none: string;
  readOnly: boolean;
  onChange: (value: number) => void;
  onCommit: () => void;
}) {
  return (
    // Its own field: inside a Field, the rail would take its name.
    <FieldScope data-name="color-editor-channel">
      <TrackRoot
        data-name="color-editor-track"
        readOnly={readOnly}
        format={(now) => (empty ? none : now + unit)}
        value={value}
        min={0}
        max={max}
        step={1}
        largeStep={max / 10}
        thumbAlignment="edge"
        onValueChange={(next) => onChange(next as number)}
        onValueCommit={onCommit}
      >
        <span data-slot="color-editor-caption">{label}</span>
        {/* Colors go from left to right in every language, and the arrow keys with them. */}
        <SliderControl data-name="color-editor-rail" dir="ltr">
          <SliderTrack data-name="color-editor-groove">
            <span aria-hidden="true" data-slot="color-editor-chip">
              <span data-slot="color-editor-color" style={{ background }} />
            </span>
            <SliderThumb
              data-name="color-editor-knob"
              aria-label={label}
              data-empty={empty || undefined}
            />
          </SliderTrack>
        </SliderControl>
        <span data-slot="color-editor-number">{empty ? "–" : value + unit}</span>
      </TrackRoot>
    </FieldScope>
  );
}

function ChannelField({
  channel: { key, max, step = 1 },
  name,
  value,
  skin,
  empty,
  readOnly,
  onChange,
  onCommit,
}: {
  channel: Channel;
  name: string;
  value: number;
  skin: "instrument" | undefined;
  empty: boolean;
  none: string;
  readOnly: boolean;
  onChange: (value: number) => void;
  onCommit: () => void;
}) {
  // Text and not a number: that one shows "0,72" in some languages, and colors use a point. It reads both.
  const [draft, setDraft] = React.useState<string | null>(null);
  const shown = Number(value.toFixed(step < 1 ? 3 : 0));
  // A color outside sRGB can be past the end, and a step does not bring it back.
  const send = (next: number) => onChange(clamp(next, Math.min(0, shown), Math.max(max, shown)));
  return (
    <label>
      <span data-slot="color-editor-caption">{key}</span>
      <span
        data-field-box=""
        data-size="sm"
        data-machined={skin && ""}
        data-skin={skin}
        data-readonly={readOnly || undefined}
      >
        <input
          type="text"
          inputMode="decimal"
          autoComplete="off"
          spellCheck={false}
          aria-label={name}
          value={draft ?? (empty ? "" : shown)}
          placeholder="–"
          readOnly={readOnly}
          onChange={(event) => {
            const text = event.target.value;
            setDraft(text);
            const next = Number(text.replace(",", "."));
            if (text.trim() && Number.isFinite(next)) send(next);
          }}
          onBlur={() => {
            setDraft(null);
            onCommit();
          }}
          onKeyDown={(event) => {
            if (readOnly) return;
            if (event.key === "Enter") {
              event.preventDefault();
              onCommit();
            }
            if (event.key === "Escape" && draft !== null) {
              // The editor puts the color back. This keeps the panel open when there is none.
              setDraft(null);
              event.preventDefault();
            }
            const way = event.key === "ArrowUp" ? 1 : event.key === "ArrowDown" ? -1 : 0;
            if (!way) return;
            event.preventDefault();
            setDraft(null);
            send(Number((shown + (event.shiftKey ? 10 : 1) * step * way).toFixed(3)));
            onCommit();
          }}
        />
      </span>
    </label>
  );
}

/** How well text of this color reads there. */
function Contrast({
  label,
  ratio,
  says,
}: {
  label: string;
  ratio: number | null;
  says: ColorEditorLabels;
}) {
  const level = !ratio
    ? ""
    : ratio >= 7
      ? "AAA"
      : ratio >= 4.5
        ? "AA"
        : ratio >= 3
          ? says.large
          : says.fail;
  return (
    <span data-slot="color-editor-contrast" data-fail={(ratio !== null && ratio < 3) || undefined}>
      <span>{label}</span> <span>{ratio ? `${ratio.toFixed(1)}:1` : "–"}</span>{" "}
      <strong>{level}</strong>
    </span>
  );
}

function GradientPanel({
  value,
  onChange: tell,
  onCommit,
  hideControls,
  ...panel
}: PanelProps & {
  value: GradientValue;
  onChange: (value: GradientValue) => void;
  onCommit: (value: GradientValue) => void;
  hideControls: boolean;
}) {
  const { label = "Gradient", labels, readOnly, step, largeStep, showAlpha, anchor } = panel;
  const { skin, animationEngine, motion } = panel;
  const keys = { skin, animationEngine, motion, variant: "secondary", size: "xs" } as const;
  const [selectedId, setSelectedId] = React.useState(value.stops[0]!.id);
  const selected = value.stops.find((stop) => stop.id === selectedId) ?? value.stops[0]!;
  const railRef = React.useRef<HTMLDivElement>(null);
  const hintId = React.useId();
  const full = value.stops.length >= MAX_STOPS;
  // What the last change made, before the next render has it.
  const latest = React.useRef(value);
  React.useLayoutEffect(() => {
    latest.current = value;
  }, [value]);
  const onChange = (next: GradientValue) => {
    latest.current = next;
    tell(next);
  };
  const change = (next: GradientValue, said = labels.stops(next.stops.length)) => {
    onChange(next);
    onCommit(next);
    announce(said);
  };

  // The stops keep the order they had until the hand lets go: one that moves in the page loses the pointer.
  const [held, setHeld] = React.useState<{ id: string; start: GradientValue } | null>(null);
  const drag = useDrag(
    (position) => {
      if (held) onChange(updateStop(latest.current, held.id, { position }));
    },
    (cancel) => {
      const start = held?.start;
      setHeld(null);
      if (cancel && start) onChange(start);
      else if (latest.current !== start) {
        onCommit(latest.current);
        const at = latest.current.stops.find((stop) => stop.id === held?.id)?.position ?? 0;
        announce(`${labels.stop} ${percent(at)}`);
      }
    },
  );

  // A new stop comes out of the bar. The others are there already.
  const added = React.useRef("");
  const { motion: timing } = useMotion(motion);
  const { root, drive } = useEngineTransitions<HTMLDivElement>(animationEngine);
  React.useLayoutEffect(() => {
    const id = added.current;
    added.current = "";
    if (!id || timing.config.reducedMotion) return;
    const stop = railRef.current?.querySelector(`[data-stop="${CSS.escape(id)}"]`);
    if (!stop) return;
    drive(
      stop.animate(
        { opacity: [0, 1], scale: [0.5, 1] },
        {
          duration: timing.scaleDuration(320),
          easing: "linear(0, 0.28, 0.66, 0.91, 1.02, 1.045, 1.03, 1.01, 1)",
        },
      ),
    );
  }, [value.stops.length, drive, timing]);

  const addStop = (position: number) => {
    const sample = sampleGradient(value, position);
    let id = "";
    for (let n = 1; !id || value.stops.some((stop) => stop.id === id); n++) id = `stop-${n}`;
    setSelectedId(id);
    added.current = id;
    change(
      normalizeGradient({
        stops: [...value.stops, { id, position, color: rgbToHex(sample), alpha: sample.alpha }],
      }),
    );
  };
  const addInWidestGap = () => {
    const { stops } = value;
    const gaps = stops.slice(1).map((stop, index) => stop.position - stops[index]!.position);
    const index = gaps.indexOf(Math.max(...gaps));
    addStop(stops[index]!.position + gaps[index]! / 2);
  };
  const removeStop = (id: string, focusVisible: boolean) => {
    if (value.stops.length <= 2) return;
    const index = value.stops.findIndex((stop) => stop.id === id);
    const next = index ? index - 1 : 1;
    railRef.current
      ?.querySelectorAll<HTMLElement>("[data-slot=color-editor-stop]")
      [next]?.focus({ focusVisible } as FocusOptions);
    setSelectedId(value.stops[next]!.id);
    change(normalizeGradient({ stops: value.stops.filter((stop) => stop.id !== id) }));
  };

  const stops = (
    <div
      {...root}
      role="group"
      aria-label={label}
      data-slot="color-editor-gradient"
      onKeyDown={(event) => {
        if (event.key === "Escape" && drag.end(true)) spend(event);
      }}
    >
      <p id={hintId} hidden>
        {readOnly ? labels.hintReadOnly : labels.hint}
      </p>
      <div ref={railRef} data-slot="color-editor-stops">
        <div data-slot="color-editor-well">
          <button
            type="button"
            data-slot="color-editor-bar"
            aria-label={readOnly ? labels.bar : labels.barAdd}
            aria-describedby={hintId}
            disabled={readOnly || full}
            onClick={(event) => {
              // A key has no place on the bar, so it fills the widest gap.
              const { left, width } = event.currentTarget.getBoundingClientRect();
              if (event.detail && width) addStop(clamp01((event.clientX - left) / width));
              else addInWidestGap();
            }}
          >
            <Chip style={{ backgroundImage: gradientToCss(value) }} />
          </button>
        </div>
        {(held?.start ?? value).stops.map((start, index) => {
          const stop = value.stops.find((other) => other.id === start.id);
          if (!stop) return null;
          const isSelected = stop.id === selected.id;
          return (
            <span
              key={stop.id}
              data-slot="color-editor-stop-place"
              data-selected={isSelected || undefined}
              style={{ translate: `calc(${stop.position * 100}cqw - 50%)` }}
            >
              <button
                type="button"
                data-slot="color-editor-stop"
                data-stop={stop.id}
                aria-label={labels.stopAt(
                  index + 1,
                  percent(start.position),
                  stop.color,
                  percent(stop.alpha),
                )}
                aria-pressed={isSelected}
                aria-describedby={hintId}
                onFocus={() => setSelectedId(stop.id)}
                onClick={() => setSelectedId(stop.id)}
                onKeyDown={(event) => {
                  if (readOnly) return;
                  if (event.key === "Delete" || event.key === "Backspace") {
                    event.preventDefault();
                    removeStop(stop.id, true);
                    return;
                  }
                  const move = keyStep(event, step, largeStep);
                  if (!move) return;
                  event.preventDefault();
                  const position = clamp01(stop.position + move[0] + move[1]);
                  change(
                    updateStop(value, stop.id, { position }),
                    `${labels.stop} ${percent(position)}`,
                  );
                }}
                {...drag.handlers}
                onPointerDown={(event) => {
                  setSelectedId(stop.id);
                  if (readOnly || event.button || !railRef.current) return;
                  // It keeps its distance to the pointer, so it does not jump.
                  const { width } = railRef.current.getBoundingClientRect();
                  drag.start(
                    event,
                    new DOMRect(event.clientX - stop.position * width, 0, width, 0),
                  );
                  setHeld({ id: stop.id, start: value });
                }}
              >
                <Chip style={{ backgroundColor: stop.color, opacity: stop.alpha }} />
              </button>
            </span>
          );
        })}
      </div>
      {hideControls ? null : (
        <div data-slot="color-editor-actions">
          <span data-slot="color-editor-position">
            {labels.stop} <span>{percent(selected.position)}</span>
          </span>
          <Button {...keys} disabled={readOnly || full} onClick={addInWidestGap}>
            {labels.add}
          </Button>
          <Button
            {...keys}
            disabled={readOnly || value.stops.length <= 2}
            onClick={(event) => removeStop(selected.id, !event.detail)}
          >
            {labels.remove}
          </Button>
          <Button
            {...keys}
            disabled={readOnly}
            onClick={() => change(reverseGradient(value), labels.reversed)}
          >
            {labels.reverse}
          </Button>
        </div>
      )}
    </div>
  );

  if (hideControls)
    return (
      <div data-slot="color-editor" data-readonly={readOnly || undefined}>
        <PopoverTitle>{label}</PopoverTitle>
        {stops}
      </div>
    );

  const [r = 0, g = 0, b = 0] = hexToRgb(selected.color);
  return (
    <ColorEditor
      {...panel}
      label={label}
      value={formatColor("hex", { r, g, b, a: selected.alpha }, showAlpha)}
      onCommit={() => onCommit(latest.current)}
      onChange={(next) => {
        const color = resolveCssColor(next, anchor.current);
        if (!color) return;
        onChange(
          updateStop(value, selected.id, {
            color: rgbToHex(color),
            alpha: showAlpha ? color.a : selected.alpha,
          }),
        );
      }}
    >
      {stops}
    </ColorEditor>
  );
}
