"use client";
import "./xy-pad.css";
import * as React from "react";
import { NumberField } from "@/components/ui/number-field";
import { useGesture, type GestureProps } from "@/hooks/use-gesture";
import { useHand } from "@/hooks/use-hand";
import { clamp, snap } from "@/lib/number";

export interface Point {
  x: number;
  y: number;
}
const same = (left: Point, right: Point) => left.x === right.x && left.y === right.y;

export type XYPadProps = GestureProps<Point> &
  Omit<React.ComponentProps<"div">, "defaultValue" | "onChange"> & {
    label: string;
    min?: number;
    max?: number;
    step?: number;
    unit?: string;
    /** Whether y grows downwards, as it does on a screen. */
    down?: boolean;
    disabled?: boolean;
    xLabel?: string;
    yLabel?: string;
    /** What it is a place in: an image or any drawing. */
    children?: React.ReactNode;
  };

/** A place on a surface: drag it, move it with the arrows (Shift: ten steps), or type its numbers. */
export function XYPad({
  label,
  value,
  onValueChange,
  onValueCommit,
  min = 0,
  max = 100,
  step = 1,
  unit,
  down = false,
  disabled,
  xLabel = "X",
  yLabel = "Y",
  className,
  children,
  ...props
}: XYPadProps) {
  const gesture = useGesture({ value, onValueChange, onValueCommit }, same);
  const hand = useHand();
  const held = React.useRef(false);
  const { x, y } = gesture.value;
  const part = (each: number) => clamp((each - min) / (max - min || 1), 0, 1);
  const fit = (each: number) => snap(each, min, max, step);

  const follow = (event: React.PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const across = (event.clientX - box.left) / box.width;
    const below = (event.clientY - box.top) / box.height;
    gesture.move({
      x: fit(min + clamp(across, 0, 1) * (max - min)),
      y: fit(min + clamp(down ? below : 1 - below, 0, 1) * (max - min)),
    });
  };
  const release = () => {
    held.current = false;
    hand.release();
    gesture.end();
  };
  const press = (event: React.KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === "Escape") {
      if (!gesture.cancel()) return;
      event.stopPropagation();
      held.current = false;
      hand.release();
      hand.glide();
      return;
    }
    const by = step * (event.shiftKey ? 10 : 1);
    const up = down ? -by : by;
    const way = { ArrowLeft: [-by, 0], ArrowRight: [by, 0], ArrowUp: [0, up], ArrowDown: [0, -up] }[
      event.key
    ];
    if (!way) return;
    event.preventDefault();
    gesture.move({ x: fit(x + (way[0] ?? 0)), y: fit(y + (way[1] ?? 0)) });
  };
  const number = (axis: "x" | "y", name: string) => (
    <NumberField
      aria-label={name}
      label={name}
      value={gesture.value[axis]}
      min={min}
      max={max}
      step={step}
      unit={unit}
      disabled={disabled}
      onValueChange={(next) => gesture.move({ ...gesture.value, [axis]: next })}
      onValueCommit={gesture.end}
    />
  );

  return (
    <div
      {...props}
      role="group"
      aria-label={label}
      data-slot="xy-pad"
      data-disabled={disabled || undefined}
      className={className}
    >
      <span data-slot="xy-pad-label">{label}</span>
      <div
        {...hand.marks}
        data-slot="xy-pad-surface"
        role="slider"
        aria-label={label}
        aria-roledescription="2D"
        aria-disabled={disabled || undefined}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={x}
        aria-valuetext={`${xLabel} ${x}${unit ?? ""}, ${yLabel} ${y}${unit ?? ""}`}
        tabIndex={disabled ? -1 : 0}
        style={{ "--x": part(x), "--y": down ? part(y) : 1 - part(y) } as React.CSSProperties}
        onPointerDown={(event) => {
          if (disabled || event.button !== 0) return;
          held.current = true;
          hand.press();
          event.currentTarget.setPointerCapture(event.pointerId);
          follow(event);
        }}
        onPointerMove={(event) => {
          if (held.current) follow(event);
        }}
        onPointerUp={release}
        onLostPointerCapture={release}
        onKeyDown={press}
        onKeyUp={() => {
          if (!held.current) gesture.end();
        }}
        onBlur={release}
      >
        <div data-slot="xy-pad-picture">{children}</div>
        <span data-slot="xy-pad-handle" />
      </div>
      <div data-slot="xy-pad-numbers">
        {number("x", xLabel)}
        {number("y", yLabel)}
      </div>
    </div>
  );
}
