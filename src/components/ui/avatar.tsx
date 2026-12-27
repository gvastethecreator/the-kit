"use client";
import "./avatar.css";
import * as React from "react";
import {
  Avatar as AvatarPrimitive,
  AvatarImage as AvatarImagePrimitive,
  AvatarFallback as AvatarFallbackPrimitive,
  type AvatarLoadingStatus,
} from "@ui-sdk/react/avatar";
import { cva, type VariantProps } from "class-variance-authority";
import {
  animateFromTo,
  dispatchAnimation,
  killEngineTweens,
  useAnimationEngine,
  useEngineRuntimes,
  withMotionStyle,
  type AnimationEngine,
} from "@/lib/animation";
import { useComposedRefs } from "@/lib/compose-refs";
import { cn } from "@/lib/utils";
import { skinAttr, useContentSkin, type ContentSkin } from "@/lib/content-skin";
import { useLatest } from "@/hooks/use-latest";
import { DEFAULT_MOTION, type Motion, type MotionPreference } from "@/lib/animation/motion";
const avatarVariants = cva(
  "group/avatar relative flex size-(--avatar-d) shrink-0 rounded-full select-none [--avatar-d:32px] data-[shape=square]:rounded-control-sm data-[size=lg]:[--avatar-d:40px] data-[size=sm]:[--avatar-d:24px]",
  {
    variants: {
      variant: {
        default:
          "shadow-[inset_0_0_0_var(--border-size)_color-mix(in_oklab,var(--foreground)_calc(10%*var(--border-strength)),transparent),var(--edge-shade)]",
        muted: "",
        outlined:
          "shadow-[0_0_0_2px_var(--card),0_0_0_calc(2px_+_var(--border-size))_color-mix(in_oklab,var(--foreground)_calc(18%*var(--border-strength)),transparent)]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);
type AvatarMotion = { engine: AnimationEngine; still: boolean; timing: Motion };
const AvatarMotionContext = React.createContext<AvatarMotion>({
  engine: "css",
  still: true,
  timing: DEFAULT_MOTION,
});
const RING_IN_MS = 180;
const RING_OUT_MS = 150;
const IMAGE_IN_MS = 200;
function Avatar({
  className,
  size = "default",
  variant = "default",
  active = false,
  shape = "circle",
  skin: skinProp,

  motion,
  children,
  ...props
}: React.ComponentProps<typeof AvatarPrimitive> & {
  size?: "default" | "sm" | "lg";
  shape?: "circle" | "square";
  skin?: ContentSkin;
  active?: boolean;

  motion?: MotionPreference;
} & VariantProps<typeof avatarVariants>) {
  const skin = useContentSkin(skinProp);
  const ringRef = React.useRef<HTMLSpanElement>(null);
  const initialized = React.useRef(false);
  const {
    effectiveAnimationEngine: engine,
    reduceMotion,
    motion: timing,
    motionStyle,
  } = useAnimationEngine(undefined, { motion });
  const runtimes = useEngineRuntimes(engine, timing);
  const still = reduceMotion;
  const avatarMotion = React.useMemo(() => ({ engine, still, timing }), [engine, still, timing]);
  React.useLayoutEffect(() => {
    const ring = ringRef.current;
    if (!ring) return;
    const instant = still || !initialized.current;
    initialized.current = true;
    if (engine !== "css") ring.style.transition = "none";
    dispatchAnimation(
      instant ? "css" : engine,
      runtimes,
      [{ element: ring, props: { opacity: active ? 1 : 0 } }],
      instant ? { duration: 0 } : { duration: active ? RING_IN_MS : RING_OUT_MS },
    );
    return () => killEngineTweens(runtimes, ring);
  }, [active, engine, runtimes, still]);
  return (
    <AvatarPrimitive
      data-size={size}
      data-shape={shape}
      data-skin={skinAttr(skin)}
      data-variant={variant}
      data-active={active ? "" : undefined}
      data-animation-engine={engine}
      className={cn(avatarVariants({ variant }), className)}
      {...props}
      style={withMotionStyle(motionStyle, props.style)}
    >
      {(state) => (
        <>
          <AvatarMotionContext.Provider value={avatarMotion}>
            <span className="flex size-full overflow-hidden rounded-[inherit]">
              {typeof children === "function" ? children(state) : children}
            </span>
          </AvatarMotionContext.Provider>
          <span
            ref={ringRef}
            aria-hidden="true"
            data-slot="avatar-ring"
            className="pointer-events-none absolute -inset-1 rounded-[inherit] opacity-0 shadow-[0_0_0_2px_var(--signal),0_0_10px_var(--signal-glow)]"
          />
        </>
      )}
    </AvatarPrimitive>
  );
}
function AvatarImage({
  className,
  ref,
  keepMounted = false,
  onLoadingStatusChange,
  ...props
}: React.ComponentProps<typeof AvatarImagePrimitive> & {
  keepMounted?: boolean;
  onLoadingStatusChange?: (status: AvatarLoadingStatus) => void;
}) {
  const imageRef = React.useRef<HTMLImageElement>(null);
  const composedRef = useComposedRefs(ref, imageRef);
  const { engine, still, timing } = React.useContext(AvatarMotionContext);
  const runtimes = useEngineRuntimes(engine, timing);
  const [preloaded, setPreloaded] = React.useState<{
    source: string;
    status: AvatarLoadingStatus;
  }>();
  const source = JSON.stringify([
    props.src,
    props.srcSet,
    props.sizes,
    props.crossOrigin,
    props.referrerPolicy,
  ]);
  const status = preloaded?.source === source ? preloaded.status : "idle";
  const notify = useLatest(onLoadingStatusChange);
  React.useEffect(() => {
    if (keepMounted) return;
    if (!props.src && !props.srcSet) {
      notify.current?.("error");
      return;
    }
    const image = new Image();
    notify.current?.("loading");
    image.onload = () => {
      setPreloaded({ source, status: "loaded" });
      notify.current?.("loaded");
    };
    image.onerror = () => {
      setPreloaded({ source, status: "error" });
      notify.current?.("error");
    };
    if (props.crossOrigin != null) image.crossOrigin = props.crossOrigin || "anonymous";
    if (props.referrerPolicy) image.referrerPolicy = props.referrerPolicy;
    if (props.sizes) image.sizes = props.sizes;
    if (props.srcSet) image.srcset = props.srcSet;
    if (props.src) image.src = props.src;
    return () => {
      image.onload = null;
      image.onerror = null;
    };
  }, [
    source,
    keepMounted,
    notify,
    props.src,
    props.srcSet,
    props.sizes,
    props.crossOrigin,
    props.referrerPolicy,
  ]);
  const [loadingStatus, setLoadingStatus] = React.useState<AvatarLoadingStatus>("idle");
  const fadedRef = React.useRef(false);
  React.useLayoutEffect(() => {
    fadedRef.current = false;
  }, [source, status]);
  React.useLayoutEffect(() => {
    const image = imageRef.current;
    if (
      !image ||
      loadingStatus !== "loaded" ||
      image.getAttribute("data-loading-status") !== "loaded" ||
      still ||
      fadedRef.current
    )
      return;
    fadedRef.current = true;
    animateFromTo(
      engine,
      runtimes,
      image,
      { opacity: 0 },
      { opacity: 1 },
      { duration: IMAGE_IN_MS },
    );
    return () => killEngineTweens(runtimes, image);
  }, [engine, runtimes, still, loadingStatus, source, status]);
  React.useLayoutEffect(() => {
    const image = imageRef.current;
    if (!image) return;
    const read = () => {
      const next = image.getAttribute("data-loading-status") as AvatarLoadingStatus;
      setLoadingStatus(next);
      if (keepMounted) notify.current?.(next);
    };
    read();
    const observer = new MutationObserver(read);
    observer.observe(image, { attributes: true, attributeFilter: ["data-loading-status"] });
    return () => observer.disconnect();
  }, [keepMounted, status, notify, source]);
  if (!keepMounted && status !== "loaded") return null;
  return (
    <AvatarImagePrimitive
      ref={composedRef}
      className={cn(
        "aspect-square size-full object-cover outline-(length:--border-size) outline-offset-[calc(var(--border-size)*-1)] outline-foreground/[calc(10%*var(--border-strength))] outline-solid",
        className,
      )}
      {...props}
    />
  );
}
function AvatarFallback({
  className,
  ...props
}: React.ComponentProps<typeof AvatarFallbackPrimitive>) {
  return (
    <AvatarFallbackPrimitive
      className={cn(
        "flex size-full items-center justify-center rounded-[inherit] bg-muted text-xs font-medium text-muted-foreground uppercase shadow-[inset_0_0_0_var(--border-size)_color-mix(in_oklab,var(--foreground)_calc(12%*var(--border-strength)),transparent),inset_0_1px_0_color-mix(in_oklab,var(--foreground)_8%,transparent)] group-data-[size=lg]/avatar:text-sm group-data-[size=sm]/avatar:text-2xs group-data-[variant=muted]/avatar:shadow-none",
        className,
      )}
      {...props}
    />
  );
}
function AvatarBadge({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="avatar-badge"
      className={cn(
        "absolute right-0 bottom-0 z-(--layer-raised) inline-flex items-center justify-center rounded-full bg-signal text-signal-foreground shadow-[0_0_0_2px_var(--card),0_0_6px_var(--signal-glow)] select-none",
        "group-data-[size=sm]/avatar:size-2 group-data-[size=sm]/avatar:[&>svg]:hidden",
        "group-data-[size=default]/avatar:size-2 group-data-[size=default]/avatar:[&>svg]:hidden",
        "group-data-[size=lg]/avatar:size-3 group-data-[size=lg]/avatar:[&>svg]:size-2",
        className,
      )}
      {...props}
    />
  );
}
function AvatarGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="avatar-group"
      className={cn(
        "group/avatar-group flex [--avatar-overlap:6px] *:not-first:-ms-(--avatar-overlap) has-data-[size=sm]:[--avatar-overlap:4px] *:data-[slot=avatar]:not-last:[mask-image:radial-gradient(circle_calc(var(--avatar-d)/2_+_2px)_at_calc(var(--avatar-d)*1.5_-_var(--avatar-overlap))_50%,transparent_99%,var(--foreground)_100%)]",
        className,
      )}
      {...props}
    />
  );
}
function AvatarGroupCount({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="avatar-group-count"
      className={cn(
        "relative flex size-8 shrink-0 items-center justify-center rounded-full bg-muted font-mono text-2xs text-muted-foreground tabular-nums shadow-[inset_0_0_0_var(--border-size)_color-mix(in_oklab,var(--foreground)_calc(12%*var(--border-strength)),transparent),inset_0_1px_0_color-mix(in_oklab,var(--foreground)_8%,transparent)] group-has-data-[size=lg]/avatar-group:size-10 group-has-data-[size=lg]/avatar-group:text-xs group-has-data-[size=sm]/avatar-group:size-6 [&>svg]:size-4",
        className,
      )}
      {...props}
    />
  );
}
export {
  Avatar,
  AvatarImage,
  AvatarFallback,
  AvatarBadge,
  AvatarGroup,
  AvatarGroupCount,
  avatarVariants,
};
