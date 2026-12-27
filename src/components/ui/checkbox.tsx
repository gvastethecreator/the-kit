"use client";
import "./checkbox.css";
import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Checkbox as CheckboxPrimitive, CheckboxIndicator } from "@ui-sdk/react/checkbox";
import { renderElement } from "@ui-sdk/react/primitive";
import { useComposedRefs } from "@/lib/compose-refs";
import { useFieldControl } from "@ui-sdk/react/field";
import { AppIcon } from "@/lib/icons";

import { SelectionFeedback } from "@/lib/animation/selection-feedback";
import { cn } from "@/lib/utils";
import { useControlSkin, type ControlSkin } from "@/lib/control-skin";
import type { MotionPreference } from "@/lib/animation/motion";
import { withMotionStyle } from "@/lib/animation/motion-style";
import { useMotion } from "@/lib/animation/runtime";
const checkboxVariants = cva(
  [
    "peer relative grid shrink-0 touch-manipulation place-items-center outline-none",
    "focus-visible:outline-(length:--focus-ring-width) focus-visible:outline-solid focus-visible:outline-offset-(--focus-ring-offset) focus-visible:outline-focus-ring",
    "data-disabled:pointer-events-none",
  ].join(" "),
  {
    variants: {
      variant: { default: "", outline: "" },
      size: { sm: "", md: "", lg: "" },
    },
    defaultVariants: { variant: "default", size: "md" },
  },
);
function Checkbox({
  className,
  variant: variantProp,
  appearance = "box",
  size = "md",
  indeterminate = false,
  indicator,
  indeterminateIndicator,

  motion,
  skin: skinProp,
  uncheckedValue,
  inputRef,
  ref,
  render,
  onCheckedChange,
  ...props
}: Omit<
  React.ComponentProps<typeof CheckboxPrimitive>,
  "checked" | "defaultChecked" | "onCheckedChange"
> & {
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (
    checked: boolean,
    details: Parameters<
      NonNullable<React.ComponentProps<typeof CheckboxPrimitive>["onCheckedChange"]>
    >[1],
  ) => void;
  indeterminate?: boolean;
  uncheckedValue?: string;
  inputRef?: React.Ref<HTMLInputElement>;
} & VariantProps<typeof checkboxVariants> & {
    appearance?: "box" | "check";
    indicator?: React.ReactNode;
    indeterminateIndicator?: React.ReactNode;
    skin?: ControlSkin;

    motion?: MotionPreference;
  }) {
  const variant = variantProp ?? "default";
  const skin = useControlSkin(skinProp);
  const { motionStyle } = useMotion(motion);
  const field = useFieldControl();
  const formName = props.name ?? field?.name;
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
      input.indeterminate = root.hasAttribute("data-indeterminate");
    };
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(root, {
      attributes: true,
      attributeFilter: ["data-checked", "data-unchecked", "data-indeterminate"],
    });
    return () => observer.disconnect();
  });
  return (
    <CheckboxPrimitive
      ref={composedRef}
      onCheckedChange={(checked, details) => onCheckedChange?.(checked === true, details)}
      render={(partProps, state) =>
        renderElement(
          "button",
          {
            ...partProps,
            ...(indeterminate ? { "aria-checked": "mixed", "data-indeterminate": "" } : {}),
          },
          render,
          { ...state, indeterminate: indeterminate || state.indeterminate },
        )
      }
      data-choice="checkbox"
      data-skin={skin}
      data-variant={variant}
      data-appearance={appearance}
      data-size={size ?? "md"}
      className={cn(
        checkboxVariants({ variant, size }),
        appearance !== "box" &&
          variantProp === undefined &&
          "border-transparent bg-transparent text-muted-foreground shadow-none hover:bg-foreground/7 data-checked:border-transparent data-checked:bg-transparent data-checked:text-signal-text data-checked:shadow-none data-indeterminate:border-transparent data-indeterminate:bg-transparent data-indeterminate:text-signal-text data-indeterminate:shadow-none",
        className,
      )}
      {...props}
      style={withMotionStyle(motionStyle, props.style)}
    >
      {(state) => (
        <>
          {uncheckedValue !== undefined && formName && !state.checked && (
            <input
              type="hidden"
              name={formName}
              form={props.form}
              value={uncheckedValue}
              disabled={state.disabled}
            />
          )}
          {appearance === "box" ? (
            <CheckboxIndicator
              keepMounted
              className="grid place-content-center"
              render={(indicatorProps, state) => (
                <span {...indicatorProps}>
                  <SelectionFeedback
                    active={state.checked || indeterminate || state.indeterminate}

                    motion={motion}
                    className="grid place-items-center"
                  >
                    {indeterminate || state.indeterminate
                      ? (indeterminateIndicator ?? (
                          <span data-name="checkbox-bar" className="block" />
                        ))
                      : (indicator ?? <AppIcon name="check" />)}
                  </SelectionFeedback>
                </span>
              )}
            />
          ) : (
            <span className="relative grid place-items-center" aria-hidden="true">
              <SelectionFeedback
                active={!state.checked && !indeterminate && !state.indeterminate}

                motion={motion}
                className="grid place-items-center"
              >
                <AppIcon name={"minus"} />
              </SelectionFeedback>
              <SelectionFeedback
                active={state.checked || indeterminate || state.indeterminate}

                motion={motion}
                className="absolute inset-0 grid place-items-center"
              >
                {indeterminate || state.indeterminate
                  ? (indeterminateIndicator ?? <AppIcon name="minus" />)
                  : (indicator ?? <AppIcon name={"check"} />)}
              </SelectionFeedback>
            </span>
          )}
        </>
      )}
    </CheckboxPrimitive>
  );
}
export { Checkbox, checkboxVariants };
