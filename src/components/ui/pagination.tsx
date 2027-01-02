"use client";
import "./pagination.css";
import * as React from "react";
import { AppIcon } from "@/lib/icons";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useAnimationEngine,
  useEngineRuntimes,
  animateFromTo,
  setFrame,
  killEngineTweens,
} from "@/lib/animation";
import { useComposedRefs } from "@/lib/compose-refs";
import { cn } from "@/lib/utils";
import { useInlineDirectionChange } from "@/hooks/use-inline-direction-change";
import { skinAttr, useContentSkin, type ContentSkin } from "@/lib/content-skin";
import type { MotionPreference } from "@/lib/animation/motion";
import { withMotionStyle } from "@/lib/animation/motion-style";
export type PaginationVariant = "pages" | "readout";
export type PaginationSize = "sm" | "md" | "lg";
export type PaginationProps = Omit<React.ComponentProps<"nav">, "children"> & {
  totalPages: number;
  page?: number;
  defaultPage?: number;
  onPageChange?: (page: number) => void;
  siblingCount?: number;
  getPageHref?: (page: number) => string;
  getPageLabel?: (page: number, current: boolean) => string;
  variant?: PaginationVariant;
  size?: PaginationSize;
  disabled?: boolean;
  loading?: boolean;
  error?: React.ReactNode;

  motion?: MotionPreference;
  skin?: ContentSkin;
};
type PaginationToken = number | "ellipsis-start" | "ellipsis-end";
const SIZES: Record<
  PaginationSize,
  { cell: string; readout: string; arrow: "icon-sm" | "icon" | "icon-lg" }
> = {
  sm: { cell: "h-7 min-w-7 text-2xs", readout: "h-9 text-2xs", arrow: "icon-sm" },
  md: { cell: "h-8 min-w-8 text-xs", readout: "h-10 text-xs", arrow: "icon" },
  lg: { cell: "h-9 min-w-9 text-sm", readout: "h-11 text-sm", arrow: "icon-lg" },
};
function buildTokens(page: number, totalPages: number, siblingCount: number): PaginationToken[] {
  const pages = new Set<number>([1, totalPages]);
  for (
    let index = Math.max(1, page - siblingCount);
    index <= Math.min(totalPages, page + siblingCount);
    index += 1
  ) {
    pages.add(index);
  }
  const sorted = [...pages].sort((left, right) => left - right);
  const result: PaginationToken[] = [];
  sorted.forEach((value, index) => {
    result.push(value);
    const next = sorted[index + 1];
    if (next === value + 2) result.push(value + 1);
    else if (next !== undefined && next - value > 1) {
      result.push(value < page ? "ellipsis-start" : "ellipsis-end");
    }
  });
  return result;
}
function PageControl({
  href,
  disabled,
  className,
  ...props
}: React.ComponentProps<"button"> & { href?: string }) {
  if (href !== undefined) {
    return (
      <a
        {...(props as React.ComponentProps<"a">)}
        href={disabled ? undefined : href}
        role={disabled ? "link" : undefined}
        aria-disabled={disabled || undefined}
        tabIndex={disabled ? -1 : undefined}
        className={cn(className, disabled && "pointer-events-none opacity-(--disabled-opacity)")}
      />
    );
  }
  return <button {...props} type="button" disabled={disabled} className={className} />;
}
function Pagination({
  totalPages,
  page,
  defaultPage = 1,
  onPageChange,
  siblingCount = 1,
  getPageHref,
  getPageLabel = (next, current) => (current ? `Page ${next}, current page` : `Go to page ${next}`),
  variant = "pages",
  size = "md",
  disabled = false,
  loading = false,
  error,

  motion,
  skin: skinProp,
  className,
  ref,
  ...props
}: PaginationProps) {
  if (!Number.isInteger(totalPages) || totalPages < 1) {
    throw new RangeError("totalPages must be a positive integer.");
  }
  const skin = useContentSkin(skinProp);
  if (!Number.isInteger(siblingCount) || siblingCount < 0) {
    throw new RangeError("siblingCount must be a non-negative integer.");
  }
  const [internalPage, setInternalPage] = React.useState(defaultPage);
  const currentPage = Math.min(Math.max(page ?? internalPage, 1), totalPages);
  const {
    effectiveAnimationEngine: engine,
    reduceMotion,
    motion: timing,
    motionStyle,
  } = useAnimationEngine(undefined, { motion });
  const runtimes = useEngineRuntimes(engine, timing);
  const still = reduceMotion;
  const [compact, setCompact] = React.useState(false);
  const fullWidthRef = React.useRef(0);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const navRef = React.useRef<HTMLElement>(null);
  const composedRef = useComposedRefs<HTMLElement>(navRef, ref);
  const listRef = React.useRef<HTMLDivElement>(null);
  const plateRef = React.useRef<HTMLSpanElement>(null);
  const readoutRef = React.useRef<HTMLSpanElement>(null);
  const placedRef = React.useRef<HTMLSpanElement | null>(null);
  const previousPageRef = React.useRef(currentPage);
  const tokens = React.useMemo(
    () => buildTokens(currentPage, totalPages, compact ? 0 : siblingCount),
    [compact, currentPage, siblingCount, totalPages],
  );
  const inert = disabled || loading;
  const scale = SIZES[size];
  const setPage = (next: number) => {
    if (inert) return;
    const normalized = Math.min(Math.max(next, 1), totalPages);
    if (page === undefined) setInternalPage(normalized);
    onPageChange?.(normalized);
  };
  useInlineDirectionChange(listRef, variant !== "readout" && !loading, () => {
    const plate = plateRef.current;
    const active = listRef.current?.querySelector<HTMLElement>("[aria-current=page]");
    if (plate && active) setFrame(engine, runtimes, plate, { x: active.offsetLeft });
  });
  React.useLayoutEffect(() => {
    const plate = plateRef.current;
    const active = listRef.current?.querySelector<HTMLElement>("[aria-current=page]");
    if (!plate || !active) return;
    const x = active.offsetLeft;
    plate.style.width = `${active.offsetWidth}px`;
    if (placedRef.current !== plate || still) {
      setFrame(engine, runtimes, plate, { x });
    } else {
      const list = plate.parentElement;
      const from =
        plate.getBoundingClientRect().left -
        (list?.getBoundingClientRect().left ?? 0) -
        (list?.clientLeft ?? 0);
      if (Math.abs(from - x) < 0.5) setFrame(engine, runtimes, plate, { x });
      else animateFromTo(engine, runtimes, plate, { x: from }, { x }, { ease: "spring" });
    }
    placedRef.current = plate;
  }, [currentPage, engine, runtimes, still, tokens, loading, variant]);
  React.useLayoutEffect(() => {
    const readout = readoutRef.current;
    const previous = previousPageRef.current;
    previousPageRef.current = currentPage;
    if (!readout) return;
    if (previous === currentPage || still) {
      setFrame(engine, runtimes, readout, { y: 0, opacity: 1 });
      return;
    }
    const direction = currentPage > previous ? 1 : -1;
    animateFromTo(
      engine,
      runtimes,
      readout,
      { y: 8 * direction, opacity: 0 },
      { y: 0, opacity: 1 },
      { ease: "spring" },
    );
  }, [currentPage, engine, runtimes, still]);
  React.useLayoutEffect(
    () => () => {
      killEngineTweens(runtimes, plateRef.current, readoutRef.current);
    },
    [runtimes],
  );
  React.useLayoutEffect(() => {
    const root = rootRef.current;
    const nav = navRef.current;
    if (!root || !nav || typeof ResizeObserver === "undefined") return;
    const update = () => {
      if (!compact && nav.offsetWidth > root.clientWidth) {
        fullWidthRef.current = nav.offsetWidth;
        setCompact(true);
      } else if (compact && root.clientWidth >= fullWidthRef.current) {
        setCompact(false);
      }
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(root);
    return () => observer.disconnect();
  }, [compact, tokens]);
  const arrowClassName = cn(
    buttonVariants({ variant: "secondary", size: scale.arrow }),
    "text-muted-foreground hover:text-foreground focus-visible:outline-solid active:press-veil",
  );
  const cellClassName = cn(
    "relative inline-flex items-center justify-center rounded-[calc(var(--radius-control)-(--spacing(1)))] px-2 font-mono text-muted-foreground tabular-nums select-none",
    "transition-[color,translate,scale] duration-(--motion-spring-duration) ease-(--motion-spring)",
    "hover:text-foreground active:duration-(--motion-press-duration) active:ease-(--motion-ease-out) motion-safe:active:translate-y-(--interaction-press-translate) motion-safe:active:scale-(--interaction-press-scale)",
    "focus-visible:outline-(length:--focus-ring-width) focus-visible:outline-offset-(--focus-ring-offset) focus-visible:outline-focus-ring focus-visible:outline-solid",
    "disabled:pointer-events-none disabled:opacity-(--disabled-opacity)",
    "aria-[current=page]:font-medium aria-[current=page]:text-foreground",
    "motion-reduce:translate-none motion-reduce:scale-none motion-reduce:transition-none",
    scale.cell,
  );
  const wellClassName =
    "relative isolate flex items-center rounded-control bg-well p-1 shadow-(--well-shadow)";
  const href = (target: number) => getPageHref?.(target);
  return (
    <div
      ref={rootRef}
      data-slot="pagination-root"
      data-state={loading ? "loading" : error ? "error" : disabled ? "disabled" : "ready"}
      className="max-w-full min-w-0"
    >
      <nav
        aria-label="Pagination"
        {...props}
        ref={composedRef}
        aria-busy={loading || undefined}
        aria-disabled={inert || undefined}
        data-slot="pagination"
        data-skin={skinAttr(skin)}
        data-variant={variant}
        data-size={size}
        data-compact={compact || undefined}
        data-animation-engine={engine}
        className={cn("inline-flex items-center gap-2", className)}
        style={withMotionStyle(motionStyle, undefined)}
      >
        <PageControl
          href={href(currentPage - 1)}
          data-slot="pagination-previous"
          aria-label="Go to previous page"
          className={arrowClassName}
          disabled={inert || currentPage === 1}
          onClick={() => setPage(currentPage - 1)}
        >
          <AppIcon name="chevron-left" />
        </PageControl>
        {variant === "readout" ? (
          <span
            data-slot="pagination-readout"
            aria-live="polite"
            aria-atomic="true"
            className={cn(wellClassName, "gap-2 px-3 font-mono tabular-nums", scale.readout)}
          >
            <span className="font-sans font-medium text-muted-foreground">Page</span>
            <span className="overflow-hidden">
              <span
                ref={readoutRef}
                data-slot="pagination-readout-value"
                className="inline-block font-medium text-foreground"
              >
                {loading ? "··" : currentPage}
              </span>
            </span>
            <span className="text-muted-foreground">/ {totalPages}</span>
          </span>
        ) : (
          <div
            ref={listRef}
            data-slot="pagination-list"
            className={cn(wellClassName, "gap-(--puck-inset)")}
          >
            <span
              ref={plateRef}
              aria-hidden="true"
              data-slot="pagination-indicator"
              hidden={loading}
              className="pointer-events-none absolute top-1 bottom-1 left-0 z-(--layer-below) rounded-[calc(var(--radius-control)-(--spacing(1)))] bg-[linear-gradient(var(--control-top),var(--control-bottom))] shadow-(--control-shadow)"
            />
            {loading ? (
              <>
                {}
                {tokens.map((token) => (
                  <span
                    key={token}
                    className={cn(scale.cell, "inline-flex items-center justify-center")}
                  >
                    <Skeleton motion={motion} className="h-2 w-3 rounded-full" />
                  </span>
                ))}
                <span className="sr-only">Loading pages</span>
              </>
            ) : (
              tokens.map((token) =>
                typeof token === "string" ? (
                  <span
                    key={token}
                    data-slot="pagination-ellipsis"
                    aria-hidden="true"
                    className={cn(
                      "inline-flex items-center justify-center font-mono text-muted-foreground",
                      scale.cell,
                    )}
                  >
                    ···
                  </span>
                ) : (
                  <PageControl
                    key={token}
                    href={href(token)}
                    data-slot="pagination-page"
                    aria-current={token === currentPage ? "page" : undefined}
                    aria-label={getPageLabel(token, token === currentPage)}
                    className={cellClassName}
                    disabled={disabled}
                    onClick={() => setPage(token)}
                  >
                    {token}
                  </PageControl>
                ),
              )
            )}
          </div>
        )}
        <PageControl
          href={href(currentPage + 1)}
          data-slot="pagination-next"
          aria-label="Go to next page"
          className={arrowClassName}
          disabled={inert || currentPage === totalPages}
          onClick={() => setPage(currentPage + 1)}
        >
          <AppIcon name="chevron-right" />
        </PageControl>
      </nav>
      {error ? (
        <p
          data-slot="pagination-error"
          role="alert"
          className="mt-2 flex items-center gap-2 text-xs text-destructive-text"
        >
          <AppIcon name="alert-circle" className="size-4 shrink-0" aria-hidden="true" />
          {error}
        </p>
      ) : null}
    </div>
  );
}
export { Pagination };
