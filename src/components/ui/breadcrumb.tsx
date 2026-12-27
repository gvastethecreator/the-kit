"use client";
import "./breadcrumb.css";
import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "@/components/ui/slot";
import { AppIcon } from "@/lib/icons";
import { cn } from "@/lib/utils";
import { skinAttr, useContentSkin, type ContentSkin } from "@/lib/content-skin";
const breadcrumbVariants = cva("min-w-0", {
  variants: {
    variant: {
      default: "",
      well: "rounded-control bg-well px-1 py-1 shadow-(--well-shadow)",
    },
  },
  defaultVariants: {
    variant: "default",
  },
});
function Breadcrumb({
  className,
  variant = "default",
  skin: skinProp,
  ...props
}: React.ComponentProps<"nav"> &
  VariantProps<typeof breadcrumbVariants> & {
    skin?: ContentSkin;
  }) {
  const skin = useContentSkin(skinProp);
  return (
    <nav
      aria-label="Breadcrumb"
      data-slot="breadcrumb"
      data-skin={skinAttr(skin)}
      data-variant={variant}
      className={cn(breadcrumbVariants({ variant }), className)}
      {...props}
    />
  );
}
function BreadcrumbList({ className, ...props }: React.ComponentProps<"ol">) {
  return (
    <ol
      data-slot="breadcrumb-list"
      className={cn(
        "flex min-w-0 flex-wrap items-center gap-1 text-xs text-muted-foreground",
        className,
      )}
      {...props}
    />
  );
}
function BreadcrumbItem({ className, ...props }: React.ComponentProps<"li">) {
  return (
    <li
      data-slot="breadcrumb-item"
      className={cn("inline-flex min-w-0 items-center", className)}
      {...props}
    />
  );
}
function BreadcrumbLink({
  asChild,
  className,
  ...props
}: React.ComponentProps<"a"> & {
  asChild?: boolean;
}) {
  const Comp = asChild ? Slot : "a";
  return (
    <Comp
      data-slot="breadcrumb-link"
      className={cn(
        "inline-flex h-5 max-w-full items-center truncate rounded-control-sm px-1 text-muted-foreground select-none",
        "transition-[color,background-color] duration-(--motion-duration-fast) ease-(--motion-ease-out)",
        "hover:bg-foreground/[calc(7%*var(--border-strength))] hover:text-foreground active:press-veil",
        "active:bg-foreground/[calc(12%*var(--border-strength))] active:duration-(--motion-press-duration)",
        "focus-visible:outline-(length:--focus-ring-width) focus-visible:outline-offset-(--focus-ring-offset) focus-visible:outline-focus-ring focus-visible:outline-solid",
        "aria-disabled:pointer-events-none aria-disabled:opacity-(--disabled-opacity)",
        "motion-reduce:transition-none",
        className,
      )}
      {...props}
    />
  );
}
function BreadcrumbPage({
  className,
  children,
  indicator = false,
  ...props
}: React.ComponentProps<"span"> & {
  indicator?: boolean;
}) {
  return (
    <span
      data-slot="breadcrumb-page"
      aria-current="page"
      className={cn(
        "inline-flex h-5 min-w-0 items-center gap-2 px-1 font-medium text-foreground",
        className,
      )}
      {...props}
    >
      {indicator ? (
        <span
          aria-hidden="true"
          data-slot="breadcrumb-current-mark"
          className="size-1 shrink-0 rounded-full bg-signal shadow-[0_0_8px_var(--signal-glow)]"
        />
      ) : null}
      <span className="truncate">{children}</span>
    </span>
  );
}
function BreadcrumbSeparator({ children, className, ...props }: React.ComponentProps<"li">) {
  return (
    <li
      data-slot="breadcrumb-separator"
      role="presentation"
      aria-hidden="true"
      className={cn(
        "flex shrink-0 items-center text-(--surface-border-strong) [&>svg]:size-3",
        className,
      )}
      {...props}
    >
      {children ?? "/"}
    </li>
  );
}
function BreadcrumbEllipsis({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="breadcrumb-ellipsis"
      role="presentation"
      aria-hidden="true"
      className={cn("flex h-5 items-center justify-center px-1", className)}
      {...props}
    >
      <AppIcon name="more-horizontal" className="size-4" />
      <span className="sr-only">More</span>
    </span>
  );
}
export {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
  BreadcrumbEllipsis,
  breadcrumbVariants,
};
