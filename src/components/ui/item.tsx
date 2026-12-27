"use client";
import "./item.css";
import type * as React from "react";
export const Item = (p: React.ComponentProps<"article">) => <article data-slot="item" {...p} />;
export const ItemGroup = (p: React.ComponentProps<"div">) => (
  <div data-slot="item-group" role="list" {...p} />
);
export const ItemSeparator = (p: React.ComponentProps<"hr">) => (
  <hr data-slot="item-separator" {...p} />
);
export const ItemMedia = (p: React.ComponentProps<"div">) => <div data-slot="item-media" {...p} />;
export const ItemContent = (p: React.ComponentProps<"div">) => (
  <div data-slot="item-content" {...p} />
);
export const ItemTitle = (p: React.ComponentProps<"h3">) => <h3 data-slot="item-title" {...p} />;
export const ItemDescription = (p: React.ComponentProps<"p">) => (
  <p data-slot="item-description" {...p} />
);
export const ItemActions = (p: React.ComponentProps<"div">) => (
  <div data-slot="item-actions" {...p} />
);
export const ItemHeader = (p: React.ComponentProps<"div">) => (
  <div data-slot="item-header" {...p} />
);
export const ItemFooter = (p: React.ComponentProps<"div">) => (
  <div data-slot="item-footer" {...p} />
);
