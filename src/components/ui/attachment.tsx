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
      {src ? (
        <img loading="lazy" src={src} alt="" />
      ) : (
        <span data-part="file" aria-hidden="true">
          <svg
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M11.5 2.5h-5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h7a2 2 0 0 0 2-2v-9z" />
            <path d="M11.5 2.5v4h4M7.5 10.5h5M7.5 13.5h3" />
          </svg>
        </span>
      )}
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
