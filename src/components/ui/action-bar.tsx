"use client";
import "./action-bar.css";
import * as React from "react";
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

/** What to do with the chosen rows. It enters with the first one and leaves with the last one. */
export function ActionBar({ open, count, children, onClose, ...props }: ActionBarProps) {
  // While it leaves, it keeps what it had.
  const [last, keep] = React.useState({ count, children });
  if (open && (last.count !== count || last.children !== children)) keep({ count, children });
  const shown = open ? { count, children } : last;
  // Where the focus was before the bar, to give it back.
  const before = React.useRef<HTMLElement | null>(null);
  return (
    <div
      {...props}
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
        if (event.key !== "Escape" || event.defaultPrevented) return;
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
