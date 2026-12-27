"use client";
import "./attachment.css";
import type * as React from "react";
export function Attachment({
  name,
  meta,
  src,
  progress,
  error,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  name: string;
  meta?: React.ReactNode;
  src?: string;
  progress?: number;
  error?: string;
}) {
  return (
    <div data-slot="attachment" {...props}>
      {src ? <img loading="lazy" src={src} alt="" /> : <span aria-hidden="true">↳</span>}
      <div>
        <strong>{name}</strong>
        {meta && <small>{meta}</small>}
        {error ? (
          <small role="alert">{error}</small>
        ) : (
          progress != null && <progress max={100} aria-label={name} value={progress} />
        )}
      </div>
      {children}
    </div>
  );
}
