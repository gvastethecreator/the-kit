import * as React from "react";
import { useIsomorphicLayoutEffect, useReducedMotionPreference } from "@/lib/animation/runtime";
import { fadeOut, stopFades } from "./use-morph";

interface Spot {
  node: HTMLElement;
  x: number;
  y: number;
  width: number;
  height: number;
  motion?: Animation;
}

/**
 * Takes each child from where it was to where it is now. A child says who it is with `data-travel`.
 * It measures after every render, so a move that starts in the middle of another goes on from there.
 * What is new comes in where it is, and what goes away fades where it was.
 */
export function useTravel(
  container: React.RefObject<HTMLElement | null>,
  { duration = 340, resize = false }: { duration?: number; resize?: boolean } = {},
) {
  const reduce = useReducedMotionPreference();
  const before = React.useRef(new Map<string, Spot>());
  useIsomorphicLayoutEffect(() => {
    const root = container.current;
    if (!root) return void before.current.clear();
    if (reduce) stopFades(root);
    const children = [...root.querySelectorAll<HTMLElement>(":scope > [data-travel]")];
    const origin = root.getBoundingClientRect();
    const seen = children.map((child) => child.getBoundingClientRect());
    // getAnimations() scans the document's animations for each child.
    const running = children.map((child) => {
      const old = before.current.get(child.dataset.travel!);
      const motion = old?.node === child ? old.motion : undefined;
      return motion?.playState === "running" || motion?.playState === "paused" ? motion : undefined;
    });
    // Only a width animation affects the grid. The list can read its layout directly
    // and keep an ongoing translation when the destination hasn't changed.
    if (resize || reduce) for (const animation of running) animation?.cancel();
    const after = new Map<string, Spot>();
    const moves: (() => void)[] = [];
    children.forEach((child, index) => {
      const name = child.dataset.travel!;
      const box = resize ? child.getBoundingClientRect() : seen[index]!;
      const held = child.dataset.held !== undefined;
      const spot: Spot = {
        motion: resize || reduce ? undefined : running[index],
        node: child,
        x: resize && !held ? box.left - origin.left : child.offsetLeft,
        y: resize && !held ? box.top - origin.top : child.offsetTop,
        width: box.width,
        height: box.height,
      };
      after.set(name, spot);
      const old = before.current.get(name);
      if (reduce || held) return;
      if (!old) {
        if (before.current.size)
          moves.push(() =>
            child.animate?.([{ opacity: 0 }, {}], { id: "mark-entry", duration: 180 }),
          );
        return;
      }
      const motion = running[index];
      if (!resize && old.x === spot.x && old.y === spot.y) return;
      const visible = seen[index]!;
      const x = old.x - spot.x + (motion ? visible.left - origin.left - spot.x : 0);
      const y = old.y - spot.y + (motion ? visible.top - origin.top - spot.y : 0);
      const width = motion ? visible.width : old.width;
      const wider = resize && Math.abs(width - spot.width) > 0.5;
      if (Math.abs(x) < 0.5 && Math.abs(y) < 0.5 && !wider) {
        if (motion) moves.push(() => motion.cancel());
        return;
      }
      moves.push(() => {
        motion?.cancel();
        spot.motion = child.animate?.(
          [
            { transform: `translate(${x}px, ${y}px)`, ...(wider && { width: `${width}px` }) },
            { transform: "none", ...(wider && { width: `${spot.width}px` }) },
          ],
          { id: "travel", duration, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
        );
      });
    });
    if (!reduce)
      for (const [name, { node, x, y, width, height }] of before.current)
        if (!after.has(name))
          fadeOut(node, root, {
            position: "absolute",
            left: `${x}px`,
            top: `${y}px`,
            width: `${width}px`,
            height: `${height}px`,
          });
    before.current = after;
    for (const move of moves) move();
  });
}
