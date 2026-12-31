"use client";
import "./accordion.css";
import * as React from "react";
import {
  Accordion as AccordionPrimitiveRoot,
  AccordionItem as AccordionPrimitiveItem,
  AccordionHeader as AccordionPrimitiveHeader,
  AccordionTrigger as AccordionPrimitiveTrigger,
  AccordionPanel as AccordionPrimitivePanel,
} from "@ui-sdk/react/accordion";
import { cva, type VariantProps } from "class-variance-authority";
import { AppIcon } from "@/lib/icons";
import { SkeletonBoundary } from "@/components/ui/skeleton";
import {
  useAnimationEngine,
  useEngineRuntimes,
  type AnimationEngine,
  animateFromTo,
  setFrame,
  killEngineTweens,
} from "@/lib/animation";
import { useComposedRefs } from "@/lib/compose-refs";
import { cn } from "@/lib/utils";
import { skinAttr, useContentSkin, type ContentSkin } from "@/lib/content-skin";
import type { MotionPreference } from "@/lib/animation/motion";
import { withMotionStyle } from "@/lib/animation/motion-style";
import { useMotion } from "@/lib/animation/runtime";
const accordionVariants = cva("flex w-full flex-col", {
  variants: {
    variant: {
      default: "",
      card: "overflow-hidden rounded-surface border border-(--surface-border-strong) surface-card",
      separated: "gap-2",
    },
  },
  defaultVariants: { variant: "default" },
});
const accordionItemVariants = cva("", {
  variants: {
    variant: {
      default: "border-b border-border last:border-b-0",
      card: "border-b border-border last:border-b-0",
      separated:
        "overflow-hidden rounded-surface border border-(--surface-border-strong) surface-card",
    },
  },
  defaultVariants: { variant: "default" },
});
const accordionTriggerVariants = cva(
  [
    "group/trigger flex w-full items-center gap-3 text-start font-medium text-foreground select-none",
    "transition-[background-color] duration-(--motion-duration-fast) ease-(--motion-ease-out) hover:bg-foreground/[calc(4%*var(--border-strength))] active:press-veil",
    "focus-visible:outline-(length:--focus-ring-width) focus-visible:outline-solid focus-visible:-outline-offset-(--focus-ring-width) focus-visible:outline-focus-ring",
    "data-disabled:pointer-events-none data-disabled:opacity-(--disabled-opacity) motion-reduce:transition-none",
  ].join(" "),
  {
    variants: {
      variant: {
        default: "rounded-control-sm px-2",
        card: "px-4 in-[[data-slot=accordion-item]:first-child]:rounded-t-surface in-[[data-slot=accordion-item]:last-child]:not-data-open:rounded-b-surface",
        separated: "rounded-surface px-4 data-open:rounded-b-none",
      },
      size: {
        sm: "min-h-10 py-2 text-ui",
        md: "min-h-12 py-3 text-sm",
        lg: "min-h-14 py-4 text-base",
      },
    },
    defaultVariants: { variant: "default", size: "md" },
  },
);
const accordionBodyVariants = cva("text-sm text-pretty text-muted-foreground", {
  variants: {
    variant: {
      default: "px-2 pb-4",
      card: "px-4 pb-4",
      separated: "px-4 pb-4",
    },
  },
  defaultVariants: { variant: "default" },
});
type AccordionOrientation = "horizontal" | "vertical";
type AccordionVariant = NonNullable<VariantProps<typeof accordionVariants>["variant"]>;
type AccordionSize = NonNullable<VariantProps<typeof accordionTriggerVariants>["size"]>;
type AccordionContextValue = {
  variant: AccordionVariant;
  size: AccordionSize;
  horizontal: boolean;
  disclosure: boolean;
  focus: boolean;

  motion?: MotionPreference;
  readyRef: React.RefObject<boolean>;
};
const AccordionContext = React.createContext<AccordionContextValue | null>(null);
const AccordionOpenContext = React.createContext(false);
const DISCLOSURE_VALUE = "disclosure";
function useAccordionContext() {
  const context = React.useContext(AccordionContext);
  if (!context) throw new Error("Accordion parts must be used inside <Accordion>.");
  return context;
}
function useOwnedMotion<T extends HTMLElement>(context: AccordionContextValue) {
  const {
    effectiveAnimationEngine,
    reduceMotion,
    motion: timing,
  } = useAnimationEngine(undefined, { motion: context.motion });
  const runtimes = useEngineRuntimes(effectiveAnimationEngine, timing);
  const ref = React.useRef<T>(null);
  const engineRef = React.useRef(effectiveAnimationEngine);
  React.useLayoutEffect(
    () => () => {
      killEngineTweens(runtimes, ref.current);
    },
    [runtimes],
  );
  const switched = engineRef.current !== effectiveAnimationEngine;
  React.useLayoutEffect(() => {
    engineRef.current = effectiveAnimationEngine;
  });
  return {
    ref,
    engine: effectiveAnimationEngine,
    runtimes,
    still: reduceMotion || switched,
  };
}
function readFrame(element: HTMLElement) {
  const style = getComputedStyle(element);
  const opacity = Number.parseFloat(style.opacity);
  if (typeof DOMMatrixReadOnly === "undefined" || style.transform === "none") {
    return { opacity: Number.isNaN(opacity) ? 1 : opacity, x: 0, y: 0, rotateZ: 0 };
  }
  const matrix = new DOMMatrixReadOnly(style.transform);
  const angle = (Math.atan2(matrix.b, matrix.a) * 180) / Math.PI;
  return { opacity, x: matrix.m41, y: matrix.m42, rotateZ: angle < -90 ? angle + 360 : angle };
}
export type AccordionProps = Omit<
  React.ComponentProps<typeof AccordionPrimitiveRoot>,
  "className"
> & {
  className?: string;
  variant?: AccordionVariant;
  size?: AccordionSize;
  orientation?: AccordionOrientation;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  focus?: boolean;

  motion?: MotionPreference;
  skin?: ContentSkin;
};
function Accordion({
  className,
  variant = "default",
  size = "md",
  orientation = "vertical",
  open,
  defaultOpen,
  onOpenChange,
  focus = false,
  value,
  defaultValue,
  onValueChange,

  motion,
  skin: skinProp,
  ref,
  children,
  render,
  ...props
}: AccordionProps) {
  const skin = useContentSkin(skinProp);
  const horizontal = orientation === "horizontal";
  const readyRef = React.useRef(false);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const composedRef = useComposedRefs(ref, rootRef);
  const toggledAtRef = React.useRef(Number.NEGATIVE_INFINITY);
  const disclosure = open !== undefined || defaultOpen !== undefined || onOpenChange !== undefined;
  const { motionStyle } = useMotion(motion);
  const context = React.useMemo<AccordionContextValue>(
    () => ({ variant, size, horizontal, disclosure, focus, motion, readyRef }),
    [motion, disclosure, focus, horizontal, size, variant],
  );
  React.useEffect(() => {
    readyRef.current = true;
  }, []);
  const controlledKey = disclosure ? String(open) : JSON.stringify(value ?? null);
  React.useLayoutEffect(() => {
    if (readyRef.current) toggledAtRef.current = performance.now();
  }, [controlledKey]);
  useSectionGlide(rootRef, toggledAtRef, horizontal, motion);
  const markToggle = () => {
    toggledAtRef.current = performance.now();
  };
  const disclosureProps: Partial<React.ComponentProps<typeof AccordionPrimitiveRoot>> = disclosure
    ? {
        ...(open === undefined
          ? { defaultValue: defaultOpen ? [DISCLOSURE_VALUE] : [] }
          : { value: open ? [DISCLOSURE_VALUE] : [] }),
        onValueChange: (next) => {
          markToggle();
          onOpenChange?.(next.length > 0);
        },
      }
    : {
        value,
        defaultValue,
        onValueChange: (next, details) => {
          markToggle();
          onValueChange?.(next, details);
        },
      };
  return (
    <AccordionContext.Provider value={context}>
      <AccordionPrimitiveRoot
        {...props}
        {...disclosureProps}
        ref={composedRef}
        data-slot="accordion"
        data-skin={skinAttr(skin)}
        data-orientation={orientation}
        data-variant={variant}
        data-size={size}
        data-focus={focus && !disclosure ? "" : undefined}
        className={cn(accordionVariants({ variant }), className)}
        style={withMotionStyle(motionStyle, props.style)}
        render={(rootProps, state) => {
          const content = (
            <AccordionOpenContext.Provider value={state.value.length > 0}>
              {typeof children === "function" ? children(state) : children}
            </AccordionOpenContext.Provider>
          );
          const merged = { ...rootProps, children: content };
          if (typeof render === "function") return render(merged, state);
          if (React.isValidElement(render)) return React.cloneElement(render, merged);
          return <div {...merged} />;
        }}
      />
    </AccordionContext.Provider>
  );
}
function AccordionItem({
  className,
  value,
  ...props
}: Omit<React.ComponentProps<typeof AccordionPrimitiveItem>, "className" | "render"> & {
  className?: string;
}) {
  const context = useAccordionContext();
  const anyOpen = React.useContext(AccordionOpenContext);
  return (
    <AccordionPrimitiveItem
      {...props}
      value={value ?? (context.disclosure ? DISCLOSURE_VALUE : undefined)}
      className={cn(accordionItemVariants({ variant: context.variant }), className)}
      render={(itemProps, state) => (
        <AccordionItemFrame {...itemProps} open={state.open} anyOpen={anyOpen} />
      )}
    />
  );
}
const RECEDE_MS = 240;
const RETURN_MS = 160;
function readTunable(style: CSSStyleDeclaration, name: string, fallback: number) {
  const value = Number.parseFloat(style.getPropertyValue(name));
  return Number.isFinite(value) ? Math.max(0, value) : fallback;
}
function focusFrames(element: HTMLElement) {
  const style = getComputedStyle(element);
  const opacity = Math.min(1, readTunable(style, "--accordion-recede-opacity", 0.85));
  const blur = readTunable(style, "--accordion-recede-blur", 0);
  return blur > 0
    ? {
        receded: { opacity, filter: `blur(${blur}px)` },
        rest: { opacity: 1, filter: "blur(0px)" },
      }
    : { receded: { opacity }, rest: { opacity: 1 } };
}
function focusFrameNow(element: HTMLElement, target: Record<string, unknown>) {
  const style = getComputedStyle(element);
  const opacity = Number.parseFloat(style.opacity);
  const frame: Record<string, unknown> = { opacity: Number.isNaN(opacity) ? 1 : opacity };
  if ("filter" in target)
    frame.filter = style.filter && style.filter !== "none" ? style.filter : "blur(0px)";
  return frame;
}
const GLIDE_WINDOW_MS = 600;
function useSectionGlide(
  rootRef: React.RefObject<HTMLDivElement | null>,
  toggledAtRef: React.RefObject<number>,
  horizontal: boolean,

  motion: MotionPreference | undefined,
) {
  const {
    effectiveAnimationEngine: engine,
    reduceMotion,
    motion: timing,
  } = useAnimationEngine(undefined, { motion });
  const runtimes = useEngineRuntimes(engine, timing);
  React.useLayoutEffect(() => {
    const root = rootRef.current;
    // In a column the height of each panel moves the rows.
    if (!root || !horizontal || typeof ResizeObserver === "undefined") return;
    const items = () =>
      Array.from(root.querySelectorAll<HTMLElement>(":scope > [data-slot=accordion-item]"));
    const placeOf = (item: HTMLElement) => item.offsetLeft;
    const places = new Map<HTMLElement, number>();
    const read = () => {
      places.clear();
      for (const item of items()) places.set(item, placeOf(item));
    };
    const glide = () => {
      const recent = performance.now() - toggledAtRef.current < GLIDE_WINDOW_MS;
      const focus = root.hasAttribute("data-focus");
      for (const item of items()) {
        const place = placeOf(item);
        const before = places.get(item);
        places.set(item, place);
        if (!recent || reduceMotion || before === undefined || before === place) continue;
        const frames = focus ? focusFrames(item) : null;
        const rest = frames
          ? item.hasAttribute("data-receded")
            ? frames.receded
            : frames.rest
          : {};
        const now = frames ? focusFrameNow(item, rest) : {};
        animateFromTo(
          engine,
          runtimes,
          item,
          { ...now, x: before - place + readFrame(item).x },
          { ...rest, x: 0 },
          { ease: "spring" },
        );
      }
    };
    const resize = new ResizeObserver(glide);
    const mutations = new MutationObserver(() => {
      resize.disconnect();
      for (const item of items()) resize.observe(item);
      read();
    });
    read();
    for (const item of items()) resize.observe(item);
    mutations.observe(root, { childList: true });
    return () => {
      resize.disconnect();
      mutations.disconnect();
    };
  }, [engine, horizontal, reduceMotion, rootRef, runtimes, toggledAtRef]);
}
function AccordionItemFrame({
  open,
  anyOpen,
  ref,
  onPointerEnter,
  onPointerLeave,
  onFocus,
  onBlur,
  ...props
}: React.ComponentProps<"div"> & { open: boolean; anyOpen: boolean }) {
  const context = useAccordionContext();
  const { ref: motionRef, engine, runtimes, still } = useOwnedMotion<HTMLDivElement>(context);
  const composedRef = useComposedRefs(ref, motionRef);
  const [pointed, setPointed] = React.useState(false);
  const [focused, setFocused] = React.useState(false);
  const focusMode = context.focus && !context.disclosure;
  const receded = focusMode && anyOpen && !open && !pointed && !focused;
  const appliedRef = React.useRef<{ receded: boolean; engine: AnimationEngine } | null>(null);
  React.useLayoutEffect(() => {
    const element = motionRef.current;
    if (!element) return;
    const applied = appliedRef.current;
    if (applied === null && !receded) return;
    if (applied?.receded === receded && applied.engine === engine) return;
    const frames = focusFrames(element);
    const axis = context.horizontal ? "x" : "y";
    const target = { ...(receded ? frames.receded : frames.rest), [axis]: 0 };
    if (applied === null || still || applied.engine !== engine) {
      setFrame(engine, runtimes, element, target);
    } else {
      animateFromTo(
        engine,
        runtimes,
        element,
        { ...focusFrameNow(element, target), [axis]: readFrame(element)[axis] },
        target,
        { duration: receded ? RECEDE_MS : RETURN_MS },
      );
    }
    appliedRef.current = { receded, engine };
  }, [context.horizontal, engine, motionRef, receded, runtimes, still]);
  return (
    <div
      {...props}
      ref={composedRef}
      data-receded={receded ? "" : undefined}
      data-animation-engine={focusMode ? engine : undefined}
      onPointerEnter={(event) => {
        onPointerEnter?.(event);
        setPointed(true);
      }}
      onPointerLeave={(event) => {
        onPointerLeave?.(event);
        setPointed(false);
      }}
      onFocus={(event) => {
        onFocus?.(event);
        setFocused(true);
      }}
      onBlur={(event) => {
        onBlur?.(event);
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false);
      }}
    />
  );
}
function AccordionChevron({ open }: { open: boolean }) {
  const context = useAccordionContext();
  const { ref, engine, runtimes, still } = useOwnedMotion<HTMLSpanElement>(context);
  const placedRef = React.useRef(false);
  React.useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const rotateZ = open ? 180 : 0;
    if (!placedRef.current || still) {
      setFrame(engine, runtimes, element, { rotateZ });
    } else {
      const from = readFrame(element).rotateZ;
      animateFromTo(engine, runtimes, element, { rotateZ: from }, { rotateZ }, { ease: "spring" });
    }
    placedRef.current = true;
  }, [engine, open, ref, runtimes, still]);
  return (
    <span
      aria-hidden="true"
      data-slot="accordion-indicator"
      className="grid size-6 shrink-0 place-items-center rounded-control-sm text-muted-foreground transition-[color] duration-(--motion-duration) ease-(--motion-ease-out) group-hover/trigger:text-foreground group-data-open/trigger:text-foreground motion-reduce:transition-none"
    >
      <span
        ref={ref}
        data-slot="accordion-chevron"
        data-animation-engine={engine}
        className="grid place-items-center"
      >
        <AppIcon name="chevron-down" className="size-4" />
      </span>
    </span>
  );
}
export type AccordionTriggerProps = Omit<
  React.ComponentProps<typeof AccordionPrimitiveTrigger>,
  "className" | "render"
> & {
  className?: string;
  icon?: React.ReactNode;
  meta?: React.ReactNode;
};
function AccordionTrigger({ className, children, icon, meta, ...props }: AccordionTriggerProps) {
  const context = useAccordionContext();
  return (
    <AccordionPrimitiveHeader className="flex">
      <AccordionPrimitiveTrigger
        {...props}
        data-size={context.size}
        className={cn(
          accordionTriggerVariants({ variant: context.variant, size: context.size }),
          context.horizontal && "px-3 py-4",
          className,
        )}
        render={(triggerProps, state) => (
          <button {...triggerProps}>
            {}
            <span
              data-slot="accordion-trigger-content"
              className="flex min-w-0 flex-1 items-center gap-3 transition-[translate,scale] duration-(--motion-spring-duration) ease-(--motion-spring) group-active/trigger:duration-(--motion-press-duration) group-active/trigger:ease-(--motion-ease-out) motion-safe:group-active/trigger:translate-y-(--interaction-press-translate) motion-safe:group-active/trigger:scale-(--interaction-press-scale) motion-reduce:translate-none motion-reduce:scale-none motion-reduce:transition-none"
            >
              {icon != null && (
                <span
                  aria-hidden="true"
                  data-slot="accordion-icon"
                  className="grid size-4 shrink-0 place-items-center text-muted-foreground [&_svg]:size-4"
                >
                  {icon}
                </span>
              )}
              <span
                data-slot="accordion-title"
                className="min-w-0 flex-1 type-heading text-balance"
              >
                {typeof children === "function" ? children(state) : children}
              </span>
              {meta != null && (
                <span
                  data-slot="accordion-meta"
                  className="shrink-0 font-mono text-2xs font-normal text-muted-foreground tabular-nums"
                >
                  {meta}
                </span>
              )}
            </span>
            <AccordionChevron open={state.open} />
          </button>
        )}
      />
    </AccordionPrimitiveHeader>
  );
}
function AccordionBody({
  open,
  className,
  children,
}: {
  open: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const context = useAccordionContext();
  const { ref, engine, runtimes, still } = useOwnedMotion<HTMLDivElement>(context);
  const placedRef = React.useRef(false);
  const [openedLater] = React.useState(() => context.readyRef.current);
  React.useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const first = !placedRef.current;
    placedRef.current = true;
    const axis = context.horizontal ? "x" : "y";
    const back = context.horizontal && getComputedStyle(element).direction === "rtl" ? 1 : -1;
    const now = () => {
      const frame = readFrame(element);
      return { opacity: frame.opacity, [axis]: frame[axis] };
    };
    if (open) {
      const rest = { opacity: 1, [axis]: 0 };
      if (still || (first && !openedLater)) setFrame(engine, runtimes, element, rest);
      else {
        const from = first ? { opacity: 0, [axis]: 6 * back } : now();
        animateFromTo(engine, runtimes, element, from, rest, { ease: "spring" });
      }
      return;
    }
    const closed = { opacity: 0, [axis]: 4 * back };
    if (still || first) setFrame(engine, runtimes, element, closed);
    else animateFromTo(engine, runtimes, element, now(), closed, { duration: 150 });
  }, [context.horizontal, engine, open, openedLater, ref, runtimes, still]);
  return (
    <div
      ref={ref}
      data-slot="accordion-content-body"
      data-animation-engine={engine}
      className={cn(
        accordionBodyVariants({ variant: context.variant }),
        context.horizontal && "p-4",
        className,
      )}
    >
      {children}
    </div>
  );
}
export type AccordionContentProps = Omit<
  React.ComponentProps<typeof AccordionPrimitivePanel>,
  "className" | "render"
> & {
  className?: string;
  loading?: boolean;
  loadingLabel?: React.ReactNode;
  empty?: React.ReactNode;
  error?: React.ReactNode;
};
function AccordionContent({
  className,
  children,
  loading = false,
  loadingLabel = "Loading section",
  empty,
  error,
  ...props
}: AccordionContentProps) {
  const context = useAccordionContext();
  const { reduceMotion } = useAnimationEngine(undefined, {
    motion: context.motion,
  });
  const hasEmpty = empty != null;
  const hasError = error != null;
  return (
    <AccordionPrimitivePanel
      {...props}
      data-feedback-state={loading ? "loading" : hasError ? "error" : hasEmpty ? "empty" : "ready"}
      className={cn(
        "overflow-hidden",
        context.horizontal &&
          "transition-[clip-path] duration-(--motion-duration) ease-(--motion-ease-out) [clip-path:inset(0)] data-ending-style:duration-(--motion-duration-fast) data-ending-style:[clip-path:inset(0_0_100%_0)] data-starting-style:[clip-path:inset(0_0_100%_0)] motion-reduce:transition-none",
        reduceMotion && "transition-none",
      )}
      render={(panelProps, state) => (
        <div {...panelProps}>
          <AccordionBody open={state.open} className={className}>
            <SkeletonBoundary
              name="accordion-content"
              loading={loading}
              label={loadingLabel}

              motion={context.motion}
            >
              <div aria-busy={loading || undefined}>
                {hasEmpty ? (
                  <p
                    data-slot="accordion-empty"
                    role="status"
                    className="py-1 text-xs font-medium text-muted-foreground"
                  >
                    {empty}
                  </p>
                ) : typeof children === "function" ? (
                  children(state)
                ) : (
                  children
                )}
                {hasError ? (
                  <p
                    data-slot="accordion-error"
                    role="alert"
                    className="mt-3 flex items-center gap-2 text-destructive-text"
                  >
                    <AppIcon name="alert-circle" className="size-4 shrink-0" aria-hidden="true" />
                    {error}
                  </p>
                ) : null}
              </div>
            </SkeletonBoundary>
          </AccordionBody>
        </div>
      )}
    />
  );
}
export { Accordion, AccordionItem, AccordionTrigger, AccordionContent };
