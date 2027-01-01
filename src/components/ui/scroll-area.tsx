"use client";
import "@/lib/material.css";
import "./scroll-area.css";
import * as React from "react";
import {
  ScrollArea as Area,
  ScrollAreaContent,
  ScrollAreaCorner,
  ScrollAreaScrollbar,
  ScrollAreaThumb,
  ScrollAreaViewport,
} from "@ui-sdk/react/scroll-area";
import type { AnimationEngine } from "@/lib/animation/engine";
import { useEngineTransitions } from "@/lib/animation/engine-transitions";
import type { MotionPreference } from "@/lib/animation/motion";
import { useMotion } from "@/lib/animation/runtime";
import { useComposedRefs } from "@/lib/compose-refs";
import { useControlSkin, type ControlSkin } from "@/lib/control-skin";
import { cn } from "@/lib/utils";
export {
  createScrollAreaController,
  ScrollAreaCorner,
  ScrollAreaScrollToEnd,
  ScrollAreaThumb,
} from "@ui-sdk/react/scroll-area";

export type ScrollAreaFade = "none" | "edges" | "start" | "end";
type Edge = "xStart" | "xEnd" | "yStart" | "yEnd";
const EDGES: readonly Edge[] = ["xStart", "xEnd", "yStart", "yEnd"];

export type ScrollBarProps = React.ComponentProps<typeof ScrollAreaScrollbar> & {
  thickness?: "sm" | "default" | "lg";
  /** A machined thumb in its groove, a thin line, or nothing to see. */
  variant?: "machined" | "minimal" | "hidden";
  /** It is there at rest too. */
  keepMounted?: boolean;
  thumbClassName?: string;
};
export function ScrollBar({
  thickness,
  variant,
  keepMounted = false,
  thumbClassName,
  children,
  ...props
}: ScrollBarProps) {
  return (
    <ScrollAreaScrollbar
      {...props}
      data-bar={variant}
      data-thickness={thickness}
      data-keep-mounted={keepMounted ? "" : undefined}
    >
      {children ?? <ScrollAreaThumb className={thumbClassName} />}
    </ScrollAreaScrollbar>
  );
}

export type ScrollAreaProps = Omit<React.ComponentProps<typeof Area>, "children"> & {
  children?: React.ReactNode;
  /** Names what scrolls. */
  label?: string;
  /** `flat` is the look of the-kit. `instrument` has a machined thumb. */
  skin?: ControlSkin;
  /** With nothing around, sunken or on a raised frame. */
  variant?: "default" | "well" | "panel";
  /** Where what goes on fades: at both ends, at one of them or nowhere. */
  fade?: ScrollAreaFade;
  /** The bar has a place of its own and never covers the content. */
  scrollbarGutter?: boolean;
  scrollbarKeepMounted?: boolean;
  scrollbarThickness?: ScrollBarProps["thickness"];
  scrollbarVariant?: ScrollBarProps["variant"];
  /** How far from an edge `data-overflow-y-start` and the others change. */
  overflowEdgeThreshold?: number | Partial<Record<Edge, number>>;
  contentClassName?: string;
  viewportClassName?: string;
  scrollbarClassName?: string;
  thumbClassName?: string;
  animationEngine?: AnimationEngine;
  motion?: MotionPreference;
};

const CONTROL =
  "a,button,input,select,textarea,label,summary,[tabindex],[role=option],[contenteditable],[draggable=true]";
/** How much of the edge takes the thumb, for a hand that is not exact. */
const TARGET = 24;
/** Gives the thumb a press that lands beside it, where the content has nothing to press. */
function pressBesideThumb(event: React.PointerEvent<HTMLElement>) {
  const root = event.currentTarget;
  const target = event.target as Element;
  const viewport = root.querySelector<HTMLElement>(':scope > [data-slot="scroll-area-viewport"]');
  if (!viewport) return;
  // One inside another takes its own presses first.
  if (target !== root && target.closest('[data-slot^="scroll-area-v"]') !== viewport) return;
  const control = target.closest(CONTROL);
  if (control && !control.contains(viewport)) return;
  const { clientX: x, clientY: y } = event;
  const area = root.getBoundingClientRect();
  for (const bar of root.querySelectorAll<HTMLElement>(
    ':scope > [data-slot="scroll-area-scrollbar"]',
  )) {
    const thumb = bar.querySelector('[data-slot="scroll-area-thumb"]');
    const box = thumb?.getBoundingClientRect();
    if (!thumb || !box?.width) continue;
    const across = bar.dataset.orientation === "horizontal";
    const atLeft = !across && box.left - area.left < area.right - box.right;
    const depth = across ? area.bottom - y : atLeft ? x - area.left : area.right - x;
    const [from, to, at] = across ? [box.left, box.right, x] : [box.top, box.bottom, y];
    if (depth > TARGET || at < from - 4 || at > to + 4) continue;
    event.preventDefault();
    event.stopPropagation();
    // A finger that starts on the content would pan it.
    const held = new AbortController();
    const { signal } = held;
    viewport.addEventListener("touchmove", (move) => move.preventDefault(), {
      passive: false,
      signal,
    });
    for (const type of ["pointerup", "pointercancel"])
      root.ownerDocument.addEventListener(type, () => held.abort(), { signal });
    thumb.dispatchEvent(new PointerEvent("pointerdown", event.nativeEvent));
    return;
  }
}

export function ScrollArea({
  children,
  label,
  skin: ownSkin,
  variant = "default",
  fade: ownFade,
  scrollbarGutter = false,
  scrollbarKeepMounted = false,
  scrollbarThickness,
  scrollbarVariant,
  overflowEdgeThreshold,
  contentClassName,
  viewportClassName,
  scrollbarClassName,
  thumbClassName,
  animationEngine,
  motion,
  type,
  role,
  style,
  ref,
  onPointerDownCapture,
  "aria-label": ariaLabel = label,
  "aria-labelledby": ariaLabelledBy,
  "aria-describedby": ariaDescribedBy,
  ...props
}: ScrollAreaProps) {
  const chosen = useControlSkin(ownSkin);
  const skin = chosen === "instrument" ? chosen : undefined;
  const { motionStyle } = useMotion(motion);
  const area = React.useRef<HTMLDivElement>(null);
  const { root } = useEngineTransitions<HTMLDivElement>(
    animationEngine,
    useComposedRefs(ref as React.Ref<HTMLDivElement>, area),
    '[data-slot="scroll-area-scrollbar"], [data-slot="scroll-area-thumb"]',
  );

  const limits = JSON.stringify(overflowEdgeThreshold);
  React.useEffect(() => {
    const element = area.current;
    const viewport = element?.querySelector<HTMLElement>(
      ':scope > [data-slot="scroll-area-viewport"]',
    );
    if (!element || !viewport || limits === undefined) return undefined;
    const limit = JSON.parse(limits) as number | Partial<Record<Edge, number>>;
    const update = () => {
      const xStart = Math.abs(viewport.scrollLeft);
      const yStart = viewport.scrollTop;
      const past = {
        xStart,
        yStart,
        xEnd: viewport.scrollWidth - viewport.clientWidth - xStart,
        yEnd: viewport.scrollHeight - viewport.clientHeight - yStart,
      };
      for (const edge of EDGES)
        element.toggleAttribute(
          `data-overflow-${edge[0]}-${edge.slice(1).toLowerCase()}`,
          past[edge] > (typeof limit === "number" ? limit : (limit[edge] ?? 0)),
        );
    };
    update();
    viewport.addEventListener("scroll", update, { passive: true });
    const sizes = new ResizeObserver(update);
    sizes.observe(viewport);
    if (viewport.firstElementChild) sizes.observe(viewport.firstElementChild);
    return () => {
      viewport.removeEventListener("scroll", update);
      sizes.disconnect();
    };
  }, [limits]);

  const bar = {
    className: scrollbarClassName,
    keepMounted: scrollbarKeepMounted,
    thickness: scrollbarThickness,
    thumbClassName,
    variant: scrollbarVariant,
  };
  return (
    <Area
      {...props}
      {...root}
      type={type ?? (skin || scrollbarKeepMounted ? "auto" : undefined)}
      data-skin={skin}
      data-machined={skin || scrollbarVariant === "machined" ? "" : undefined}
      data-variant={variant === "default" ? undefined : variant}
      data-fade={ownFade ?? (skin ? "none" : undefined)}
      style={
        motion === undefined || typeof style === "function" ? style : { ...motionStyle, ...style }
      }
      onPointerDownCapture={(event) => {
        onPointerDownCapture?.(event);
        if (skin && !event.defaultPrevented) pressBesideThumb(event);
      }}
    >
      <ScrollAreaViewport
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-describedby={ariaDescribedBy}
        role={role ?? (ariaLabel || ariaLabelledBy ? "region" : undefined)}
        tabIndex={0}
        data-gutter={scrollbarGutter ? (scrollbarThickness ?? "") : undefined}
        className={cn(viewportClassName) || undefined}
      >
        <ScrollAreaContent className={contentClassName}>{children}</ScrollAreaContent>
      </ScrollAreaViewport>
      <ScrollBar {...bar} orientation="vertical" />
      <ScrollBar {...bar} orientation="horizontal" />
      {skin ? <ScrollAreaCorner /> : null}
    </Area>
  );
}
