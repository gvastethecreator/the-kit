"use client";
import "./radio-group.css";
import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Radio, RadioIndicator, RadioGroup as RadioGroupPrimitive } from "@ui-sdk/react/radio";
import { renderElement } from "@ui-sdk/react/primitive";
import { useComposedRefs } from "@/lib/compose-refs";
import { cn } from "@/lib/utils";
import { ControlSkinProvider, useControlSkin, type ControlSkin } from "@/lib/control-skin";
import type { MotionPreference } from "@/lib/animation/motion";
import { withMotionStyle } from "@/lib/animation/motion-style";
import { useMotion } from "@/lib/animation/runtime";
const radioItemVariants = cva(
  [
    "relative grid shrink-0 touch-manipulation place-items-center outline-none",
    "focus-visible:outline-(length:--focus-ring-width) focus-visible:outline-solid focus-visible:outline-offset-(--focus-ring-offset) focus-visible:outline-focus-ring",
    "data-disabled:pointer-events-none",
  ].join(" "),
  {
    variants: {
      variant: { default: "", outline: "" },
    },
    defaultVariants: { variant: "default" },
  },
);
export type RadioSize = "sm" | "md" | "lg";
const RADIO_APPEARANCE_CLASSES = [
  "border-[length:var(--border-size)] border-control-edge bg-well shadow-[var(--well-shadow),inset_0_0_0_1px_color-mix(in_oklab,var(--foreground)_13%,transparent),0_1px_0_color-mix(in_oklab,var(--highlight-color)_9%,transparent)]",
  "transition-[translate,scale,background-color,border-color] duration-(--motion-duration) ease-(--motion-ease-out)",
  "motion-safe:active:translate-y-(--interaction-press-translate) motion-safe:active:scale-(--interaction-press-scale) active:duration-(--motion-press-duration) active:ease-(--motion-ease-out)",
  "hover:border-control-edge aria-invalid:border-destructive data-checked:bg-accent-tint",
  "data-disabled:cursor-not-allowed data-disabled:opacity-(--disabled-opacity)",
  "motion-reduce:transform-none motion-reduce:translate-none motion-reduce:scale-none motion-reduce:transition-none",
].join(" ");
export type RadioGroupAppearance = "segmented" | "buttons" | "cards" | "icons";
const RadioAppearance = React.createContext<RadioGroupAppearance | undefined>(undefined);
function RadioGroup({
  className,
  inputRef,
  ref,
  onValueChange,
  appearance,
  skin,
  children,
  ...props
}: React.ComponentProps<typeof RadioGroupPrimitive> & {
  inputRef?: React.Ref<HTMLInputElement>;
  appearance?: RadioGroupAppearance;
  skin?: ControlSkin;
}) {
  const rootRef = React.useRef<HTMLDivElement>(null);
  const [, setSelectionRevision] = React.useState(0);
  const composedRef = useComposedRefs(ref, rootRef);
  React.useImperativeHandle(
    inputRef,
    () =>
      (rootRef.current?.querySelector('[data-slot="radio-input"]:checked') ??
        rootRef.current?.querySelector('[data-slot="radio-input"]')) as HTMLInputElement,
  );
  return (
    <RadioGroupPrimitive
      ref={composedRef}
      onValueChange={(value, details) => {
        const radios = rootRef.current?.querySelectorAll<HTMLInputElement>(
          'input[data-slot="radio-input"]',
        );
        const target = Array.from(radios ?? []).find((input) => input.value === value);
        if (
          target?.previousElementSibling?.hasAttribute("data-item-readonly") &&
          (details.reason === "item-press" || details.reason === "list-navigation")
        ) {
          details.cancel();
          return;
        }
        onValueChange?.(value, details);
        if (inputRef && !details.canceled) setSelectionRevision((revision) => revision + 1);
      }}
      data-appearance={appearance}
      className={cn(
        appearance
          ? "flex w-fit max-w-full flex-wrap items-center gap-2 data-[orientation=vertical]:flex-col data-[orientation=vertical]:items-stretch"
          : "grid gap-3",
        appearance === "segmented" && "gap-1 rounded-lg bg-well p-1 shadow-(--well-shadow)",
        className,
      )}
      {...props}
    >
      {(state) => {
        const items = (
          <RadioAppearance.Provider value={appearance}>
            {typeof children === "function" ? children(state) : children}
          </RadioAppearance.Provider>
        );
        return skin ? <ControlSkinProvider skin={skin}>{items}</ControlSkinProvider> : items;
      }}
    </RadioGroupPrimitive>
  );
}
function RadioGroupItem({
  className,
  variant: variantProp,

  motion,
  inputRef,
  ref,
  readOnly,
  required,
  render,
  size = "md",
  skin: skinProp,
  children,
  ...props
}: React.ComponentProps<typeof Radio> & {
  inputRef?: React.Ref<HTMLInputElement>;
  readOnly?: boolean;
  required?: boolean;
  size?: RadioSize;
  skin?: ControlSkin;
} & VariantProps<typeof radioItemVariants> & {
    motion?: MotionPreference;
  }) {
  const appearance = React.useContext(RadioAppearance);
  const variant = variantProp ?? "default";
  const skin = useControlSkin(skinProp);
  const { motionStyle } = useMotion(motion);
  const rootRef = React.useRef<HTMLButtonElement>(null);
  const composedRef = useComposedRefs(ref, rootRef);
  React.useImperativeHandle(
    inputRef,
    () => rootRef.current?.nextElementSibling as HTMLInputElement,
    [],
  );
  React.useLayoutEffect(() => {
    const root = rootRef.current;
    const input = root?.nextElementSibling;
    if (!root || !(input instanceof HTMLInputElement)) return;
    const sync = () => {
      const required = root.hasAttribute("data-required");
      if (input.required !== required) input.required = required;
    };
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(root, {
      attributes: true,
      attributeFilter: ["data-required", "data-checked", "data-unchecked"],
    });
    observer.observe(input, { attributes: true, attributeFilter: ["required"] });
    return () => observer.disconnect();
  }, [required]);
  return (
    <Radio
      ref={composedRef}
      data-name="radio-group-item"
      data-item-readonly={readOnly ? "" : undefined}
      render={(partProps, state) =>
        renderElement(
          "button",
          {
            ...partProps,
            ...(readOnly ? { "aria-readonly": true, "data-readonly": "" } : {}),
            ...(required ? { "data-required": "" } : {}),
          },
          render,
          { ...state, readOnly: readOnly || state.readOnly, required: required || state.required },
        )
      }
      data-choice={appearance ? undefined : "radio"}
      data-skin={skin}
      data-size={size}
      data-variant={variant}
      data-appearance={appearance}
      className={cn(
        radioItemVariants({ variant }),
        appearance && RADIO_APPEARANCE_CLASSES,
        appearance &&
          "flex aspect-auto size-auto min-h-(--control-height-sm) items-center gap-2 rounded-md px-3 text-sm text-foreground",
        appearance === "segmented" &&
          variantProp === undefined &&
          "border-transparent bg-transparent shadow-none data-checked:shadow-(--control-shadow)",
        appearance === "cards" && "min-h-(--control-height-lg) flex-col p-3",
        appearance === "icons" && "aspect-square justify-center px-2",
        className,
      )}
      {...props}
      style={withMotionStyle(motionStyle, props.style)}
    >
      {(state) => (
        <>
          <RadioIndicator keepMounted data-name="radio-group-indicator" className="tk-radio-mark" />
          {appearance && (typeof children === "function" ? children(state) : children)}
        </>
      )}
    </Radio>
  );
}
export { RadioGroup, RadioGroupItem, radioItemVariants };
