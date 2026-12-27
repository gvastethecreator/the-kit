"use client";
import "./alert.css";
import * as React from "react";
import { useComposedRefs } from "@/lib/compose-refs";
import {
  readFrame,
  runTimeline,
  useEnginePlayer,
  useIsomorphicLayoutEffect,
} from "@/lib/animation";
import type { MotionPreference } from "@/lib/animation/motion";
import { withMotionStyle } from "@/lib/animation/motion-style";
import { useLatest } from "@/hooks/use-latest";
import { cn } from "@/lib/utils";
import { skinAttr, useContentSkin, type ContentSkin } from "@/lib/content-skin";
export type AlertVariant = "default" | "signal" | "success" | "warning" | "info" | "destructive";
const surface: Record<AlertVariant, string> = {
  default: "",
  signal:
    "bg-[color-mix(in_oklab,color-mix(in_oklab,var(--signal)_6%,var(--card))_var(--surface-alpha),transparent)] shadow-[inset_calc(var(--border-size)*2)_0_0_var(--signal),inset_0_1px_0_color-mix(in_oklab,var(--signal)_16%,transparent),var(--shadow-raised)]",
  success:
    "bg-[color-mix(in_oklab,color-mix(in_oklab,var(--success)_6%,var(--card))_var(--surface-alpha),transparent)] shadow-[inset_calc(var(--border-size)*2)_0_0_var(--success),inset_0_1px_0_color-mix(in_oklab,var(--success)_16%,transparent),var(--shadow-raised)]",
  warning:
    "bg-[color-mix(in_oklab,color-mix(in_oklab,var(--warning)_6%,var(--card))_var(--surface-alpha),transparent)] shadow-[inset_calc(var(--border-size)*2)_0_0_var(--warning),inset_0_1px_0_color-mix(in_oklab,var(--warning)_16%,transparent),var(--shadow-raised)]",
  info: "bg-[color-mix(in_oklab,color-mix(in_oklab,var(--info)_6%,var(--card))_var(--surface-alpha),transparent)] shadow-[inset_calc(var(--border-size)*2)_0_0_var(--info),inset_0_1px_0_color-mix(in_oklab,var(--info)_16%,transparent),var(--shadow-raised)]",
  destructive:
    "bg-[color-mix(in_oklab,color-mix(in_oklab,var(--destructive)_8%,var(--card))_var(--surface-alpha),transparent)] shadow-[inset_calc(var(--border-size)*2)_0_0_var(--destructive),inset_0_1px_0_color-mix(in_oklab,var(--destructive)_20%,transparent),var(--shadow-raised)]",
};
const tone: Record<AlertVariant, string> = {
  default: "bg-muted-foreground",
  signal: "bg-signal shadow-[0_0_8px_var(--signal-glow)]",
  success: "bg-success ",
  warning: "bg-warning ",
  info: "bg-info ",
  destructive: "bg-destructive shadow-[0_0_8px_var(--destructive-glow)]",
};
const iconTone: Record<AlertVariant, string> = {
  default: "text-muted-foreground",
  signal: "text-signal-text",
  success: "text-success-text",
  warning: "text-warning-text",
  info: "text-info-text",
  destructive: "text-destructive-text",
};
function isHydratingPrerender() {
  return (
    typeof document !== "undefined" &&
    document.documentElement.hasAttribute("data-prerender") &&
    !document.documentElement.hasAttribute("data-hydrated")
  );
}
function Alert({
  className,
  style,
  ref,
  variant = "default",
  icon,
  indicator = false,
  action,
  open,
  onDismiss,

  motion,
  children,
  role = "status",
  skin: skinProp,
  ...props
}: React.ComponentProps<"div"> & {
  variant?: AlertVariant;
  skin?: ContentSkin;
  icon?: React.ReactNode;
  indicator?: boolean;
  action?: React.ReactNode;
  open?: boolean;
  onDismiss?: () => void;

  motion?: MotionPreference;
}) {
  const skin = useContentSkin(skinProp);
  const isOpen = open ?? true;
  const [mounted, setMounted] = React.useState(isOpen);
  if (isOpen && !mounted) setMounted(true);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const composedRef = useComposedRefs(rootRef, ref);
  const enteredRef = React.useRef(false);
  const exitCancelRef = React.useRef<(() => void) | null>(null);
  const onDismissRef = useLatest(onDismiss);
  const player = useEnginePlayer(undefined, motion);
  useIsomorphicLayoutEffect(() => {
    const el = rootRef.current;
    exitCancelRef.current?.();
    exitCancelRef.current = null;
    if (!mounted || !el) return;
    if (isOpen) {
      if (enteredRef.current) return;
      enteredRef.current = true;
      player.stop(el);
      if (player.reduceMotion || isHydratingPrerender()) {
        player.set(el, { opacity: 1, y: 0 });
        return;
      }
      player.play(
        el,
        { opacity: 0, y: 6 },
        { opacity: 1, y: 0 },
        { duration: 180, ease: "power2.out" },
      );
      return;
    }
    enteredRef.current = false;
    player.stop(el);
    if (player.reduceMotion) {
      setMounted(false);
      onDismissRef.current?.();
      return;
    }
    const current = readFrame(el);
    player.play(
      el,
      { opacity: Number.isFinite(current.opacity) ? current.opacity : 1, y: current.y },
      { opacity: 0, y: -4 },
      { duration: 140, ease: "power2.out" },
    );
    exitCancelRef.current = runTimeline([
      [
        player.motion.scaleDuration(140),
        () => {
          exitCancelRef.current = null;
          setMounted(false);
          onDismissRef.current?.();
        },
      ],
    ]);
  }, [
    isOpen,
    mounted,
    onDismissRef,
    player.engine,
    player.motion,
    player.play,
    player.reduceMotion,
    player.set,
    player.stop,
  ]);
  useIsomorphicLayoutEffect(() => {
    const el = rootRef.current;
    return () => {
      exitCancelRef.current?.();
      exitCancelRef.current = null;
      player.stop(el);
    };
  }, [player.stop]);
  if (!mounted) return null;
  return (
    <div
      ref={composedRef}
      data-slot="alert"
      data-skin={skinAttr(skin)}
      data-variant={variant}
      data-animation-engine={player.engine}
      role={role}
      className={cn(
        "relative flex w-full items-start gap-3 rounded-surface border surface-card p-[calc(--spacing(4)-var(--border-size))] text-sm text-card-foreground",
        surface[variant],
        className,
      )}
      style={withMotionStyle(player.motionStyle, style)}
      {...props}
    >
      {icon != null || indicator ? (
        <span
          aria-hidden="true"
          data-slot="alert-indicator"
          className={cn(
            "flex h-[1cap] shrink-0 items-center justify-center [&_svg]:size-4",
            iconTone[variant],
          )}
        >
          {icon ?? <span className={cn("size-2 rounded-full", tone[variant])} />}
        </span>
      ) : null}
      <div data-slot="alert-body" className="flex min-w-0 flex-1 flex-col gap-(--field-gap)">
        {children}
      </div>
      {action != null ? (
        <div data-slot="alert-action" className="-my-1 shrink-0 self-center">
          {action}
        </div>
      ) : null}
    </div>
  );
}
function AlertTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-title"
      className={cn("type-trim type-heading leading-5 text-balance text-foreground", className)}
      {...props}
    />
  );
}
function AlertDescription({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-description"
      className={cn("type-trim text-ui text-pretty text-muted-foreground", className)}
      {...props}
    />
  );
}
export { Alert, AlertDescription, AlertTitle };
