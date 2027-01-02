import * as React from "react";

/**
 * One stop for Tab in a group of many marks, and the arrows inside. `across` is how far the
 * arrow to the side goes, and `down` how far the one below.
 */
export function useRove(count: number, start: number, across: number, down: number) {
  const [chosen, choose] = React.useState<number>();
  const stop = Math.max(0, Math.min(count - 1, chosen ?? start));
  return {
    item: (index: number) => ({
      tabIndex: index === stop ? 0 : -1,
      "data-rove": index,
      onFocus: () => choose(index),
    }),
    onKeyDown: (event: React.KeyboardEvent<HTMLElement>) => {
      const forward = getComputedStyle(event.currentTarget).direction === "rtl" ? -1 : 1;
      const move = {
        ArrowRight: across * forward,
        ArrowLeft: -across * forward,
        ArrowDown: down,
        ArrowUp: -down,
        Home: -count,
        End: count,
      }[event.key];
      if (!move) return;
      event.preventDefault();
      const to = stop + move;
      const far = event.key === "Home" || event.key === "End";
      if (!far && (to < 0 || to >= count)) return;
      const next = Math.max(0, Math.min(count - 1, to));
      choose(next);
      event.currentTarget.querySelector<HTMLElement>(`[data-rove="${next}"]`)?.focus();
    },
  };
}
