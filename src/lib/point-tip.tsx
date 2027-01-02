"use client";
import "./point-tip.css";
import * as React from "react";

type TipSide = "top" | "end";

/** One label for many marks of a drawing. It goes to the one under the pointer or with the focus. */
export function usePointTip() {
  const box = React.useRef<HTMLDivElement>(null);
  const target = React.useRef<Element>(null);
  const side = React.useRef<TipSide>("top");
  const hide = React.useCallback(() => {
    target.current = null;
    if (box.current?.matches?.(":popover-open")) box.current.hidePopover();
  }, []);
  const place = React.useCallback(() => {
    const tip = box.current;
    const mark = target.current;
    if (!tip || !mark) return;
    const at = mark.getBoundingClientRect();
    if (side.current === "end") {
      const back = getComputedStyle(mark).direction === "rtl";
      const x = back ? at.left - tip.offsetWidth - 10 : at.right + 10;
      const y = at.top + at.height / 2 - tip.offsetHeight / 2;
      tip.style.translate = `${x}px ${Math.max(8, Math.min(innerHeight - tip.offsetHeight - 8, y))}px`;
      return;
    }
    const left = at.left + at.width / 2 - tip.offsetWidth / 2;
    const above = at.top - tip.offsetHeight - 8;
    const x = Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, left));
    tip.style.translate = `${x}px ${above < 8 ? at.bottom + 8 : above}px`;
  }, []);
  const show = React.useCallback(
    (mark: Element, text: string, at: TipSide = "top") => {
      const tip = box.current;
      if (!tip?.showPopover) return;
      target.current = mark;
      side.current = at;
      tip.textContent = text;
      tip.toggleAttribute("data-named", text.includes("\n"));
      if (!tip.matches(":popover-open")) tip.showPopover();
      place();
    },
    [place],
  );
  // Its mark can go while it is shown.
  React.useEffect(() => {
    if (target.current && !target.current.isConnected) hide();
  });
  React.useEffect(() => {
    const leave = (event: KeyboardEvent) => {
      if (event.key === "Escape") hide();
    };
    // The focus scrolls the page to show its mark, and the label goes with it.
    const scroll = () => (target.current?.matches(":focus-visible") ? place() : hide());
    addEventListener("scroll", scroll, true);
    addEventListener("keydown", leave);
    return () => {
      removeEventListener("scroll", scroll, true);
      removeEventListener("keydown", leave);
    };
  }, [hide, place]);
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
