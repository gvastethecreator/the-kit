import * as React from "react";
import { useIsomorphicLayoutEffect, useReducedMotionPreference } from "@/lib/animation/runtime";

const EASING = "cubic-bezier(0.16, 1, 0.3, 1)";

/** Leaves a copy where something was, only to be seen while it goes. */
export function fadeOut(node: Element, parent: Element, place?: Partial<CSSStyleDeclaration>) {
  if (!parent.isConnected || !("animate" in node)) return;
  const copy = node.cloneNode(true) as HTMLElement;
  for (const name of ["data-travel", "data-morph"]) copy.removeAttribute(name);
  copy.setAttribute("aria-hidden", "true");
  copy.setAttribute("inert", "");
  Object.assign(copy.style, place, { pointerEvents: "none" });
  parent.append(copy);
  const exit = copy.animate([{}, { opacity: 0 }], {
    id: "mark-exit",
    duration: 150,
    fill: "forwards",
  });
  exit.onfinish = exit.oncancel = () => copy.remove();
}

export function stopFades(root: HTMLElement) {
  for (const motion of root.getAnimations?.({ subtree: true }) ?? [])
    if (motion.id === "mark-exit" || motion.id === "mark-entry") motion.cancel();
}

interface Mark {
  node: HTMLElement | SVGPathElement;
  parent: Element | null;
  values: Record<string, string>;
  motion?: Animation;
}

/**
 * Takes the size and the place of each mark from what they were to what they are now. A mark says
 * who it is with `data-morph`. Unlike a CSS transition, it also works when the order changes and
 * React takes the element to another place. `parts` says what moves in each kind of mark.
 */
export function useMorph(
  container: React.RefObject<HTMLElement | null>,
  parts: Readonly<Record<string, readonly string[]>>,
  /** With another one, everything goes straight to its place: the room changed, not the data. */
  room?: unknown,
  { fade = true, duration = 500 }: { fade?: boolean; duration?: number } = {},
) {
  const reduce = useReducedMotionPreference();
  const before = React.useRef<{ room: unknown; marks: Map<string, Mark> }>(undefined);
  useIsomorphicLayoutEffect(() => {
    const root = container.current;
    if (!root) return void (before.current = undefined);
    if (reduce) stopFades(root);
    const last = before.current;
    // Read every interrupted mark before starting any new animation. Otherwise each
    // bar can force another layout of the entire list.
    const moves: (() => void)[] = [];
    const still = reduce || !last || last.room !== room;
    const marks = new Map<string, Mark>();
    before.current = { room, marks };
    for (const [selector, names] of Object.entries(parts))
      for (const node of root.querySelectorAll<Mark["node"]>(`${selector}[data-morph]`)) {
        const key = selector + node.dataset.morph;
        const values = Object.fromEntries(
          names.map((name) => [
            name,
            name === "d"
              ? `path("${node.getAttribute("d")}")`
              : node.style[name as "width"] || "0px",
          ]),
        );
        const old = last?.marks.get(key);
        const motion = old?.node === node ? old.motion : undefined;
        const running =
          motion?.playState === "running" || motion?.playState === "paused" ? motion : undefined;
        const mark: Mark = { node, parent: node.parentElement, values, motion: running };
        marks.set(key, mark);
        if (!node.animate) continue;
        if (
          old?.node === node &&
          !still &&
          names.every((name) => old.values[name] === values[name])
        )
          continue;
        // In the middle of a move it goes on from where it is seen.
        const from =
          running &&
          Object.fromEntries(names.map((name) => [name, getComputedStyle(node)[name as "width"]]));
        moves.push(() => {
          running?.cancel();
          if (still) return;
          if (old)
            mark.motion = node.animate([from ?? old.values, values], {
              id: "morph",
              duration,
              easing: EASING,
            });
          else if (fade) node.animate([{ opacity: 0 }, {}], { id: "mark-entry", duration: 180 });
        });
      }
    for (const move of moves) move();
    if (still || !fade) return;
    for (const [key, { node, parent }] of last.marks)
      if (!marks.has(key) && parent) fadeOut(node, parent);
  });
}
