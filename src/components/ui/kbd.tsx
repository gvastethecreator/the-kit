"use client";
import "./kbd.css";
import type * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { skinAttr, useContentSkin, type ContentSkin } from "@/lib/content-skin";
const kbdVariants = cva(
  [
    "pointer-events-none inline-flex w-fit items-center justify-center gap-1 rounded-sm font-mono font-medium tracking-[0.04em] tabular-nums select-none [&_svg:not([class*='size-'])]:size-3",
    "transition-[translate,scale,color] duration-(--motion-spring-duration) ease-(--motion-spring)",
    "motion-safe:data-pressed:translate-y-(--interaction-press-translate) data-pressed:text-signal data-pressed:duration-(--motion-press-duration) data-pressed:ease-(--motion-ease-out)",
    "motion-reduce:transition-none motion-reduce:data-pressed:translate-none",
  ].join(" "),
  {
    variants: {
      variant: {
        default:
          "border bg-[linear-gradient(var(--control-top),var(--control-bottom))] text-foreground shadow-(--control-shadow) data-pressed:shadow-(--control-shadow-press)",
        outline:
          "bg-transparent text-foreground shadow-[inset_0_0_0_var(--border-size)_color-mix(in_oklab,var(--foreground)_calc(15%*var(--border-strength)),transparent)] data-pressed:shadow-[inset_0_0_0_var(--border-size)_var(--signal-glow)]",
        sunken: "border bg-well text-muted-foreground shadow-(--well-shadow)",
      },
      size: {
        sm: "h-5 min-w-5 px-1 text-2xs",
        default: "h-6 min-w-6 px-2 text-xs",
        lg: "h-7 min-w-7 px-2 text-xs",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);
export type KbdProps = React.ComponentProps<"kbd"> &
  VariantProps<typeof kbdVariants> & {
    pressed?: boolean;
    skin?: ContentSkin;
  };
function Kbd({
  className,
  variant = "default",
  size = "default",
  pressed,
  skin: skinProp,
  ...props
}: KbdProps) {
  const skin = useContentSkin(skinProp);
  return (
    <kbd
      data-slot="kbd"
      data-skin={skinAttr(skin)}
      data-variant={variant}
      data-size={size}
      data-pressed={pressed ? "" : undefined}
      className={cn(kbdVariants({ variant, size }), className)}
      {...props}
    />
  );
}
function KbdGroup({ className, ...props }: React.ComponentProps<"kbd">) {
  return (
    <kbd
      data-slot="kbd-group"
      className={cn("inline-flex items-center gap-1", className)}
      {...props}
    />
  );
}
export { Kbd, KbdGroup, kbdVariants };
