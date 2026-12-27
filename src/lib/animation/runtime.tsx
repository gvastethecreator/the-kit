import * as React from "react";
import { createMotion, type MotionPreference, type Motion } from "./motion";
import type { AnimationEngine } from "./types";
export const useIsomorphicLayoutEffect =
  typeof window === "undefined" ? React.useEffect : React.useLayoutEffect;
const mediaQueries = new Map<string, MediaQueryList | null>();
let mediaQuerySource: Window["matchMedia"] | undefined;
function mediaQueryList(query: string) {
  if (mediaQuerySource !== window.matchMedia) {
    mediaQueries.clear();
    mediaQuerySource = window.matchMedia;
  }
  let list = mediaQueries.get(query);
  if (list === undefined) {
    list = typeof window.matchMedia === "function" ? window.matchMedia(query) : null;
    mediaQueries.set(query, list);
  }
  return list;
}
const noMatch = () => false;
function useMediaQuery(query: string) {
  const subscribe = React.useCallback(
    (onChange: () => void) => {
      const list = mediaQueryList(query);
      list?.addEventListener("change", onChange);
      return () => list?.removeEventListener("change", onChange);
    },
    [query],
  );
  const getSnapshot = React.useCallback(() => mediaQueryList(query)?.matches ?? false, [query]);
  return React.useSyncExternalStore(subscribe, getSnapshot, noMatch);
}
export function useReducedMotionPreference() {
  return useMediaQuery("(prefers-reduced-motion: reduce)");
}
export function useFinePointerCapability() {
  return useMediaQuery("(pointer: fine)");
}
export interface MotionResult {
  motion: Motion;
  motionStyle: React.CSSProperties | undefined;
}
export function useMotion(preference?: MotionPreference) {
  const reduce = useReducedMotionPreference();
  const key = JSON.stringify(preference ?? {});
  return React.useMemo(() => {
    const motion = createMotion(reduce ? false : JSON.parse(key));
    return { motion, motionStyle: motion.cssVars as React.CSSProperties };
  }, [key, reduce]);
}
export function useAnimationEngine(
  _choice?: AnimationEngine,
  options?: { motion?: MotionPreference },
) {
  const result = useMotion(options?.motion);
  return {
    ...result,
    animationEngine: "css" as const,
    effectiveAnimationEngine: "css" as const,
    reduceMotion: result.motion.config.reducedMotion,
  };
}
