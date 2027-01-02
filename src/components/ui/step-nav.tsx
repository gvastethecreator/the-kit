import "./step-nav.css";
import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export type StepNavProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** What it goes through: "Month". */
  label: string;
  previousLabel: string;
  nextLabel: string;
  /** Without it there is nothing before. */
  onPrevious?: () => void;
  /** Without it there is nothing after. */
  onNext?: () => void;
  /** Where you are: a text, or the button of a menu with every place. */
  children: React.ReactNode;
};

/** Previous, where you are, and next. */
export function StepNav({
  label,
  previousLabel,
  nextLabel,
  onPrevious,
  onNext,
  children,
  ...props
}: StepNavProps) {
  const arrow = (name: string, Icon: typeof ChevronLeft, go?: () => void) => (
    <button
      type="button"
      aria-label={name}
      title={name}
      // At an end it stays in reach, so the focus is not lost there.
      aria-disabled={!go || undefined}
      onClick={go}
      data-slot="step-nav-arrow"
    >
      <Icon aria-hidden="true" />
    </button>
  );
  return (
    <div {...props} role="group" aria-label={label} data-slot="step-nav">
      {arrow(previousLabel, ChevronLeft, onPrevious)}
      {React.isValidElement(children) ? (
        children
      ) : (
        <span aria-live="polite" data-slot="step-nav-place">
          {children}
        </span>
      )}
      {arrow(nextLabel, ChevronRight, onNext)}
    </div>
  );
}
