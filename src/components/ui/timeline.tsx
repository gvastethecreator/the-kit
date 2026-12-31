"use client";
import "@/lib/material.css";
import "./timeline.css";
import * as React from "react";
import { useGesture, type GestureProps } from "@/hooks/use-gesture";
import { focusByHand } from "@/hooks/use-hand";
import { clamp } from "@/lib/number";
import { TimelineEditor, type TimelineEditorOptions } from "@/lib/timeline-editor";
import { TimelineFrame, moved, useRuler, type TimelineFrameProps } from "@/lib/timeline-frame";
export type { TimelineEditName } from "@/lib/timeline-editor";
export type {
  TimelineClipData,
  TimelineLoop,
  TimelineMarker,
  TimelineTrackData,
} from "@/lib/timeline-model";

export type TimelineProps =
  | (TimelineFrameProps & { [name in keyof TimelineEditorOptions]?: undefined })
  | (Omit<TimelineFrameProps, "children"> & TimelineEditorOptions & { children?: undefined });

/**
 * A ruler, a playhead and the tracks under them. The wheel moves along it, and with Ctrl it zooms. Put TimelineTrack
 * and TimelineClip inside, or give it `tracks` and `clips` to have an editor that selects, moves, trims and undoes.
 */
export function Timeline(props: TimelineProps) {
  if (props.tracks) {
    const { children: _, ...editor } = props;
    return <TimelineEditor {...editor} />;
  }
  return <TimelineFrame {...(props as TimelineFrameProps)} />;
}

/** A row. Its name takes `--timeline-label` pixels, which are none until the timeline sets them. */
export function TimelineTrack({
  label,
  children,
  ...props
}: Omit<React.ComponentProps<"div">, "aria-label"> & { label: string }) {
  return (
    <div {...props} role="group" aria-label={label} data-slot="timeline-track">
      <span aria-hidden="true" data-slot="timeline-label">
        <span>{label}</span>
      </span>
      <div data-slot="timeline-lane">{children}</div>
    </div>
  );
}

export interface TimelineRange {
  start: number;
  end: number;
}
export type TimelineClipProps = GestureProps<TimelineRange> &
  Omit<React.ComponentProps<"div">, "defaultValue" | "onChange"> & {
    label: string;
    labels?: Partial<typeof CLIP_LABELS>;
    /** Whether its ends can move on their own. */
    trim?: boolean;
    disabled?: boolean;
  };
export const CLIP_LABELS = { start: "Start", end: "End" };

const sameRange = (a: TimelineRange, b: TimelineRange) => a.start === b.start && a.end === b.end;
type Part = "start" | "end" | "whole";

/** A piece of time in a track: drag it, or drag one of its ends. */
export function TimelineClip({
  value,
  onValueChange,
  onValueCommit,
  label,
  labels,
  trim = true,
  disabled = false,
  children,
  className,
  style,
  ...props
}: TimelineClipProps) {
  const text = { ...CLIP_LABELS, ...labels };
  const { duration, scale, step, snap, read } = useRuler();
  const gesture = useGesture({ value, onValueChange, onValueCommit }, sameRange);
  const drag = React.useRef<{ x: number; from: TimelineRange } | null>(null);
  const { start, end } = gesture.value;
  const long = value.end - value.start;

  const bounds: Record<Part, [number, number]> = {
    whole: [0, duration - long],
    start: [0, end - step],
    end: [start + step, duration],
  };
  const put = (part: Part, to: number) => {
    const next = clamp(snap(to), ...bounds[part]);
    if (part === "whole") gesture.move({ start: next, end: Number((next + long).toFixed(6)) });
    else gesture.move({ start, end, [part]: next });
  };
  const release = () => {
    if (!drag.current) return;
    drag.current = null;
    gesture.end();
  };
  const handle = (part: Part) => {
    const now = part === "end" ? end : start;
    const [min, max] = bounds[part];
    return {
      role: "slider",
      tabIndex: disabled ? -1 : 0,
      "data-part": part,
      "aria-label": part === "whole" ? label : `${label}, ${text[part]}`,
      "aria-valuemin": min,
      "aria-valuemax": max,
      "aria-valuenow": now,
      "aria-valuetext": part === "whole" ? `${read(start)} – ${read(end)}` : read(now),
      "aria-disabled": disabled || undefined,
      onPointerDown: (event: React.PointerEvent<HTMLElement>) => {
        if (disabled || event.button !== 0) return;
        event.preventDefault();
        event.stopPropagation();
        focusByHand(event.currentTarget);
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { x: event.clientX, from: gesture.value };
      },
      onPointerMove: (event: React.PointerEvent) => {
        if (!drag.current) return;
        const { x, from } = drag.current;
        put(part, (part === "end" ? from.end : from.start) + (event.clientX - x) / (scale || 1));
      },
      onPointerUp: release,
      onLostPointerCapture: release,
      onKeyDown: (event: React.KeyboardEvent) => {
        if (disabled) return;
        if (event.key === "Escape") {
          drag.current = null;
          if (gesture.cancel()) event.stopPropagation();
          return;
        }
        const next = moved(event, now, step, min, max);
        if (next === null) return;
        event.preventDefault();
        put(part, next);
      },
      onKeyUp: () => {
        if (!drag.current) gesture.end();
      },
      onBlur: gesture.end,
    };
  };

  return (
    <div
      {...props}
      data-slot="timeline-clip"
      data-dragging={gesture.active || undefined}
      data-disabled={disabled || undefined}
      className={className}
      style={{ ...style, "--start": start, "--end": end } as React.CSSProperties}
    >
      <div {...handle("whole")}>{children ?? label}</div>
      {trim && !disabled && (
        <>
          <span {...handle("start")} />
          <span {...handle("end")} />
        </>
      )}
    </div>
  );
}
