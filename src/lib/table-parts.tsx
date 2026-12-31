import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import type { AnimationEngine } from "@/lib/animation/engine";
import { useEngineTransitions } from "@/lib/animation/engine-transitions";
import type { MotionPreference } from "@/lib/animation/motion";
import { useMotion } from "@/lib/animation/runtime";
import type { SurfaceSkin } from "@/lib/content-skin";
import { cn } from "@/lib/utils";

export const tableContainerVariants = cva(
  "relative flex w-full min-w-0 flex-col overflow-hidden text-card-foreground",
  {
    variants: {
      variant: {
        default:
          "rounded-surface border border-(--surface-border-strong) surface-card [--table-surface:var(--card)]",
        outlined:
          "rounded-surface bg-transparent shadow-[inset_0_0_0_var(--border-size)_color-mix(in_oklab,var(--foreground)_calc(14%*var(--border-strength)),transparent)] [--table-surface:var(--background)]",
        ghost: "rounded-surface bg-transparent [--table-surface:var(--background)]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);
const STACKED_TABLE =
  "table-stacked:block table-stacked:*:block table-stacked:[&_td]:py-0 table-stacked:[&_th]:h-auto";
export const tableVariants = cva(
  `w-full caption-top border-separate border-spacing-0 text-ui ${STACKED_TABLE}`,
  {
    variants: {
      density: {
        dense: "[&_td]:h-6 [&_td]:px-2 [&_td]:py-0 [&_th]:h-7",
        compact: "[&_td]:h-8 [&_td]:py-1 [&_th]:h-8",
        default: "[&_td]:pt-2 [&_td]:pb-[calc(--spacing(2)-var(--border-size))] [&_th]:h-9",
        comfortable: "[&_td]:pt-4 [&_td]:pb-[calc(--spacing(4)-var(--border-size))] [&_th]:h-10",
      },
    },
    defaultVariants: {
      density: "default",
    },
  },
);
const edgeFadeMask =
  "[mask-image:linear-gradient(to_right,transparent,black_var(--table-fade-start,0px),black_calc(100%-var(--table-fade-end,0px)),transparent)]";
function useEdgeFade(ref: React.RefObject<HTMLDivElement | null>, stickyStart = false) {
  React.useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const update = () => {
      const hidden = el.scrollWidth - el.clientWidth;
      el.style.setProperty(
        "--table-fade-start",
        stickyStart ? "0px" : `${Math.min(Math.max(el.scrollLeft, 0), 32)}px`,
      );
      el.style.setProperty(
        "--table-fade-end",
        `${Math.min(Math.max(hidden - el.scrollLeft, 0), 32)}px`,
      );
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);
    return () => {
      el.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, [ref, stickyStart]);
}
export type TableLayout = "auto" | "table" | "stacked";
export const TABLE_STACK_BELOW = 480;
export type TableBaseProps = Omit<React.ComponentProps<"table">, "children"> &
  VariantProps<typeof tableContainerVariants> &
  VariantProps<typeof tableVariants> & {
    containerClassName?: string;
    stickyHeader?: boolean;
    layout?: TableLayout;
    /** `flat` is the look of the-kit. */
    skin?: SurfaceSkin;
    /** What moves its light and its arrows: `gsap` for one. The nearest `AnimationProvider` by default. */
    animationEngine?: AnimationEngine;
    motion?: MotionPreference;
  };
export const TableStackedContext = React.createContext(false);
function useStackedRole(role: React.AriaRole) {
  return React.useContext(TableStackedContext) ? role : undefined;
}
const subscribeNever = () => () => {};
const narrowViewport = (): boolean | null =>
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia(`(max-width: ${TABLE_STACK_BELOW - 0.02}px)`).matches;
const unknownOnServer = () => null;
function useStackedLayout(
  layout: TableLayout,
  ref: React.RefObject<HTMLDivElement | null>,
): boolean | null {
  const firstGuess = React.useSyncExternalStore(subscribeNever, narrowViewport, unknownOnServer);
  const [measured, setMeasured] = React.useState<boolean | null>(null);
  const narrow = measured ?? firstGuess;
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (layout !== "auto" || !el || typeof ResizeObserver === "undefined") return;
    const update = () => setMeasured(el.clientWidth < TABLE_STACK_BELOW);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [layout, ref]);
  if (layout !== "auto") return layout === "stacked";
  return narrow;
}
export function TableFrame({
  variant = "default",
  skin = "flat",
  animationEngine,
  motion,
  layout,
  containerClassName,
  stickyStart = false,
  before,
  after,
  children,
}: {
  variant: TableBaseProps["variant"];
  skin?: SurfaceSkin;
  animationEngine?: AnimationEngine;
  motion?: MotionPreference;
  layout: TableLayout;
  containerClassName?: string;
  stickyStart?: boolean;
  before?: React.ReactNode;
  after?: React.ReactNode;
  children: React.ReactNode;
}) {
  const frameRef = React.useRef<HTMLDivElement>(null);
  const scrollRef = React.useRef<HTMLDivElement>(null);
  useEdgeFade(scrollRef, stickyStart);
  const stacked = useStackedLayout(layout, frameRef);
  const { motionStyle } = useMotion(motion);
  // Only what is its own: a cell can hold anything of the app.
  const { root } = useEngineTransitions(
    animationEngine,
    frameRef,
    "[data-slot=table-row-light], [data-slot=table-sort-arrow], [data-slot=table-sort]",
  );
  return (
    <div
      {...root}
      data-machined={skin === "instrument" || skin === "console" ? "" : undefined}
      style={motion === undefined ? undefined : motionStyle}
      data-slot="table-container"
      data-skin={skin}
      data-variant={variant}
      data-table-layout={stacked === null ? "auto" : stacked ? "stacked" : "table"}
      className={cn(tableContainerVariants({ variant }), containerClassName)}
    >
      {before}
      <div
        ref={scrollRef}
        data-slot="table-scroll"
        className={cn("min-h-0 flex-1 [scrollbar-width:thin] overflow-auto", edgeFadeMask)}
      >
        <TableStackedContext value={stacked === true}>{children}</TableStackedContext>
      </div>
      {after}
    </div>
  );
}
export function TableElement(props: React.ComponentProps<"table">) {
  return <table role={useStackedRole("table")} {...props} />;
}
export function TableHeader({ className, ...props }: React.ComponentProps<"thead">) {
  return (
    <thead
      role={useStackedRole("rowgroup")}
      data-slot="table-header"
      className={cn(
        "[[data-sticky-header]_&_th]:sticky [[data-sticky-header]_&_th]:top-0 [[data-sticky-header]_&_th]:z-(--layer-sticky) [[data-sticky-header]_&_th]:bg-(--table-surface)",
        "[&_tr>td]:border-b [&_tr>td]:border-(--surface-border-strong) table-stacked:[&_tr>td]:border-b-0 [&_tr>th]:border-b [&_tr>th]:border-(--surface-border-strong) table-stacked:[&_tr>th]:border-b-0",
        "table-stacked:[[data-sticky-header]_&_th]:static",
        className,
      )}
      {...props}
    />
  );
}
export function TableBody({ className, ...props }: React.ComponentProps<"tbody">) {
  return (
    <tbody
      role={useStackedRole("rowgroup")}
      data-slot="table-body"
      className={cn(
        "[&_tr:last-child]:border-0 [&_tr:last-child>td]:border-b-transparent",
        className,
      )}
      {...props}
    />
  );
}
export function TableFooter({ className, ...props }: React.ComponentProps<"tfoot">) {
  return (
    <tfoot
      role={useStackedRole("rowgroup")}
      data-slot="table-footer"
      className={cn(
        "border-t border-(--surface-border-strong) bg-foreground/[calc(3%*var(--border-strength))] font-medium [&>tr]:last:border-b-0 [&>tr:first-child>td]:border-t [&>tr:first-child>td]:border-(--surface-border-strong) [&>tr:first-child>th]:border-t [&>tr:first-child>th]:border-(--surface-border-strong) [&>tr:last-child>td]:border-b-transparent [&>tr:last-child>th]:border-b-transparent table-stacked:[&>tr>td]:border-t-0 table-stacked:[&>tr>th]:border-t-0",
        className,
      )}
      {...props}
    />
  );
}
export function TableRow({ className, ...props }: React.ComponentProps<"tr">) {
  return (
    <tr
      role={useStackedRole("row")}
      data-slot="table-row"
      className={cn(
        "border-b border-border transition-[background-color] duration-(--motion-duration-fast) ease-(--motion-ease-out) hover:bg-foreground/[calc(4%*var(--border-strength))] aria-selected:bg-accent-tint aria-selected:hover:bg-accent-tint data-selected:bg-accent-tint data-selected:hover:bg-accent-tint data-[state=selected]:bg-accent-tint data-[state=selected]:hover:bg-accent-tint motion-reduce:transition-none [&>td]:border-b [&>td]:border-border table-stacked:[&>td]:border-b-0 [thead_&]:border-(--surface-border-strong) [thead_&]:hover:bg-transparent",
        "table-stacked:relative table-stacked:grid table-stacked:grid-cols-[auto_minmax(0,1fr)] table-stacked:gap-x-3 table-stacked:gap-y-1 table-stacked:px-3 table-stacked:py-2",
        "table-stacked:[thead_&]:flex table-stacked:[thead_&]:items-center table-stacked:[thead_&]:gap-x-2 table-stacked:[thead_&]:py-2 table-stacked:[thead_&:not(:has([role=checkbox]))]:sr-only",
        className,
      )}
      {...props}
    />
  );
}
export function TableHead({
  className,
  numeric = false,
  style,
  ...props
}: React.ComponentProps<"th"> & { numeric?: boolean }) {
  const stacked = React.useContext(TableStackedContext);
  return (
    <th
      role={stacked ? "columnheader" : undefined}
      data-slot="table-head"
      data-numeric={numeric || undefined}
      className={cn(
        "px-3 text-start align-middle text-xs font-medium whitespace-nowrap text-muted-foreground tabular-nums [&:has([role=checkbox])]:w-10 [&:has([role=checkbox])]:pr-0",
        numeric && "text-end",
        "table-stacked:p-0 table-stacked:font-sans table-stacked:text-xs table-stacked:font-medium table-stacked:tracking-normal table-stacked:normal-case table-stacked:[&:has(button):not(:has([role=checkbox]))]:hidden table-stacked:[&:not(:has(button,[role=checkbox]))]:sr-only",
        className,
      )}
      {...props}
      style={stacked && style?.width != null ? { ...style, width: undefined } : style}
    />
  );
}
const STACKED_CELL = [
  "table-stacked:col-span-2 table-stacked:grid table-stacked:grid-cols-[auto_minmax(0,1fr)] table-stacked:items-baseline table-stacked:gap-x-3 table-stacked:px-0 table-stacked:text-end table-stacked:whitespace-normal table-stacked:*:col-start-2",
  "table-stacked:before:text-start table-stacked:before:font-sans table-stacked:before:text-xs table-stacked:before:font-medium table-stacked:before:text-muted-foreground table-stacked:before:content-[attr(data-label)_/_'']",
  "table-stacked:has-[[role=checkbox]]:static table-stacked:has-[[role=checkbox]]:col-span-1 table-stacked:has-[[role=checkbox]]:row-start-1 table-stacked:has-[[role=checkbox]]:flex table-stacked:has-[[role=checkbox]]:before:hidden table-stacked:has-[[role=checkbox]]:*:col-auto",
  "table-stacked:[td:has([role=checkbox])+&]:col-span-1 table-stacked:[td:has([role=checkbox])+&]:row-start-1",
  "table-stacked:[&[colspan]]:block table-stacked:[&[colspan]]:before:hidden",
].join(" ");
export function TableCell({
  className,
  numeric = false,
  label,
  ...props
}: React.ComponentProps<"td"> & {
  numeric?: boolean;
  label?: string;
}) {
  return (
    <td
      role={useStackedRole("cell")}
      data-slot="table-cell"
      data-numeric={numeric || undefined}
      data-label={label}
      className={cn(
        "px-3 align-middle whitespace-nowrap tabular-nums [&:has([role=checkbox])]:pr-0",
        numeric && "text-end font-mono text-xs tabular-nums",
        STACKED_CELL,
        className,
      )}
      {...props}
    />
  );
}
export function TableCaption({ className, ...props }: React.ComponentProps<"caption">) {
  return (
    <caption
      data-slot="table-caption"
      className={cn(
        "type-trim p-3 text-start text-xs font-medium text-muted-foreground",
        className,
      )}
      {...props}
    />
  );
}
