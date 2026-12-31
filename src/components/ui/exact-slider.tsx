"use client";
import "./exact-slider.css";
import * as React from "react";
import { useGesture, type GestureProps } from "@/hooks/use-gesture";
import { useHand } from "@/hooks/use-hand";
import { clamp, isBipolar, plain, pull, readNumber, snap } from "@/lib/number";

export type ExactSliderProps = GestureProps<number> &
  Omit<React.ComponentProps<"div">, "children" | "defaultValue" | "onChange"> & {
    label: React.ReactNode;
    min: number;
    max: number;
    step?: number;
    /** The step of a typed number, when it can be finer than the one of the slider. */
    typeStep?: number;
    /** Goes right after the number: "%", "°", "×". */
    unit?: string;
    /** The value of a fresh one. With it, there is a way back once it changes. */
    initial?: number;
    /** Label and value on the line of the track. */
    inline?: boolean;
    disabled?: boolean;
    name?: string;
    formatValue?: (value: number) => string;
    typeLabel?: string;
    resetLabel?: string;
  };

/**
 * A slider whose number can also be typed: click it, or press Enter. The fill starts at zero when there are two sides,
 * and a mark shows where it started.
 */
export function ExactSlider({
  label,
  value,
  onValueChange,
  onValueCommit,
  min,
  max,
  step = 1,
  typeStep = step,
  unit = "",
  initial,
  inline,
  disabled,
  name,
  id,
  formatValue,
  typeLabel = "Type a value",
  resetLabel = "Reset",
  className,
  style,
  "aria-describedby": describedBy,
  ...props
}: ExactSliderProps) {
  const own = React.useId();
  const inputId = id ?? own;
  const gesture = useGesture({ value, onValueChange, onValueCommit });
  const hand = useHand();
  const input = React.useRef<HTMLInputElement>(null);
  const pointer = React.useRef<"down" | "canceled" | null>(null);
  const [typing, setTyping] = React.useState(false);
  const entered = React.useRef(false);

  const now = gesture.value;
  const text = formatValue ? formatValue(now) : `${plain(now, step)}${unit}`;
  const place = (at: number) => clamp((at - min) / (max - min || 1), 0, 1);
  const bipolar = isBipolar(min, max, step);
  const at = place(now);
  const zero = bipolar ? place(0) : 0;
  const mark = initial ?? (bipolar ? 0 : undefined);
  const changed = initial !== undefined && initial !== now && !disabled;

  const commit = (next: number) => {
    hand.glide();
    gesture.move(next);
    gesture.end();
  };
  const startTyping = () => {
    entered.current = false;
    setTyping(true);
  };
  const finishTyping = (typed: string | null, refocus: boolean) => {
    // The field loses focus when Enter takes it away.
    if (entered.current) return;
    entered.current = true;
    setTyping(false);
    const read = typed === null || typed === plain(now, step) ? null : readNumber(typed);
    if (read !== null) commit(snap(read, min, max, typeStep));
    if (refocus) input.current?.focus();
  };

  const letGo = () => {
    pointer.current = null;
    hand.release();
    gesture.end();
  };

  return (
    <div
      {...props}
      {...hand.marks}
      data-slot="exact-slider"
      data-inline={inline || undefined}
      data-bipolar={bipolar || undefined}
      data-disabled={disabled || undefined}
      className={className}
      style={
        {
          ...style,
          "--at": at,
          "--from": Math.min(at, zero),
          "--to": Math.max(at, zero),
        } as React.CSSProperties
      }
    >
      <label data-slot="exact-slider-label" htmlFor={inputId}>
        {label}
      </label>
      <span data-slot="exact-slider-value">
        {initial !== undefined && (
          <button
            type="button"
            data-slot="exact-slider-reset"
            hidden={!changed}
            aria-label={resetLabel}
            title={resetLabel}
            aria-controls={inputId}
            onClick={() => {
              commit(initial);
              input.current?.focus();
            }}
          >
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M3.2 6.2A5.2 5.2 0 1 1 2.8 8M3 2.6v3.8h3.8" />
            </svg>
          </button>
        )}
        {typing ? (
          <input
            data-slot="exact-slider-entry"
            aria-label={typeLabel}
            inputMode={min < 0 ? undefined : "decimal"}
            autoComplete="off"
            defaultValue={plain(now, step)}
            ref={(entry) => {
              entry?.focus();
              entry?.select();
            }}
            onBlur={(event) => finishTyping(event.currentTarget.value, false)}
            onKeyDown={(event) => {
              if (event.key !== "Enter" && event.key !== "Escape") return;
              event.preventDefault();
              event.stopPropagation();
              finishTyping(event.key === "Enter" ? event.currentTarget.value : null, true);
            }}
          />
        ) : (
          <button
            type="button"
            data-slot="exact-slider-number"
            // From the keyboard it is Enter on the slider, which already says its value.
            tabIndex={-1}
            aria-hidden="true"
            title={typeLabel}
            disabled={disabled}
            onClick={startTyping}
          >
            {text}
          </button>
        )}
      </span>
      <span data-slot="exact-slider-rail">
        <span data-slot="exact-slider-drawing" aria-hidden="true">
          <span data-slot="exact-slider-track">
            <span data-slot="exact-slider-fill" />
          </span>
          {mark !== undefined && (
            <span
              data-slot="exact-slider-mark"
              style={{ "--at": place(mark) } as React.CSSProperties}
            />
          )}
          <span data-slot="exact-slider-knob" />
        </span>
        <input
          ref={input}
          id={inputId}
          type="range"
          name={name}
          min={min}
          max={max}
          step={step}
          value={now}
          disabled={disabled}
          aria-describedby={describedBy}
          aria-valuetext={text}
          onChange={(event) => {
            if (pointer.current === "canceled") return;
            const next = event.currentTarget.valueAsNumber;
            gesture.move(pointer.current ? pull(next, min, max, step) : next);
          }}
          onPointerDown={(event) => {
            if (event.button !== 0) return;
            pointer.current = "down";
            hand.press();
          }}
          onPointerUp={letGo}
          onPointerCancel={letGo}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              startTyping();
            } else if (event.key === "Escape" && gesture.cancel()) {
              event.stopPropagation();
              // The browser keeps following the pointer until it goes up.
              if (pointer.current) pointer.current = "canceled";
              hand.glide();
            }
          }}
          onKeyUp={() => {
            if (!pointer.current) gesture.end();
          }}
          onBlur={gesture.end}
        />
      </span>
    </div>
  );
}
