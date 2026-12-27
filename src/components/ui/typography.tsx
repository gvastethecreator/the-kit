"use client";
import "./typography.css";
import type * as React from "react";
export const Typography = (p: React.ComponentProps<"article">) => (
  <article data-slot="typography" {...p} />
);
export const TypographyH1 = (p: React.ComponentProps<"h1">) => (
  <h1 data-slot="typography-h1" {...p} />
);
export const TypographyH2 = (p: React.ComponentProps<"h2">) => (
  <h2 data-slot="typography-h2" {...p} />
);
export const TypographyH3 = (p: React.ComponentProps<"h3">) => (
  <h3 data-slot="typography-h3" {...p} />
);
export const TypographyP = (p: React.ComponentProps<"p">) => <p data-slot="typography-p" {...p} />;
export const TypographyLead = (p: React.ComponentProps<"p">) => (
  <p data-slot="typography-lead" {...p} />
);
export const TypographyQuote = (p: React.ComponentProps<"blockquote">) => (
  <blockquote data-slot="typography-quote" {...p} />
);
export const TypographyCode = (p: React.ComponentProps<"code">) => (
  <code data-slot="typography-code" {...p} />
);
export const TypographyList = (p: React.ComponentProps<"ul">) => (
  <ul data-slot="typography-list" {...p} />
);
