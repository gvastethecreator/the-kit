import * as React from "react";
import { useLatest } from "@/hooks/use-latest";

/** A wheel that counts lines moves this many pixels for each one. */
const LINE = 16;

export interface WheelTurn {
  x: number;
  y: number;
  /** How much it zooms, or null if it moves. A trackpad pinch arrives as a wheel with Ctrl. */
  zoom: number | null;
  clientX: number;
  clientY: number;
}

/** React listens to the wheel in a way that cannot stop the page. Return false to let the page have it. */
export function useWheel(onTurn: (turn: WheelTurn) => boolean | void) {
  const latest = useLatest(onTurn);
  return React.useCallback(
    (node: HTMLElement | null) => {
      if (!node) return;
      const turn = (event: WheelEvent) => {
        const unit = [1, LINE, node.clientHeight][event.deltaMode] ?? 1;
        const by = Math.min(300, Math.max(-300, event.deltaY * unit));
        const zoom = event.ctrlKey || event.metaKey ? Math.exp(-by * 0.006) : null;
        const sideways = event.shiftKey && !event.deltaX;
        const used = latest.current({
          x: (sideways ? event.deltaY : event.deltaX) * unit,
          y: sideways ? 0 : event.deltaY * unit,
          zoom,
          clientX: event.clientX,
          clientY: event.clientY,
        });
        if (used !== false) event.preventDefault();
      };
      node.addEventListener("wheel", turn, { passive: false });
      return () => node.removeEventListener("wheel", turn);
    },
    [latest],
  );
}
