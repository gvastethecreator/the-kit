import * as React from "react";
import { DEFAULT_MOTION, type Motion } from "./motion";
import type { AnimationEngine } from "./types";
let callbackFrame: number | null = null;
export function duringFrame<T>(time: number, run: () => T): T {
  const previous = callbackFrame;
  callbackFrame = time;
  try {
    return run();
  } finally {
    callbackFrame = previous;
  }
}
export function onNextFrame(run: () => void): number {
  return requestAnimationFrame((time) => duringFrame(time, run));
}
const commits = new Map<Element, () => void>();
function runCommits() {
  const entries = [...commits];
  commits.clear();
  for (const doc of new Set(entries.map(([element]) => element.ownerDocument))) {
    doc.body?.getBoundingClientRect();
  }
  for (const [, write] of entries) write();
}
export function commitBeforePaint(element: Element, write: () => void) {
  if (!commits.size) queueMicrotask(runCommits);
  commits.set(element, write);
}
export interface AnimationTarget {
  element: Element;
  props: Record<string, unknown>;
}
function hasTransformProps(props: Record<string, unknown>) {
  return (
    "transformPerspective" in props ||
    "perspective" in props ||
    "rotateX" in props ||
    "rotateY" in props ||
    "rotateZ" in props ||
    "skewX" in props ||
    "skewY" in props ||
    "x" in props ||
    "y" in props ||
    "scale" in props ||
    "scaleX" in props ||
    "scaleY" in props ||
    "translateX" in props ||
    "translateY" in props
  );
}
function createTransformValue(props: Record<string, unknown>) {
  const transformParts: string[] = [];
  const perspective = (props.transformPerspective ?? props.perspective) as number | undefined;
  if (perspective != null) transformParts.push(`perspective(${perspective}px)`);
  if ("rotateX" in props) transformParts.push(`rotateX(${props.rotateX as number}deg)`);
  if ("rotateY" in props) transformParts.push(`rotateY(${props.rotateY as number}deg)`);
  if ("rotateZ" in props) transformParts.push(`rotateZ(${props.rotateZ as number}deg)`);
  const x = (props.x ?? props.translateX ?? 0) as number;
  const y = (props.y ?? props.translateY ?? 0) as number;
  const scale = (props.scale ?? 1) as number;
  if (x !== 0 || y !== 0) transformParts.push(`translate3d(${x}px, ${y}px, 0)`);
  if (scale !== 1) transformParts.push(`scale(${scale})`);
  if ("scaleX" in props) transformParts.push(`scaleX(${props.scaleX as number})`);
  if ("scaleY" in props) transformParts.push(`scaleY(${props.scaleY as number})`);
  if ("skewX" in props) transformParts.push(`skewX(${props.skewX as number}deg)`);
  if ("skewY" in props) transformParts.push(`skewY(${props.skewY as number}deg)`);
  return transformParts.join(" ") || "none";
}
export type EngineRuntimes = { timing: Motion };
export function useEngineRuntimes(_engine: AnimationEngine, timing = DEFAULT_MOTION) {
  return React.useMemo(() => ({ timing }), [timing]);
}
export function dispatchAnimation(
  _engine: AnimationEngine,
  { timing }: EngineRuntimes,
  targets: AnimationTarget[],
  options?: { duration?: number; ease?: string; delay?: number },
) {
  const duration = timing.config.reducedMotion ? 0 : (options?.duration ?? timing.config.duration);
  const easing = options?.ease === "linear" ? "linear" : timing.easeCss;
  const spec = duration + "ms " + easing + " " + (options?.delay ?? 0) + "ms";
  for (const { element, props: values } of targets) {
    commits.delete(element);
    const props = Object.fromEntries(
      Object.entries(values).map(([k, v]) => [k, Array.isArray(v) ? v.at(-1) : v]),
    );
    const s = (element as HTMLElement).style;
    s.transition = String(
      props.transition ?? (duration ? "opacity " + spec + ", transform " + spec : "none"),
    );
    if (hasTransformProps(props)) s.transform = createTransformValue(props);
    for (const k of ["opacity", "filter", "boxShadow", "transform"] as const)
      if (k in props) s[k] = String(props[k]);
  }
}
export function killEngineTweens(
  _runtime: EngineRuntimes,
  ...elements: (Element | null | undefined)[]
) {
  for (const element of elements)
    if (element) {
      commits.delete(element);
      const s = (element as HTMLElement).style;
      if (s.transition && s.transition !== "none") {
        const current = getComputedStyle(element);
        const t = current.transform,
          o = current.opacity;
        if (s.transform) s.transform = t;
        if (s.opacity) s.opacity = o;
        s.transition = "none";
      }
    }
}
