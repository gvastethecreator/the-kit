"use client";
import "./button.css";
import { liveRegion } from "@/lib/announce";
import * as React from "react";
import { Slot } from "@/components/ui/slot";
import { cn } from "@/lib/utils";
import { cva, type VariantProps } from "class-variance-authority";
import type { AnimationEngine } from "@/lib/animation/engine";
import { useEngineTransitions } from "@/lib/animation/engine-transitions";
import type { MotionPreference } from "@/lib/animation/motion";
import { useMotion } from "@/lib/animation/runtime";
import { withMotionStyle } from "@/lib/animation/motion-style";
import {
  KeyFeedbackLayer,
  KeyLamp,
  KeyLayers,
  KeyLegends,
  KeyWash,
  pressMarks,
  takeKey,
  useKey,
  type KeyFeedback,
  type KeyOptions,
} from "@/lib/key";
export type { KeyLabelWeight, KeyOptions, KeyRadius } from "@/lib/key";
export type ButtonStatus = "idle" | "pending" | "success" | "error";
export const buttonVariants = cva("tk-button", {
  variants: {
    variant: {
      default: "tk-primary",
      secondary: "tk-secondary",
      ghost: "tk-ghost",
      destructive: "tk-destructive",
      outline: "tk-outline",
      link: "tk-link",
    },
    size: {
      default: "tk-md",
      xs: "tk-xs",
      sm: "tk-sm",
      lg: "tk-lg",
      icon: "tk-icon",
      "icon-xs": "tk-icon tk-xs",
      "icon-sm": "tk-icon tk-sm",
      "icon-lg": "tk-icon tk-lg",
    },
  },
  defaultVariants: { variant: "default", size: "default" },
});
export type ButtonProps = Omit<React.ComponentProps<"button">, "color"> &
  VariantProps<typeof buttonVariants> &
  KeyOptions & {
    asChild?: boolean;
    faceClassName?: string;
    motion?: MotionPreference;
    /** What moves it: `gsap` for one. The nearest `AnimationProvider` by default. */
    animationEngine?: AnimationEngine;
    status?: ButtonStatus;
    pendingLabel?: React.ReactNode;
    successLabel?: React.ReactNode;
    errorLabel?: React.ReactNode;
    /** As wide as its widest label, so nothing around it moves when the status changes. On by default with a skin. */
    steady?: boolean;
    /** What it answers besides going down. */
    feedback?: KeyFeedback;
    /** Keeps the light of an `edge` or a `ring` key on. */
    lit?: boolean;
  };
/** What a group passes on to the buttons inside. What a button says for itself wins. */
export const ButtonGroupContext = React.createContext<
  Pick<
    ButtonProps,
    | "variant"
    | "size"
    | "skin"
    | "appearance"
    | "keyStyle"
    | "surface"
    | "travel"
    | "light"
    | "lens"
    | "tone"
    | "motion"
    | "animationEngine"
  >
>({});
export function Button(all: ButtonProps) {
  const {
    variant: groupVariant,
    size: groupSize,
    motion: groupMotion,
    animationEngine: groupEngine,
    ...shared
  } = React.useContext(ButtonGroupContext);
  const [own, plain] = takeKey(all);
  const {
    className,
    variant: ownVariant,
    size: ownSize,
    type,
    asChild = false,
    faceClassName,
    motion,
    animationEngine = groupEngine,
    status = "idle",
    pendingLabel,
    successLabel,
    errorLabel,
    steady,
    feedback = "none",
    lit,
    children,
    onClick,
    style,
    disabled,
    ref,
    ...props
  } = plain;
  const variant = ownVariant ?? groupVariant ?? "default";
  const size = ownSize ?? groupSize ?? "default";
  const options: KeyOptions = { ...shared, ...own };
  if (feedback === "depth") options.travel ??= "deep";
  const { led, legend2 } = options;
  const key = useKey({ ...options, variant, asChild, lit });
  const stacked = !asChild && (steady ?? key !== null) && all.status !== undefined;
  const Comp = asChild ? Slot : "button";
  const busy = status === "pending";
  const labels = { pending: pendingLabel, success: successLabel, error: errorLabel };
  const label = status === "idle" ? null : labels[status];
  const nameId = React.useId();
  const { motion: timing, motionStyle } = useMotion(motion ?? groupMotion);
  const { root, drive } = useEngineTransitions(animationEngine, ref);
  const last = React.useRef(status);
  React.useEffect(() => {
    if (status !== last.current && status !== "idle") {
      const region = liveRegion("button-announcer", status === "error" ? "assertive" : "polite");
      region.textContent = "";
      const id = setTimeout(() => {
        region.textContent = typeof label === "string" ? label : status;
      }, 40);
      last.current = status;
      return () => clearTimeout(id);
    }
    last.current = status;
    return undefined;
  }, [status, label]);
  const named = props["aria-label"] !== undefined || props["aria-labelledby"] !== undefined;
  const legend = key ? (
    <KeyLegends mode={key.legend} legend2={legend2}>
      {children}
    </KeyLegends>
  ) : (
    children
  );
  const handlers = key && {
    onKeyDown: (event: React.KeyboardEvent<HTMLButtonElement>) => {
      pressMarks.onKeyDown(event);
      props.onKeyDown?.(event);
    },
    onKeyUp: (event: React.KeyboardEvent<HTMLButtonElement>) => {
      pressMarks.onKeyUp(event);
      props.onKeyUp?.(event);
    },
    onBlur: (event: React.FocusEvent<HTMLButtonElement>) => {
      pressMarks.onBlur(event);
      props.onBlur?.(event);
    },
  };
  return (
    <Comp
      {...props}
      {...handlers}
      {...key?.attributes}
      {...root}
      // A status without words keeps the name of the button.
      aria-labelledby={
        stacked && status !== "idle" && !label && !named ? nameId : props["aria-labelledby"]
      }
      data-slot="button"
      data-variant={variant}
      data-size={size}
      data-status={status}
      data-steady={stacked || undefined}
      data-feedback={feedback === "none" ? undefined : feedback}
      data-radius={options.radius}
      data-weight={options.labelWeight}
      disabled={(!asChild && disabled) || undefined}
      type={asChild ? undefined : (type ?? "button")}
      aria-busy={busy || props["aria-busy"]}
      aria-disabled={busy || disabled || props["aria-disabled"]}
      className={cn(key ? "tk-key" : buttonVariants({ variant, size }), className)}
      style={withMotionStyle(motionStyle, key ? { ...key.style, ...style } : style)}
      onClick={(e) => {
        if (
          disabled ||
          busy ||
          props["aria-disabled"] === true ||
          props["aria-disabled"] === "true"
        ) {
          e.preventDefault();
          e.stopPropagation();
          return;
        }
        onClick?.(e);
      }}
    >
      {asChild ? (
        children
      ) : (
        <>
          {key && !key.cap ? <KeyLayers wall={key.wall} led={led} /> : <KeyWash led={led} />}
          {key && stacked && <span aria-hidden="true" data-slot="button-status-ring" />}
          {(feedback === "ripple" || feedback === "sheen" || feedback === "glow") && (
            <KeyFeedbackLayer
              feedback={feedback}
              still={timing.config.reducedMotion}
              drive={drive}
            />
          )}
          <span data-slot="key-content" className={faceClassName}>
            {led && <KeyLamp led={led} />}
            {stacked ? (
              <span data-slot="button-labels">
                <span id={nameId} data-on={status === "idle" || undefined}>
                  {legend}
                </span>
                {(["pending", "success", "error"] as const).map((name) => (
                  <span key={name} data-for={name} data-on={status === name || undefined}>
                    {labels[name]}
                  </span>
                ))}
              </span>
            ) : (
              (label ?? legend)
            )}
          </span>
        </>
      )}
    </Comp>
  );
}
