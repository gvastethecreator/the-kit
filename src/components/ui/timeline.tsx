"use client";
import "./timeline.css";
import * as React from "react";
import { useGesture, type GestureProps } from "@/hooks/use-gesture";
import { focusByHand, useHand } from "@/hooks/use-hand";
import { useWheel } from "@/hooks/use-wheel";
import { clamp } from "@/lib/number";
import { ticks, timecode } from "@/lib/timeline";

/** Pixels for a second at its closest. */
const CLOSEST = 1920;

interface Ruler {
  duration: number;
  scale: number;
  /** The shortest step: a frame, or a hundredth of a second. */
  step: number;
  snap: (seconds: number) => number;
  read: (seconds: number) => string;
}
const TimelineContext = React.createContext<Ruler | null>(null);
function useRuler() {
  const ruler = React.useContext(TimelineContext);
  if (!ruler) throw new Error("Put TimelineTrack and TimelineClip inside Timeline.");
  return ruler;
}

/** One step, ten with Shift, or an end. Null for any other key. */
function moved(event: React.KeyboardEvent, value: number, step: number, min: number, max: number) {
  const by = step * (event.shiftKey ? 10 : 1);
  const next = {
    ArrowLeft: value - by,
    ArrowDown: value - by,
    ArrowRight: value + by,
    ArrowUp: value + by,
    Home: min,
    End: max,
  }[event.key];
  return next === undefined ? null : clamp(next, min, max);
}

export type TimelineProps = GestureProps<number> &
  Omit<React.ComponentProps<"div">, "defaultValue" | "onChange" | "ref"> & {
    /** In seconds, like every other time here. */
    duration: number;
    /** With it, every time falls on a frame. */
    fps?: number;
    /** What the playhead is called for a screen reader. */
    label?: string;
  };

/** A ruler, a playhead and the tracks under them. The wheel moves along it, and with Ctrl it zooms. */
export function Timeline({
  duration,
  fps,
  value,
  onValueChange,
  onValueCommit,
  label = "Playhead",
  children,
  className,
  style,
  ...props
}: TimelineProps) {
  const gesture = useGesture({ value, onValueChange, onValueCommit });
  const scroller = React.useRef<HTMLDivElement>(null);
  const corner = React.useRef<HTMLSpanElement>(null);
  const hand = useHand();
  const held = React.useRef(false);
  const [width, setWidth] = React.useState(0);
  /** Null: all of it. */
  const [asked, setAsked] = React.useState<number | null>(null);
  const [left, setLeft] = React.useState(0);
  /** What has to be at which pixel once the new size is drawn. */
  const anchor = React.useRef<{ seconds: number; x: number } | null>(null);

  const least = duration > 0 ? width / duration : 0;
  const most = Math.max(least, CLOSEST);
  const scale = clamp(asked ?? least, least, most);
  const step = fps ? 1 / fps : 0.01;
  const at = clamp(gesture.value, 0, duration);

  const ruler = React.useMemo<Ruler>(
    () => ({
      duration,
      scale,
      step,
      snap: (seconds) => clamp(Number((Math.round(seconds / step) * step).toFixed(6)), 0, duration),
      read: (seconds) => timecode(seconds, fps),
    }),
    [duration, scale, step, fps],
  );

  React.useLayoutEffect(() => {
    const measure = () =>
      setWidth(Math.max(0, scroller.current!.clientWidth - corner.current!.offsetWidth));
    const observer = new ResizeObserver(measure);
    observer.observe(scroller.current!);
    observer.observe(corner.current!);
    measure();
    return () => observer.disconnect();
  }, []);
  React.useLayoutEffect(() => {
    if (!anchor.current) return;
    scroller.current!.scrollLeft = anchor.current.seconds * scale - anchor.current.x;
    anchor.current = null;
  }, [scale]);

  const wheel = useWheel((turn) => {
    const node = scroller.current!;
    if (turn.zoom !== null) {
      const x = turn.clientX - node.getBoundingClientRect().left - corner.current!.offsetWidth;
      const next = clamp(scale * turn.zoom, least, most);
      if (next !== scale) anchor.current = { seconds: (node.scrollLeft + x) / scale, x };
      setAsked(next <= least ? null : next);
      return true;
    }
    const by = Math.abs(turn.x) > Math.abs(turn.y) ? turn.x : turn.y;
    const before = node.scrollLeft;
    node.scrollLeft += by;
    // At its end, or with all of it in view, the page moves.
    return node.scrollLeft !== before;
  });

  const follow = (event: React.PointerEvent) => {
    const { left: start } = event.currentTarget.getBoundingClientRect();
    gesture.move(ruler.snap((event.clientX - start) / (scale || 1)));
  };
  const release = () => {
    if (!held.current) return;
    held.current = false;
    hand.release();
    gesture.end();
  };
  const press = (event: React.KeyboardEvent) => {
    if (event.key === "Escape") {
      if (!gesture.cancel()) return;
      held.current = false;
      hand.release();
      hand.glide();
      return event.stopPropagation();
    }
    const next = moved(event, at, step, 0, duration);
    if (next === null) return;
    event.preventDefault();
    gesture.move(ruler.snap(next));
    const node = scroller.current!;
    const x = next * scale;
    if (x < node.scrollLeft || x > node.scrollLeft + width) node.scrollLeft = x - width / 2;
  };

  return (
    <TimelineContext.Provider value={ruler}>
      <div
        {...props}
        ref={(node) => {
          scroller.current = node;
          return wheel(node);
        }}
        data-slot="timeline"
        className={className}
        style={{ ...style, "--timeline-scale": `${scale}px` } as React.CSSProperties}
        onScroll={(event) => {
          props.onScroll?.(event);
          setLeft(event.currentTarget.scrollLeft);
        }}
      >
        <div
          {...hand.marks}
          data-slot="timeline-body"
          style={{ "--timeline-length": `${duration * scale}px` } as React.CSSProperties}
        >
          <div data-slot="timeline-head">
            <span ref={corner} data-slot="timeline-label">
              <output aria-hidden="true">{ruler.read(at)}</output>
            </span>
            <div
              data-slot="timeline-ruler"
              onPointerDown={(event) => {
                if (event.button !== 0) return;
                event.preventDefault();
                event.currentTarget.setPointerCapture(event.pointerId);
                focusByHand(event.currentTarget.querySelector<HTMLElement>('[role="slider"]'));
                held.current = true;
                hand.press();
                follow(event);
              }}
              onPointerMove={(event) => {
                if (held.current) follow(event);
              }}
              onPointerUp={release}
              onLostPointerCapture={release}
            >
              {ticks(duration, scale, left / (scale || 1), (left + width) / (scale || 1)).map(
                (tick) => (
                  <span
                    key={tick.at}
                    aria-hidden="true"
                    data-slot="timeline-tick"
                    data-label={tick.label}
                    style={{ left: tick.at * scale }}
                  />
                ),
              )}
              <div
                role="slider"
                tabIndex={0}
                data-slot="timeline-playhead"
                aria-label={label}
                aria-valuemin={0}
                aria-valuemax={duration}
                aria-valuenow={at}
                aria-valuetext={ruler.read(at)}
                style={{ "--at": at } as React.CSSProperties}
                onKeyDown={press}
                onKeyUp={() => {
                  if (!held.current) gesture.end();
                }}
                onBlur={gesture.end}
              />
            </div>
          </div>
          {children}
          {/* Over the tracks, and under their names. */}
          <span
            aria-hidden="true"
            data-slot="timeline-line"
            style={{ "--at": at } as React.CSSProperties}
          />
        </div>
      </div>
    </TimelineContext.Provider>
  );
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
