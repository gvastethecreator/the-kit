"use client";
import "./action-bar.css";
import * as React from "react";
import { useIsomorphicLayoutEffect } from "@/lib/animation/runtime";
import { SwapText } from "./swap-text";

export type ActionBarProps = Omit<React.ComponentProps<"div">, "children"> & {
  open: boolean;
  /** How many are chosen: "3 chosen". */
  count: string;
  /** What to do with them. */
  children: React.ReactNode;
  /** Escape inside the bar. */
  onClose?: () => void;
};

const REACH =
  'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), [tabindex]:not([tabindex="-1"])';

/**
 * What to do with the chosen rows. It enters with the first one and leaves with the last one.
 * The arrows go through its buttons.
 */
export function ActionBar({ open, count, children, onClose, ...props }: ActionBarProps) {
  // While it leaves, it keeps what it had.
  const [last, keep] = React.useState({ count, children });
  if (open && (last.count !== count || last.children !== children)) keep({ count, children });
  const shown = open ? { count, children } : last;
  // Where the focus was before the bar, to give it back.
  const before = React.useRef<HTMLElement | null>(null);
  const bar = React.useRef<HTMLDivElement>(null);
  // What was done can empty the bar. The focus does not stay in something that left.
  useIsomorphicLayoutEffect(() => {
    if (open || !bar.current?.contains(document.activeElement)) return;
    if (before.current?.isConnected) before.current.focus();
  }, [open]);
  return (
    <div
      {...props}
      ref={bar}
      role="toolbar"
      aria-label={shown.count}
      inert={!open}
      data-slot="action-bar"
      data-state={open ? "open" : "closed"}
      onFocus={(event) => {
        props.onFocus?.(event);
        const from = event.relatedTarget;
        if (from instanceof HTMLElement && !event.currentTarget.contains(from))
          before.current = from;
      }}
      onKeyDown={(event) => {
        props.onKeyDown?.(event);
        // A menu opened from here is another place, with its own keys.
        const target = event.target as HTMLElement;
        if (event.defaultPrevented || !event.currentTarget.contains(target)) return;
        const forward = getComputedStyle(event.currentTarget).direction === "rtl" ? -1 : 1;
        const step = { ArrowRight: forward, ArrowLeft: -forward, Home: -Infinity, End: Infinity }[
          event.key
        ];
        if (step && !target.matches("input, select, textarea")) {
          const all = [...event.currentTarget.querySelectorAll<HTMLElement>(REACH)];
          const at = all.indexOf(target);
          if (at < 0) return;
          event.preventDefault();
          all[Math.max(0, Math.min(all.length - 1, at + step))]?.focus();
          return;
        }
        if (event.key !== "Escape") return;
        event.stopPropagation();
        onClose?.();
        if (onClose && before.current?.isConnected) before.current.focus();
      }}
    >
      <span role="status" data-slot="action-bar-count">
        <SwapText>{shown.count}</SwapText>
      </span>
      {shown.children}
    </div>
  );
}
