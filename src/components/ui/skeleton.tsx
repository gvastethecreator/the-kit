"use client";
import "./skeleton.css";
import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import {
  dispatchAnimation,
  killEngineTweens,
  useAnimationEngine,
  useEngineRuntimes,
  type EngineRuntimes,
} from "@/lib/animation";
import { cn } from "@/lib/utils";
import type { Motion, MotionPreference } from "@/lib/animation/motion";
import { withMotionStyle } from "@/lib/animation/motion-style";
import { skinAttr, useContentSkin, type ContentSkin } from "@/lib/content-skin";
const skeletonVariants = cva("", {
  variants: {
    variant: {
      default: "[--skeleton-base:color-mix(in_oklab,var(--foreground)_10%,var(--card))]",
      contrast: "[--skeleton-base:color-mix(in_oklab,var(--foreground)_16%,var(--card))]",
    },
  },
  defaultVariants: {
    variant: "default",
  },
});
export type SkeletonAnimation = "shimmer" | "solid";
export type SkeletonShape = "block" | "circle" | "text";
type SkeletonLength = React.CSSProperties["width"];
export interface SkeletonProps
  extends React.ComponentProps<"div">, VariantProps<typeof skeletonVariants> {
  as?: "div" | "span";
  loading?: boolean;
  animation?: SkeletonAnimation;
  shape?: SkeletonShape;
  skin?: ContentSkin;
  width?: SkeletonLength;
  height?: SkeletonLength;
  x?: SkeletonLength;
  y?: SkeletonLength;
  revealDurationMs?: number;
  hideContentWhileLoading?: boolean;
  label?: React.ReactNode;

  motion?: MotionPreference;
}
export interface SkeletonBoundaryProps
  extends Omit<React.ComponentProps<"div">, "children">, VariantProps<typeof skeletonVariants> {
  name: string;
  skin?: ContentSkin;
  loading: boolean;
  fixture?: React.ReactNode;
  capture?: boolean;
  animation?: SkeletonAnimation;
  maxCapturedBones?: number;
  revealDurationMs?: number;

  motion?: MotionPreference;
  children: React.ReactNode;
  label?: React.ReactNode;
  fixtureClassName?: string;
  fixtureStyle?: React.CSSProperties;
  captureClassName?: string;
  captureStyle?: React.CSSProperties;
  contentClassName?: string;
  contentStyle?: React.CSSProperties;
}
type CaptureBone = {
  kind: "control" | "surface" | "text";
  key: string;
  x: number;
  y: number;
  width: number;
  height: number;
  borderRadius: string;
};
type CaptureResult = {
  bones: CaptureBone[];
  truncated: boolean;
};
type SkeletonSurfaceProps = {
  skin?: ContentSkin;
  active: boolean;
  as?: "div" | "span";
  animation: SkeletonAnimation;

  ariaBusy?: boolean;
  ariaHidden?: React.AriaAttributes["aria-hidden"];
  bones?: CaptureBone[];
  className?: string;
  height?: SkeletonLength;
  htmlProps?: Omit<React.ComponentProps<"div">, "children" | "className" | "style"> & {
    [key: `data-${string}`]: string | undefined;
  };
  loading?: boolean;
  motionEnabled: boolean;
  transitionPhase?: RevealPhase;
  revealDurationMs: number;
  rootRef?: React.RefObject<HTMLElement | null>;
  runtimes: EngineRuntimes;
  shape: SkeletonShape;
  slot?: string;
  style?: React.CSSProperties;
  width?: SkeletonLength;
  x?: SkeletonLength;
  y?: SkeletonLength;
  children?: React.ReactNode;
};
const DEFAULT_MAX_CAPTURED_BONES = 24;
const MAX_CAPTURED_BONES = 48;
const DEFAULT_REVEAL_DURATION_MS = 200;
const SHIMMER_MS = 1600;
const DEFAULT_CAPTURE_LEAF_TAGS = new Set([
  "p",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "li",
  "td",
  "th",
]);
const CAPTURE_CONTROL_SELECTOR = [
  "button",
  "input",
  "textarea",
  "select",
  "img",
  "video",
  "canvas",
  "svg",
  '[role="img"]',
  "[data-skeleton-bone]",
].join(",");
type RevealPhase = "idle" | "prepare" | "reveal";
type SkeletonBoundaryContextValue = {
  revealPhase: RevealPhase;

  motion?: MotionPreference;
};
const SkeletonTransitionContext = React.createContext<SkeletonBoundaryContextValue>({
  revealPhase: "idle",
});
function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(maximum, Math.max(minimum, value));
}
function normalizeNumber(
  value: number | undefined,
  fallback: number,
  minimum: number,
  maximum: number,
) {
  if (!Number.isFinite(value)) {
    return fallback;
  }
  return clamp(Math.round(value ?? fallback), minimum, maximum);
}
function useRevealPhase({
  enabled,
  loading,
  revealDurationMs,
  revealTailMs = 0,
}: {
  enabled: boolean;
  loading: boolean;
  revealDurationMs: number;
  revealTailMs?: number;
}) {
  const [phase, setPhase] = React.useState<RevealPhase>("idle");
  const previousLoadingRef = React.useRef(loading);
  React.useLayoutEffect(() => {
    const wasLoading = previousLoadingRef.current;
    previousLoadingRef.current = loading;
    if (loading) {
      setPhase("idle");
      return;
    }
    if (!wasLoading || !enabled) {
      setPhase("idle");
      return;
    }
    setPhase("prepare");
    let timeout: number | null = null;
    const frameId = window.requestAnimationFrame(() => {
      setPhase("reveal");
      timeout = window.setTimeout(() => setPhase("idle"), revealDurationMs + revealTailMs);
    });
    return () => {
      window.cancelAnimationFrame(frameId);
      if (timeout !== null) {
        window.clearTimeout(timeout);
      }
    };
  }, [enabled, loading, revealDurationMs, revealTailMs]);
  return phase;
}
function useRevealMotion({
  animatePixels,

  timing,
  enabled,
  phase,
  revealDurationMs,
  rootRef,
}: {
  animatePixels: boolean;

  timing: Motion;
  enabled: boolean;
  phase: RevealPhase;
  revealDurationMs: number;
  rootRef: React.RefObject<HTMLElement | null>;
}) {
  const runtimes = useEngineRuntimes("css", timing);
  React.useLayoutEffect(() => {
    if (!enabled || !animatePixels || !rootRef.current) return;
    const root = rootRef.current;
    const overlaySelector =
      root.dataset.slot === "skeleton-boundary"
        ? ':scope > [data-slot="skeleton-capture-overlay"] > [data-slot="skeleton-capture-fill"] > .ui-skeleton-solid'
        : ":scope > .ui-skeleton-solid";
    const overlays = Array.from(root.querySelectorAll<HTMLElement>(overlaySelector));
    const reset = () => {
      killEngineTweens(runtimes, ...overlays);
      for (const overlay of overlays) {
        overlay.style.removeProperty("opacity");
        overlay.style.removeProperty("transition");
      }
    };
    if (phase !== "reveal") {
      reset();
      return;
    }
    dispatchAnimation(
      "css",
      runtimes,
      overlays.map((element) => ({ element, props: { opacity: 0 } })),
      { duration: revealDurationMs, ease: "ease-out" },
    );
    return reset;
  }, [animatePixels, enabled, phase, revealDurationMs, rootRef, runtimes]);
  return runtimes;
}
function SkeletonSurface({
  active,
  as: Root = "div",
  animation,

  ariaBusy,
  ariaHidden,
  bones,
  children,
  className,
  height,
  htmlProps,
  loading,
  motionEnabled,
  transitionPhase = "idle",
  revealDurationMs,
  rootRef: forwardedRootRef,
  runtimes,
  shape,
  skin = "flat",
  slot = "skeleton",
  style,
  width,
  x,
  y,
}: SkeletonSurfaceProps) {
  const localRootRef = React.useRef<HTMLElement>(null);
  const rootRef = forwardedRootRef ?? localRootRef;
  const hasPosition = x !== undefined || y !== undefined;
  const shimmers = active && motionEnabled && animation === "shimmer";
  return (
    <Root
      ref={rootRef as React.Ref<HTMLDivElement & HTMLSpanElement>}
      data-slot={slot}
      data-skin={skinAttr(skin)}
      data-animation={animation}

      data-loading={loading}
      data-motion={motionEnabled ? "enabled" : "disabled"}
      data-shape={shape}
      data-transition={transitionPhase === "reveal" ? "reveal" : undefined}
      data-transition-phase={transitionPhase === "idle" ? undefined : transitionPhase}
      className={cn("ui-skeleton", className)}
      aria-busy={ariaBusy}
      aria-hidden={ariaHidden}
      style={
        {
          "--skeleton-reveal-duration": `${revealDurationMs}ms`,
          height,
          insetInlineStart: x,
          position: hasPosition ? "absolute" : undefined,
          top: y,
          width,
          ...style,
        } as React.CSSProperties
      }
      {...htmlProps}
    >
      {children}
      {active
        ? (bones?.length ? bones : [null]).map((bone) => (
            <div
              key={bone?.key ?? "fill"}
              className="ui-skeleton-solid overflow-hidden rounded-[inherit] shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--foreground)_6%,transparent),var(--well-shadow)]"
              aria-hidden="true"
              style={
                bone
                  ? {
                      inset: "auto",
                      left: bone.x,
                      top: bone.y,
                      width: bone.width,
                      height: bone.height,
                      borderRadius: bone.borderRadius,
                    }
                  : undefined
              }
            >
              {shimmers ? (
                <span
                  data-slot="skeleton-shimmer"
                  style={{ animationDuration: `${runtimes.timing?.scaleDuration(SHIMMER_MS)}ms` }}
                />
              ) : null}
            </div>
          ))
        : null}
    </Root>
  );
}
function roundGeometry(value: number) {
  return Math.round(value * 100) / 100;
}
function hasOpaqueSurface(style: CSSStyleDeclaration) {
  const background = style.backgroundColor.trim();
  const hasBackground =
    background !== "" &&
    background !== "transparent" &&
    background !== "rgba(0, 0, 0, 0)" &&
    !background.endsWith("/ 0)");
  const hasRoundedBorder =
    Number.parseFloat(style.borderTopWidth) > 0 &&
    Number.parseFloat(style.borderTopLeftRadius) > 0 &&
    style.borderTopColor !== "transparent" &&
    style.borderTopColor !== "rgba(0, 0, 0, 0)";
  return style.backgroundImage !== "none" || hasBackground || hasRoundedBorder;
}
function hasUsableBounds(bounds: Pick<DOMRect, "height" | "width">) {
  return bounds.width >= 4 && bounds.height >= 4;
}
function getCaptureRadius(style: CSSStyleDeclaration, kind: CaptureBone["kind"]) {
  if (kind === "text") {
    return "var(--radius-sm)";
  }
  return style.borderRadius === "0px" ? "var(--radius-sm)" : style.borderRadius;
}
function toCaptureBone({
  bounds,
  key,
  kind,
  rootBounds,
  style,
}: {
  bounds: Pick<DOMRect, "height" | "left" | "top" | "width">;
  key: string;
  kind: CaptureBone["kind"];
  rootBounds: Pick<DOMRect, "left" | "top">;
  style: CSSStyleDeclaration;
}): CaptureBone | null {
  if (!hasUsableBounds(bounds)) {
    return null;
  }
  return {
    key,
    kind,
    x: roundGeometry(bounds.left - rootBounds.left),
    y: roundGeometry(bounds.top - rootBounds.top),
    width: roundGeometry(bounds.width),
    height: roundGeometry(bounds.height),
    borderRadius: getCaptureRadius(style, kind),
  };
}
function getTextLineBounds(element: HTMLElement, style: CSSStyleDeclaration) {
  const range = document.createRange();
  range.selectNodeContents(element);
  const rects = Array.from(range.getClientRects())
    .filter((rect) => rect.width >= 1 && rect.height >= 1)
    .sort((left, right) => left.top - right.top || left.left - right.left);
  if (rects.length === 0) {
    return [];
  }
  const parsedLineHeight = Number.parseFloat(style.lineHeight);
  const parsedFontSize = Number.parseFloat(style.fontSize);
  const lineHeight = Number.isFinite(parsedLineHeight)
    ? parsedLineHeight
    : Number.isFinite(parsedFontSize)
      ? parsedFontSize * 1.2
      : Math.max(...rects.map((rect) => rect.height));
  const lines: Array<{ bottom: number; left: number; right: number; top: number }> = [];
  for (const rect of rects) {
    const center = rect.top + rect.height / 2;
    const matchingLine = lines.find((line) => {
      const lineCenter = line.top + (line.bottom - line.top) / 2;
      return Math.abs(lineCenter - center) <= Math.max(2, lineHeight * 0.35);
    });
    if (matchingLine) {
      matchingLine.left = Math.min(matchingLine.left, rect.left);
      matchingLine.right = Math.max(matchingLine.right, rect.right);
      matchingLine.top = Math.min(matchingLine.top, rect.top);
      matchingLine.bottom = Math.max(matchingLine.bottom, rect.bottom);
    } else {
      lines.push({ bottom: rect.bottom, left: rect.left, right: rect.right, top: rect.top });
    }
  }
  const elementBounds = element.getBoundingClientRect();
  return lines.map((line) => {
    const visualHeight = line.bottom - line.top;
    const resolvedHeight = Math.min(elementBounds.height, Math.max(visualHeight, lineHeight));
    const centeredTop = line.top + visualHeight / 2 - resolvedHeight / 2;
    const maximumTop = elementBounds.bottom - resolvedHeight;
    const top = Math.min(Math.max(centeredTop, elementBounds.top), maximumTop);
    return {
      height: resolvedHeight,
      left: line.left,
      top,
      width: line.right - line.left,
    };
  });
}
function isIgnoredCaptureElement(element: Element) {
  return Boolean(
    element.closest(
      '[data-skeleton-capture-ignore], [data-slot="skeleton-capture-overlay"], [data-slot="skeleton-fixture"], .sr-only',
    ),
  );
}
function isVisibleCaptureElement(element: HTMLElement) {
  const style = window.getComputedStyle(element);
  return (
    style.display !== "none" &&
    style.visibility !== "hidden" &&
    Number.parseFloat(style.opacity || "1") > 0
  );
}
function captureBones(
  captureRoot: HTMLElement,
  positioningRoot: HTMLElement,
  maxCapturedBones: number,
): CaptureResult {
  const rootBounds = positioningRoot.getBoundingClientRect();
  if (rootBounds.width <= 0 || rootBounds.height <= 0) {
    return { bones: [], truncated: false };
  }
  const positioningStyle = window.getComputedStyle(positioningRoot);
  const borderLeft = Number.parseFloat(positioningStyle.borderLeftWidth || "0");
  const borderTop = Number.parseFloat(positioningStyle.borderTopWidth || "0");
  const overlayOrigin = {
    left: rootBounds.left + (Number.isFinite(borderLeft) ? borderLeft : 0),
    top: rootBounds.top + (Number.isFinite(borderTop) ? borderTop : 0),
  };
  const bones: CaptureBone[] = [];
  let captureIndex = 0;
  const addBone = (bone: CaptureBone | null) => {
    if (!bone) {
      return false;
    }
    if (bones.length >= maxCapturedBones) {
      return true;
    }
    bones.push(bone);
    return false;
  };
  const walk = (element: HTMLElement): boolean => {
    if (isIgnoredCaptureElement(element) || !isVisibleCaptureElement(element)) {
      return false;
    }
    const style = window.getComputedStyle(element);
    const tag = element.tagName.toLowerCase();
    const children = Array.from(element.children).filter(
      (child): child is HTMLElement =>
        child instanceof HTMLElement && isVisibleCaptureElement(child),
    );
    const isControl = element.matches(CAPTURE_CONTROL_SELECTOR);
    const hasText = (element.textContent?.trim().length ?? 0) > 0;
    const isTextLeaf = DEFAULT_CAPTURE_LEAF_TAGS.has(tag) || (children.length === 0 && hasText);
    const hasSurface = hasOpaqueSurface(style);
    if (isControl || (isTextLeaf && hasSurface)) {
      const kind: CaptureBone["kind"] = isControl ? "control" : "surface";
      const bone = toCaptureBone({
        bounds: element.getBoundingClientRect(),
        key: `${kind}-${tag}-${captureIndex}`,
        kind,
        rootBounds: overlayOrigin,
        style,
      });
      captureIndex += 1;
      return addBone(bone);
    }
    if (isTextLeaf) {
      const textLines = getTextLineBounds(element, style);
      const lineBounds = textLines.length > 0 ? textLines : [element.getBoundingClientRect()];
      for (const [lineIndex, bounds] of lineBounds.entries()) {
        const bone = toCaptureBone({
          bounds,
          key: `text-${tag}-${captureIndex}-${lineIndex}`,
          kind: "text",
          rootBounds: overlayOrigin,
          style,
        });
        if (addBone(bone)) {
          return true;
        }
      }
      captureIndex += 1;
      return false;
    }
    if (hasSurface) {
      const bone = toCaptureBone({
        bounds: element.getBoundingClientRect(),
        key: `surface-${tag}-${captureIndex}`,
        kind: "surface",
        rootBounds: overlayOrigin,
        style,
      });
      captureIndex += 1;
      if (addBone(bone)) {
        return true;
      }
    }
    return children.some((child) => walk(child));
  };
  const truncated = Array.from(captureRoot.children).some(
    (child) => child instanceof HTMLElement && walk(child),
  );
  return { bones, truncated };
}
function hasSameBones(current: CaptureBone[], next: CaptureBone[]) {
  return (
    current.length === next.length &&
    current.every(
      (bone, index) =>
        bone.key === next[index]?.key &&
        bone.kind === next[index]?.kind &&
        bone.x === next[index]?.x &&
        bone.y === next[index]?.y &&
        bone.width === next[index]?.width &&
        bone.height === next[index]?.height &&
        bone.borderRadius === next[index]?.borderRadius,
    )
  );
}
function Skeleton({
  animation = "shimmer",

  motion,
  as = "div",
  children,
  className,
  height,
  hideContentWhileLoading = true,
  label,
  loading,
  revealDurationMs = DEFAULT_REVEAL_DURATION_MS,
  shape = "block",
  style,
  variant = "default",
  width,
  x,
  y,
  skin: skinProp,
  "aria-hidden": ariaHidden,
  ...props
}: SkeletonProps) {
  const skin = useContentSkin(skinProp);
  const rootRef = React.useRef<HTMLElement>(null);
  const inherited = React.useContext(SkeletonTransitionContext);
  const Content = as === "span" ? "span" : "div";
  const hasChildren = children !== undefined && children !== null;
  const isLoading = loading ?? !hasChildren;
  const {
    reduceMotion,
    motion: timing,
    motionStyle,
  } = useAnimationEngine(undefined, {
    motion: motion ?? inherited.motion,
  });
  const motionEnabled = animation !== "solid" && !reduceMotion;
  const normalizedRevealDuration = normalizeNumber(
    revealDurationMs,
    DEFAULT_REVEAL_DURATION_MS,
    0,
    600,
  );
  const scaledRevealDuration = timing.scaleDuration(normalizedRevealDuration);
  const localRevealPhase = useRevealPhase({
    enabled:
      (hasChildren || loading !== undefined) && motionEnabled && normalizedRevealDuration > 0,
    loading: isLoading,
    revealDurationMs: scaledRevealDuration,
    revealTailMs: 0,
  });
  const revealPhase = inherited.revealPhase === "idle" ? localRevealPhase : inherited.revealPhase;
  const revealing = revealPhase !== "idle";
  const surfaceVisible = isLoading || revealing;
  const hasSemanticLabel =
    props.role !== undefined ||
    props["aria-label"] !== undefined ||
    props["aria-labelledby"] !== undefined;
  const resolvedAriaHidden = ariaHidden ?? (!hasChildren && !hasSemanticLabel ? true : undefined);
  const runtimes = useRevealMotion({
    animatePixels: true,

    timing,
    enabled: motionEnabled,
    phase: revealPhase,
    revealDurationMs: normalizedRevealDuration,
    rootRef,
  });
  return (
    <SkeletonSurface
      skin={skin}
      active={surfaceVisible}
      animation={animation}

      as={as}
      ariaBusy={hasChildren ? isLoading : undefined}
      ariaHidden={resolvedAriaHidden}
      className={cn(skeletonVariants({ variant }), className)}
      height={height}
      htmlProps={{
        ...props,
        "data-variant": variant ?? undefined,
        "data-transition-phase": revealPhase === "idle" ? undefined : revealPhase,
      }}
      loading={isLoading}
      motionEnabled={motionEnabled}
      revealDurationMs={scaledRevealDuration}
      rootRef={rootRef}
      runtimes={runtimes}
      shape={shape}
      slot="skeleton"
      style={withMotionStyle(motionStyle, style)}
      transitionPhase={revealPhase}
      width={width}
      x={x}
      y={y}
    >
      {hasChildren && isLoading && label ? (
        <span className="sr-only" role="status">
          {label}
        </span>
      ) : null}
      <Content
        data-slot={hasChildren ? "skeleton-content" : undefined}
        data-hidden={
          hideContentWhileLoading && (isLoading || revealPhase === "prepare") ? "true" : undefined
        }
        aria-hidden={
          hideContentWhileLoading && (isLoading || revealPhase === "prepare") ? true : undefined
        }
        inert={hideContentWhileLoading && isLoading ? true : undefined}
        className={hasChildren ? "ui-skeleton-content" : undefined}
      >
        {hasChildren ? children : null}
      </Content>
    </SkeletonSurface>
  );
}
function SkeletonBoundary({
  animation = "shimmer",

  motion,
  capture = true,
  captureClassName,
  captureStyle,
  children,
  className,
  contentClassName,
  contentStyle,
  fixture,
  fixtureClassName,
  fixtureStyle,
  label,
  loading,
  maxCapturedBones = DEFAULT_MAX_CAPTURED_BONES,
  name,
  revealDurationMs = DEFAULT_REVEAL_DURATION_MS,
  skin: skinProp,
  style,
  variant = "default",
  ...props
}: SkeletonBoundaryProps) {
  const skin = useContentSkin(skinProp);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const contentRef = React.useRef<HTMLDivElement>(null);
  const [captureResult, setCaptureResult] = React.useState<CaptureResult>({
    bones: [],
    truncated: false,
  });
  const {
    effectiveAnimationEngine,
    reduceMotion,
    motion: timing,
    motionStyle,
  } = useAnimationEngine(undefined, {
    motion,
  });
  const normalizedRevealDuration = normalizeNumber(
    revealDurationMs,
    DEFAULT_REVEAL_DURATION_MS,
    0,
    600,
  );
  const scaledRevealDuration = timing.scaleDuration(normalizedRevealDuration);
  const motionEnabled = animation !== "solid" && !reduceMotion;
  const revealPhase = useRevealPhase({
    enabled: motionEnabled && normalizedRevealDuration > 0,
    loading,
    revealDurationMs: scaledRevealDuration,
    revealTailMs: 0,
  });
  const transitionContext = React.useMemo(() => ({ revealPhase, motion }), [revealPhase, motion]);
  const hasFixture = fixture !== undefined && fixture !== null;
  const shouldCapture = (loading || revealPhase === "prepare") && !hasFixture && capture;
  const hasCaptureSource = !hasFixture;
  const normalizedMaxCapturedBones = normalizeNumber(
    maxCapturedBones,
    DEFAULT_MAX_CAPTURED_BONES,
    1,
    MAX_CAPTURED_BONES,
  );

  const shouldRenderLoadingLayer = loading || revealPhase !== "idle";
  const runtimes = useRevealMotion({
    animatePixels: !hasFixture,

    timing,
    enabled: motionEnabled && !hasFixture,
    phase: revealPhase,
    revealDurationMs: normalizedRevealDuration,
    rootRef,
  });
  React.useLayoutEffect(() => {
    if (!shouldCapture) {
      if (hasFixture || !capture) {
        setCaptureResult((current) =>
          current.bones.length > 0 || current.truncated ? { bones: [], truncated: false } : current,
        );
      }
      return;
    }
    const root = rootRef.current;
    const content = contentRef.current;
    if (!root || !content) {
      return;
    }
    let frameId: number | null = null;
    const measure = () => {
      frameId = null;
      const next = captureBones(content, root, normalizedMaxCapturedBones);
      setCaptureResult((current) =>
        current.truncated === next.truncated && hasSameBones(current.bones, next.bones)
          ? current
          : next,
      );
    };
    const scheduleMeasure = () => {
      if (frameId === null) {
        frameId = window.requestAnimationFrame(measure);
      }
    };
    measure();
    if (typeof ResizeObserver === "undefined") {
      return () => {
        if (frameId !== null) {
          window.cancelAnimationFrame(frameId);
        }
      };
    }
    const observer = new ResizeObserver(scheduleMeasure);
    observer.observe(root);
    observer.observe(content);
    const mutationObserver = new MutationObserver(scheduleMeasure);
    mutationObserver.observe(content, { characterData: true, childList: true, subtree: true });
    return () => {
      observer.disconnect();
      mutationObserver.disconnect();
      if (frameId !== null) {
        window.cancelAnimationFrame(frameId);
      }
    };
  }, [capture, children, hasFixture, normalizedMaxCapturedBones, shouldCapture]);
  const capturedLayer = (
    <div
      data-slot="skeleton-capture-overlay"
      data-transition-phase={revealPhase === "idle" ? undefined : revealPhase}
      className="ui-skeleton-capture-overlay"
      aria-hidden="true"
      style={{ "--skeleton-reveal-duration": `${scaledRevealDuration}ms` } as React.CSSProperties}
    >
      <SkeletonSurface
        active
        skin={skin}
        animation={animation}

        bones={captureResult.bones}
        className={cn(skeletonVariants({ variant }), "ui-skeleton-capture-fill")}
        loading={revealPhase !== "reveal"}
        motionEnabled={motionEnabled}
        revealDurationMs={scaledRevealDuration}
        runtimes={runtimes}
        shape="block"
        slot="skeleton-capture-fill"
        transitionPhase={revealPhase}
      />
    </div>
  );
  return (
    <div
      ref={rootRef}
      data-slot="skeleton-boundary"
      data-variant={variant}
      data-animation-engine={effectiveAnimationEngine}
      data-capture={shouldCapture || undefined}
      data-capture-fallback={
        shouldRenderLoadingLayer && hasCaptureSource && captureResult.bones.length === 0
          ? "true"
          : undefined
      }
      data-capture-limit={shouldCapture ? normalizedMaxCapturedBones : undefined}
      data-capture-truncated={captureResult.truncated || undefined}
      data-captured-bones={captureResult.bones.length}
      data-has-fixture={hasFixture || undefined}
      data-loading={loading}
      data-skeleton-name={name}
      data-state={loading ? "loading" : revealPhase === "idle" ? "ready" : "revealing"}
      data-transition-phase={revealPhase === "idle" ? undefined : revealPhase}
      className={cn(
        skeletonVariants({ variant }),
        "ui-skeleton-boundary",
        shouldRenderLoadingLayer && hasCaptureSource && "ui-skeleton-boundary-capture",
        className,
      )}
      aria-busy={loading}
      style={withMotionStyle(motionStyle, style)}
      {...props}
    >
      {loading ? (
        <span className="sr-only" role="status" aria-busy="true">
          {label ?? `Loading ${name}`}
        </span>
      ) : null}
      {hasFixture ? (
        <>
          <div
            data-slot="skeleton-content"
            data-hidden={loading || revealPhase === "prepare" ? "true" : undefined}
            className={cn("ui-skeleton-boundary-content", contentClassName)}
            style={contentStyle}
            aria-hidden={loading ? true : undefined}
            inert={loading || revealPhase === "prepare" ? true : undefined}
          >
            {children}
          </div>
          {shouldRenderLoadingLayer ? (
            <SkeletonTransitionContext.Provider value={transitionContext}>
              <div
                data-slot="skeleton-fixture"
                data-transition-phase={revealPhase === "idle" ? undefined : revealPhase}
                className={cn("ui-skeleton-fixture", fixtureClassName)}
                style={
                  {
                    ...fixtureStyle,
                    "--skeleton-reveal-duration": `${scaledRevealDuration}ms`,
                  } as React.CSSProperties
                }
                aria-hidden="true"
              >
                {fixture}
              </div>
            </SkeletonTransitionContext.Provider>
          ) : null}
        </>
      ) : (
        <>
          <div
            ref={contentRef}
            data-slot="skeleton-content"
            data-capture-source={capture ? "true" : undefined}
            data-hidden={loading || revealPhase === "prepare" ? "true" : undefined}
            className={cn(
              "ui-skeleton-boundary-content",
              contentClassName,
              loading && "ui-skeleton-capture-content",
              loading && captureClassName,
            )}
            style={{ ...contentStyle, ...(loading ? captureStyle : undefined) }}
            aria-hidden={loading ? true : undefined}
            inert={loading ? true : undefined}
          >
            {children}
          </div>
          {shouldRenderLoadingLayer ? capturedLayer : null}
        </>
      )}
    </div>
  );
}
export { Skeleton, SkeletonBoundary, skeletonVariants };
