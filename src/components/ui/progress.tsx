"use client";
import "./progress.css";
import * as React from "react";
import { useInlineRtl } from "@/hooks/use-inline-direction-change";
import {
  Progress as ProgressPrimitiveRoot,
  ProgressTrack as ProgressPrimitiveTrack,
  ProgressLabel as ProgressPrimitiveLabel,
  ProgressValue as ProgressPrimitiveValue,
} from "@ui-sdk/react/progress";
import {
  dispatchAnimation,
  killEngineTweens,
  useAnimationEngine,
  useEngineRuntimes,
} from "@/lib/animation";
import { cn } from "@/lib/utils";
import type { MotionPreference } from "@/lib/animation/motion";
import { withMotionStyle } from "@/lib/animation/motion-style";
import { skinAttr, useContentSkin, type ContentSkin } from "@/lib/content-skin";
export type ProgressSize = "sm" | "default" | "lg";
type RootProps = Omit<
  React.ComponentProps<typeof ProgressPrimitiveRoot>,
  "value" | "children" | "render" | "locale"
>;
export interface ProgressProps extends RootProps {
  locale?: Intl.LocalesArgument;
  value?: number | null;
  indeterminate?: boolean;
  shape?: "linear" | "circular" | "segmented" | "steps";
  eta?: React.ReactNode;
  stripe?: boolean;
  size?: ProgressSize;
  variant?: "default" | "destructive";
  label?: React.ReactNode;
  showValue?: boolean;
  bufferValue?: number;
  /** Where a line goes, in the unit of `max`: what a limit should have used by today. */
  mark?: number;
  /** The color of what is filled, in a line. */
  color?: string;
  segments?: number;
  orientation?: "horizontal" | "vertical";
  trackClassName?: string;
  indicatorClassName?: string;

  motion?: MotionPreference;
  skin?: ContentSkin;
}
/** The primitive always says it is a progress bar. How much of a limit is used is a meter. */
const asMeter = (props: React.ComponentProps<"div">) => <div {...props} role="meter" />;
const TRACK_HEIGHT: Record<ProgressSize, string> = { sm: "h-0.5", default: "h-1", lg: "h-2" };
const RING_SIZE: Record<ProgressSize, { box: number; stroke: number }> = {
  sm: { box: 16, stroke: 2 },
  default: { box: 20, stroke: 2 },
  lg: { box: 32, stroke: 3 },
};
function ProgressHeader({
  label,
  eta,
  showValue,
}: {
  label?: React.ReactNode;
  eta?: React.ReactNode;
  showValue: boolean;
}) {
  if (label == null && eta == null && !showValue) return null;
  const Label = ProgressPrimitiveLabel;
  const Value = ProgressPrimitiveValue;
  return (
    <div data-slot="progress-header" className="flex items-baseline justify-between gap-3">
      {label != null ? (
        <Label className="text-xs font-medium text-muted-foreground">{label}</Label>
      ) : (
        <span />
      )}
      {eta != null && (
        <span
          data-slot="progress-eta"
          className="ms-auto font-mono text-xs text-muted-foreground tabular-nums"
        >
          {eta}
        </span>
      )}
      {showValue ? <Value className="font-mono text-xs text-foreground tabular-nums" /> : null}
    </div>
  );
}
function Progress({
  value = null,
  indeterminate = false,
  shape = "linear",
  size = "default",
  variant = "default",
  label,
  eta,
  stripe = false,
  showValue = false,
  bufferValue,
  mark,
  color,
  segments,
  orientation = "horizontal",
  locale,
  min = 0,
  max = 100,
  className,
  trackClassName,
  indicatorClassName,

  motion,
  skin: skinProp,
  role,
  ...props
}: ProgressProps) {
  const render = role === "meter" ? asMeter : undefined;
  const {
    effectiveAnimationEngine,
    reduceMotion,
    motion: timing,
    motionStyle,
  } = useAnimationEngine(undefined, { motion });
  const runtimes = useEngineRuntimes(effectiveAnimationEngine, timing);
  const still = reduceMotion;
  const resolvedLocale = React.useMemo(
    () =>
      locale === undefined ? undefined : new Intl.NumberFormat(locale).resolvedOptions().locale,
    [locale],
  );
  const unknown = indeterminate || value === null;
  const count = Math.max(
    1,
    Math.min(100, Math.floor(segments ?? (shape === "segmented" ? 12 : shape === "steps" ? 5 : 1))),
  );
  const rawRatio = value === null ? 0 : ratioOf(value, min, max);
  const ratio = shape === "steps" ? Math.floor(rawRatio * count + 1e-9) / count : rawRatio;
  const trackRef = React.useRef<HTMLDivElement>(null);
  const rtl = useInlineRtl(trackRef, shape !== "circular");
  const fillRef = React.useRef<HTMLDivElement>(null);
  const sweepRef = React.useRef<HTMLDivElement>(null);
  const ringRef = React.useRef<SVGSVGElement>(null);
  const placed = React.useRef(false);
  React.useLayoutEffect(() => {
    const element = fillRef.current;
    if (!element || unknown || shape === "circular") return;
    const instant = still || !placed.current;
    placed.current = true;
    dispatchAnimation(
      instant ? "css" : effectiveAnimationEngine,
      runtimes,
      [{ element, props: instant ? { scaleX: ratio, transition: "none" } : { scaleX: ratio } }],
      { ease: "spring" },
    );
    return () => killEngineTweens(runtimes, element);
  }, [effectiveAnimationEngine, ratio, runtimes, shape, still, unknown]);
  const skin = useContentSkin(skinProp);
  const header = <ProgressHeader label={label} eta={eta} showValue={showValue} />;
  const fillTone =
    variant === "destructive" ? "bg-destructive" : "bg-signal shadow-[0_0_8px_var(--signal-glow)]";
  if (shape === "circular") {
    const { box, stroke } = RING_SIZE[size];
    const radius = (box - stroke) / 2;
    const circumference = 2 * Math.PI * radius;
    const arc = unknown ? 0.28 : ratio;
    return (
      <ProgressPrimitiveRoot
        render={render}
        data-size={size}
        data-skin={skinAttr(skin)}
        data-variant={variant}
        data-mode="circular"
        data-indeterminate={unknown || undefined}
        data-animation-engine={effectiveAnimationEngine}
        value={unknown ? null : value}
        min={min}
        locale={resolvedLocale}
        max={max}
        className={cn("inline-flex items-center gap-2", className)}
        {...props}
        style={withMotionStyle(motionStyle, props.style)}
      >
        <svg
          ref={ringRef}
          aria-hidden="true"
          width={box}
          height={box}
          viewBox={`0 0 ${box} ${box}`}
          className="shrink-0 -rotate-90"
        >
          <circle
            cx={box / 2}
            cy={box / 2}
            r={radius}
            fill="none"
            strokeWidth={stroke}
            className={cn("stroke-(--track)", trackClassName)}
          />
          <circle
            cx={box / 2}
            cy={box / 2}
            r={radius}
            fill="none"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - arc)}
            className={cn(
              variant === "destructive" ? "stroke-destructive" : "stroke-signal",
              "transition-[stroke-dashoffset] duration-(--motion-duration) ease-(--motion-ease-out) motion-reduce:transition-none",
              indicatorClassName,
            )}
          />
        </svg>
        {label != null || eta != null || showValue ? (
          <span className="flex items-baseline gap-2">
            {label != null ? (
              <ProgressPrimitiveLabel className="text-xs font-medium text-muted-foreground">
                {label}
              </ProgressPrimitiveLabel>
            ) : null}
            {eta != null && (
              <span
                data-slot="progress-eta"
                className="font-mono text-xs text-muted-foreground tabular-nums"
              >
                {eta}
              </span>
            )}
            {showValue && !unknown ? (
              <ProgressPrimitiveValue className="font-mono text-xs tabular-nums" />
            ) : null}
          </span>
        ) : null}
      </ProgressPrimitiveRoot>
    );
  }
  const mask =
    count > 1
      ? `repeating-linear-gradient(to right, var(--foreground) 0 calc((100% + 2px) / ${count} - 2px), transparent calc((100% + 2px) / ${count} - 2px) calc((100% + 2px) / ${count}))`
      : undefined;
  const bufferRatio =
    bufferValue === undefined || unknown ? 0 : Math.max(ratio, ratioOf(bufferValue, min, max));
  const track = (
    <ProgressPrimitiveTrack
      ref={trackRef}
      className={cn(
        "relative w-full overflow-hidden rounded-full bg-(--track) shadow-(--well-shadow)",
        rtl && orientation !== "vertical" && "-scale-x-100",
        TRACK_HEIGHT[size],
        trackClassName,
      )}
      style={
        {
          ...(mask && { maskImage: mask, WebkitMaskImage: mask }),
          ...(color && { "--progress-color": color }),
        } as React.CSSProperties
      }
    >
      {bufferRatio > 0 ? (
        <div
          aria-hidden="true"
          data-slot="progress-buffer"
          className="absolute inset-0 origin-left bg-foreground/[calc(14%*var(--track-strength))]"
          style={{ transform: `scaleX(${bufferRatio})` }}
        />
      ) : null}
      {unknown ? (
        <div
          ref={sweepRef}
          aria-hidden="true"
          data-slot="progress-sweep"
          data-striped={stripe || undefined}
          className={cn(
            "absolute inset-y-0 left-0 w-2/5 rounded-full",
            fillTone,
            stripe &&
              "bg-[repeating-linear-gradient(135deg,transparent_0_4px,var(--highlight-color)_4px_6px,transparent_6px_10px)]",
            still && "left-[30%] opacity-60",
            indicatorClassName,
          )}
        />
      ) : (
        <div
          ref={fillRef}
          data-slot="progress-indicator"
          className={cn("absolute inset-0 origin-left rounded-full", fillTone, indicatorClassName)}
        />
      )}
    </ProgressPrimitiveTrack>
  );
  return (
    <ProgressPrimitiveRoot
      render={render}
      data-size={size}
      data-skin={skinAttr(skin)}
      data-variant={variant}
      data-orientation={orientation}
      data-mode={shape}
      data-indeterminate={unknown || undefined}
      data-animation-engine={effectiveAnimationEngine}
      value={unknown ? null : value}
      min={min}
      locale={resolvedLocale}
      max={max}
      className={cn("flex w-full flex-col gap-2", className)}
      {...props}
      style={withMotionStyle(motionStyle, props.style)}
    >
      {header}
      {mark === undefined ? (
        track
      ) : (
        <div data-slot="progress-marked">
          {track}
          <span
            aria-hidden="true"
            data-slot="progress-mark"
            style={{ insetInlineStart: `${ratioOf(mark, min, max) * 100}%` }}
          />
        </div>
      )}
    </ProgressPrimitiveRoot>
  );
}
export { Progress };
const ratioOf = (value: number, min: number, max: number) =>
  max > min ? Math.min(1, Math.max(0, (value - min) / (max - min))) : 0;
