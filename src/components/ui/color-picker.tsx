"use client";
import "@/lib/field-skin.css";
import "./color-picker.css";
import * as React from "react";
import { ColorControls, ColorText, LABELS, type PanelProps } from "@/components/ui/color-panel";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useGesture, type GestureProps } from "@/hooks/use-gesture";
import type { AnimationEngine } from "@/lib/animation/engine";
import { useEngineTransitions } from "@/lib/animation/engine-transitions";
import type { MotionPreference } from "@/lib/animation/motion";
import { useMotion } from "@/lib/animation/runtime";
import {
  ColorEditorPicker,
  type ColorEditorPickerProps,
  type ColorPickerLayout,
} from "@/lib/color-editor";
import { useControlSkin, type ControlSkin } from "@/lib/control-skin";
import type { FieldSurface } from "@/lib/field-control";

export {
  ColorPanel,
  type ColorPanelProps,
  type ColorPickerLabels,
} from "@/components/ui/color-panel";

export {
  gradientToCss,
  normalizeGradient,
  resolveCssColor,
  reverseGradient,
  sampleGradient,
  type GradientSample,
  type GradientStop,
  type GradientValue,
} from "@/lib/color-css";
export type {
  ColorEditorGradientProps,
  ColorEditorLabels,
  ColorEditorSolidProps,
  ColorPickerLayout,
  ColorPickerPreset,
  ColorPickerSwatchLibrary,
} from "@/lib/color-editor";

export type ColorPickerHexProps = PanelProps &
  GestureProps<string> & {
    layout?: undefined;
    mode?: undefined;
    label: string;
    /** Only the swatch. The field moves inside. */
    compact?: boolean;
    disabled?: boolean;
    className?: string;
    /** After the controls, inside the panel. */
    children?: React.ReactNode;
    /** `flat` is the look of the-kit. */
    skin?: ControlSkin;
    variant?: FieldSurface | "glass";
    size?: "sm" | "default" | "lg";
    /** What moves it: `gsap` for one. The nearest `AnimationProvider` by default. */
    animationEngine?: AnimationEngine;
    motion?: MotionPreference;
  };
/** With a `layout` or a `mode` it has the whole editor: any CSS color, its channels, presets and gradients. */
export type ColorPickerProps =
  | ColorPickerHexProps
  | (ColorEditorPickerProps & ({ layout: ColorPickerLayout } | { mode: "solid" | "gradient" }));

export function ColorPicker(props: ColorPickerProps) {
  if (props.layout !== undefined || props.mode !== undefined)
    return <ColorEditorPicker {...(props as ColorEditorPickerProps)} />;
  return <HexPicker {...(props as ColorPickerHexProps)} />;
}

/** A swatch that opens the controls, and a field that reads any CSS color. */
function HexPicker({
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
  skin: ownSkin,
  variant,
  size,
  animationEngine,
  motion,
}: ColorPickerHexProps) {
  const gesture = useGesture({ value, onValueChange, onValueCommit });
  const skin = useControlSkin(ownSkin) === "instrument" ? "instrument" : undefined;
  const machined = { "data-machined": skin && "", "data-skin": skin };
  const { motionStyle } = useMotion(motion);
  const style = motion === undefined ? undefined : motionStyle;
  const { root } = useEngineTransitions<HTMLDivElement>(animationEngine);
  const { root: panel } = useEngineTransitions<HTMLDivElement>(animationEngine);
  const boxed = !compact && (skin !== undefined || size !== undefined || variant !== undefined);
  return (
    <div
      {...root}
      {...machined}
      data-field-box={boxed ? "" : undefined}
      data-size={size}
      data-surface={variant === "default" ? undefined : variant}
      style={style}
      data-slot="color-picker"
      data-compact={compact || undefined}
      data-disabled={disabled || undefined}
      role="group"
      aria-label={label}
      className={className}
    >
      <Popover>
        <PopoverTrigger
          data-name="color-picker-swatch"
          aria-label={`${label}: ${labels?.open ?? LABELS.open}`}
          disabled={disabled}
          style={{ "--color": gesture.value } as React.CSSProperties}
        />
        <PopoverContent
          {...machined}
          motion={motion}
          align="start"
          aria-label={label}
          data-name="color-picker-popup"
          className="w-60"
        >
          <div {...panel} data-slot="color-panel">
            <ColorControls
              gesture={gesture}
              field={compact}
              {...{ alpha, swatches, format, labels }}
            />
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
