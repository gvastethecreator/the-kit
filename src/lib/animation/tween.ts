import * as React from "react";
import {
  commitBeforePaint,
  dispatchAnimation,
  duringFrame,
  killEngineTweens,
  useEngineRuntimes,
  type EngineRuntimes,
} from "./hooks";
import { useAnimationEngine } from "./runtime";
import type { MotionPreference } from "./motion";
import type { AnimationEngine } from "./types";
export type TweenProps = Record<string, unknown>;
export interface TweenOptions {
  duration?: number;
  ease?: string;
  delay?: number;
}
function writeFrame(
  _engine: AnimationEngine,
  runtimes: EngineRuntimes,
  element: Element,
  frame: TweenProps,
) {
  dispatchAnimation("css", runtimes, [{ element, props: { ...frame, transition: "none" } }]);
}
export function setFrame(
  engine: AnimationEngine,
  runtimes: EngineRuntimes,
  element: Element,
  frame: TweenProps,
) {
  killEngineTweens(runtimes, element);
  writeFrame(engine, runtimes, element, frame);
}
export function animateFromTo(
  engine: AnimationEngine,
  runtimes: EngineRuntimes,
  element: Element,
  from: TweenProps,
  to: TweenProps,
  options: TweenOptions = {},
) {
  setFrame(engine, runtimes, element, from);
  commitBeforePaint(element, () =>
    dispatchAnimation(engine, runtimes, [{ element, props: to }], options),
  );
}
export function readFrame(element: Element) {
  const style = getComputedStyle(element);
  const matrix =
    style.transform && style.transform !== "none" && typeof DOMMatrixReadOnly !== "undefined"
      ? new DOMMatrixReadOnly(style.transform)
      : { a: 1, b: 0, c: 0, d: 1, m41: 0, m42: 0 };
  return {
    x: matrix.m41,
    y: matrix.m42,
    scaleX: Math.hypot(matrix.a, matrix.b),
    scaleY: Math.hypot(matrix.c, matrix.d),
    rotateZ: (Math.atan2(matrix.b, matrix.a) * 180) / Math.PI,
    opacity: Number(style.opacity),
  };
}
export function runTimeline(steps: Array<[number, () => void]>, onDone?: () => void): () => void {
  const ordered = [...steps].sort((a, b) => a[0] - b[0]);
  let index = 0;
  let frame = 0;
  let start: number | null = null;
  const tick = (now: number) => {
    const origin = (start ??= now);
    duringFrame(now, () => {
      while (index < ordered.length && ordered[index]![0] <= now - origin) ordered[index++]![1]();
    });
    if (index < ordered.length) frame = requestAnimationFrame(tick);
    else onDone?.();
  };
  frame = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(frame);
}
export function useEnginePlayer(animationEngine?: AnimationEngine, motion?: MotionPreference) {
  const {
    effectiveAnimationEngine: engine,
    reduceMotion,
    motion: timing,
    motionStyle,
  } = useAnimationEngine(animationEngine, { motion });
  const runtimes = useEngineRuntimes(engine, timing);
  const set = React.useCallback(
    (element: Element, props: TweenProps) => setFrame(engine, runtimes, element, props),
    [engine, runtimes],
  );
  const play = React.useCallback(
    (element: Element, from: TweenProps, to: TweenProps, options: TweenOptions = {}) =>
      animateFromTo(engine, runtimes, element, from, to, {
        ...options,
        ease: options.ease ?? "snappy",
      }),
    [engine, runtimes],
  );
  const stop = React.useCallback(
    (...elements: (Element | null | undefined)[]) => killEngineTweens(runtimes, ...elements),
    [runtimes],
  );
  return React.useMemo(
    () => ({ engine, reduceMotion, motion: timing, motionStyle, play, set, stop }),
    [engine, reduceMotion, timing, motionStyle, play, set, stop],
  );
}
