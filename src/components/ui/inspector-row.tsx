"use client";
import "./inspector-row.css";
import * as React from "react";
import { ChevronDown, RotateCcw } from "lucide-react";

export type InspectorSectionProps = Omit<React.ComponentProps<"section">, "title"> & {
  title: React.ReactNode;
  /** With `onOpenChange`, whether it is open. Without it, how it starts. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** At the end of the title, outside its button. */
  actions?: React.ReactNode;
};

/** A part of a panel that folds. */
export function InspectorSection({
  title,
  open = true,
  onOpenChange,
  actions,
  className,
  children,
  ...props
}: InspectorSectionProps) {
  const body = React.useId();
  const [own, setOwn] = React.useState(open);
  const shown = onOpenChange ? open : own;
  return (
    <section
      {...props}
      data-slot="inspector-section"
      data-open={shown || undefined}
      className={className}
    >
      <div data-slot="inspector-section-header">
        <h3 data-slot="inspector-section-title">
          <button
            type="button"
            data-slot="inspector-section-trigger"
            aria-expanded={shown}
            aria-controls={body}
            onClick={() => (onOpenChange ?? setOwn)(!shown)}
          >
            {title}
            <ChevronDown aria-hidden="true" />
          </button>
        </h3>
        {actions}
      </div>
      <div id={body} data-slot="inspector-section-fold" inert={!shown}>
        <div data-slot="inspector-section-clip">
          <div data-slot="inspector-section-body">{children}</div>
        </div>
      </div>
    </section>
  );
}

export type InspectorRowProps = React.ComponentProps<"div"> & {
  label: React.ReactNode;
  /** The id of its control, so a click on the label goes to it. */
  htmlFor?: string;
  /** With it, the row has a way back. Give it only when the value is not the first one. */
  onReset?: () => void;
  resetLabel?: string;
  /** Under the control. */
  note?: React.ReactNode;
};

/** A name on one side and its control on the other, all in line. */
export function InspectorRow({
  label,
  htmlFor,
  onReset,
  resetLabel = "Reset",
  note,
  className,
  children,
  ...props
}: InspectorRowProps) {
  const id = React.useId();
  const row = React.useRef<HTMLDivElement>(null);
  const Name = htmlFor ? "label" : "span";
  return (
    <div
      role={htmlFor ? undefined : "group"}
      aria-labelledby={htmlFor ? undefined : id}
      {...props}
      ref={row}
      data-slot="inspector-row"
      className={className}
    >
      <Name id={id} htmlFor={htmlFor} data-slot="inspector-row-label">
        {label}
      </Name>
      <div data-slot="inspector-row-control">{children}</div>
      {onReset && (
        <button
          type="button"
          data-slot="inspector-row-reset"
          aria-label={resetLabel}
          aria-describedby={id}
          title={resetLabel}
          onClick={() => {
            onReset();
            // It goes away: the focus stays in the row.
            row.current
              ?.querySelector<HTMLElement>(
                '[data-slot="inspector-row-control"] :is(input, button, select, textarea, [tabindex])',
              )
              ?.focus();
          }}
        >
          <RotateCcw aria-hidden="true" />
        </button>
      )}
      {note && <div data-slot="inspector-row-note">{note}</div>}
    </div>
  );
}
