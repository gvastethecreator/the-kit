import * as React from "react";
import { commitBeforePaint, dispatchAnimation, killEngineTweens, useEngineRuntimes } from "./hooks";
import type { MotionPreference } from "./motion";
import { useAnimationEngine } from "./runtime";
import type { AnimationEngine } from "./types";
export type SelectionMotionProps = {
  animationEngine?: AnimationEngine;
  motion?: MotionPreference;
  mark?: "scale" | "slide" | "none";
};
function restFrame(active: boolean, mark: SelectionMotionProps["mark"]) {
  return {
    opacity: active ? 1 : 0,
    scale: !active && mark === "scale" ? 0.72 : 1,
    y: !active && mark === "slide" ? 4 : 0,
  };
}
export function SelectionFeedback({
  active,
  mark = "scale",
  motion,
  animationEngine,
  children,
  className,
}: React.PropsWithChildren<SelectionMotionProps & { active: boolean; className?: string }>) {
  const ref = React.useRef<HTMLSpanElement>(null);
  const previous = React.useRef(active);
  const [initialStyle] = React.useState<React.CSSProperties>(() => {
    const rest = restFrame(active, mark);
    return { opacity: rest.opacity, transform: `translateY(${rest.y}px) scale(${rest.scale})` };
  });
  const {
    effectiveAnimationEngine,
    reduceMotion,
    motion: timing,
  } = useAnimationEngine(animationEngine, { motion });
  const runtimes = useEngineRuntimes(effectiveAnimationEngine, timing);
  const mounted = React.useRef(false);
  React.useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const changed = previous.current !== active;
    previous.current = active;
    const first = !mounted.current;
    mounted.current = true;
    const target = restFrame(active, mark);
    if (!changed || reduceMotion || mark === "none") {
      if (first) return;
      killEngineTweens(runtimes, element);
      element.style.transition = "none";
      element.style.opacity = String(target.opacity);
      element.style.transform = `translateY(${target.y}px) scale(${target.scale})`;
      return;
    }
    const computed = getComputedStyle(element);
    const currentTransform = computed.transform;
    const currentOpacity = computed.opacity;
    killEngineTweens(runtimes, element);
    const matrix = /^matrix\(([^)]+)\)/.exec(currentTransform)?.[1]?.split(",").map(Number);
    commitBeforePaint(element, () => {
      element.style.transition = "none";
      element.style.transform = `translateY(${matrix?.[5] ?? 0}px) scale(${matrix?.[0] ?? 1})`;
      element.style.opacity = currentOpacity;
      dispatchAnimation(effectiveAnimationEngine, runtimes, [{ element, props: target }], {
        duration: 180,
        ease: "power2.out",
      });
    });
  }, [active, mark, reduceMotion, effectiveAnimationEngine, runtimes]);
  React.useEffect(() => {
    const element = ref.current;
    return () => killEngineTweens(runtimes, element);
  }, [runtimes]);
  return (
    <span
      ref={ref}
      aria-hidden="true"
      data-slot="selection-feedback"
      data-animation-engine={effectiveAnimationEngine}
      className={className}
      style={initialStyle}
    >
      {children}
    </span>
  );
}
