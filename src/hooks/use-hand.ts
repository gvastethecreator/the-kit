import * as React from "react";

/** A little longer than the transition it leaves time for. */
const GLIDE = 180;

/**
 * What a control looks like in a hand. `held` lasts as long as the press. `glide` is a moment after a jump, so the
 * control travels to its new place; the rest of the time it is exactly where its value says, also while a video plays.
 */
export function useHand() {
  const [held, setHeld] = React.useState(false);
  const [gliding, setGliding] = React.useState(false);
  const timer = React.useRef<number | undefined>(undefined);
  React.useEffect(() => () => window.clearTimeout(timer.current), []);
  const glide = () => {
    setGliding(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setGliding(false), GLIDE);
  };
  return {
    glide,
    press: () => {
      setHeld(true);
      glide();
    },
    release: () => setHeld(false),
    /** For the element that has the styles. */
    marks: { "data-held": held || undefined, "data-glide": gliding || undefined },
  };
}

/** The focus goes where the pointer is, without the ring, which is for the keyboard. The first key brings it back. */
export function focusByHand(element: HTMLElement | null) {
  if (!element) return;
  const back = () => {
    delete element.dataset.byHand;
    element.removeEventListener("keydown", back);
    element.removeEventListener("blur", back);
  };
  element.dataset.byHand = "";
  element.focus({ preventScroll: true });
  element.addEventListener("keydown", back);
  element.addEventListener("blur", back);
}
