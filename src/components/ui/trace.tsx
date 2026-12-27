"use client";
import "./trace.css";
import type * as React from "react";
export function Trace(p: React.ComponentProps<"ol">) {
  return <ol data-slot="trace" {...p} />;
}
export function TraceLine({
  state = "done",
  ...p
}: React.ComponentProps<"div"> & { state?: "done" | "pending" | "error" }) {
  return <div data-slot="trace-line" data-state={state} {...p} />;
}
export const TraceItem = (p: React.ComponentProps<"li">) => <li {...p} />;
export const TraceCollapsible = (p: React.ComponentProps<"details">) => <details {...p} />;
export const TraceCollapsibleTrigger = (p: React.ComponentProps<"summary">) => (
  <summary data-slot="trace-trigger" {...p} />
);
