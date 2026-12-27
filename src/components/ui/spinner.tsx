"use client";
import "./spinner.css";
import type * as React from "react";
export function Spinner({
  label = "Loading",
  size = 20,
  style,
  ...props
}: React.ComponentProps<"span"> & { label?: string; size?: number }) {
  return (
    <span
      data-slot="spinner"
      role="status"
      aria-label={label}
      style={{ width: size, height: size, ...style }}
      {...props}
    />
  );
}
