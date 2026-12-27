import type { MotionPreference } from "./animation/motion";
import * as React from "react";
import { cva } from "class-variance-authority";
export type FieldSurface = "default" | "outline" | "ghost" | "raised" | "display";
export const fieldSurfaceVariants = cva(
  [
    "relative rounded-control border text-[color:var(--fs-ink,var(--foreground))]",
    "border-[var(--fs-edge,var(--control-edge))] bg-[var(--fs-bg,var(--well))] bg-(image:--fs-image) shadow-[var(--fs-shadow,var(--well-shadow)),inset_0_calc(var(--fs-sill-w,-1px)*var(--field-sill))_0_var(--fs-sill-c,var(--fs-sill-rest,var(--field-sill-rest)))]",
    "focus-within:[--fs-sill-w:-2px] focus-within:[--fs-sill-c:var(--fs-sill,var(--signal))]",
    "data-invalid:[--fs-sill:var(--destructive-text)] data-readonly:[--fs-sill:var(--control-edge)]",
    "transition-[background-color,border-color,box-shadow,opacity] duration-(--motion-duration-fast) ease-(--motion-ease-out) motion-reduce:transition-none",
    "hover:border-[var(--fs-edge-hover,var(--field-edge-hover))]",
    "focus-visible:border-[var(--fs-edge-focus,var(--field-edge-focus))] has-[[data-field-control]:focus-visible]:border-[var(--fs-edge-focus,var(--field-edge-focus))]",
    "focus-visible:outline-(length:--focus-ring-width) focus-visible:outline-offset-(--focus-ring-offset) focus-visible:outline-focus-ring focus-visible:outline-solid",
    "has-[[data-field-control]:focus-visible]:outline-(length:--focus-ring-width) has-[[data-field-control]:focus-visible]:outline-offset-(--focus-ring-offset) has-[[data-field-control]:focus-visible]:outline-focus-ring has-[[data-field-control]:focus-visible]:outline-solid",
    "data-readonly:bg-none data-readonly:bg-[var(--fs-bg-readonly,transparent)] data-readonly:[--fs-shadow:0_0_transparent] data-readonly:[--fs-sill-rest:transparent] data-readonly:hover:border-[var(--fs-edge,var(--control-edge))]",
    "autofill:[transition:background-color_0s_600000s]!",
    "has-[:autofill]:bg-none has-[:autofill]:bg-[color-mix(in_oklab,var(--signal)_var(--field-autofill-tint),var(--fs-bg,var(--well)))] has-[:autofill]:border-[color-mix(in_oklab,var(--signal)_45%,var(--fs-edge,var(--control-edge)))]",
    "autofill:border-[color-mix(in_oklab,var(--signal)_45%,var(--fs-edge,var(--control-edge)))] autofill:shadow-[inset_0_0_0_100vmax_color-mix(in_oklab,var(--signal)_var(--field-autofill-tint),var(--fs-bg,var(--well))),var(--fs-shadow,var(--well-shadow))]",
    "data-invalid:border-destructive-text data-invalid:hover:border-destructive-text data-invalid:bg-[color-mix(in_oklab,var(--destructive)_var(--field-invalid-tint),var(--fs-bg,var(--well)))]",
    "forced-colors:data-invalid:border-dashed",
    "data-disabled:pointer-events-none data-disabled:cursor-not-allowed data-disabled:opacity-(--disabled-opacity)",
  ].join(" "),
  {
    variants: {
      variant: {
        default:
          "[--fs-bg:color-mix(in_oklab,var(--well),var(--foreground)_var(--field-well-lift))]",
        outline:
          "[--fs-bg:transparent] [--fs-edge:color-mix(in_oklab,var(--control-edge),var(--foreground)_var(--field-outline-edge))] [--fs-shadow:0_0_transparent] [--fs-sill-rest:transparent] hover:[--fs-bg:color-mix(in_oklab,var(--foreground)_var(--field-outline-wash),transparent)]",
        ghost:
          "[--fs-bg:transparent] [--fs-edge-hover:color-mix(in_oklab,var(--control-edge)_var(--field-ghost-edge),transparent)] [--fs-edge:transparent] [--fs-shadow:0_0_transparent] [--fs-sill-rest:transparent] focus-within:[--fs-edge:var(--control-edge)] hover:[--fs-bg:color-mix(in_oklab,var(--foreground)_var(--field-ghost-wash),transparent)]",
        raised: "",
        display: "",
      },
    },
    defaultVariants: { variant: "default" },
  },
);
export function fieldShellAttributes({
  variant = "default",
  readOnly,
  invalid,
  loading,
  disabled,
}: {
  variant?: FieldSurface | null;
  readOnly?: boolean;
  invalid?: boolean;
  loading?: boolean;
  disabled?: boolean;
}) {
  return {
    "data-field-surface": variant ?? "default",
    "data-readonly": readOnly || undefined,
    "data-invalid": invalid || undefined,
    "data-loading": loading || undefined,
    "data-disabled": disabled || undefined,
  } as const;
}
export type FieldInteraction = {
  dirty: boolean;
  touched: boolean;
  filled: boolean;
  messages: string[];
  validity: ValidityState | null;
  revealed: boolean;
  invalid: boolean;
  required: boolean;
  disabled: boolean;

  motion?: MotionPreference;
};
export const FieldInteractionContext = React.createContext<FieldInteraction | null>(null);
export function interactionAttributes(state: FieldInteraction | null) {
  return {
    "data-dirty": state?.dirty || undefined,
    "data-touched": state?.touched || undefined,
    "data-filled": state?.filled || undefined,
    "data-valid": (state?.revealed && state.validity?.valid && !state.invalid) || undefined,
  };
}
export function useFieldInteractionAttributes() {
  return interactionAttributes(React.useContext(FieldInteractionContext));
}
export function useFieldInteraction() {
  const state = React.useContext(FieldInteractionContext);
  return {
    invalid: state?.invalid ?? false,
    disabled: state?.disabled ?? false,
    required: state?.required ?? false,
  };
}
