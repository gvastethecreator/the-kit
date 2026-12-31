import * as React from "react";
import { useGesture, type GestureProps } from "@/hooks/use-gesture";
import { focusByHand, useHand } from "@/hooks/use-hand";
import { useLatest } from "@/hooks/use-latest";
import { useRafCallback } from "@/hooks/use-raf-callback";
import { useWheel } from "@/hooks/use-wheel";
import type { AnimationEngine } from "@/lib/animation/engine";
import { useEngineTransitions } from "@/lib/animation/engine-transitions";
import type { MotionPreference } from "@/lib/animation/motion";
import { useMotion } from "@/lib/animation/runtime";
import { useComposedRefs } from "@/lib/compose-refs";
import { useControlSkin, type ControlSkin } from "@/lib/control-skin";
import { clamp } from "@/lib/number";
import { tickEvery, ticks, timecode } from "@/lib/timeline";
import type { TimelineLoop, TimelineMarker } from "@/lib/timeline-model";

/** Pixels for a second at its closest. */
const CLOSEST = 1920;
/** The time in numbers follows a clock this often, in milliseconds. */
const READ = 100;

export interface TimelineRuler {
  duration: number;
  scale: number;
  /** The shortest step: a frame, or a hundredth of a second. */
  step: number;
  snap: (seconds: number) => number;
  read: (seconds: number) => string;
}
export const TimelineContext = React.createContext<TimelineRuler | null>(null);
export function useRuler() {
  const ruler = React.useContext(TimelineContext);
  if (!ruler) throw new Error("Put TimelineTrack and TimelineClip inside Timeline.");
  return ruler;
}

/** One step, ten with Shift, or an end. Null for any other key. */
export function moved(
  event: React.KeyboardEvent,
  value: number,
  step: number,
  min: number,
  max: number,
) {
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

/** The name of a variable of the app, "chart-1" or "destructive", or any color. */
export function toneOf(tone: string | undefined, other: string) {
  if (!tone) return other;
  const name = tone.replace(/^--/, "");
  if (!/^[a-z][\w-]*$/i.test(name)) return tone;
  return `var(--${name}, ${/[-\d]/.test(name) ? other : name})`;
}

export interface TimelineLook {
  /** `flat` is the look of the-kit. */
  skin?: ControlSkin;
  /** `sheet` is a table: full rows, square clips and a tone on their upper edge. It is always flat. */
  appearance?: "default" | "sheet";
  /** The width of the names, in pixels, like `--timeline-label`. */
  headerWidth?: number;
  /** The height of a track, in pixels, like `--timeline-track`. It wins over `density`. */
  rowHeight?: number;
  density?: "compact" | "default" | "comfortable";
  rulerHeight?: number;
  playheadWidth?: number;
  /** What a hand can take at each end of a clip. */
  trimHitSize?: number;
  clipInset?: number;
  stripeWidth?: number;
  /** For `sheet`. */
  stripeHeight?: number;
  /** The tint of every other row of a `sheet`, from 0 to 10. */
  rowTint?: number;
  animationEngine?: AnimationEngine;
  motion?: MotionPreference;
}
export interface TimelineView {
  /** Pixels for a second. All of it in view until something sets it. */
  zoom?: number;
  defaultZoom?: number;
  onZoomChange?: (zoom: number) => void;
  minZoom?: number;
  maxZoom?: number;
  loop?: TimelineLoop;
  markers?: readonly TimelineMarker[];
  playing?: boolean;
  /** Follows a clock without drawing the app again: call `publish` with the seconds, and return how to stop. */
  subscribeTime?: (publish: (seconds: number) => void) => () => void;
  /** Turns the page when the playhead leaves the view while it plays. */
  followPlayhead?: boolean;
  disabled?: boolean;
  viewportClassName?: string;
  rulerClassName?: string;
  playheadClassName?: string;
  loopClassName?: string;
  markerClassName?: string;
}
export type TimelineFrameProps = Partial<GestureProps<number>> &
  Omit<React.ComponentProps<"div">, "defaultValue" | "onChange"> &
  TimelineLook &
  TimelineView & {
    /** In seconds, like every other time here. */
    duration: number;
    /** With it, every time falls on a frame. */
    fps?: number;
    defaultValue?: number;
    /** What the playhead is called for a screen reader. */
    label?: string;
  };

/** What the editor needs from the frame it is in. */
export interface TimelineHandle {
  node: HTMLDivElement;
  scale: number;
  least: number;
  most: number;
  /** The playhead, also while a clock moves it. */
  time: () => number;
  seek: (seconds: number) => void;
  /** Keeps what is at `x` in its place. The middle by default. */
  zoomTo: (scale: number, x?: number) => void;
  /** Pixels from the start of the first track. */
  at: (clientX: number, clientY: number) => { x: number; y: number };
  /** Pixels of the tracks in view. */
  width: number;
}
export interface TimelineInner {
  handle?: React.Ref<TimelineHandle>;
  /** With tracks that are data, the frame is a grid with one stop for all that it has. */
  grid?: boolean;
  /** Over the names. */
  corner?: React.ReactNode;
  /** Over the tracks, and under the playhead. */
  over?: React.ReactNode;
  onHover?: (seconds: number | null) => void;
  onSize?: (size: { scale: number; least: number; most: number; width: number }) => void;
  /** Another place for the time in numbers. */
  readout?: React.RefObject<HTMLElement | null>;
}

const px = (value: number | undefined, min: number, max: number) =>
  value === undefined || !Number.isFinite(value) ? undefined : `${clamp(value, min, max)}px`;
/** Track heights with a skin. The flat look has its own. */
export const DENSITY = { compact: 64, default: 80, comfortable: 100 };

export function lookOf(look: TimelineLook, skin: ControlSkin) {
  const sheet = look.appearance === "sheet";
  const machined = sheet || skin !== "flat";
  const row = look.rowHeight ?? (look.density && machined ? DENSITY[look.density] : undefined);
  const flat = look.density && { compact: 28, default: 34, comfortable: 44 }[look.density];
  return {
    marks: {
      "data-skin": sheet || skin === "flat" ? undefined : skin,
      "data-machined": !sheet && skin !== "flat" ? "" : undefined,
      "data-appearance": sheet ? "sheet" : undefined,
      "data-density": look.density,
    },
    style: Object.fromEntries(
      Object.entries({
        "--timeline-label": px(look.headerWidth, 0, 1000),
        "--timeline-track": px(row ?? flat, 24, 1000),
        "--timeline-ruler": px(look.rulerHeight, 32, 64),
        "--timeline-playhead": px(look.playheadWidth, 1, 4),
        "--timeline-trim": px(look.trimHitSize, 24, 36),
        "--timeline-inset": px(look.clipInset, 0, 12),
        "--timeline-stripe": sheet ? px(look.stripeHeight, 1, 4) : px(look.stripeWidth, 1, 8),
        "--timeline-tint":
          look.rowTint === undefined ? undefined : `${clamp(look.rowTint, 0, 10)}%`,
      }).filter(([, value]) => value !== undefined),
    ) as React.CSSProperties,
  };
}

const NO_MARKERS: readonly TimelineMarker[] = [];

/** A ruler, a playhead and the tracks under them. */
export function TimelineFrame({
  duration: length,
  fps: rate,
  value,
  defaultValue = 0,
  onValueChange,
  onValueCommit,
  label = "Playhead",
  skin: ownSkin,
  appearance,
  headerWidth,
  rowHeight,
  density,
  rulerHeight,
  playheadWidth,
  trimHitSize,
  clipInset,
  stripeWidth,
  stripeHeight,
  rowTint,
  animationEngine,
  motion,
  zoom,
  defaultZoom,
  onZoomChange,
  minZoom,
  maxZoom,
  loop,
  markers = NO_MARKERS,
  playing = false,
  subscribeTime,
  followPlayhead = false,
  disabled = false,
  viewportClassName,
  rulerClassName,
  playheadClassName,
  loopClassName,
  markerClassName,
  handle,
  grid,
  corner: cornerContent,
  over,
  onHover,
  onSize,
  readout,
  ref,
  children,
  className,
  style,
  ...props
}: TimelineFrameProps & TimelineInner) {
  const duration = Number.isFinite(length) ? Math.max(0, length) : 0;
  const fps = rate && Number.isFinite(rate) && rate > 0 ? rate : undefined;
  const [kept, setKept] = React.useState(defaultValue);
  const change = (next: number) => {
    if (value === undefined) setKept(next);
    onValueChange?.(next);
  };
  const given = value ?? kept;
  const gesture = useGesture({ value: given, onValueChange: change, onValueCommit });
  const scroller = React.useRef<HTMLDivElement>(null);
  const corner = React.useRef<HTMLSpanElement>(null);
  const head = React.useRef<HTMLDivElement>(null);
  const hand = useHand();
  const held = React.useRef(false);
  const [width, setWidth] = React.useState(0);
  /** Null: all of it. */
  const [asked, setAsked] = React.useState<number | null>(defaultZoom ?? null);
  const [left, setLeft] = React.useState(0);
  /** What has to be at which pixel once the new size is drawn. */
  const anchor = React.useRef<{ seconds: number; x: number } | null>(null);

  const skin = useControlSkin(ownSkin);
  const { motionStyle } = useMotion(motion);
  const look = lookOf(
    {
      appearance,
      headerWidth,
      rowHeight,
      density,
      rulerHeight,
      playheadWidth,
      trimHitSize,
      clipInset,
      stripeWidth,
      stripeHeight,
      rowTint,
    },
    skin,
  );

  const all = duration > 0 ? width / duration : 0;
  const least = Math.max(minZoom ?? all, 0);
  const most = Math.max(least, maxZoom ?? CLOSEST);
  const scale = clamp(zoom ?? asked ?? all, least, most);
  /** The tracks fill the view when all of the time is shorter. */
  const long = scale < all ? width : duration * scale;
  const step = fps ? 1 / fps : 0.01;
  const at = clamp(Number.isFinite(gesture.value) ? gesture.value : 0, 0, duration);

  const ruler = React.useMemo<TimelineRuler>(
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

  const sized = useLatest(onSize);
  React.useLayoutEffect(() => {
    sized.current?.({ scale, least, most, width });
  }, [scale, least, most, width, sized]);

  const zoomTo = (to: number, x = width / 2) => {
    const next = clamp(to, least, most);
    if (next === scale) return;
    anchor.current = { seconds: (scroller.current!.scrollLeft + x) / scale, x };
    if (zoom === undefined) setAsked(next <= least && minZoom === undefined ? null : next);
    onZoomChange?.(next);
  };
  const place = (clientX: number, clientY: number) => {
    const node = scroller.current!;
    const box = node.getBoundingClientRect();
    return {
      x: clientX - box.left - corner.current!.offsetWidth + node.scrollLeft,
      y: clientY - box.top - head.current!.offsetHeight + node.scrollTop,
    };
  };
  const wheel = useWheel((turn) => {
    const node = scroller.current!;
    if (turn.zoom !== null) {
      if (disabled) return false;
      zoomTo(
        scale * turn.zoom,
        turn.clientX - node.getBoundingClientRect().left - corner.current!.offsetWidth,
      );
      return true;
    }
    const down = Math.abs(turn.x) <= Math.abs(turn.y);
    // With more tracks than fit, the wheel goes down through them.
    if (down && node.scrollHeight > node.clientHeight + 1) return false;
    const before = node.scrollLeft;
    node.scrollLeft += down ? turn.y : turn.x;
    // At its end, or with all of it in view, the page moves.
    return node.scrollLeft !== before;
  });
  const { root } = useEngineTransitions(animationEngine, useComposedRefs(scroller, ref));
  React.useEffect(() => wheel(scroller.current), [wheel]);

  /** Where the playhead is drawn. A clock moves it between two renders. */
  const live = React.useRef(at);
  const body = React.useRef<HTMLDivElement>(null);
  const time = React.useRef<HTMLOutputElement>(null);
  const read = React.useRef(-Infinity);
  const paint = useLatest((seconds: number, exact: boolean) => {
    const now = clamp(Number.isFinite(seconds) ? seconds : 0, 0, duration);
    live.current = now;
    for (const mark of body.current!.querySelectorAll<HTMLElement>("[data-playhead]"))
      mark.style.setProperty("--at", String(now));
    const node = scroller.current!;
    const x = now * scale;
    if (followPlayhead && playing && !exact && (x < node.scrollLeft || x > node.scrollLeft + width))
      node.scrollLeft = x - width / 4;
    const clock = performance.now();
    if (!exact && clock - read.current < READ && now < duration) return;
    read.current = clock;
    for (const place of [time.current, readout?.current]) {
      const text = ruler.read(now);
      if (place && place.textContent !== text) place.textContent = text;
    }
  });
  React.useLayoutEffect(() => {
    paint.current(at, true);
  }, [at, playing, paint]);
  React.useLayoutEffect(() => {
    paint.current(live.current, true);
  }, [ruler, paint]);
  React.useEffect(() => {
    if (!playing || !subscribeTime) return;
    return subscribeTime((seconds) => {
      if (!held.current) paint.current(seconds, false);
    });
  }, [playing, subscribeTime, paint]);

  const seek = (seconds: number) => {
    const next = ruler.snap(seconds);
    // The value of the app is behind its own clock while it plays.
    if (next === at && next !== live.current) {
      paint.current(next, true);
      change(next);
      onValueCommit?.(next);
      return;
    }
    gesture.move(next);
    gesture.end();
  };
  React.useImperativeHandle(handle, () => ({
    node: scroller.current!,
    scale,
    least,
    most,
    width,
    time: () => live.current,
    seek,
    zoomTo,
    at: place,
  }));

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
    if (disabled) return;
    if (event.key === "Escape") {
      if (!gesture.cancel()) return;
      held.current = false;
      hand.release();
      hand.glide();
      return event.stopPropagation();
    }
    const next = moved(event, playing ? live.current : at, step, 0, duration);
    if (next === null || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    gesture.move(ruler.snap(next));
    const node = scroller.current!;
    const x = next * scale;
    if (x < node.scrollLeft || x > node.scrollLeft + width) node.scrollLeft = x - width / 2;
  };
  const hover = useRafCallback((clientX: number) =>
    onHover?.(clamp(place(clientX, 0).x / (scale || 1), 0, duration)),
  );
  const leave = () => {
    hover.cancel();
    onHover?.(null);
  };

  const row = (order: number) => (grid ? { role: "row", "aria-rowindex": order } : undefined);
  const start = left / (scale || 1);
  const end = (left + width) / (scale || 1);
  const machined = look.marks["data-skin"] ?? look.marks["data-appearance"];

  return (
    <TimelineContext.Provider value={ruler}>
      <div
        {...props}
        {...look.marks}
        {...root}
        data-slot="timeline"
        data-markers={markers.length > 0 || undefined}
        data-disabled={disabled || undefined}
        className={[className, viewportClassName].filter(Boolean).join(" ") || undefined}
        style={
          {
            ...motionStyle,
            ...look.style,
            ...style,
            "--timeline-scale": `${scale}px`,
            ...(machined && { "--timeline-every": tickEvery(scale) }),
          } as React.CSSProperties
        }
        onScroll={(event) => {
          props.onScroll?.(event);
          setLeft(event.currentTarget.scrollLeft);
        }}
      >
        <div
          {...hand.marks}
          ref={body}
          data-slot="timeline-body"
          role={grid ? "presentation" : undefined}
          style={{ "--timeline-length": `${long}px` } as React.CSSProperties}
        >
          <div ref={head} data-slot="timeline-head" {...row(1)}>
            <span ref={corner} data-slot="timeline-label" role={grid ? "columnheader" : undefined}>
              {cornerContent ?? (
                <output ref={time} aria-hidden="true">
                  {ruler.read(at)}
                </output>
              )}
            </span>
            <div
              data-slot="timeline-ruler"
              role={grid ? "columnheader" : undefined}
              className={rulerClassName}
              onPointerDown={(event) => {
                if (event.button !== 0 || disabled) return;
                event.preventDefault();
                leave();
                event.currentTarget.setPointerCapture(event.pointerId);
                focusByHand(event.currentTarget.querySelector<HTMLElement>('[role="slider"]'));
                held.current = true;
                hand.press();
                follow(event);
              }}
              onPointerMove={(event) => {
                if (held.current) follow(event);
                else if (onHover && !disabled && event.pointerType !== "touch")
                  hover(event.clientX);
              }}
              onPointerLeave={leave}
              onPointerUp={release}
              onLostPointerCapture={release}
            >
              {ticks(duration, scale, start, end).map((tick) => (
                <span
                  key={tick.at}
                  aria-hidden="true"
                  data-slot="timeline-tick"
                  data-label={
                    tick.label && machined ? ruler.read(tick.at).replace(/\.00$/, "") : tick.label
                  }
                  style={{ left: tick.at * scale }}
                />
              ))}
              {markers.map((marker) => (
                <button
                  key={marker.id}
                  type="button"
                  data-slot="timeline-marker"
                  data-marker-id={marker.id}
                  tabIndex={grid ? -1 : undefined}
                  disabled={disabled}
                  aria-label={`${marker.label}, ${ruler.read(marker.time)}`}
                  className={markerClassName}
                  style={
                    {
                      "--at": marker.time,
                      ...(marker.tone && { "--tone": toneOf(marker.tone, "var(--muted)") }),
                    } as React.CSSProperties
                  }
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={() => seek(marker.time)}
                >
                  <span>{marker.label}</span>
                </button>
              ))}
              <div
                role="slider"
                tabIndex={disabled ? -1 : 0}
                data-slot="timeline-playhead"
                data-playhead=""
                aria-label={label}
                aria-valuemin={0}
                aria-valuemax={duration}
                aria-valuenow={at}
                aria-valuetext={ruler.read(at)}
                aria-disabled={disabled || undefined}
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
          {loop && (
            <span
              aria-hidden="true"
              data-slot="timeline-loop"
              className={loopClassName}
              style={{ "--start": loop.start, "--end": loop.end } as React.CSSProperties}
            />
          )}
          {over}
          {/* Over the tracks, and under their names. */}
          <span
            aria-hidden="true"
            data-slot="timeline-line"
            data-playhead=""
            className={playheadClassName}
            style={{ "--at": at } as React.CSSProperties}
          />
        </div>
      </div>
    </TimelineContext.Provider>
  );
}
