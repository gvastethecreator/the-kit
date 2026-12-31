import * as React from "react";
import { useComposedRefs } from "@/lib/compose-refs";
import { useAnimationRunner, type AnimationEngine, type RunAnimation } from "./engine";

const driven = new WeakSet<Animation>();
/** Every element with the hook, so that a piece inside another one answers for itself. */
const roots = new WeakSet<Element>();

/** Hands an animation of the browser to a library: from where it is, to its end. Its curve stays. */
function drive(run: RunAnimation, animation: Animation) {
  if (driven.has(animation) || animation.playState !== "running") return;
  const end = Number(animation.effect?.getComputedTiming().endTime);
  const start = Number(animation.currentTime ?? 0);
  // One without an end stays with the browser.
  if (!Number.isFinite(end) || start >= end) return;
  driven.add(animation);
  animation.pause();
  animation.currentTime = start;
  const left = end - start;
  const tween = run({
    duration: left,
    ease: (part) => part,
    update: (part) => {
      if (animation.playState === "paused") animation.currentTime = start + left * part;
    },
  });
  let first: number | undefined;
  const tick = (time: number) => {
    // The browser cancels it when its value changes again or its element leaves.
    if (animation.playState !== "paused") return tween.stop();
    first ??= time;
    const ms = Math.min(time - first, left);
    tween.seek(ms);
    if (ms < left) return void requestAnimationFrame(tick);
    tween.stop();
    animation.finish();
  };
  requestAnimationFrame(tick);
}

/**
 * For a piece that moves with the transitions of its stylesheet: the chosen library takes each one as it starts, with
 * the time and the curve of the sheet. Without a library the browser goes on, so `css` and `waapi` are the same here.
 * `only` leaves out what does not match it: for a piece that holds things of the app.
 */
export function useEngineTransitions<T extends HTMLElement>(
  choice: AnimationEngine | undefined,
  ref?: React.Ref<T>,
  only?: string,
) {
  const { engine, run } = useAnimationRunner(choice);
  const [state] = React.useState(() => {
    let element: T | null = null;
    let library: RunAnimation | undefined;
    let leave: (() => void) | undefined;
    const update = () => {
      leave?.();
      leave = undefined;
      const root = element;
      const runner = library;
      if (!root || !runner) return;
      const take = (event: Event) => {
        const target = event.target as Element;
        let owner: Element | null = target;
        while (owner && !roots.has(owner)) owner = owner.parentElement;
        if (owner !== root || (only && !target.matches(only))) return;
        for (const animation of target.getAnimations({ subtree: true })) {
          if ((animation.effect as KeyframeEffect | null)?.target === target) {
            drive(runner, animation);
          }
        }
      };
      root.addEventListener("transitionrun", take);
      root.addEventListener("animationstart", take);
      leave = () => {
        root.removeEventListener("transitionrun", take);
        root.removeEventListener("animationstart", take);
      };
    };
    return {
      ref: (next: T | null) => {
        element = next;
        if (next) roots.add(next);
        update();
      },
      use: (next: RunAnimation | undefined) => {
        library = next;
        update();
      },
      /** For one that the piece starts by itself, with `element.animate`. */
      drive: (animation: Animation) => {
        if (library) drive(library, animation);
      },
    };
  });
  React.useEffect(() => {
    state.use(run);
    return () => state.use(undefined);
  }, [state, run]);
  return {
    /** For the root of the piece. */
    root: {
      ref: useComposedRefs(ref, state.ref),
      "data-animation-engine": engine === "css" ? undefined : engine,
    },
    drive: state.drive,
  };
}
