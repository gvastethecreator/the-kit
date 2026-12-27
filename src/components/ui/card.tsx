"use client";
import "./card.css";
import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { useMotion } from "@/lib/animation/runtime";
import type { MotionPreference } from "@/lib/animation/motion";
const cardVariants = cva("tk-card", {
  variants: {
    variant: { default: "", outlined: "tk-outline", elevated: "tk-raised", ghost: "tk-ghost" },
    density: { default: "", compact: "tk-compact", comfortable: "tk-comfortable" },
  },
});
export type CardHeaderSurface = "none" | "theme";
export type CardHeaderSurfaceInset = React.CSSProperties["marginTop"];
export type CardProps = React.ComponentProps<"div"> &
  VariantProps<typeof cardVariants> & {
    motion?: MotionPreference;
    headerSurfaceInset?: CardHeaderSurfaceInset;
  };
export type CardHeaderProps = React.ComponentProps<"div"> & {
  surface?: CardHeaderSurface;
  surfaceClassName?: string;
  surfaceStyle?: React.CSSProperties;
};
function Card({
  className,
  style,
  variant = "default",
  density = "default",
  headerSurfaceInset,
  motion,
  ...props
}: CardProps) {
  const { motionStyle } = useMotion(motion);
  const inset =
    typeof headerSurfaceInset === "number" ? headerSurfaceInset + "px" : headerSurfaceInset;
  return (
    <div
      data-slot="card"
      data-variant={variant}
      data-density={density}
      className={cn(cardVariants({ variant, density }), className)}
      style={
        { ...motionStyle, "--card-header-surface-inset": inset, ...style } as React.CSSProperties
      }
      {...props}
    />
  );
}
function CardHeader({
  className,
  style,
  surface = "theme",
  surfaceClassName,
  surfaceStyle,
  ...props
}: CardHeaderProps) {
  const hasThemeSurface = surface === "theme";
  const resolvedSurfaceBackground = surfaceStyle?.background ?? style?.background;
  const resolvedSurfaceColor = surfaceStyle?.backgroundColor ?? style?.backgroundColor;
  const resolvedSurfaceImage = surfaceStyle?.backgroundImage ?? style?.backgroundImage;
  return (
    <div
      data-slot="card-header"
      data-surface={hasThemeSurface ? surface : undefined}
      className={cn(
        "@container/card-header grid auto-rows-min grid-rows-[auto_auto] items-start gap-(--field-gap) px-(--card-inset) has-data-[slot=card-action]:grid-cols-[1fr_auto] [.border-b]:pb-(--card-inset)",
        hasThemeSurface &&
          "relative isolate rounded-t-[calc(var(--radius-surface)-var(--border-size))] border-b border-[color:var(--card-header-rule,color-mix(in_oklab,var(--border)_50%,transparent))] pb-(--card-inset)",
        surfaceClassName,
        className,
      )}
      style={
        hasThemeSurface
          ? ({
              "--card-header-surface-color":
                resolvedSurfaceColor ?? "var(--card-header-background)",
              "--card-header-surface-image": resolvedSurfaceImage ?? "var(--card-header-gradient)",
              "--card-header-surface":
                resolvedSurfaceBackground ??
                "var(--card-header-surface-image), var(--card-header-surface-color)",
              background: "var(--card-header-band, var(--card-header-surface))",
              ...surfaceStyle,
              ...style,
            } as React.CSSProperties)
          : style
      }
      {...props}
    />
  );
}
function CardTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-title"
      className={cn("type-trim max-w-[34.6875em] type-heading text-lg text-balance", className)}
      {...props}
    />
  );
}
function CardDescription({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-description"
      className={cn(
        "type-trim mt-1 max-w-[34.6875em] text-sm text-pretty text-muted-foreground",
        className,
      )}
      {...props}
    />
  );
}
function CardAction({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-action"
      className={cn("col-start-2 row-span-2 row-start-1 self-start justify-self-end", className)}
      {...props}
    />
  );
}
function CardContent({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="card-content" className={cn("px-(--card-inset)", className)} {...props} />;
}
function CardFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-footer"
      className={cn("flex items-center px-(--card-inset) [.border-t]:pt-(--card-inset)", className)}
      {...props}
    />
  );
}
export {
  Card,
  CardHeader,
  CardFooter,
  CardTitle,
  CardAction,
  CardDescription,
  CardContent,
  cardVariants,
};
