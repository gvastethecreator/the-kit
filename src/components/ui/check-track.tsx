"use client";
import "./check-track.css";
import * as React from "react";
import { Check } from "lucide-react";
import { usePointTip } from "@/lib/point-tip";

export type CheckTrackProps = Omit<React.ComponentProps<"div">, "children" | "onToggle"> & {
  /** What the steps are about. */
  label: string;
  count: number;
  /** The steps that are done, from 1. */
  done: readonly number[];
  /** Without it the steps are only to be read. */
  onToggle?: (step: number, done: boolean) => void;
  /** The name of a step. Say there if it is done: "Payment 3, 5 May, paid". */
  stepLabel?: (step: number, done: boolean) => string;
  color?: string;
  disabled?: boolean;
};

/** The step right above or below, when they take several rows. */
function beside(steps: HTMLCollection, from: number, way: 1 | -1) {
  const at = steps[from - 1]!.getBoundingClientRect();
  const far = (step: Element) => {
    const box = step.getBoundingClientRect();
    return Math.abs(box.top - at.top) * 1000 + Math.abs(box.left - at.left);
  };
  const row = [...steps]
    .map((step, index) => ({ step, to: index + 1 }))
    .filter(({ step }) => (step.getBoundingClientRect().top - at.top) * way > 1)
    .sort((a, b) => far(a.step) - far(b.step));
  return row[0]?.to ?? from;
}

/** One mark for each step, to tick by hand. The arrows go through them and Tab leaves. */
export function CheckTrack({
  label,
  count: wanted,
  done,
  onToggle,
  stepLabel = (step) => String(step),
  color,
  disabled,
  style,
  ...props
}: CheckTrackProps) {
  const { bind, tip } = usePointTip();
  const count = Math.max(0, Math.floor(wanted) || 0);
  const ready = new Set(done);
  const fixed = !onToggle;
  const steps = Array.from({ length: count }, (_, index) => index + 1);
  const next = steps.find((step) => !ready.has(step)) ?? count;
  const [chosen, choose] = React.useState<number>();
  const stop = Math.min(chosen ?? next, count);
  return (
    <>
      <div
        {...props}
        role="group"
        aria-label={label}
        data-slot="check-track"
        data-tinted={color ? "" : undefined}
        data-fixed={fixed || undefined}
        data-disabled={disabled || undefined}
        style={{ ...(color && { "--track-color": color }), ...style } as React.CSSProperties}
        onKeyDown={(event) => {
          props.onKeyDown?.(event);
          if (event.defaultPrevented) return;
          const forward = getComputedStyle(event.currentTarget).direction === "rtl" ? -1 : 1;
          const move = { ArrowRight: forward, ArrowLeft: -forward, Home: -count, End: count }[
            event.key
          ];
          const way = { ArrowDown: 1, ArrowUp: -1 }[event.key] as 1 | -1 | undefined;
          if (!move && !way) return;
          event.preventDefault();
          const to = move
            ? Math.max(1, Math.min(count, stop + move))
            : beside(event.currentTarget.children, stop, way!);
          choose(to);
          (event.currentTarget.children[to - 1] as HTMLElement).focus();
        }}
      >
        {steps.map((step) => {
          const on = ready.has(step);
          const name = stepLabel(step, on);
          const over = bind(name);
          const shared = {
            ...over,
            tabIndex: step === stop && !disabled ? 0 : -1,
            "data-slot": "check-track-step",
            "data-done": on || undefined,
            "data-next": step === next || undefined,
            onFocus: (event: React.FocusEvent) => {
              choose(step);
              over.onFocus(event);
            },
          };
          const mark = (
            <>
              <span>{step}</span>
              <Check aria-hidden="true" />
            </>
          );
          return fixed ? (
            <span key={step} {...shared} role="img" aria-label={name}>
              {mark}
            </span>
          ) : (
            <button
              key={step}
              type="button"
              {...shared}
              aria-label={name}
              aria-pressed={on}
              disabled={disabled}
              onClick={() => onToggle(step, !on)}
            >
              {mark}
            </button>
          );
        })}
      </div>
      {tip}
    </>
  );
}
