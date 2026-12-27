"use client";
import "./scroll-area.css";
import type * as React from "react";
import {
  ScrollArea as Area,
  ScrollAreaViewport,
  ScrollAreaContent,
  ScrollAreaScrollbar,
  ScrollAreaThumb,
} from "@ui-sdk/react/scroll-area";
export {
  ScrollAreaCorner,
  ScrollAreaScrollToEnd,
  ScrollAreaScrollbar as ScrollBar,
  ScrollAreaThumb,
} from "@ui-sdk/react/scroll-area";
export function ScrollArea({
  children,
  label,
  ...props
}: Omit<React.ComponentProps<typeof Area>, "children"> & {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <Area {...props}>
      <ScrollAreaViewport aria-label={label} role="region" tabIndex={0}>
        <ScrollAreaContent>{children}</ScrollAreaContent>
      </ScrollAreaViewport>
      <ScrollAreaScrollbar orientation="vertical">
        <ScrollAreaThumb />
      </ScrollAreaScrollbar>
      <ScrollAreaScrollbar orientation="horizontal">
        <ScrollAreaThumb />
      </ScrollAreaScrollbar>
    </Area>
  );
}
