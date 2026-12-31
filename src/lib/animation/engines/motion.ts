import type { AnimationEngineModule } from "../engine";

/** `<AnimationProvider engine="motion" engines={[motionEngine]}>` */
export const motionEngine: AnimationEngineModule = {
  engine: "motion",
  load: async () => {
    const { animate } = await import("motion");
    return ({ duration, ease, update }) => {
      let seek = (_ms: number) => {};
      const run = animate(0, 1, {
        duration: duration / 1000,
        ease,
        driver: (tick) => {
          seek = tick;
          return { start() {}, stop() {}, now: () => 0 };
        },
        onUpdate: update,
      });
      return { seek: (ms) => seek(ms), stop: () => run.stop() };
    };
  },
};
