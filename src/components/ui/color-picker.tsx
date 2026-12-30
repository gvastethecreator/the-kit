"use client";
import "./color-picker.css";
import * as React from "react";
import { ColorControls, ColorText, LABELS, type PanelProps } from "@/components/ui/color-panel";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useGesture, type GestureProps } from "@/hooks/use-gesture";

export {
  ColorPanel,
  type ColorPanelProps,
  type ColorPickerLabels,
} from "@/components/ui/color-panel";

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
          align="start"
          aria-label={label}
          data-name="color-picker-popup"
          className="w-60"
        >
          <div data-slot="color-panel">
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
