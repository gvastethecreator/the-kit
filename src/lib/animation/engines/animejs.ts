import type { AnimationEngineModule } from "../engine";

/** `<AnimationProvider engine="animejs" engines={[animeEngine]}>` */
export const animeEngine: AnimationEngineModule = {
  engine: "animejs",
  load: async () => {
    const { animate } = await import("animejs/animation");
    return ({ duration, ease, update }) => {
      const at = { part: 0 };
      const run = animate(at, {
        part: 1,
        duration,
        ease,
        autoplay: false,
        onUpdate: () => update(at.part),
      });
      return { seek: (ms) => void run.seek(ms), stop: () => void run.cancel() };
    };
  },
};
