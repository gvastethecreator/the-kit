"use client";
import "./empty.css";
import type * as React from "react";
export const Empty = (p: React.ComponentProps<"section">) => <section data-slot="empty" {...p} />;
export const EmptyHeader = (p: React.ComponentProps<"div">) => (
  <div data-slot="empty-header" {...p} />
);
export const EmptyMedia = (p: React.ComponentProps<"div">) => (
  <div data-slot="empty-media" {...p} />
);
export const EmptyTitle = (p: React.ComponentProps<"h3">) => <h3 data-slot="empty-title" {...p} />;
export const EmptyDescription = (p: React.ComponentProps<"p">) => (
  <p data-slot="empty-description" {...p} />
);
export const EmptyContent = (p: React.ComponentProps<"div">) => (
  <div data-slot="empty-content" {...p} />
);
