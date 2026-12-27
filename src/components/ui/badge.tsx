"use client";
import "./badge.css";
import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "@/components/ui/slot";
import { cn } from "@/lib/utils";
import { skinAttr, useContentSkin, type ContentSkin } from "@/lib/content-skin";
import type { MotionPreference } from "@/lib/animation/motion";
import { withMotionStyle } from "@/lib/animation/motion-style";
import { useMotion } from "@/lib/animation/runtime";
const badgeVariants = cva(
  "inline-flex w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-sm border font-medium whitespace-nowrap tabular-nums transition-[background-color,color] duration-(--motion-duration-fast) ease-(--motion-ease-out) outline-none focus-visible:outline-(length:--focus-ring-width) focus-visible:outline-offset-(--focus-ring-offset) focus-visible:outline-focus-ring focus-visible:outline-solid motion-reduce:transition-none [&>svg]:pointer-events-none [&>svg]:size-3 [a&]:hover:brightness-[1.12] [button&]:hover:brightness-[1.12]",
  {
    variants: {
      variant: {
        default:
          "bg-[linear-gradient(var(--control-top),var(--control-bottom))] text-foreground shadow-(--control-shadow)",
        secondary: "bg-well text-muted-foreground shadow-(--well-shadow)",
        outline:
          "border-foreground/[calc(18%*var(--border-strength))] bg-transparent text-foreground",
        signal:
          "border-transparent bg-signal/14 text-signal-text shadow-[inset_0_0_0_var(--border-size)_color-mix(in_oklab,var(--signal)_32%,transparent)]",
        success:
          "border-transparent bg-success/14 text-success-text shadow-[inset_0_0_0_var(--border-size)_color-mix(in_oklab,var(--success)_32%,transparent)]",
        warning:
          "border-transparent bg-warning/14 text-warning-text shadow-[inset_0_0_0_var(--border-size)_color-mix(in_oklab,var(--warning)_32%,transparent)]",
        info: "border-transparent bg-info/14 text-info-text shadow-[inset_0_0_0_var(--border-size)_color-mix(in_oklab,var(--info)_32%,transparent)]",
        destructive:
          "border-transparent bg-destructive/14 text-destructive-text shadow-[inset_0_0_0_var(--border-size)_color-mix(in_oklab,var(--destructive)_32%,transparent)]",
        ghost: "border-transparent bg-transparent text-muted-foreground",
      },
      size: {
        sm: "h-4 px-1 text-2xs",
        default: "h-5 px-2 text-xs",
        lg: "h-6 px-3 text-sm",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export type BadgeProps = React.ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & {
    asChild?: boolean;
    appearance?: "pill" | "tag" | "dot";
    dot?: boolean;
    live?: boolean;

    motion?: MotionPreference;
    skin?: ContentSkin;
  };
function Badge({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  dot,
  appearance,
  live = false,
  motion,
  skin: skinProp,
  children,
  ...props
}: BadgeProps) {
  const skin = useContentSkin(skinProp);
  const Comp = asChild ? Slot : "span";
  const showDot = (dot ?? (live || appearance === "dot")) && !asChild;
  const { motionStyle } = useMotion(motion);
  return (
    <Comp
      data-slot="badge"
      data-skin={skinAttr(skin)}
      data-appearance={appearance}
      data-variant={variant}
      data-size={size}
      data-live={live ? "" : undefined}
      className={cn(
        badgeVariants({ variant, size }),
        appearance === "pill" && "rounded-full",
        appearance === "tag" && "rounded-control-sm",
        appearance === "dot" && "border-transparent bg-transparent bg-none px-0 shadow-none",
        className,
      )}
      {...props}
      style={withMotionStyle(motionStyle, props.style)}
    >
      {showDot && <span data-slot="badge-dot" aria-hidden="true" />}
      {children}
    </Comp>
  );
}
export { Badge, badgeVariants };
