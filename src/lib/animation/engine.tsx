"use client";
import * as React from "react";

/**
 * Who moves a piece that has an `animationEngine`: the browser, with CSS or the Web Animations API, or a library that
 * the app already uses. The curve and the time are the same with all of them.
 */
export const animationEngines = ["css", "waapi", "motion", "gsap", "animejs"] as const;
export type AnimationEngine = (typeof animationEngines)[number];
export type AnimationLibrary = Exclude<AnimationEngine, "css" | "waapi">;

/**
 * Takes `update` from 0 to 1 along `ease`. It does not run on its own: `seek` paints a moment, at once. A library counts
 * from its own last tick, up to two frames before, and CSS from a frame, so the frame says the time to all of them.
 */
export type RunAnimation = (options: {
  /** In milliseconds. */
  duration: number;
  ease: (part: number) => number;
  update: (part: number) => void;
}) => { seek: (ms: number) => void; stop: () => void };

/** A library to choose from. Nothing of it loads until a piece needs it. */
export interface AnimationEngineModule {
  engine: AnimationLibrary;
  load: () => Promise<RunAnimation>;
}

const modules = new Map<AnimationLibrary, AnimationEngineModule["load"]>();
const loaded = new Map<AnimationLibrary, RunAnimation>();
const loading = new Set<AnimationLibrary>();
const missing = new Set<AnimationLibrary>();
const readers = new Set<() => void>();

const isLibrary = (engine: AnimationEngine): engine is AnimationLibrary =>
  engine !== "css" && engine !== "waapi";
const subscribe = (reader: () => void) => {
  readers.add(reader);
  return () => void readers.delete(reader);
};

function load(engine: AnimationLibrary) {
  const get = modules.get(engine);
  if (!get) {
    if (missing.has(engine)) return;
    missing.add(engine);
    // eslint-disable-next-line no-console -- Only who writes the app can fix it.
    console.warn(
      `animationEngine "${engine}" needs its library: add animation-engine-${engine} and give it to the engines of AnimationProvider. It moves with CSS until then.`,
    );
    return;
  }
  if (loading.has(engine) || loaded.has(engine)) return;
  loading.add(engine);
  get()
    .then((run) => {
      loaded.set(engine, run);
      for (const reader of readers) reader();
    })
    // Without a connection it moves with CSS, and the next piece asks again.
    .catch(() => {})
    .finally(() => loading.delete(engine));
}

const FIRST_TOUCH = ["pointerdown", "keydown", "wheel", "touchstart"] as const;
/** Runs it on the first touch, or once the page has loaded and has nothing else to do. */
function whenWanted(run: () => void) {
  let idle = 0;
  const stop = () => {
    for (const type of FIRST_TOUCH) window.removeEventListener(type, go, true);
    window.removeEventListener("load", rest);
    if (typeof cancelIdleCallback === "function") cancelIdleCallback(idle);
    else clearTimeout(idle);
  };
  const go = () => {
    stop();
    run();
  };
  const rest = () => {
    idle =
      typeof requestIdleCallback === "function"
        ? requestIdleCallback(go, { timeout: 3000 })
        : window.setTimeout(go, 1000);
  };
  for (const type of FIRST_TOUCH) {
    window.addEventListener(type, go, { capture: true, passive: true });
  }
  if (document.readyState === "complete") rest();
  else window.addEventListener("load", rest, { once: true });
  return stop;
}

const EngineContext = React.createContext<AnimationEngine>("css");

export interface AnimationProviderProps {
  /** For everything inside. The `animationEngine` of a piece wins. */
  engine?: AnimationEngine;
  /** The libraries of the app: `[gsapEngine]`. `css` and `waapi` need none. */
  engines?: readonly AnimationEngineModule[];
  children?: React.ReactNode;
}
export function AnimationProvider({ engine, engines, children }: AnimationProviderProps) {
  const inherited = React.useContext(EngineContext);
  // Before the pieces inside ask for theirs. The first one of each library stays.
  for (const each of engines ?? []) {
    if (!modules.has(each.engine)) modules.set(each.engine, each.load);
  }
  return <EngineContext.Provider value={engine ?? inherited}>{children}</EngineContext.Provider>;
}

const eases = new Map<string, (part: number) => number>();
/** `cubic-bezier()` and an even `linear()`, as a function for a library. */
function readEase(css: string) {
  const known = eases.get(css);
  if (known) return known;
  const points = (css.match(/-?\d*\.?\d+/g) ?? []).map(Number);
  let ease = (part: number) => part;
  if (css.startsWith("linear(") && points.length > 1) {
    ease = (part) => {
      const at = Math.min(1, Math.max(0, part)) * (points.length - 1);
      const index = Math.min(points.length - 2, Math.floor(at));
      return points[index]! + (points[index + 1]! - points[index]!) * (at - index);
    };
  } else if (css.startsWith("cubic-bezier(") && points.length === 4) {
    const [x1, y1, x2, y2] = points as [number, number, number, number];
    const along = (a: number, b: number, t: number) =>
      3 * a * t * (1 - t) ** 2 + 3 * b * t ** 2 * (1 - t) + t ** 3;
    ease = (part) => {
      if (part <= 0 || part >= 1) return part <= 0 ? 0 : 1;
      let [low, high] = [0, 1];
      for (let i = 0; i < 24; i++) {
        const middle = (low + high) / 2;
        if (along(x1, x2, middle) < part) low = middle;
        else high = middle;
      }
      return along(y1, y2, (low + high) / 2);
    };
  }
  eases.set(css, ease);
  return ease;
}

const NUMBER = /-?\d*\.?\d+(?:e[-+]?\d+)?/gi;
/** Between two values with the same shape: "0px" and "12px", or two matrices. */
function between(from: string, to: string, part: number) {
  const start = from.match(NUMBER) ?? [];
  let index = 0;
  return to.replace(NUMBER, (end) => {
    const first = Number(start[index++] ?? end);
    return String(first + (Number(end) - first) * part);
  });
}

interface Track {
  now: () => string;
  stop: () => void;
}
/** What moves now, by element and by property. */
const tracks = new WeakMap<Element, Map<string, Track>>();

export interface AnimationPlayer {
  /** The one that moves things now: `css` while a library loads. */
  engine: AnimationEngine;
  /**
   * Moves properties from one value to another. After it, the element has the value of its styles again. One that was
   * still moving goes on from where it is.
   */
  play: (
    element: HTMLElement,
    values: Record<string, readonly [from: string, to: string]>,
    options: { duration: number; ease: string },
  ) => void;
  /** Leaves a property with the value of its styles, and says where it was if it was moving. */
  stop: (element: HTMLElement, property: string) => string | undefined;
}

function stop(element: HTMLElement, property: string) {
  const moving = tracks.get(element);
  const track = moving?.get(property);
  if (!track) return undefined;
  const now = track.now();
  track.stop();
  moving!.delete(property);
  return now;
}

function play(
  run: RunAnimation | undefined,
  element: HTMLElement,
  property: string,
  [from, to]: readonly [string, string],
  { duration, ease }: { duration: number; ease: string },
) {
  const start = stop(element, property) ?? from;
  if (duration <= 0 || start === to) return;
  const moving = tracks.get(element) ?? new Map<string, Track>();
  tracks.set(element, moving);
  const { style } = element;
  if (!run) {
    if (typeof element.animate !== "function") return;
    const animation = element.animate({ [property]: [start, to] }, { duration, easing: ease });
    const track: Track = {
      now: () => getComputedStyle(element).getPropertyValue(property),
      stop: () => animation.cancel(),
    };
    animation.onfinish = () => moving.get(property) === track && moving.delete(property);
    moving.set(property, track);
    return;
  }
  const rest = style.getPropertyValue(property);
  let written = "";
  const write = (value: string) => {
    style.setProperty(property, value);
    written = style.getPropertyValue(property);
  };
  write(start);
  let done = false;
  const leave = () => {
    done = true;
    // Another value there is newer than this one.
    if (style.getPropertyValue(property) !== written) return;
    if (rest) style.setProperty(property, rest);
    else style.removeProperty(property);
  };
  let animation: ReturnType<RunAnimation> | undefined;
  let frame = 0;
  const track: Track = {
    now: () => written,
    stop: () => {
      leave();
      cancelAnimationFrame(frame);
      animation?.stop();
    },
  };
  moving.set(property, track);
  frame = requestAnimationFrame((startTime) => {
    animation = run({
      duration,
      ease: readEase(ease),
      update: (part) => {
        if (!done) write(between(start, to, part));
      },
    });
    const paint = (time: number) => {
      const ms = Math.min(time - startTime, duration);
      animation!.seek(ms);
      if (ms < duration) frame = requestAnimationFrame(paint);
      else stop(element, property);
    };
    frame = requestAnimationFrame(paint);
  });
}

/** The engine that moves a piece now, and what runs it when it is a library. It is `css` while that one loads. */
export function useAnimationRunner(choice?: AnimationEngine): {
  engine: AnimationEngine;
  run: RunAnimation | undefined;
} {
  const inherited = React.useContext(EngineContext);
  const wanted = choice ?? inherited;
  const library = isLibrary(wanted) ? wanted : undefined;
  const run = React.useSyncExternalStore(
    subscribe,
    () => library && loaded.get(library),
    () => undefined,
  );
  React.useEffect(
    () => (library && !run ? whenWanted(() => load(library)) : undefined),
    [library, run],
  );
  return { engine: library && !run ? "css" : wanted, run };
}

/** For a piece: its `animationEngine`, or the one of the nearest `AnimationProvider`, or `css`. */
export function useAnimationPlayer(choice?: AnimationEngine): AnimationPlayer {
  const { engine, run } = useAnimationRunner(choice);
  const player = React.useMemo(() => {
    const touched = new Set<HTMLElement>();
    return {
      engine,
      touched,
      stop,
      play: ((element, values, options) => {
        touched.add(element);
        for (const [property, ends] of Object.entries(values)) {
          play(run, element, property, ends, options);
        }
      }) satisfies AnimationPlayer["play"],
    };
  }, [engine, run]);
  // Nothing goes on when the piece leaves or changes its engine.
  React.useEffect(
    () => () => {
      for (const element of player.touched) {
        for (const property of tracks.get(element)?.keys() ?? []) stop(element, property);
      }
      player.touched.clear();
    },
    [player],
  );
  return player;
}
