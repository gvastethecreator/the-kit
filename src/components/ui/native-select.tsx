"use client";
import "./native-select.css";
import type * as React from "react";
export function NativeSelect({ children, ...props }: React.ComponentProps<"select">) {
  return (
    <select data-slot="native-select" {...props}>
      {children}
    </select>
  );
}
export function NativeSelectOption(props: React.ComponentProps<"option">) {
  return <option {...props} />;
}
export function NativeSelectOptGroup(props: React.ComponentProps<"optgroup">) {
  return <optgroup {...props} />;
}
