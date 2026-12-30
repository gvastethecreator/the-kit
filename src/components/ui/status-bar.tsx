import "./status-bar.css";
import * as React from "react";

/** The line at the bottom of a tool: facts first, `end` on the other side. */
export function StatusBar({
  end,
  className,
  children,
  ...props
}: React.ComponentProps<"footer"> & { end?: React.ReactNode }) {
  return (
    <footer {...props} data-slot="status-bar" className={className}>
      <div data-slot="status-bar-facts">{children}</div>
      {end && <div data-slot="status-bar-end">{end}</div>}
    </footer>
  );
}

export function StatusFact({
  icon,
  label,
  className,
  children,
  ...props
}: React.ComponentProps<"span"> & { icon?: React.ReactNode; label?: React.ReactNode }) {
  return (
    <span {...props} data-slot="status-fact" className={className}>
      {icon}
      {label && <span data-slot="status-fact-label">{label}</span>}
      <span data-slot="status-fact-value">{children}</span>
    </span>
  );
}

/** What is going on. Screen readers say it when it changes. */
export function StatusNote({
  kind = "ready",
  className,
  children,
  ...props
}: React.ComponentProps<"span"> & { kind?: "ready" | "busy" | "error" }) {
  return (
    <span role="status" {...props} data-slot="status-note" data-kind={kind} className={className}>
      {/* The words come in again when there is something else to say. */}
      <span key={kind} data-slot="status-note-text">
        {children}
      </span>
    </span>
  );
}
