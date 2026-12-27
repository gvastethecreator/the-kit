export type MotionPreference =
  | false
  | {
      duration?: number;
      fastDuration?: number;
      reducedMotion?: boolean;
      enter?: { scale?: number; distance?: number };
    };
export function createMotion(preference?: MotionPreference) {
  const p = preference || {};
  const reducedMotion = preference === false || !!p.reducedMotion;
  const duration = reducedMotion ? 0 : Math.max(0, p.duration ?? 200);
  const fastDuration = reducedMotion ? 0 : Math.max(0, p.fastDuration ?? 120);
  const easeCss = "cubic-bezier(.16,1,.3,1)";
  const config = {
    duration,
    fastDuration,
    reducedMotion,
    enter: { distance: 8, scale: 0.98, ...p.enter },
    press: { duration: 60, scale: 1, depth: 1 },
    hover: { lift: 0, scale: 1 },
  };
  const tempo = duration / 200;
  return {
    config,
    tempo,
    easeCss,
    springDurationMs: duration,
    springLinear: easeCss,
    scaleDuration: (ms: number) => Math.round(ms * tempo),
    cssVars: {
      "--motion-duration": duration + "ms",
      "--motion-fast": fastDuration + "ms",
      "--motion-spring-duration": duration + "ms",
      "--motion-press-duration": reducedMotion ? "0ms" : "60ms",
      "--motion-exit": (reducedMotion ? 0 : duration * 0.9) + "ms",
      "--motion-ease": easeCss,
      "--motion-spring": easeCss,
    },
  };
}
export type Motion = ReturnType<typeof createMotion>;
export const DEFAULT_MOTION = createMotion();
