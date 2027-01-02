"use client";
import "./separator.css";
import * as React from "react";
import { Separator as SeparatorPrimitive } from "@ui-sdk/react/separator";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { skinAttr, useContentSkin, type ContentSkin } from "@/lib/content-skin";
const separatorVariants = cva("shrink-0", {
  variants: {
    variant: {
      default: "bg-border",
      strong: "bg-(--surface-border-strong)",
      etched:
        "bg-well data-[orientation=horizontal]:shadow-[0_var(--border-size)_0_color-mix(in_oklab,var(--foreground)_calc(7%*var(--border-strength)),transparent)] data-[orientation=vertical]:shadow-[var(--border-size)_0_0_color-mix(in_oklab,var(--foreground)_calc(7%*var(--border-strength)),transparent)]",
    },
  },
  defaultVariants: {
    variant: "default",
  },
});
type SeparatorProps = React.ComponentProps<typeof SeparatorPrimitive> &
  VariantProps<typeof separatorVariants> & {
    decorative?: boolean;
    label?: React.ReactNode;
    skin?: ContentSkin;
  };
const lineClass =
  "data-[orientation=horizontal]:h-(--border-size) data-[orientation=horizontal]:w-full data-[orientation=vertical]:h-auto data-[orientation=vertical]:min-h-4 data-[orientation=vertical]:w-(--border-size) data-[orientation=vertical]:self-stretch";
function Separator({
  className,
  orientation = "horizontal",
  decorative = true,
  variant = "default",
  label,
  skin: skinProp,
  ...props
}: SeparatorProps) {
  const skin = useContentSkin(skinProp);
  const labelId = React.useId();
  if (label != null && orientation === "horizontal") {
    return (
      <div
        data-slot="separator"
        data-skin={skinAttr(skin)}
        data-variant={variant}
        data-orientation="horizontal"
        role={decorative ? "none" : "separator"}
        aria-orientation={decorative ? undefined : "horizontal"}
        aria-labelledby={decorative || props["aria-label"] != null ? undefined : labelId}
        className={cn("flex w-full items-center gap-3", className)}
        {...(props as React.ComponentProps<"div">)}
      >
        <span
          aria-hidden="true"
          data-slot="separator-line"
          data-orientation="horizontal"
          className={cn(separatorVariants({ variant }), lineClass, "flex-1")}
        />
        <span
          id={labelId}
          data-slot="separator-label"
          className="shrink-0 text-xs font-medium text-muted-foreground"
        >
          {label}
        </span>
        <span
          aria-hidden="true"
          data-slot="separator-line"
          data-orientation="horizontal"
          className={cn(separatorVariants({ variant }), lineClass, "flex-1")}
        />
      </div>
    );
  }
  return (
    <SeparatorPrimitive
      data-skin={skinAttr(skin)}
      data-variant={variant}
      data-orientation={orientation}
      orientation={orientation}
      decorative={decorative}
      className={cn(separatorVariants({ variant }), lineClass, className)}
      {...props}
    />
  );
}
export { Separator, separatorVariants };
