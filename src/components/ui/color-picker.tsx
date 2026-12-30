"use client";
import "./color-picker.css";
import * as React from "react";
import { Pipette } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useGesture, type GestureProps } from "@/hooks/use-gesture";
import {
  formatColor,
  hexToRgba,
  hsvaToRgba,
  parseColor,
  rgbaToHex,
  rgbaToHsva,
  type ColorFormat,
  type Hsva,
} from "@/lib/color";
import { clamp } from "@/lib/number";
import { cn } from "@/lib/utils";

const LABELS = {
  open: "Pick a color",
  area: "Saturation and brightness",
  hue: "Hue",
  alpha: "Opacity",
  text: "Color value",
  eyedropper: "Pick from the screen",
  swatches: "Swatches",
};
export type ColorPickerLabels = typeof LABELS;

interface PanelProps {
  /** Lets the color be see-through: the value can be #rrggbbaa. */
  alpha?: boolean;
  swatches?: readonly string[];
  /** How the field writes the color. It reads any CSS color. */
  format?: ColorFormat;
  labels?: Partial<ColorPickerLabels>;
}
/** Colors go in and out as hex. */
export type ColorPanelProps = PanelProps &
  GestureProps<string> &
  Omit<React.ComponentProps<"div">, "defaultValue" | "onChange">;
export type ColorPickerProps = PanelProps &
  GestureProps<string> & {
    label: string;
    /** Only the swatch. The field moves inside. */
    compact?: boolean;
    disabled?: boolean;
    className?: string;
    /** After the controls, inside the panel. */
    children?: React.ReactNode;
  };

type Gesture = ReturnType<typeof useGesture<string>>;
interface EyeDropper {
  open(): Promise<{ sRGBHex: string }>;
}
const never = () => () => {};
const hasEyeDropper = () => "EyeDropper" in window;
const toHsva = (hex: string, keep?: Hsva) => rgbaToHsva(hexToRgba(hex) ?? [0, 0, 0, 1], keep);
const toHex = (color: Hsva) => rgbaToHex(hsvaToRgba(color));
const percent = (part: number) => `${Math.round(part * 100)}%`;
/** Without the opacity, where it does not count. */
const allowed = (hex: string, alpha?: boolean) => (alpha ? hex : hex.slice(0, 7));

function ColorText({
  gesture,
  alpha,
  format = "hex",
  disabled,
  label,
}: PanelProps & { gesture: Gesture; disabled?: boolean; label: string }) {
  const [text, setText] = React.useState<string | null>(null);
  const settle = () => {
    const read = text === null ? null : parseColor(text);
    setText(null);
    if (read) gesture.move(allowed(read, alpha));
    gesture.end();
  };
  return (
    <input
      data-slot="color-picker-text"
      aria-label={label}
      aria-invalid={(text !== null && parseColor(text) === null) || undefined}
      autoComplete="off"
      spellCheck={false}
      disabled={disabled}
      value={text ?? formatColor(gesture.value, format)}
      onFocus={(event) => event.currentTarget.select()}
      onChange={(event) => setText(event.currentTarget.value)}
      onBlur={settle}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          settle();
        } else if (event.key === "Escape" && text !== null) {
          event.stopPropagation();
          setText(null);
        }
      }}
    />
  );
}

function Panel({
  gesture,
  alpha,
  swatches,
  format,
  field,
  labels: given,
}: PanelProps & { gesture: Gesture; field: boolean }) {
  const labels = { ...LABELS, ...given };
  const [last, setLast] = React.useState(() => toHsva(gesture.value));
  const eyedropper = React.useSyncExternalStore(never, hasEyeDropper, () => false);
  const canceled = React.useRef(false);
  // A gray or a black keeps the hue it had, unless the color came from somewhere else.
  const color = toHex(last) === gesture.value.toLowerCase() ? last : toHsva(gesture.value, last);
  const { h, s, v, a } = color;

  const move = (change: Partial<Hsva>) => {
    if (canceled.current) return;
    const next = { ...color, ...change };
    setLast(next);
    gesture.move(toHex(next));
  };
  const pick = (hex: string) => {
    gesture.move(allowed(hex, alpha));
    gesture.end();
  };
  const follow = (event: React.PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    move({
      s: clamp((event.clientX - box.left) / box.width, 0, 1),
      v: 1 - clamp((event.clientY - box.top) / box.height, 0, 1),
    });
  };
  const release = () => {
    canceled.current = false;
    gesture.end();
  };
  const escape = (event: React.KeyboardEvent, held: boolean) => {
    if (event.key !== "Escape" || !gesture.cancel()) return;
    event.stopPropagation();
    canceled.current = held;
  };
  const held = React.useRef(false);
  const rail = {
    onPointerDown: () => {
      held.current = true;
    },
    onPointerUp: () => {
      held.current = false;
      release();
    },
    onPointerCancel: () => {
      held.current = false;
      release();
    },
    onKeyDown: (event: React.KeyboardEvent) => escape(event, held.current),
    onKeyUp: () => {
      if (!held.current) gesture.end();
    },
    onBlur: release,
  };

  return (
    <>
      <div
        data-slot="color-picker-area"
        role="slider"
        tabIndex={0}
        aria-label={labels.area}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(s * 100)}
        aria-valuetext={`${percent(s)}, ${percent(v)}`}
        style={
          {
            "--hue": `hsl(${h} 100% 50%)`,
            "--x": s,
            "--y": 1 - v,
            "--color": toHex({ ...color, a: 1 }),
          } as React.CSSProperties
        }
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          held.current = true;
          event.currentTarget.setPointerCapture(event.pointerId);
          follow(event);
        }}
        onPointerMove={(event) => {
          if (held.current) follow(event);
        }}
        onPointerUp={rail.onPointerUp}
        onLostPointerCapture={rail.onPointerUp}
        onKeyDown={(event) => {
          const step = event.shiftKey ? 0.1 : 0.01;
          const change = {
            ArrowLeft: { s: clamp(s - step, 0, 1) },
            ArrowRight: { s: clamp(s + step, 0, 1) },
            ArrowDown: { v: clamp(v - step, 0, 1) },
            ArrowUp: { v: clamp(v + step, 0, 1) },
            Home: { s: 0 },
            End: { s: 1 },
          }[event.key];
          if (!change) return escape(event, held.current);
          event.preventDefault();
          move(change);
        }}
        onKeyUp={rail.onKeyUp}
        onBlur={release}
      >
        <span data-slot="color-picker-handle" />
      </div>
      <div data-slot="color-picker-rails">
        <span>
          <input
            {...rail}
            type="range"
            data-rail="hue"
            aria-label={labels.hue}
            aria-valuetext={`${Math.round(h)}°`}
            min={0}
            max={360}
            value={h}
            step="any"
            onChange={(event) => move({ h: event.currentTarget.valueAsNumber })}
          />
          {alpha && (
            <input
              {...rail}
              type="range"
              data-rail="alpha"
              aria-label={labels.alpha}
              aria-valuetext={percent(a)}
              min={0}
              max={1}
              step={0.01}
              value={a}
              style={{ "--color": toHex({ ...color, a: 1 }) } as React.CSSProperties}
              onChange={(event) => move({ a: event.currentTarget.valueAsNumber })}
            />
          )}
        </span>
        {eyedropper && (
          <button
            type="button"
            data-slot="color-picker-eyedropper"
            aria-label={labels.eyedropper}
            title={labels.eyedropper}
            onClick={() => {
              const { EyeDropper } = window as unknown as { EyeDropper: new () => EyeDropper };
              // Escape closes it without a color.
              new EyeDropper().open().then(
                ({ sRGBHex }) => pick(sRGBHex),
                () => {},
              );
            }}
          >
            <Pipette aria-hidden="true" />
          </button>
        )}
      </div>
      {field && (
        <div data-slot="color-picker-field">
          <ColorText gesture={gesture} alpha={alpha} format={format} label={labels.text} />
        </div>
      )}
      {swatches && swatches.length > 0 && (
        <div data-slot="color-picker-swatches" role="group" aria-label={labels.swatches}>
          {swatches.map((swatch) => (
            <button
              key={swatch}
              type="button"
              aria-label={swatch}
              title={swatch}
              aria-pressed={swatch.toLowerCase() === gesture.value.toLowerCase()}
              style={{ "--color": swatch } as React.CSSProperties}
              onClick={() => {
                const hex = parseColor(swatch);
                if (hex) pick(hex);
              }}
            />
          ))}
        </div>
      )}
    </>
  );
}

/** The controls on their own, to leave them open in a panel. */
export function ColorPanel({
  value,
  onValueChange,
  onValueCommit,
  alpha,
  swatches,
  format,
  labels,
  className,
  children,
  ...props
}: ColorPanelProps) {
  const gesture = useGesture({ value, onValueChange, onValueCommit });
  return (
    <div {...props} data-slot="color-panel" className={cn(className)}>
      <Panel gesture={gesture} field {...{ alpha, swatches, format, labels }} />
      {children}
    </div>
  );
}

/** A swatch that opens the controls, and a field that reads any CSS color. */
export function ColorPicker({
  label,
  value,
  onValueChange,
  onValueCommit,
  alpha,
  swatches,
  format,
  labels,
  compact = false,
  disabled,
  className,
  children,
}: ColorPickerProps) {
  const gesture = useGesture({ value, onValueChange, onValueCommit });
  return (
    <div
      data-slot="color-picker"
      data-compact={compact || undefined}
      data-disabled={disabled || undefined}
      role="group"
      aria-label={label}
      className={cn(className)}
    >
      <Popover>
        <PopoverTrigger
          data-name="color-picker-swatch"
          aria-label={`${label}: ${labels?.open ?? LABELS.open}`}
          disabled={disabled}
          style={{ "--color": gesture.value } as React.CSSProperties}
        />
        <PopoverContent
          align="start"
          aria-label={label}
          data-name="color-picker-popup"
          className="w-60"
        >
          <div data-slot="color-panel">
            <Panel gesture={gesture} field={compact} {...{ alpha, swatches, format, labels }} />
            {children}
          </div>
        </PopoverContent>
      </Popover>
      {!compact && (
        <ColorText
          gesture={gesture}
          alpha={alpha}
          format={format}
          disabled={disabled}
          label={label}
        />
      )}
    </div>
  );
}
