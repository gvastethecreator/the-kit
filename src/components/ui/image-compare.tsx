"use client";
import "./image-compare.css";
import * as React from "react";
import { useGesture, type GestureProps } from "@/hooks/use-gesture";
import { clamp } from "@/lib/number";

export type ImageCompareProps = Partial<GestureProps<number>> &
  Omit<React.ComponentProps<"div">, "children" | "defaultValue" | "onChange"> & {
    /** An image, a canvas, a frame: anything of the same size as `after`. */
    before: React.ReactNode;
    after: React.ReactNode;
    beforeLabel?: string;
    afterLabel?: string;
    /** Where the line starts, from 0 to 1, when there is no `value`. */
    defaultValue?: number;
    /** What the line is called for a screen reader. */
    label?: string;
    /** One next to the other, without a line. */
    side?: boolean;
  };

/** Two versions of one picture and a line between them: drag it, or move it with the arrows. */
export function ImageCompare({
  before,
  after,
  beforeLabel,
  afterLabel,
  value,
  defaultValue = 0.5,
  onValueChange,
  onValueCommit,
  label = "Compare",
  side = false,
  className,
  style,
  ...props
}: ImageCompareProps) {
  const [own, setOwn] = React.useState(defaultValue);
  const gesture = useGesture<number>({
    value: value ?? own,
    onValueChange: (next) => {
      setOwn(next);
      onValueChange?.(next);
    },
    onValueCommit,
  });
  const held = React.useRef(false);
  const [dragging, setDragging] = React.useState(false);
  const at = clamp(gesture.value, 0, 1);

  const follow = (event: React.PointerEvent) => {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    gesture.move(clamp((event.clientX - left) / (width || 1), 0, 1));
  };
  const release = () => {
    if (!held.current) return;
    held.current = false;
    setDragging(false);
    gesture.end();
  };
  const press = (event: React.KeyboardEvent) => {
    if (event.key === "Escape") {
      if (!gesture.cancel()) return;
      event.stopPropagation();
      held.current = false;
      return setDragging(false);
    }
    const step = event.shiftKey ? 0.1 : 0.01;
    const next = {
      ArrowLeft: at - step,
      ArrowDown: at - step,
      ArrowRight: at + step,
      ArrowUp: at + step,
      Home: 0,
      End: 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    gesture.move(Number(clamp(next, 0, 1).toFixed(4)));
  };
  const name = (text: string | undefined, which: "before" | "after") =>
    text && (
      <span data-slot="image-compare-name" data-which={which}>
        {text}
      </span>
    );

  return (
    <div
      {...props}
      data-slot="image-compare"
      data-side={side || undefined}
      data-dragging={dragging || undefined}
      className={className}
      style={{ ...style, "--at": at } as React.CSSProperties}
      onPointerDown={(event) => {
        if (side || event.button !== 0) return;
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        event.currentTarget
          .querySelector<HTMLElement>('[data-slot="image-compare-line"]')
          ?.focus({ preventScroll: true });
        held.current = true;
        setDragging(true);
        follow(event);
      }}
      onPointerMove={(event) => {
        if (held.current) follow(event);
      }}
      onPointerUp={release}
      onLostPointerCapture={release}
    >
      <div data-slot="image-compare-after">
        {after}
        {name(afterLabel, "after")}
      </div>
      <div data-slot="image-compare-before">
        {before}
        {name(beforeLabel, "before")}
      </div>
      {!side && (
        <>
          {/* Keeps a frame under it from taking the pointer. */}
          <span data-slot="image-compare-shield" />
          <div
            data-slot="image-compare-line"
            role="slider"
            tabIndex={0}
            aria-label={label}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(at * 100)}
            aria-valuetext={`${Math.round(at * 100)}%`}
            onKeyDown={press}
            onKeyUp={() => {
              if (!held.current) gesture.end();
            }}
            onBlur={gesture.end}
          />
          <span aria-hidden="true" data-slot="image-compare-grip" />
        </>
      )}
    </div>
  );
}
