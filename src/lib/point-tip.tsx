"use client";
import "./point-tip.css";
import * as React from "react";

type TipSide = "top" | "end";

/** One label for many marks of a drawing. It goes to the one under the pointer or with the focus. */
export function usePointTip() {
  const box = React.useRef<HTMLDivElement>(null);
  const hide = React.useCallback(() => {
    if (box.current?.matches?.(":popover-open")) box.current.hidePopover();
  }, []);
  const show = React.useCallback((target: Element, text: string, side: TipSide = "top") => {
    const tip = box.current;
    if (!tip?.showPopover) return;
    tip.textContent = text;
    if (!tip.matches(":popover-open")) tip.showPopover();
    const at = target.getBoundingClientRect();
    if (side === "end") {
      const back = getComputedStyle(target).direction === "rtl";
      const x = back ? at.left - tip.offsetWidth - 10 : at.right + 10;
      tip.style.translate = `${x}px ${at.top + at.height / 2 - tip.offsetHeight / 2}px`;
      return;
    }
    const left = at.left + at.width / 2 - tip.offsetWidth / 2;
    const above = at.top - tip.offsetHeight - 8;
    const x = Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, left));
    tip.style.translate = `${x}px ${above < 8 ? at.bottom + 8 : above}px`;
  }, []);
  React.useEffect(() => {
    const leave = (event: KeyboardEvent) => {
      if (event.key === "Escape") hide();
    };
    addEventListener("scroll", hide, true);
    addEventListener("keydown", leave);
    return () => {
      removeEventListener("scroll", hide, true);
      removeEventListener("keydown", leave);
    };
  }, [hide]);
  const bind = (text: string, side?: TipSide) => ({
    onPointerEnter: (event: React.PointerEvent) => show(event.currentTarget, text, side),
    onPointerLeave: hide,
    onFocus: (event: React.FocusEvent) => {
      if (event.currentTarget.matches(":focus-visible")) show(event.currentTarget, text, side);
    },
    onBlur: hide,
  });
  return {
    bind,
    hide,
    /** The marks already say it to a screen reader. */
    tip: <div ref={box} popover="manual" aria-hidden="true" data-slot="point-tip" />,
  };
}
