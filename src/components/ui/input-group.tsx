"use client";
import "./input-group.css";
import type * as React from "react";
import { Button } from "./button";
export function InputGroup({ onClick, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="input-group"
      role="group"
      onClick={(e) => {
        onClick?.(e);
        if (!e.defaultPrevented && !(e.target as Element).closest("button,input,textarea,a,label"))
          e.currentTarget.querySelector<HTMLElement>("input,textarea")?.focus();
      }}
      {...props}
    />
  );
}
export const InputGroupInput = (p: React.ComponentProps<"input">) => (
  <input data-slot="input-group-control" {...p} />
);
export const InputGroupTextarea = (p: React.ComponentProps<"textarea">) => (
  <textarea data-slot="input-group-control" {...p} />
);
export const InputGroupAddon = (p: React.ComponentProps<"div">) => (
  <div data-slot="input-group-addon" {...p} />
);
export const InputGroupButton = (p: React.ComponentProps<typeof Button>) => (
  <Button size="sm" variant="ghost" {...p} />
);
export const InputGroupText = (p: React.ComponentProps<"span">) => (
  <span data-slot="input-group-text" {...p} />
);
