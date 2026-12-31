import * as React from "react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Toggle } from "@/components/ui/toggle";
import { useLatest } from "@/hooks/use-latest";
import { useRafCallback } from "@/hooks/use-raf-callback";
import { useEngineTransitions } from "@/lib/animation/engine-transitions";
import { useMotion } from "@/lib/animation/runtime";
import { useControlSkin } from "@/lib/control-skin";
import { useHistoryState } from "@/lib/history";
import { timecode } from "@/lib/timeline";
import {
  DENSITY,
  TimelineFrame,
  lookOf,
  toneOf,
  type TimelineFrameProps,
  type TimelineHandle,
} from "@/lib/timeline-frame";
import {
  buildClipIndex,
  deleteClips,
  endOf,
  frameStep,
  indexSnapPoints,
  moveClips,
  snapPoints,
  splitClips,
  trimClip,
  visibleClips,
  type TimelineClipData,
  type TimelineMarker,
  type TimelineSnap,
  type TimelineTrackData,
} from "@/lib/timeline-model";

type Clip = TimelineClipData;
type Flag = "muted" | "solo" | "locked";
type Part = "move" | "start" | "end";
export type TimelineEditName =
  | "Move clips"
  | "Trim clip"
  | "Split at playhead"
  | "Delete"
  | "Ripple delete";

export const TIMELINE_LABELS = {
  editor: "Timeline",
  tracks: "Tracks",
  play: "Play",
  pause: "Pause",
  undo: "Undo",
  redo: "Redo",
  split: "Split at playhead",
  remove: "Ripple delete",
  zoom: "Zoom",
  muted: "Mute",
  solo: "Solo",
  locked: "Lock",
  loading: "Loading…",
  empty: "No clips",
  noClips: "No clips in view",
  /** What the last change is called. */
  edit: (name: TimelineEditName) => name as string,
  count: (clips: number, selected: number) => `${clips} clips · ${selected} selected`,
  clip: (label: string, start: string, length: string) => `${label}, ${start}, ${length}`,
};

export interface TimelineEditorOptions {
  /** With tracks as data, the timeline edits them: it selects, moves, trims, splits and undoes. */
  tracks: readonly TimelineTrackData[];
  /** Without it, the timeline keeps what is muted, solo and locked. */
  onTracksChange?: (tracks: TimelineTrackData[]) => void;
  clips?: Clip[];
  defaultClips?: Clip[];
  /** Every value while they move. */
  onClipsChange?: (clips: Clip[]) => void;
  /** Once for each change, with its name. */
  onClipsCommit?: (clips: Clip[], edit: string) => void;
  /** What a clip has inside: a wave, some pictures. */
  renderClip?: (clip: Clip) => React.ReactNode;
  selection?: readonly string[];
  defaultSelection?: readonly string[];
  onSelectionChange?: (selection: string[]) => void;
  /** Clips stop at the playhead, at the markers, at other clips and at the frames. */
  snap?: boolean;
  /** In pixels. */
  snapDistance?: number;
  onPlayToggle?: () => void;
  showControls?: boolean;
  /** How tall it can be before it scrolls. */
  size?: "sm" | "md" | "lg";
  /** Pixels around the view where clips are drawn too. */
  overscan?: number;
  readOnly?: boolean;
  loading?: boolean;
  error?: React.ReactNode;
  empty?: React.ReactNode;
  labels?: Partial<typeof TIMELINE_LABELS>;
  toolbarClassName?: string;
  trackHeaderClassName?: string;
  laneClassName?: string;
  clipClassName?: string;
  trimClassName?: string;
}
export type TimelineEditorProps = Omit<TimelineFrameProps, "children"> & TimelineEditorOptions;

/** What goes to the frame. The rest is for the element around it. */
const FRAME = [
  "duration",
  "fps",
  "value",
  "defaultValue",
  "onValueChange",
  "onValueCommit",
  "label",
  "skin",
  "appearance",
  "headerWidth",
  "rowHeight",
  "density",
  "rulerHeight",
  "playheadWidth",
  "trimHitSize",
  "clipInset",
  "stripeWidth",
  "stripeHeight",
  "rowTint",
  "animationEngine",
  "motion",
  "zoom",
  "defaultZoom",
  "onZoomChange",
  "minZoom",
  "maxZoom",
  "loop",
  "markers",
  "playing",
  "subscribeTime",
  "followPlayhead",
  "viewportClassName",
  "rulerClassName",
  "playheadClassName",
  "loopClassName",
  "markerClassName",
] as const satisfies readonly (keyof TimelineFrameProps)[];

const PATHS = {
  play: "M5 3.2v9.6l8-4.8z",
  pause: "M5.5 3.5v9M10.5 3.5v9",
  undo: "M6 3 3 6l3 3M3 6h6.5a3.5 3.5 0 0 1 0 7H7",
  redo: "m10 3 3 3-3 3M13 6H6.5a3.5 3.5 0 0 0 0 7H9",
  split: "M8 2v12M5.5 5 2.5 8l3 3M10.5 5l3 3-3 3",
  remove: "M2.5 4.5h11M6 4.5V2.8h4v1.7M4 4.5l.6 8.7h6.8l.6-8.7M6.8 7v3.8M9.2 7v3.8",
  sound: "M2.5 6v4H5l3.5 3V3L5 6zM11 6a3 3 0 0 1 0 4",
  muted: "M2.5 6v4H5l3.5 3V3L5 6zM11 6.2l3 3.6M14 6.2l-3 3.6",
  solo: "M2.5 10.5V8a5.5 5.5 0 0 1 11 0v2.5M2.5 9.5h2v4h-2zM11.5 9.5h2v4h-2z",
  locked: "M3.5 7.2h9v6h-9zM5.5 7.2V5a2.5 2.5 0 0 1 5 0v2.2",
  unlocked: "M3.5 7.2h9v6h-9zM5.5 7.2V5a2.5 2.5 0 0 1 4.9-.7",
};
const Icon = ({ name }: { name: keyof typeof PATHS }) => (
  <svg viewBox="0 0 16 16" aria-hidden="true" data-slot="timeline-icon" data-name={name}>
    <path d={PATHS[name]} />
  </svg>
);

type Play = (
  element: Element | null,
  frames: Keyframe[],
  milliseconds: number,
  keep?: boolean,
) => void;

/** A ring that goes out when `signal` changes. */
function Pulse({ signal, play }: { signal: unknown; play: Play }) {
  const ref = React.useRef<HTMLSpanElement>(null);
  const was = React.useRef(signal);
  React.useLayoutEffect(() => {
    if (was.current === signal) return;
    was.current = signal;
    play(
      ref.current,
      [
        { opacity: 1, scale: 0.98 },
        { opacity: 0, scale: 1 },
      ],
      180,
    );
  }, [signal, play]);
  return <span ref={ref} aria-hidden="true" data-slot="timeline-pulse" />;
}

const EditorClip = React.memo(function EditorClip({
  clip,
  text,
  selected,
  locked,
  dragging,
  entering,
  exiting,
  play,
  renderClip,
  className,
  trimClassName,
  onStart,
  onKey,
  onFocused,
}: {
  clip: Clip;
  text: string;
  selected: boolean;
  locked: boolean;
  dragging: boolean;
  entering: boolean;
  exiting: boolean;
  play: Play;
  renderClip?: (clip: Clip) => React.ReactNode;
  className?: string;
  trimClassName?: string;
  onStart: (event: React.PointerEvent<HTMLElement>, clip: Clip, part: Part) => void;
  onKey: (event: React.KeyboardEvent, clip: Clip) => void;
  onFocused: (id: string) => void;
}) {
  const ref = React.useRef<HTMLDivElement>(null);
  const was = React.useRef({ selected, entering: false });
  React.useLayoutEffect(() => {
    const before = was.current;
    was.current = { selected, entering };
    if (exiting) {
      play(ref.current, [{}, { opacity: 0, scale: 0.98 }], 150, true);
    } else if (entering && !before.entering) {
      play(ref.current, [{ opacity: 0, scale: 0.98 }, {}], 200);
    } else if (selected && !before.selected) play(ref.current, [{ scale: 0.985 }, {}], 140);
  }, [selected, entering, exiting, play]);
  const trim = (part: "start" | "end") => (
    <span
      aria-hidden="true"
      data-part={part}
      className={trimClassName}
      onPointerDown={(event) => onStart(event, clip, part)}
    />
  );
  return (
    <div
      ref={ref}
      role="gridcell"
      tabIndex={-1}
      aria-selected={selected}
      aria-disabled={locked || undefined}
      aria-hidden={exiting || undefined}
      aria-label={text}
      data-slot="timeline-clip"
      data-clip-id={clip.id}
      data-track-id={clip.track}
      data-selected={selected || undefined}
      data-dragging={dragging || undefined}
      data-exiting={exiting || undefined}
      data-locked={locked || undefined}
      data-tone={clip.tone ? "" : undefined}
      className={className}
      style={
        {
          "--start": clip.start,
          "--end": endOf(clip),
          "--tone": toneOf(clip.tone, "var(--signal)"),
        } as React.CSSProperties
      }
      onPointerDown={(event) => onStart(event, clip, "move")}
      onFocus={() => onFocused(clip.id)}
      onKeyDown={(event) => onKey(event, clip)}
    >
      <span aria-hidden="true" data-slot="timeline-tone" />
      <div data-part="whole">
        <span data-slot="timeline-clip-label">{clip.label}</span>
        {renderClip && (
          <span aria-hidden="true" data-slot="timeline-clip-content">
            {renderClip(clip)}
          </span>
        )}
      </div>
      <Pulse signal={selected} play={play} />
      {!locked && !exiting && (
        <>
          {trim("start")}
          {trim("end")}
        </>
      )}
    </div>
  );
});

type Gesture = { pointer: number; selection: readonly string[] } & (
  | {
      kind: Part;
      x: number;
      anchor: Clip;
      ids: Set<string>;
      base: Clip[];
      current: Clip[];
      moved: boolean;
      snap?: TimelineSnap;
    }
  | { kind: "box"; x: number; y: number; initial: readonly string[] }
);

const NO_CLIPS: Clip[] = [];
const NO_IDS: string[] = [];
const NO_MARKERS: readonly TimelineMarker[] = [];

const sameList = (a: readonly unknown[], b: readonly unknown[]) =>
  a === b || (a.length === b.length && a.every((each, index) => each === b[index]));
/** An app that keeps the clips can give back a copy of them. */
function sameClips(a: Clip[] | undefined, b: Clip[] | undefined) {
  if (a === b) return true;
  if (!a || !b || a.length !== b.length) return false;
  return a.every((clip, index) => {
    const other = b[index]!;
    const keys = Object.keys(clip) as (keyof Clip)[];
    return (
      clip === other ||
      (keys.length === Object.keys(other).length &&
        keys.every((key) => Object.hasOwn(other, key) && Object.is(clip[key], other[key])))
    );
  });
}

/** An editor of clips in tracks. The app has the media and the clock. */
export function TimelineEditor({
  tracks: givenTracks,
  onTracksChange,
  clips: givenClips,
  defaultClips = NO_CLIPS,
  onClipsChange,
  onClipsCommit,
  renderClip,
  selection: givenSelection,
  defaultSelection = NO_IDS,
  onSelectionChange,
  snap = true,
  snapDistance = 8,
  onPlayToggle,
  showControls = true,
  size = "md",
  overscan = 120,
  readOnly = false,
  loading = false,
  error,
  empty,
  labels,
  toolbarClassName,
  trackHeaderClassName,
  laneClassName,
  clipClassName,
  trimClassName,
  disabled: givenDisabled = false,
  ref,
  onKeyDown,
  "aria-label": ariaLabel,
  "aria-labelledby": labelledBy,
  ...rest
}: TimelineEditorProps) {
  const own: Record<string, unknown> = { ...rest };
  const frame = {} as Pick<TimelineFrameProps, (typeof FRAME)[number]>;
  for (const name of FRAME) {
    if (own[name] !== undefined) Object.assign(frame, { [name]: own[name] });
    delete own[name];
  }
  const { fps, playing = false, markers = NO_MARKERS, animationEngine, motion, density } = frame;
  const duration = Number.isFinite(frame.duration) ? Math.max(0, frame.duration) : 0;
  const say = { ...TIMELINE_LABELS, ...labels };
  const failed = error !== undefined && error !== null && error !== false;
  const disabled = givenDisabled || loading || failed;
  const locked = disabled || readOnly;
  const sheet = frame.appearance === "sheet";
  const skin = useControlSkin(sheet ? "flat" : frame.skin);
  const machined = sheet || skin !== "flat";
  const pieces = { skin, animationEngine, motion } as const;

  const outer = React.useRef<HTMLDivElement>(null);
  const handle = React.useRef<TimelineHandle>(null);
  const compose = React.useCallback(
    (node: HTMLDivElement | null) => {
      outer.current = node;
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    },
    [ref],
  );
  const { root, drive } = useEngineTransitions(animationEngine, compose);
  const { motion: timing, motionStyle } = useMotion(motion);
  const still = !!timing.config.reducedMotion;
  const player = useLatest<Play>((element, frames, milliseconds, keep) => {
    if (!element) return;
    if (still) {
      if (keep) (element as HTMLElement).style.opacity = "0";
      return;
    }
    drive(
      element.animate(frames, {
        duration: timing.scaleDuration(milliseconds),
        easing: timing.easeCss,
        fill: keep ? "forwards" : "none",
      }),
    );
  });
  const play = React.useCallback<Play>((...all) => player.current(...all), [player]);

  // The size of the time, and what of it is in view.
  const [scaled, setScaled] = React.useState({ scale: 0, least: 0, most: 0, width: 0 });
  const { scale } = scaled;
  const [view, setView] = React.useState({ left: 0, top: 0, height: 0 });
  const measure = React.useCallback(() => {
    const { node } = handle.current!;
    const next = { left: node.scrollLeft, top: node.scrollTop, height: node.clientHeight };
    setView((old) =>
      old.left === next.left && old.top === next.top && old.height === next.height ? old : next,
    );
  }, []);
  React.useLayoutEffect(() => {
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(handle.current!.node);
    return () => observer.disconnect();
  }, [measure]);
  React.useLayoutEffect(measure, [scale, measure]);
  const scrolled = useRafCallback(measure);

  // Tracks.
  const [flags, setFlags] = React.useState<Record<string, Partial<Record<Flag, boolean>>>>({});
  const [lastTracks, setLastTracks] = React.useState(givenTracks);
  if (lastTracks !== givenTracks) {
    // What the app changes wins over what was kept here.
    setLastTracks(givenTracks);
    const next: typeof flags = {};
    for (const [id, own] of Object.entries(flags)) {
      const before = lastTracks.find((track) => track.id === id);
      const after = givenTracks.find((track) => track.id === id);
      for (const [flag, on] of Object.entries(own) as [Flag, boolean][])
        if (before && after && before[flag] === after[flag]) next[id] = { ...next[id], [flag]: on };
    }
    setFlags(next);
  }
  const tracks = React.useMemo(
    () =>
      onTracksChange ? givenTracks : givenTracks.map((each) => ({ ...each, ...flags[each.id] })),
    [givenTracks, flags, onTracksChange],
  );
  const lockedTrack = (id: string) => !!tracks.find((track) => track.id === id)?.locked;
  const rows = React.useMemo(() => {
    const gap = machined ? 0 : 4;
    const usual = machined
      ? DENSITY[density ?? "default"]
      : { compact: 36, default: 44, comfortable: 56 }[density ?? "default"];
    let y = 0;
    return tracks.map((track) => {
      const height = Math.max(machined ? 40 : 32, track.height ?? frame.rowHeight ?? usual);
      const row = { track, y: y + gap, height };
      y += gap + height;
      return row;
    });
  }, [tracks, machined, density, frame.rowHeight]);

  // Clips, and what can be undone.
  const history = useHistoryState(givenClips ?? defaultClips);
  const clips = givenClips ?? history.value;
  const lastClips = React.useRef(givenClips);
  const sent = React.useRef<Clip[] | undefined>(undefined);
  const waiting = React.useRef<{ clips: Clip[]; accept: () => void } | null>(null);
  const [drag, setDrag] = React.useState<{
    id: string;
    base: Clip[];
    ids: Set<string>;
    positions: number[];
  } | null>(null);
  // A drag keeps every clip in its place of the list, so only the ones that move are sorted again.
  const document_ = drag?.base ?? clips;
  const byId = React.useMemo(() => new Map(document_.map((clip) => [clip.id, clip])), [document_]);
  const index = React.useMemo(() => buildClipIndex(document_), [document_]);
  const moving = React.useMemo(
    () => drag && buildClipIndex(drag.positions.flatMap((at) => clips[at] ?? [])),
    [drag, clips],
  );

  const [keptSelection, setKeptSelection] = React.useState(defaultSelection);
  const rawSelection = givenSelection ?? keptSelection;
  const selection = React.useMemo(
    () => [...new Set(rawSelection.filter((id) => byId.has(id)))],
    [rawSelection, byId],
  );
  const selected = React.useMemo(() => new Set(selection), [selection]);
  const [status, setStatus] = React.useState("");
  const choose = (ids: readonly string[]) => {
    setStatus("");
    if (sameList(ids, rawSelection)) return;
    if (givenSelection === undefined) setKeptSelection(ids);
    onSelectionChange?.([...ids]);
  };

  // The clips that come and go.
  const [presence, setPresence] = React.useState<{ entering: Set<string>; exiting: Clip[] }>({
    entering: new Set(),
    exiting: [],
  });
  const lastDocument = React.useRef(document_);
  React.useLayoutEffect(() => {
    const old = lastDocument.current;
    lastDocument.current = document_;
    if (old === document_ || still) return;
    const before = new Set(old.map((clip) => clip.id));
    const added = document_.filter((clip) => !before.has(clip.id));
    const removed = old.filter((clip) => !byId.has(clip.id));
    if (!added.length && !removed.length) return;
    setPresence({ entering: new Set(added.map((clip) => clip.id)), exiting: removed });
  }, [document_, byId, still]);
  React.useEffect(() => {
    if (!presence.entering.size && !presence.exiting.length) return;
    const timer = window.setTimeout(
      () => setPresence({ entering: new Set(), exiting: [] }),
      timing.scaleDuration(200) + 30,
    );
    return () => window.clearTimeout(timer);
  }, [presence, timing]);

  const gesture = React.useRef<Gesture | null>(null);
  const [guide, setGuide] = React.useState<number>();
  const [box, setBox] = React.useState<Record<"x" | "y" | "width" | "height", number> | null>(null);
  const guideRef = React.useRef<HTMLSpanElement>(null);
  React.useLayoutEffect(() => {
    if (guide !== undefined) play(guideRef.current, [{ scale: "4 1", opacity: 0.4 }, {}], 160);
  }, [guide, play]);

  // The focus. Everything in the grid is one stop, and the arrows go through it.
  const [focused, setFocused] = React.useState<string | null>(null);
  const goTo = React.useRef<string | null>(null);
  const inGrid = React.useRef<HTMLElement | null>(null);
  const focusGrid = () => handle.current?.node.focus({ preventScroll: true });
  React.useLayoutEffect(() => {
    const id = goTo.current;
    if (id === null) return;
    goTo.current = null;
    const clip = outer.current?.querySelector<HTMLElement>(
      `[data-clip-id="${CSS.escape(id)}"]:not([data-exiting])`,
    );
    if (clip) clip.focus({ preventScroll: true });
    else focusGrid();
  }, [clips, focused, drag]);
  React.useLayoutEffect(() => {
    const was = inGrid.current;
    const grid = handle.current?.node;
    if (!was || !grid || (was.isConnected && !was.matches(":disabled"))) return;
    // What had the focus is gone.
    inGrid.current = null;
    grid.tabIndex = 0;
    if (grid.ownerDocument.activeElement === grid.ownerDocument.body) focusGrid();
  });
  /** A clip that goes to another track is another element. */
  const keepFocus = (next: Clip[]) => {
    const active = outer.current?.ownerDocument.activeElement;
    if (!(active instanceof HTMLElement) || !outer.current?.contains(active)) return;
    const { clipId, trackId } = active.dataset;
    if (clipId && next.find((clip) => clip.id === clipId)?.track !== trackId) goTo.current = clipId;
  };

  /** With clips that the app keeps, a step counts when the app takes it. */
  const record = (next: Clip[], accept: () => void) => {
    waiting.current = null;
    if (givenClips === undefined || sameClips(givenClips, next)) accept();
    else waiting.current = { clips: next, accept };
  };
  const send = (next: Clip[]) => {
    keepFocus(next);
    sent.current = next;
    if (givenClips === undefined) history.set(next);
    onClipsChange?.(next);
  };
  const commit = (next: Clip[], name: TimelineEditName) => {
    record(next, () => history.commit(name, next));
    onClipsCommit?.(next, name);
    setStatus(say.edit(name));
  };
  const apply = (next: Clip[], name: TimelineEditName) => {
    if (next === clips || gesture.current) return;
    send(next);
    commit(next, name);
  };
  const travel = (way: "undo" | "redo") => {
    const entry = way === "undo" ? history.past.at(-1) : history.future[0];
    if (locked || gesture.current || !entry) return;
    const next = way === "undo" ? entry.before : entry.after;
    send(next);
    record(next, history[way]);
    const name = `${say[way]}: ${say.edit(entry.label as TimelineEditName)}`;
    onClipsCommit?.(next, `${way === "undo" ? "Undo" : "Redo"} ${entry.label}`);
    setStatus(name);
    if ((way === "undo" ? history.past : history.future).length === 1) focusGrid();
  };

  const release = (at: Gesture) => {
    gesture.current = null;
    const node = handle.current!.node;
    if (node.hasPointerCapture(at.pointer)) node.releasePointerCapture(at.pointer);
    setDrag(null);
    setGuide(undefined);
    setBox(null);
  };
  const point = (clientX: number, clientY: number) => handle.current!.at(clientX, clientY);
  const trackAt = (y: number) =>
    rows.find((row) => y < row.y + row.height)?.track.id ?? rows.at(-1)?.track.id;

  const pull = useRafCallback((clientX: number, clientY: number) => {
    const at = gesture.current;
    if (!at) return;
    const { x, y } = point(clientX, clientY);
    if (at.kind === "box") {
      const next = {
        x: Math.min(x, at.x),
        y: Math.min(y, at.y),
        width: Math.abs(x - at.x),
        height: Math.abs(y - at.y),
      };
      setBox(next);
      const ids = new Set(at.initial);
      for (const row of rows) {
        const lane = index.get(row.track.id);
        if (!lane || row.y > next.y + next.height || row.y + row.height < next.y) continue;
        for (const clip of visibleClips(lane, next.x / scale, (next.x + next.width) / scale))
          ids.add(clip.id);
      }
      choose([...ids]);
      return;
    }
    const { anchor, base } = at;
    const delta = (x - at.x) / scale;
    const over = trackAt(y) ?? anchor.track;
    if (!at.moved && Math.abs(x - at.x) < 2 && over === anchor.track) return;
    at.moved = true;
    at.snap ??= {
      fps,
      tolerance: snap ? snapDistance / scale : -1,
      points: [],
      nearest: snap
        ? indexSnapPoints(snapPoints(base, at.ids, handle.current!.time(), markers))
        : undefined,
    };
    const next =
      at.kind === "move"
        ? moveClips(base, tracks, at.ids, anchor.id, delta, over, duration, at.snap)
        : trimClip(
            base,
            anchor.id,
            at.kind,
            (at.kind === "start" ? anchor.start : endOf(anchor)) + delta,
            duration,
            at.snap,
          );
    setGuide(next.guide);
    if (next.clips === at.current) return;
    at.current = next.clips;
    send(next.clips);
  });
  const finish = (event: React.PointerEvent) => {
    const at = gesture.current;
    if (!at || at.pointer !== event.pointerId) return;
    pull.flush();
    release(at);
    if (at.kind !== "box" && !sameClips(at.current, at.base))
      commit(at.current, at.kind === "move" ? "Move clips" : "Trim clip");
  };
  const cancel = (outside = false) => {
    const at = gesture.current;
    if (!at) return;
    pull.cancel();
    release(at);
    if (outside) return;
    choose(at.selection);
    if (at.kind !== "box" && at.current !== at.base) send(at.base);
  };
  const lost = (event: React.PointerEvent) => {
    if (gesture.current?.pointer === event.pointerId) cancel();
  };
  const latestCancel = useLatest(cancel);
  React.useLayoutEffect(() => {
    const at = gesture.current;
    if (at && (disabled || (readOnly && at.kind !== "box"))) latestCancel.current();
  }, [disabled, readOnly, latestCancel]);
  const { reset } = history;
  React.useLayoutEffect(() => {
    const previous = lastClips.current;
    lastClips.current = givenClips;
    if (waiting.current && sameClips(givenClips, waiting.current.clips)) {
      const { accept } = waiting.current;
      waiting.current = null;
      accept();
    }
    if (!givenClips || sameClips(givenClips, sent.current) || sameClips(givenClips, previous))
      return;
    // Another document: what was under way, and what could be undone, was of the one before.
    sent.current = undefined;
    waiting.current = null;
    goTo.current = null;
    setStatus("");
    reset(givenClips);
    latestCancel.current(true);
  }, [givenClips, reset, latestCancel]);

  const start = useLatest((event: React.PointerEvent<HTMLElement>, clip: Clip, part: Part) => {
    if (gesture.current || event.button !== 0 || disabled) return;
    event.stopPropagation();
    event.preventDefault();
    const add = event.shiftKey;
    const has = selected.has(clip.id);
    const next = add
      ? has
        ? selection.filter((id) => id !== clip.id)
        : [...selection, clip.id]
      : has
        ? selection
        : [clip.id];
    choose(next);
    event.currentTarget
      .closest<HTMLElement>("[data-clip-id]")
      ?.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
    if (locked || lockedTrack(clip.track) || !next.includes(clip.id)) return;
    const ids = new Set(part === "move" ? next : [clip.id]);
    gesture.current = {
      kind: part,
      pointer: event.pointerId,
      x: point(event.clientX, event.clientY).x,
      anchor: clip,
      ids,
      base: clips,
      current: clips,
      moved: false,
      selection,
    };
    handle.current!.node.setPointerCapture(event.pointerId);
    setDrag({
      id: clip.id,
      base: clips,
      ids,
      positions: clips.flatMap((each, at) => (ids.has(each.id) ? [at] : [])),
    });
  });
  const startBox = (event: React.PointerEvent<HTMLElement>) => {
    if (gesture.current || event.button !== 0 || disabled || event.target !== event.currentTarget)
      return;
    event.preventDefault();
    focusGrid();
    const at = point(event.clientX, event.clientY);
    gesture.current = {
      kind: "box",
      pointer: event.pointerId,
      ...at,
      initial: event.shiftKey ? selection : [],
      selection,
    };
    handle.current!.node.setPointerCapture(event.pointerId);
    if (!event.shiftKey) choose([]);
  };

  const show = (clip: Clip) => {
    const { node, width } = handle.current!;
    const x = clip.start * scale;
    if (x < node.scrollLeft || x >= node.scrollLeft + width) node.scrollLeft = x - width / 2;
    const row = rows.find((each) => each.track.id === clip.track)!;
    const room = node.clientHeight - (node.scrollHeight - (rows.at(-1)!.y + rows.at(-1)!.height));
    if (row.y < node.scrollTop) node.scrollTop = row.y;
    else if (row.y + row.height > node.scrollTop + room) node.scrollTop = row.y + row.height - room;
    measure();
  };
  const clipKey = useLatest((event: React.KeyboardEvent, clip: Clip) => {
    const { key, shiftKey, altKey } = event;
    if (disabled || gesture.current || event.ctrlKey || event.metaKey) return;
    if (key === "Enter" || (key === " " && shiftKey)) {
      event.preventDefault();
      choose(
        selected.has(clip.id) ? selection.filter((id) => id !== clip.id) : [...selection, clip.id],
      );
      return;
    }
    if (!/^Arrow(Left|Right|Up|Down)$/.test(key)) return;
    event.preventDefault();
    if (locked || lockedTrack(clip.track)) return;
    const ids = new Set(selected.has(clip.id) ? selection : [clip.id]);
    if (!selected.has(clip.id)) choose([clip.id]);
    const sideways = key === "ArrowLeft" || key === "ArrowRight";
    const way = key === "ArrowLeft" || key === "ArrowUp" ? -1 : 1;
    const by = way * frameStep(fps) * (altKey ? 10 : 1);
    const exact = { fps, tolerance: -1, points: [] };
    const order = tracks.findIndex((track) => track.id === clip.track);
    const next = shiftKey
      ? trimClip(
          clips,
          clip.id,
          sideways ? "end" : "start",
          (sideways ? endOf(clip) : clip.start) + by,
          duration,
          exact,
        )
      : moveClips(
          clips,
          tracks,
          ids,
          clip.id,
          sideways ? by : 0,
          sideways ? clip.track : (tracks[order + way]?.id ?? clip.track),
          duration,
          exact,
        );
    apply(next.clips, shiftKey ? "Trim clip" : "Move clips");
    const after = next.clips.find((each) => each.id === clip.id);
    if (after) show(after);
  });
  const onStart = React.useCallback<React.ComponentProps<typeof EditorClip>["onStart"]>(
    (...all) => start.current(...all),
    [start],
  );
  const onKey = React.useCallback<React.ComponentProps<typeof EditorClip>["onKey"]>(
    (...all) => clipKey.current(...all),
    [clipKey],
  );

  /** The markers are the first row, and then each track has its buttons and its clips, also the ones out of view. */
  const walk = (target: HTMLElement, key: string) => {
    const { node } = handle.current!;
    const lines: (HTMLElement | Clip)[][] = [
      [...node.querySelectorAll<HTMLElement>("[data-marker-id]")],
    ];
    const heads = node.querySelectorAll<HTMLElement>('[data-slot="timeline-flags"]');
    for (const [order, track] of tracks.entries())
      lines.push([
        ...(heads[order]?.querySelectorAll<HTMLElement>("button:not(:disabled)") ?? []),
        ...(index.get(track.id)?.clips ?? []),
      ]);
    const here = (item: HTMLElement | Clip) =>
      item instanceof HTMLElement ? item === target : item.id === target.dataset.clipId;
    const way = key === "ArrowUp" || key === "ArrowLeft" ? -1 : 1;
    let line = lines.findIndex((items) => items.some(here));
    let place = lines[line]?.findIndex(here) ?? 0;
    if (line < 0) {
      line = way < 0 ? lines.length - 1 : 0;
      place = way < 0 ? Infinity : 0;
    } else if (key === "ArrowUp" || key === "ArrowDown") line += way;
    else place += way;
    while (lines[line]?.length === 0) line += way;
    const items = lines[line];
    if (!items || place < 0 || (key === "ArrowRight" && place >= items.length)) return;
    const next = items[Math.min(place, items.length - 1)]!;
    if (next instanceof HTMLElement) return next.focus();
    show(next);
    goTo.current = next.id;
    setFocused(next.id);
    if (focused === next.id) focusGrid();
  };

  const split = () => {
    if (locked || gesture.current || !selected.size) return;
    const at = handle.current!.time();
    apply(splitClips(clips, tracks, selected, at, fps), "Split at playhead");
  };
  const remove = (ripple: boolean) => {
    if (locked || gesture.current || !selected.size) return;
    const next = deleteClips(clips, tracks, selected, ripple);
    if (next === clips) return;
    focusGrid();
    apply(next, ripple ? "Ripple delete" : "Delete");
    const left = new Set(next.map((clip) => clip.id));
    const ids = selection.filter((id) => left.has(id));
    if (givenSelection === undefined) setKeptSelection(ids);
    onSelectionChange?.(ids);
  };
  const keys = (event: React.KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(event);
    const { key, shiftKey } = event;
    if (gesture.current) {
      if (key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      cancel();
      return;
    }
    if (event.defaultPrevented || disabled) return;
    const target = event.target as HTMLElement;
    const { node, seek, time, zoomTo } = handle.current!;
    const playhead = target.dataset.slot === "timeline-playhead";
    if (target.matches("input, textarea, select, [contenteditable=true]")) return;
    if (target.closest("[role=slider]") && !playhead) return;
    const mod = event.ctrlKey || event.metaKey;
    if (mod && !event.altKey && /^[zy]$/i.test(key)) {
      event.preventDefault();
      travel(key.toLowerCase() === "y" || shiftKey ? "redo" : "undo");
      return;
    }
    if (/^Arrow(Left|Right|Up|Down)$/.test(key)) {
      if (!node.contains(target) || playhead) return;
      event.preventDefault();
      walk(target, key);
      return;
    }
    if (mod || event.altKey) return;
    const does: Record<string, (() => void) | undefined> = {
      " ": target.closest("button") || shiftKey || event.repeat ? undefined : onPlayToggle,
      Home: () => seek(0),
      End: () => seek(duration),
      ",": () => seek(time() - frameStep(fps)),
      ".": () => seek(time() + frameStep(fps)),
      s: split,
      "+": () => zoomTo(scale * 1.25),
      "=": () => zoomTo(scale * 1.25),
      "-": () => zoomTo(scale * 0.8),
      Backspace: () => remove(shiftKey),
      Delete: () => remove(shiftKey),
      Escape: selection.length ? () => choose([]) : undefined,
    };
    const action = does[key.length === 1 ? key.toLowerCase() : key];
    if (!action) return;
    event.preventDefault();
    action();
  };

  const toggle = (track: TimelineTrackData, flag: Flag) => {
    if (locked || gesture.current) return;
    const on = !track[flag];
    if (onTracksChange)
      onTracksChange(tracks.map((each) => (each.id === track.id ? { ...each, [flag]: on } : each)));
    else setFlags((old) => ({ ...old, [track.id]: { ...old[track.id], [flag]: on } }));
  };

  const from = Math.max(0, (view.left - overscan) / (scale || 1));
  const to = Math.min(duration, (view.left + scaled.width + overscan) / (scale || 1));
  const solo = tracks.some((track) => track.solo);
  const pinned = focused
    ? drag?.ids.has(focused)
      ? clips.find((clip) => clip.id === focused)
      : byId.get(focused)
    : undefined;
  const inside = (id: string, y: number, height: number) => {
    const lane = index.get(id);
    const near = y + height >= view.top - overscan && y <= view.top + view.height + overscan;
    let shown = near && lane && scale ? visibleClips(lane, from, to) : [];
    if (drag) {
      const others = moving?.get(id);
      shown = shown.filter((clip) => !drag.ids.has(clip.id));
      if (others && near) shown = [...shown, ...visibleClips(others, from, to)];
    }
    // The one with the focus stays, so that a key still finds it.
    if (pinned?.track === id && !shown.some((clip) => clip.id === pinned.id))
      shown = [...shown, pinned];
    // In this order a clip never goes to another place of the list while it moves.
    return drag ? shown.sort((a, b) => (a.id < b.id ? -1 : 1)) : shown;
  };
  const readout = React.useRef<HTMLOutputElement>(null);
  const hover = React.useRef<HTMLSpanElement>(null);
  const look = lookOf(frame, skin);
  const nothing = !tracks.length || !clips.length;
  const tool = (
    name: "undo" | "redo" | "split" | "remove",
    onClick: () => void,
    enabled: boolean,
  ) => (
    <Button
      {...pieces}
      variant="ghost"
      size="icon-sm"
      disabled={locked || !enabled}
      aria-label={say[name]}
      onClick={onClick}
    >
      <Icon name={name} />
    </Button>
  );

  return (
    <div
      {...own}
      {...look.marks}
      {...root}
      data-slot="timeline-editor"
      data-size={size}
      data-state={
        failed
          ? "error"
          : loading
            ? "loading"
            : disabled
              ? "disabled"
              : readOnly
                ? "readonly"
                : nothing
                  ? "empty"
                  : "ready"
      }
      style={{ ...motionStyle, ...(own.style as React.CSSProperties) }}
      onKeyDown={keys}
    >
      {showControls && (
        <div data-slot="timeline-toolbar" className={toolbarClassName}>
          <span data-slot="timeline-play">
            <Button
              {...pieces}
              variant={machined ? "outline" : "secondary"}
              size="icon-sm"
              disabled={disabled || !onPlayToggle}
              aria-label={playing ? say.pause : say.play}
              onClick={onPlayToggle}
            >
              <Icon name={playing ? "pause" : "play"} />
            </Button>
            <Pulse signal={playing} play={play} />
          </span>
          {tool("undo", () => travel("undo"), history.past.length > 0)}
          {tool("redo", () => travel("redo"), history.future.length > 0)}
          {tool("split", split, selection.length > 0)}
          {tool("remove", () => remove(true), selection.length > 0)}
          <output ref={readout} aria-live="off" aria-label={frame.label ?? "Playhead"}>
            {timecode(frame.value ?? frame.defaultValue ?? 0, fps)}
          </output>
          <span data-slot="timeline-zoom">
            <Slider
              // Until there is a width there is no zoom, and it does not travel to the first one.
              key={scaled.width > 0 ? "ready" : "first"}
              {...pieces}
              aria-label={say.zoom}
              min={Math.floor(scaled.least)}
              max={Math.max(Math.ceil(scaled.most), Math.floor(scaled.least) + 1)}
              step={1}
              value={Math.round(scale)}
              disabled={disabled}
              onValueChange={(next: number) => handle.current!.zoomTo(next)}
            />
            <span aria-hidden="true">{Math.round(scale)} px/s</span>
          </span>
        </div>
      )}
      <TimelineFrame
        {...frame}
        maxZoom={frame.maxZoom ?? 400}
        grid
        handle={handle}
        disabled={disabled}
        corner={say.tracks}
        readout={readout}
        onSize={setScaled}
        onHover={(seconds) => {
          if (hover.current)
            hover.current.textContent = seconds === null ? "" : timecode(seconds, fps);
        }}
        role="grid"
        dir="ltr"
        tabIndex={0}
        aria-label={ariaLabel ?? (labelledBy ? undefined : say.editor)}
        aria-labelledby={labelledBy}
        aria-busy={(!failed && loading) || undefined}
        aria-rowcount={tracks.length + 1}
        aria-multiselectable="true"
        aria-disabled={disabled || undefined}
        aria-readonly={readOnly || undefined}
        onScroll={() => scrolled()}
        onPointerMove={(event) => {
          if (gesture.current?.pointer === event.pointerId) pull(event.clientX, event.clientY);
        }}
        onPointerUp={finish}
        onPointerCancel={lost}
        onLostPointerCapture={lost}
        onFocusCapture={(event) => {
          const { currentTarget: grid, target } = event;
          if (target.dataset.slot === "timeline-playhead") return;
          grid.tabIndex = target === grid ? 0 : -1;
          inGrid.current = target;
          target.tabIndex = 0;
          if (!target.dataset.clipId) setFocused(null);
        }}
        onBlurCapture={(event) => {
          const { currentTarget: grid, target } = event;
          if (target.dataset.slot === "timeline-playhead") return;
          if (target !== grid) target.tabIndex = -1;
          grid.tabIndex = 0;
          inGrid.current = null;
        }}
      >
        <div role="rowgroup" data-slot="timeline-rows">
          {rows.map(({ track, y, height }, order) => {
            const shown = inside(track.id, y, height);
            const off = locked || !!track.locked;
            const gone = presence.exiting.filter(
              (clip) => clip.track === track.id && !byId.has(clip.id),
            );
            return (
              <div
                key={track.id}
                role="row"
                aria-rowindex={order + 2}
                data-slot="timeline-track"
                data-track-id={track.id}
                data-dim={track.muted || (solo && !track.solo) || undefined}
                data-locked={track.locked || undefined}
                style={{ "--timeline-track": `${height}px` } as React.CSSProperties}
              >
                <div role="rowheader" data-slot="timeline-label" className={trackHeaderClassName}>
                  <span data-slot="timeline-name">
                    {sheet && <span aria-hidden="true">{String(order + 1).padStart(2, "0")}</span>}
                    {track.label}
                  </span>
                  <span data-slot="timeline-flags">
                    {(["muted", "solo", "locked"] as const).map((flag) => (
                      <span key={flag}>
                        <Toggle
                          {...pieces}
                          variant={machined ? "outline" : "ghost"}
                          size="sm"
                          tabIndex={-1}
                          pressed={!!track[flag]}
                          disabled={locked}
                          aria-label={`${say[flag]} ${track.label}`}
                          onPressedChange={() => toggle(track, flag)}
                        >
                          {sheet ? (
                            <span aria-hidden="true">{say[flag][0]}</span>
                          ) : (
                            <Icon
                              name={
                                flag === "muted" && !track.muted
                                  ? "sound"
                                  : flag === "locked" && !track.locked
                                    ? "unlocked"
                                    : flag
                              }
                            />
                          )}
                        </Toggle>
                        <Pulse signal={!!track[flag]} play={play} />
                      </span>
                    ))}
                  </span>
                </div>
                <div
                  role="presentation"
                  data-slot="timeline-lane"
                  className={laneClassName}
                  onPointerDown={startBox}
                >
                  {!shown.length && (
                    <span role="gridcell" data-slot="timeline-none">
                      {say.noClips}
                    </span>
                  )}
                  {[...shown, ...gone].map((clip) => (
                    <EditorClip
                      key={clip.id}
                      clip={clip}
                      text={say.clip(
                        clip.label,
                        timecode(clip.start, fps),
                        timecode(clip.duration, fps),
                      )}
                      selected={selected.has(clip.id)}
                      locked={off}
                      dragging={drag?.id === clip.id}
                      entering={presence.entering.has(clip.id)}
                      exiting={!byId.has(clip.id)}
                      play={play}
                      renderClip={renderClip}
                      className={clipClassName}
                      trimClassName={trimClassName}
                      onStart={onStart}
                      onKey={onKey}
                      onFocused={setFocused}
                    />
                  ))}
                </div>
              </div>
            );
          })}
          {guide !== undefined && (
            <span
              ref={guideRef}
              aria-hidden="true"
              data-slot="timeline-guide"
              style={{ "--at": guide } as React.CSSProperties}
            />
          )}
          {box && (
            <span
              aria-hidden="true"
              data-slot="timeline-box"
              style={
                {
                  "--x": `${box.x}px`,
                  top: box.y,
                  width: box.width,
                  height: box.height,
                } as React.CSSProperties
              }
            />
          )}
        </div>
      </TimelineFrame>
      <div data-slot="timeline-status">
        <div role={failed ? "alert" : "status"}>
          {failed
            ? error
            : loading
              ? say.loading
              : nothing
                ? (empty ?? say.empty)
                : status || say.count(clips.length, selection.length)}
        </div>
        <span ref={hover} aria-hidden="true" data-slot="timeline-hover" />
      </div>
    </div>
  );
}
