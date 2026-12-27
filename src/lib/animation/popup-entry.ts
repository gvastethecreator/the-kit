import * as React from "react";
import {
  dispatchAnimation,
  killEngineTweens,
  onNextFrame,
  useEngineRuntimes,
  type EngineRuntimes,
} from "./hooks";
import { DEFAULT_MOTION, type Motion, type MotionPreference } from "./motion";
import { useAnimationEngine } from "./runtime";
import type { AnimationEngine } from "./types";
export interface PopupEntryPose {
  opacity?: number;
  x?: number;
  y?: number;
  scale?: number;
  scaleY?: number;
}
export type PopupEntryMode = "css" | "engine" | "instant";
const REST: Required<PopupEntryPose> = { opacity: 1, x: 0, y: 0, scale: 1, scaleY: 1 };
const RELEASED_PROPERTIES = ["opacity", "transform", "transition", "translate", "rotate", "scale"];
export function anchoredEntryPose(
  element: HTMLElement,
  timing: Motion = DEFAULT_MOTION,
): PopupEntryPose {
  const distance = timing.config.enter.distance;
  const side = element.getAttribute("data-custom-side") ?? element.getAttribute("data-side");
  const offset =
    side === "top"
      ? { y: distance }
      : side === "left"
        ? { x: distance }
        : side === "right"
          ? { x: -distance }
          : { y: -distance };
  return { opacity: 0, scale: timing.config.enter.scale, ...offset };
}
export function usePopupEntry({
  from,
  startingStyle = true,
  enabled = true,
  animationEngine,
  motion,
  lifecycle,
}: {
  from: PopupEntryPose | ((element: HTMLElement, timing: Motion) => PopupEntryPose);
  startingStyle?: boolean;
  enabled?: boolean;
  animationEngine?: AnimationEngine;
  motion?: MotionPreference;
  lifecycle?: (element: HTMLElement) => HTMLElement;
}) {
  const {
    effectiveAnimationEngine,
    reduceMotion,
    motion: timing,
    motionStyle,
  } = useAnimationEngine(animationEngine, { motion });
  const runtimes = useEngineRuntimes(effectiveAnimationEngine, timing);
  const mode: PopupEntryMode = reduceMotion
    ? "instant"
    : !enabled
      ? startingStyle
        ? "css"
        : "instant"
      : startingStyle && effectiveAnimationEngine === "css"
        ? "css"
        : "engine";
  const values = { from, engine: effectiveAnimationEngine, mode, runtimes, timing, lifecycle };
  const latest = React.useRef(values);
  React.useInsertionEffect(() => {
    latest.current = values;
  });
  const travel = React.useRef<((from?: PopupEntryPose) => void) | undefined>(undefined);
  const tween = React.useCallback((element: HTMLElement) => {
    let frame = 0;
    let timer = 0;
    let playing: EngineRuntimes | null = null;
    const release = () => {
      if (!playing) return;
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      killEngineTweens(playing, element);
      for (const property of RELEASED_PROPERTIES) element.style.removeProperty(property);
      playing = null;
    };
    return (pose?: PopupEntryPose) => {
      release();
      const { engine, mode, runtimes: active, timing } = latest.current;
      if (!pose || mode === "instant") return;
      playing = active;
      const rest: Record<string, unknown> = {};
      for (const key of Object.keys(pose) as (keyof PopupEntryPose)[])
        rest[key] = [pose[key], REST[key]];
      dispatchAnimation("css", active, [{ element, props: { ...pose, transition: "none" } }]);
      void element.getBoundingClientRect();
      frame = onNextFrame(() => {
        dispatchAnimation(engine, active, [{ element, props: rest }], { ease: "spring" });
      });
      timer = window.setTimeout(release, timing.springDurationMs + 60);
    };
  }, []);
  const ref = React.useCallback(
    (element: HTMLElement | null) => {
      if (!element) return;
      const stateElement = latest.current.lifecycle?.(element) ?? element;
      const move = tween(element);
      const play = () => {
        const { from: pose, mode: current, timing } = latest.current;
        move(
          current !== "engine" ||
            stateElement.hasAttribute("data-instant") ||
            stateElement.hasAttribute("data-group-instant")
            ? undefined
            : typeof pose === "function"
              ? pose(element, timing)
              : pose,
        );
      };
      travel.current = move;
      let open =
        !stateElement.hasAttribute("data-closed") &&
        !stateElement.hasAttribute("data-ending-style");
      if (open) play();
      const observer = new MutationObserver(() => {
        if (
          stateElement.hasAttribute("data-ending-style") ||
          stateElement.hasAttribute("data-closed")
        ) {
          open = false;
          move();
          return;
        }
        const nowOpen = stateElement.hasAttribute("data-open");
        if (nowOpen && !open) play();
        if (nowOpen) open = true;
      });
      observer.observe(stateElement, {
        attributes: true,
        attributeFilter: ["data-ending-style", "data-open", "data-closed"],
      });
      return () => {
        observer.disconnect();
        move();
      };
    },
    [tween],
  );
  return {
    ref,
    travel,
    tween,
    engine: effectiveAnimationEngine,
    mode,
    motion: timing,
    motionStyle,
  };
}
export const popupEntryFrom = (_element: HTMLElement, timing: Motion): PopupEntryPose => ({
  opacity: 0,
  scale: timing.config.enter.scale,
});
export function useMergedRef<T>(
  own: (element: T | null) => (() => void) | void,
  forwarded?: React.Ref<T>,
) {
  return React.useCallback(
    (element: T | null) => {
      const cleanup = own(element);
      if (typeof forwarded === "function") forwarded(element);
      else if (forwarded) (forwarded as React.RefObject<T | null>).current = element;
      return () => {
        cleanup?.();
        if (typeof forwarded === "function") forwarded(null);
        else if (forwarded) (forwarded as React.RefObject<T | null>).current = null;
      };
    },
    [own, forwarded],
  );
}
