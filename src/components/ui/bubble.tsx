"use client";
import "./bubble.css";
import * as React from "react";
export function Bubble({
  side = "start",
  variant = "soft",
  summary,
  children,
  ...p
}: React.ComponentProps<"div"> & {
  side?: "start" | "end";
  variant?: "soft" | "solid" | "outline";
  summary?: string;
}) {
  return (
    <div data-slot="bubble" data-side={side} data-variant={variant} {...p}>
      {summary ? (
        <details>
          <summary>{summary}</summary>
          {children}
        </details>
      ) : (
        children
      )}
    </div>
  );
}
export function BubbleGroup(p: React.ComponentProps<"div">) {
  return <div data-slot="bubble-group" {...p} />;
}
export function BubbleReaction(p: React.ComponentProps<"button">) {
  return <button type="button" data-slot="bubble-reaction" {...p} />;
}
