import * as React from "react";
import { useIsomorphicLayoutEffect, useReducedMotionPreference } from "@/lib/animation/runtime";

interface Spot {
  x: number;
  y: number;
  width: number;
}

/**
 * Takes each child from where it was to where it is now. A child says who it is with `data-travel`.
 * It measures after every render, so a move that starts in the middle of another goes on from there.
 */
export function useTravel(
  container: React.RefObject<HTMLElement | null>,
  { duration = 340, resize = false }: { duration?: number; resize?: boolean } = {},
) {
  const reduce = useReducedMotionPreference();
  const before = React.useRef(new Map<string, Spot>());
  useIsomorphicLayoutEffect(() => {
    const root = container.current;
    if (!root) return;
    const children = [...root.querySelectorAll<HTMLElement>("[data-travel]")];
    const origin = root.getBoundingClientRect();
    const seen = children.map((child) => child.getBoundingClientRect());
    for (const child of children)
      for (const animation of child.getAnimations?.() ?? [])
        if (animation.id === "travel") animation.cancel();
    const after = new Map<string, Spot>();
    const moves: [HTMLElement, Keyframe][] = [];
    children.forEach((child, index) => {
      const name = child.dataset.travel!;
      const box = child.getBoundingClientRect();
      const spot = { x: box.left - origin.left, y: box.top - origin.top, width: box.width };
      after.set(name, spot);
      const old = before.current.get(name);
      if (!old || reduce || child.dataset.held !== undefined) return;
      const x = old.x + seen[index]!.left - box.left - spot.x;
      const y = old.y + seen[index]!.top - box.top - spot.y;
      const wider = resize && Math.abs(old.width - spot.width) > 1;
      if (Math.abs(x) < 1 && Math.abs(y) < 1 && !wider) return;
      moves.push([
        child,
        { transform: `translate(${x}px, ${y}px)`, ...(wider && { width: `${old.width}px` }) },
      ]);
    });
    before.current = after;
    for (const [child, from] of moves)
      child.animate?.(
        [from, { transform: "none", ...(from.width && { width: `${child.offsetWidth}px` }) }],
        { id: "travel", duration, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
      );
  });
}
