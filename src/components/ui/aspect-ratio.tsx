"use client";
import "./aspect-ratio.css";
import * as React from "react";
export function AspectRatio({
  ratio = 1,
  style,
  ...props
}: React.ComponentProps<"div"> & { ratio?: number }) {
  if (!Number.isFinite(ratio) || ratio <= 0) throw RangeError("Expected a positive aspect ratio.");
  return <div data-slot="aspect-ratio" style={{ aspectRatio: ratio, ...style }} {...props} />;
}
