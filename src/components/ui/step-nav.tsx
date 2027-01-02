"use client";
import "./step-nav.css";
import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useIsomorphicLayoutEffect } from "@/lib/animation/runtime";
import { SwapText } from "./swap-text";

export type StepNavProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** What it goes through: "Month". */
  label: string;
  previousLabel: string;
  nextLabel: string;
  /** Without it there is nothing before. */
  onPrevious?: () => void;
  /** Without it there is nothing after. */
  onNext?: () => void;
  /** Where you are: a text, or the button of a menu with every place. */
  children: React.ReactNode;
};

/** Previous, where you are, and next. */
export function StepNav({
  label,
  previousLabel,
  nextLabel,
  onPrevious,
  onNext,
  children,
  ...props
}: StepNavProps) {
  const box = React.useRef<HTMLDivElement>(null);
  // The widest place so far keeps its room, so the arrow stays under the pointer.
  const widest = React.useRef(0);
  useIsomorphicLayoutEffect(() => {
    const nav = box.current;
    if (!nav) return;
    const place = nav.children[1];
    if (!(place instanceof HTMLElement)) return;
    place.style.minWidth = "";
    widest.current = Math.max(widest.current, Math.ceil(place.getBoundingClientRect().width));
    const room =
      (nav.parentElement?.clientWidth ?? nav.clientWidth) -
      nav.firstElementChild!.clientWidth -
      nav.lastElementChild!.clientWidth;
    place.style.minWidth = `${Math.min(widest.current, Math.max(0, room))}px`;
  }, [children]);
  const arrow = (name: string, Icon: typeof ChevronLeft, go?: () => void) => (
    <button
      type="button"
      aria-label={name}
      title={name}
      // At an end it stays in reach, so the focus is not lost there.
      aria-disabled={!go || undefined}
      onClick={go}
      data-slot="step-nav-arrow"
    >
      <Icon aria-hidden="true" />
    </button>
  );
  return (
    <div {...props} ref={box} role="group" aria-label={label} data-slot="step-nav">
      {arrow(previousLabel, ChevronLeft, onPrevious)}
      {React.isValidElement(children) ? (
        children
      ) : (
        <span aria-live="polite" aria-atomic="true" data-slot="step-nav-place">
          {typeof children === "string" || typeof children === "number" ? (
            <SwapText>{String(children)}</SwapText>
          ) : (
            children
          )}
        </span>
      )}
      {arrow(nextLabel, ChevronRight, onNext)}
    </div>
  );
}
