import type { AnimationEngineModule } from "../engine";

/** `<AnimationProvider engine="gsap" engines={[gsapEngine]}>` */
export const gsapEngine: AnimationEngineModule = {
  engine: "gsap",
  load: async () => {
    const { gsap } = await import("gsap");
    return ({ duration, ease, update }) => {
      const at = { part: 0 };
      const tween = gsap.to(at, {
        part: 1,
        duration: duration / 1000,
        ease,
        paused: true,
        onUpdate: () => update(at.part),
      });
      return { seek: (ms) => void tween.time(ms / 1000), stop: () => void tween.kill() };
    };
  },
};
