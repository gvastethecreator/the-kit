"use client";
import "./check-track.css";
import * as React from "react";
import { Check } from "lucide-react";

export type CheckTrackProps = Omit<React.ComponentProps<"div">, "children" | "onToggle"> & {
  /** What the steps are about. */
  label: string;
  count: number;
  /** The steps that are done, from 1. */
  done: readonly number[];
  onToggle?: (step: number, done: boolean) => void;
  /** The name of a step. Say there if it is done: "Payment 3, 5 May, paid". */
  stepLabel?: (step: number, done: boolean) => string;
  color?: string;
  disabled?: boolean;
};

/** One mark for each step, to tick by hand. The arrows go through them and Tab leaves. */
export function CheckTrack({
  label,
  count,
  done,
  onToggle,
  stepLabel = (step) => String(step),
  color,
  disabled,
  style,
  ...props
}: CheckTrackProps) {
  const steps = Array.from({ length: count }, (_, index) => index + 1);
  const next = steps.find((step) => !done.includes(step)) ?? count;
  const [chosen, choose] = React.useState<number>();
  const stop = Math.min(chosen ?? next, count);
  return (
    <div
      {...props}
      role="group"
      aria-label={label}
      data-slot="check-track"
      style={{ ...(color && { "--track-color": color }), ...style } as React.CSSProperties}
      onKeyDown={(event) => {
        const forward = getComputedStyle(event.currentTarget).direction === "rtl" ? -1 : 1;
        const move = { ArrowRight: forward, ArrowLeft: -forward, Home: -count, End: count }[
          event.key
        ];
        if (!move) return;
        event.preventDefault();
        const to = Math.max(1, Math.min(count, stop + move));
        choose(to);
        (event.currentTarget.children[to - 1] as HTMLElement).focus();
      }}
    >
      {steps.map((step) => {
        const ready = done.includes(step);
        const name = stepLabel(step, ready);
        return (
          <button
            key={step}
            type="button"
            aria-label={name}
            aria-pressed={ready}
            title={name}
            disabled={disabled || !onToggle}
            tabIndex={step === stop ? 0 : -1}
            data-slot="check-track-step"
            data-next={step === next || undefined}
            onFocus={() => choose(step)}
            onClick={() => onToggle?.(step, !ready)}
          >
            {ready ? <Check aria-hidden="true" /> : step}
          </button>
        );
      })}
    </div>
  );
}
