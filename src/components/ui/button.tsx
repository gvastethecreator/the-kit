"use client";
import "./button.css";
import { liveRegion } from "@/lib/announce";
import * as React from "react";
import { Slot } from "@/components/ui/slot";
import { cn } from "@/lib/utils";
import { cva, type VariantProps } from "class-variance-authority";
import type { MotionPreference } from "@/lib/animation/motion";
import { useMotion } from "@/lib/animation/runtime";
import { withMotionStyle } from "@/lib/animation/motion-style";
export type KeyLabelWeight = "normal" | "medium" | "semibold";
export type KeyRadius = "sm" | "md" | "lg" | "full";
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
export type ButtonProps = React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
    radius?: KeyRadius;
    labelWeight?: KeyLabelWeight;
    faceClassName?: string;
    motion?: MotionPreference;
    status?: ButtonStatus;
    pendingLabel?: React.ReactNode;
    successLabel?: React.ReactNode;
    errorLabel?: React.ReactNode;
  };
export function Button({
  className,
  variant = "default",
  size = "default",
  type,
  asChild = false,
  radius,
  labelWeight,
  faceClassName,
  motion,
  status = "idle",
  pendingLabel,
  successLabel,
  errorLabel,
  children,
  onClick,
  style,
  disabled,
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot : "button";
  const busy = status === "pending";
  const label =
    status === "pending"
      ? pendingLabel
      : status === "success"
        ? successLabel
        : status === "error"
          ? errorLabel
          : null;
  const { motionStyle } = useMotion(motion);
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
  return (
    <Comp
      {...props}
      data-slot="button"
      data-variant={variant}
      data-size={size}
      data-status={status}
      data-radius={radius}
      data-weight={labelWeight}
      disabled={(!asChild && disabled) || undefined}
      type={asChild ? undefined : (type ?? "button")}
      aria-busy={busy || props["aria-busy"]}
      aria-disabled={busy || disabled || props["aria-disabled"]}
      className={cn(buttonVariants({ variant, size }), className)}
      style={withMotionStyle(motionStyle, style)}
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
        <span data-slot="key-content" className={faceClassName}>
          {label ?? children}
        </span>
      )}
    </Comp>
  );
}
