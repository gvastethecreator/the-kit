"use client";
import "./message-scroller.css";
import * as React from "react";
export function MessageScroller({
  children,
  label,
  jumpLabel = "Latest",
  ...p
}: React.ComponentProps<"div"> & { label: string; jumpLabel?: string }) {
  const view = React.useRef<HTMLDivElement>(null),
    body = React.useRef<HTMLDivElement>(null);
  const stick = React.useRef(true),
    anchor = React.useRef<{ el: Element; y: number } | null>(null),
    [away, set] = React.useState(false);
  function measure() {
    const v = view.current!,
      top = v.getBoundingClientRect().top;
    stick.current = v.scrollHeight - v.scrollTop - v.clientHeight < 6;
    set(!stick.current);
    const first = Array.from(body.current!.children).find(
      (child) => child.getBoundingClientRect().bottom > top,
    );
    anchor.current = first ? { el: first, y: first.getBoundingClientRect().top - top } : null;
  }
  function end() {
    const v = view.current!;
    v.scrollTop = v.scrollHeight;
    measure();
  }
  function adjust() {
    const v = view.current!,
      old = anchor.current;
    if (stick.current) end();
    else if (old && old.el.isConnected) {
      v.scrollTop += old.el.getBoundingClientRect().top - v.getBoundingClientRect().top - old.y;
      measure();
    }
  }
  React.useLayoutEffect(() => {
    adjust();
  }, [children]);
  React.useLayoutEffect(() => {
    const o = new ResizeObserver(adjust);
    o.observe(body.current!);
    o.observe(view.current!);
    return () => o.disconnect();
  }, []);
  return (
    <div data-slot="message-scroller" {...p}>
      <div
        ref={view}
        role="log"
        aria-label={label}
        aria-relevant="additions"
        tabIndex={0}
        onScroll={measure}
      >
        <div ref={body}>{children}</div>
      </div>
      {away && (
        <button
          type="button"
          onClick={() => {
            end();
            view.current?.focus({ preventScroll: true });
          }}
        >
          {jumpLabel} ↓
        </button>
      )}
    </div>
  );
}
