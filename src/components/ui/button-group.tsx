"use client";
import "./button-group.css";
import type * as React from "react";
export function ButtonGroup({
  orientation = "horizontal",
  ...props
}: React.ComponentProps<"div"> & { orientation?: "horizontal" | "vertical" }) {
  return <div role="group" data-slot="button-group" data-orientation={orientation} {...props} />;
}
export function ButtonGroupText(props: React.ComponentProps<"span">) {
  return <span data-slot="button-group-text" {...props} />;
}
export function ButtonGroupSeparator(props: React.ComponentProps<"span">) {
  return <span aria-hidden="true" data-slot="button-group-separator" {...props} />;
}
