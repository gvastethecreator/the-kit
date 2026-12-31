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
    rise = React.useRef<Animation>(null),
    [away, set] = React.useState(false),
    [live, start] = React.useState(false);
  function measure() {
    const v = view.current!,
      b = body.current!,
      top = v.getBoundingClientRect().top;
    // Messages on their way make scrollHeight longer. Their own height does not change.
    const last = b.offsetTop + b.offsetHeight + parseFloat(getComputedStyle(v).paddingBottom);
    stick.current = last - v.scrollTop - v.clientHeight < 6;
    set(!stick.current);
    const first = Array.from(b.children).find(
      (child) => child.getBoundingClientRect().bottom > top,
    );
    anchor.current = first ? { el: first, y: first.getBoundingClientRect().top - top } : null;
  }
  function still() {
    return matchMedia("(prefers-reduced-motion: reduce)").matches;
  }
  function end() {
    const v = view.current!,
      b = body.current!;
    // Where the messages are seen now, also when they are still on their way.
    const from = b.getBoundingClientRect().top;
    rise.current?.cancel();
    v.scrollTop = v.scrollHeight;
    const way = from - b.getBoundingClientRect().top;
    if (live && way > 0 && !still())
      rise.current = b.animate(
        { translate: [`0 ${Math.min(way, v.clientHeight)}px`, "0 0"] },
        { duration: 260, easing: "cubic-bezier(0.16, 1, 0.3, 1)" },
      );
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
  const latest = React.useRef(adjust);
  React.useLayoutEffect(() => {
    latest.current = adjust;
  });
  React.useLayoutEffect(() => {
    const o = new ResizeObserver(() => latest.current());
    o.observe(body.current!);
    o.observe(view.current!);
    return () => o.disconnect();
  }, []);
  React.useEffect(() => start(true), []);
  return (
    <div data-slot="message-scroller" data-live={live || undefined} {...p}>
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
      <button
        type="button"
        hidden={!away}
        onClick={() => {
          end();
          view.current?.focus({ preventScroll: true });
        }}
      >
        {jumpLabel}
        <svg
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M8 3v10M4 9l4 4 4-4" />
        </svg>
      </button>
    </div>
  );
}
