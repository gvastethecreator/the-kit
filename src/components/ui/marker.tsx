"use client";
import "./marker.css";
import type * as React from "react";
export function Marker({
  variant = "line",
  ...props
}: React.ComponentProps<"div"> & { variant?: "line" | "status" | "border" | "note" }) {
  return (
    <div
      data-slot="marker"
      data-variant={variant}
      role={variant === "status" ? "status" : undefined}
      {...props}
    />
  );
}
