"use client";
import "./card.css";
import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import type { AnimationEngine } from "@/lib/animation/engine";
import { useEngineTransitions } from "@/lib/animation/engine-transitions";
import { useMotion } from "@/lib/animation/runtime";
import type { MotionPreference } from "@/lib/animation/motion";
import { useComposedRefs } from "@/lib/compose-refs";
import { useSurfaceSkin, type SurfaceSkin } from "@/lib/content-skin";
const cardVariants = cva("tk-card", {
  variants: {
    variant: { default: "", outlined: "tk-outline", elevated: "tk-raised", ghost: "tk-ghost" },
    density: { default: "", compact: "tk-compact", comfortable: "tk-comfortable" },
  },
});
export type CardHeaderSurface = "none" | "theme";
export type CardHeaderSurfaceInset = React.CSSProperties["marginTop"];
export type CardMaterial = "solid" | "glass" | "well";
export type CardLight = "none" | "spot" | "rim" | "halo";
export type CardLightColor = "signal" | "primary" | "destructive" | "neutral";
export type CardTilt = "none" | "subtle" | "strong";
export type CardPosition = { x: number; y: number };
export type CardProps = React.ComponentProps<"div"> &
  VariantProps<typeof cardVariants> & {
    motion?: MotionPreference;
    headerSurfaceInset?: CardHeaderSurfaceInset;
    /** `flat` is the look of the-kit. */
    skin?: SurfaceSkin;
    /** `glass` shows what is behind it, frosted. `well` is sunk. */
    material?: CardMaterial;
    /** Follows the mouse: on the face, on the edge or outside it. The focus of the keyboard turns it on too. */
    light?: CardLight;
    /** By default `neutral` for a spot and `signal` for the others. `--card-light` takes any color. */
    lightColor?: CardLightColor;
    /** Leans toward the mouse, up to 5 or 11 degrees. */
    tilt?: CardTilt;
    /** What moves the light and the tilt: `gsap` for one. The nearest `AnimationProvider` by default. */
    animationEngine?: AnimationEngine;
    /** `panel` is a window of tools: a bar with its name, and a body that folds. */
    appearance?: "panel";
    panelTitle?: React.ReactNode;
    panelActions?: React.ReactNode;
    collapsed?: boolean;
    defaultCollapsed?: boolean;
    onCollapsedChange?: (collapsed: boolean) => void;
    /** Pixels from its place, for a panel with `draggable`. */
    position?: CardPosition;
    onPositionChange?: (position: CardPosition) => void;
    /** What a screen reader says of the two buttons of a panel. */
    panelLabels?: { move?: string; body?: string };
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
  skin: ownSkin,
  material = "solid",
  light = "none",
  lightColor,
  tilt = "none",
  animationEngine,
  appearance,
  panelTitle,
  panelActions,
  collapsed,
  defaultCollapsed,
  onCollapsedChange,
  draggable,
  position: givenPosition,
  onPositionChange,
  panelLabels,
  ref,
  children,
  ...props
}: CardProps) {
  const skin = useSurfaceSkin(ownSkin);
  const { motion: timing, motionStyle } = useMotion(motion);
  const inset =
    typeof headerSurfaceInset === "number" ? headerSurfaceInset + "px" : headerSurfaceInset;
  const lit = light !== "none";
  const leans = tilt !== "none" && !timing.config.reducedMotion;
  const card = React.useRef<HTMLDivElement>(null);
  // A card that stays still asks for no library.
  const { root } = useEngineTransitions(
    lit || leans ? animationEngine : "css",
    useComposedRefs(card, ref),
    '[data-slot="card"], [data-slot="card-light"]',
  );
  const panel = appearance === "panel";
  const [ownPosition, setPosition] = React.useState<CardPosition>({ x: 0, y: 0 });
  const position = givenPosition ?? ownPosition;
  const moves = panel && Boolean(draggable);

  // One that stops leaning does not keep its last angle.
  React.useEffect(() => {
    const element = card.current;
    return () => {
      if (leans) element?.removeAttribute("data-leaning");
    };
  }, [leans]);

  const shine = (element: HTMLElement, x: number, y: number) => {
    const { style: at, offsetWidth, offsetHeight } = element;
    // In pixels: a halo is larger than its card.
    at.setProperty("--_x", `${x * offsetWidth}px`);
    at.setProperty("--_y", `${y * offsetHeight}px`);
  };
  const handlers = (lit || leans) && {
    onPointerMove: (event: React.PointerEvent<HTMLDivElement>) => {
      props.onPointerMove?.(event);
      if (event.pointerType !== "mouse") return;
      const element = event.currentTarget;
      const { left, top, width, height } = element.getBoundingClientRect();
      if (!width || !height) return;
      const x = Math.min(1, Math.max(0, (event.clientX - left) / width));
      const y = Math.min(1, Math.max(0, (event.clientY - top) / height));
      if (lit) {
        shine(element, x, y);
        element.dataset.lit = "";
      }
      if (leans) {
        element.style.setProperty("--_turn-x", `${(1 - 2 * y).toFixed(3)}`);
        element.style.setProperty("--_turn-y", `${(2 * x - 1).toFixed(3)}`);
        element.dataset.leaning = "";
      }
    },
    onPointerLeave: (event: React.PointerEvent<HTMLDivElement>) => {
      props.onPointerLeave?.(event);
      const element = event.currentTarget;
      delete element.dataset.leaning;
      if (!element.matches(":focus-visible")) delete element.dataset.lit;
    },
    onFocus: (event: React.FocusEvent<HTMLDivElement>) => {
      props.onFocus?.(event);
      const element = event.currentTarget;
      if (!lit || event.target !== element || !element.matches(":focus-visible")) return;
      // From the keyboard it waits in the middle of the top edge.
      shine(element, 0.5, 0);
      element.dataset.lit = "";
    },
    onBlur: (event: React.FocusEvent<HTMLDivElement>) => {
      props.onBlur?.(event);
      const element = event.currentTarget;
      if (event.target === element && !element.matches(":hover")) delete element.dataset.lit;
    },
  };
  return (
    <div
      data-slot="card"
      data-variant={variant}
      data-density={density}
      data-skin={skin === "flat" ? undefined : skin}
      data-material={material === "solid" ? undefined : material}
      data-light={lit ? light : undefined}
      data-light-color={lit ? lightColor : undefined}
      data-tilt={leans ? tilt : undefined}
      data-appearance={appearance}
      draggable={panel ? undefined : draggable}
      className={cn(cardVariants({ variant, density }), className)}
      style={
        {
          ...motionStyle,
          "--card-header-surface-inset": inset,
          ...(moves && { translate: `${position.x}px ${position.y}px` }),
          ...style,
        } as React.CSSProperties
      }
      {...props}
      {...handlers}
      {...root}
    >
      {panel ? (
        <CardPanel
          title={panelTitle}
          actions={panelActions}
          labels={panelLabels}
          collapsed={collapsed}
          defaultCollapsed={defaultCollapsed}
          onCollapsedChange={onCollapsedChange}
          position={moves ? position : undefined}
          onMove={(next) => {
            if (givenPosition === undefined) setPosition(next);
            onPositionChange?.(next);
          }}
        >
          {children}
        </CardPanel>
      ) : (
        children
      )}
      {lit && (
        <span aria-hidden="true" data-slot="card-light">
          {light === "halo" && <span />}
        </span>
      )}
    </div>
  );
}
const ARROWS: Record<string, readonly [x: number, y: number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};
/** The bar and the body of a card with `appearance="panel"`. What is inside stays mounted while it is folded. */
function CardPanel({
  title,
  actions,
  labels,
  collapsed: given,
  defaultCollapsed = false,
  onCollapsedChange,
  position,
  onMove,
  children,
}: {
  title?: React.ReactNode;
  actions?: React.ReactNode;
  labels?: CardProps["panelLabels"];
  collapsed?: boolean;
  defaultCollapsed?: boolean;
  onCollapsedChange?: (collapsed: boolean) => void;
  position?: CardPosition;
  onMove: (position: CardPosition) => void;
  children?: React.ReactNode;
}) {
  const [own, setOwn] = React.useState(defaultCollapsed);
  const collapsed = given ?? own;
  const [bodyId, titleId] = [React.useId(), React.useId()];
  const fold = React.useRef<HTMLButtonElement>(null);
  const body = React.useRef<HTMLDivElement>(null);
  const drag = React.useRef<{ id: number; x: number; y: number } | null>(null);
  // The keyboard does not get lost in a body that folds.
  React.useLayoutEffect(() => {
    if (collapsed && body.current?.contains(document.activeElement)) fold.current?.focus();
  }, [collapsed]);
  return (
    <>
      <div data-slot="card-panel-header">
        {position && (
          <button
            type="button"
            data-slot="card-panel-grip"
            aria-label={labels?.move ?? "Move panel (arrow keys)"}
            onPointerDown={(event) => {
              if (event.button !== 0) return;
              drag.current = {
                id: event.pointerId,
                x: position.x - event.clientX,
                y: position.y - event.clientY,
              };
              event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerMove={(event) => {
              const from = drag.current;
              if (from?.id !== event.pointerId) return;
              onMove({ x: from.x + event.clientX, y: from.y + event.clientY });
            }}
            onLostPointerCapture={() => {
              drag.current = null;
            }}
            onKeyDown={(event) => {
              const way = ARROWS[event.key];
              if (!way) return;
              event.preventDefault();
              const step = event.shiftKey ? 10 : 1;
              onMove({ x: position.x + way[0] * step, y: position.y + way[1] * step });
            }}
          >
            <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16" fill="currentColor">
              {[3.5, 8, 12.5].map((y) => (
                <React.Fragment key={y}>
                  <circle cx="5.5" cy={y} r="1.1" />
                  <circle cx="10.5" cy={y} r="1.1" />
                </React.Fragment>
              ))}
            </svg>
          </button>
        )}
        <div id={titleId} data-slot="card-panel-title">
          {title}
        </div>
        {actions}
        <button
          ref={fold}
          type="button"
          data-slot="card-panel-fold"
          aria-expanded={!collapsed}
          aria-controls={bodyId}
          aria-label={labels?.body ?? "Show panel"}
          aria-describedby={title == null ? undefined : titleId}
          onClick={() => {
            if (given === undefined) setOwn(!collapsed);
            onCollapsedChange?.(!collapsed);
          }}
        >
          <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16" stroke="currentColor">
            <path d="M3.5 8h9" />
            <path d="M8 3.5v9" />
          </svg>
        </button>
      </div>
      <div ref={body} id={bodyId} hidden={collapsed} data-slot="card-panel-body">
        {children}
      </div>
    </>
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
