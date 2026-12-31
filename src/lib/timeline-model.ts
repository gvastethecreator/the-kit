import { clamp } from "@/lib/number";

export interface TimelineTrackData {
  id: string;
  label: string;
  /** Clips only move between tracks of the same kind. */
  kind: string;
  /** In pixels. */
  height?: number;
  muted?: boolean;
  locked?: boolean;
  solo?: boolean;
}
export interface TimelineClipData {
  id: string;
  track: string;
  start: number;
  duration: number;
  label: string;
  /** A color, or the name of a variable of the app: "chart-1". */
  tone?: string;
  /** Seconds of the source that are cut before its start. */
  offset?: number;
  /** Total available source seconds. If omitted, the initial source ends at offset + duration. */
  sourceDuration?: number;
}
export interface TimelineMarker {
  id: string;
  time: number;
  label: string;
  tone?: string;
}
export interface TimelineLoop {
  start: number;
  end: number;
}
export type TimelineEdge = "start" | "end";
export interface TimelineEdit {
  clips: TimelineClipData[];
  guide?: number;
}
export interface TimelineSnap {
  fps?: number;
  tolerance: number;
  points: readonly number[];
  nearest?: (value: number) => number | undefined;
}
const EPS = 1e-6;
export const tidyTime = (n: number) => Math.round(n * 1e6) / 1e6;
export const endOf = (c: TimelineClipData) => c.start + c.duration;
export const frameStep = (fps?: number) => (Number.isFinite(fps) && fps! > 0 ? 1 / fps! : 1 / 30);
export function normalizeClip(c: TimelineClipData): TimelineClipData {
  return c.sourceDuration === undefined
    ? { ...c, sourceDuration: (c.offset ?? 0) + c.duration }
    : c;
}
// Build once per drag. Equal distances keep playhead, marker and clip input priority.
export function indexSnapPoints(points: readonly number[]) {
  const rank = new Map<number, number>();
  for (const point of points) {
    if (Number.isFinite(point) && !rank.has(point)) rank.set(point, rank.size);
  }
  const sorted = [...rank.keys()].sort((a, b) => a - b);
  return (value: number) => {
    let lo = 0,
      hi = sorted.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (sorted[mid]! < value) lo = mid + 1;
      else hi = mid;
    }
    const a = sorted[lo - 1],
      b = sorted[lo];
    if (a === undefined) return b;
    if (b === undefined) return a;
    const left = value - a,
      right = b - value;
    return left < right || (left === right && rank.get(a)! < rank.get(b)!) ? a : b;
  };
}
export function snapTime(value: number, snap: TimelineSnap) {
  let best = value,
    distance = snap.tolerance + EPS,
    guide: number | undefined;
  const closest = snap.nearest?.(value);
  for (const point of closest === undefined ? snap.points : [closest]) {
    const d = Math.abs(value - point);
    if (d < distance) {
      best = point;
      distance = d;
      guide = point;
    }
  }
  const onPoint = guide !== undefined;
  if (!onPoint && snap.fps && snap.fps > 0) {
    best = Math.round(value * snap.fps) / snap.fps;
    if (Math.abs(best - value) <= snap.tolerance + EPS) guide = best;
    else best = value;
  }
  return { value: tidyTime(best), guide, onPoint };
}
export function snapPoints(
  clips: readonly TimelineClipData[],
  excluded: ReadonlySet<string>,
  time: number,
  markers: readonly TimelineMarker[],
) {
  return [
    time,
    ...markers.map((m) => m.time),
    ...clips.filter((c) => !excluded.has(c.id)).flatMap((c) => [c.start, endOf(c)]),
  ];
}
export function moveClips(
  clips: readonly TimelineClipData[],
  tracks: readonly TimelineTrackData[],
  ids: ReadonlySet<string>,
  anchorId: string,
  delta: number,
  targetTrack: string,
  duration: number,
  snap: TimelineSnap,
): TimelineEdit {
  const anchor = clips.find((c) => c.id === anchorId),
    moving = clips.filter((c) => ids.has(c.id));
  if (
    !anchor ||
    !ids.has(anchorId) ||
    moving.some(
      (c) =>
        !Number.isFinite(c.start) ||
        !Number.isFinite(endOf(c)) ||
        c.duration <= 0 ||
        c.start < -EPS ||
        endOf(c) > duration + EPS ||
        !tracks.some((t) => t.id === c.track && !t.locked),
    )
  )
    return { clips: clips as TimelineClipData[] };
  const origin = tracks.findIndex((t) => t.id === anchor.track),
    destination = tracks.findIndex((t) => t.id === targetTrack);
  const shift = destination < 0 ? 0 : destination - origin;
  const validShift = moving.every((c) => {
    const i = tracks.findIndex((t) => t.id === c.track),
      next = tracks[i + shift];
    return !!next && !next.locked && next.kind === tracks[i]?.kind;
  })
    ? shift
    : 0;
  const min = -Math.min(...moving.map((c) => c.start)),
    max = duration - Math.max(...moving.map(endOf));
  if (!(min <= max) || !Number.isFinite(delta)) return { clips: clips as TimelineClipData[] };
  let d = clamp(delta, min, max),
    guide: number | undefined;
  const startSnap = snapTime(anchor.start + d, snap),
    endSnap = snapTime(endOf(anchor) + d, snap);
  const startDelta = startSnap.value - anchor.start,
    endDelta = endSnap.value - endOf(anchor);
  if (
    startSnap.guide !== undefined &&
    (endSnap.guide === undefined ||
      // A clip, a marker or the playhead pulls more than a frame.
      (startSnap.onPoint === endSnap.onPoint
        ? Math.abs(startDelta - d) <= Math.abs(endDelta - d)
        : startSnap.onPoint))
  ) {
    d = startDelta;
    guide = startSnap.guide;
  } else if (endSnap.guide !== undefined) {
    d = endDelta;
    guide = endSnap.guide;
  }
  const bound = clamp(d, min, max);
  if (delta < min - EPS || d < min - EPS) guide = anchor.start + bound;
  else if (delta > max + EPS || d > max + EPS) guide = endOf(anchor) + bound;
  d = tidyTime(bound);
  if (Math.abs(d) < EPS && !validShift) return { clips: clips as TimelineClipData[], guide };
  return {
    clips: clips.map((c) =>
      ids.has(c.id)
        ? {
            ...c,
            start: tidyTime(c.start + d),
            track: tracks[tracks.findIndex((t) => t.id === c.track) + validShift]!.id,
          }
        : c,
    ),
    guide,
  };
}
export function trimClip(
  clips: readonly TimelineClipData[],
  id: string,
  edge: TimelineEdge,
  target: number,
  duration: number,
  snap: TimelineSnap,
): TimelineEdit {
  const c = clips.find((x) => x.id === id);
  if (!c) return { clips: clips as TimelineClipData[] };
  const offset = c.offset ?? 0,
    source = c.sourceDuration ?? offset + c.duration,
    minimum = Math.min(c.duration, frameStep(snap.fps));
  const min = edge === "start" ? Math.max(0, c.start - offset) : c.start + minimum;
  const max = edge === "start" ? endOf(c) - minimum : Math.min(duration, c.start + source - offset);
  if (!(min <= max) || !Number.isFinite(target)) return { clips: clips as TimelineClipData[] };
  const snapped = snapTime(target, snap),
    next = tidyTime(clamp(snapped.value, min, max)),
    guide = Math.abs(next - snapped.value) < EPS ? snapped.guide : next;
  if (Math.abs(next - (edge === "start" ? c.start : endOf(c))) < EPS)
    return { clips: clips as TimelineClipData[], guide };
  return {
    clips: clips.map((x) =>
      x.id !== id
        ? x
        : edge === "start"
          ? {
              ...x,
              start: next,
              duration: tidyTime(endOf(x) - next),
              offset: tidyTime(offset + next - x.start),
              sourceDuration: source,
            }
          : { ...x, duration: tidyTime(next - x.start), sourceDuration: source },
    ),
    guide,
  };
}
export function splitClips(
  clips: readonly TimelineClipData[],
  tracks: readonly TimelineTrackData[],
  ids: ReadonlySet<string>,
  time: number,
  fps?: number,
) {
  const used = new Set(clips.map((c) => c.id)),
    step = frameStep(fps);
  let changed = false;
  const next = clips.flatMap((c) => {
    if (
      !ids.has(c.id) ||
      tracks.find((t) => t.id === c.track)?.locked ||
      time - c.start < step - EPS ||
      endOf(c) - time < step - EPS
    )
      return [c];
    changed = true;
    let i = 2,
      id = c.id + "-" + i;
    while (used.has(id)) id = c.id + "-" + ++i;
    used.add(id);
    const source = normalizeClip(c),
      left = tidyTime(time - c.start);
    return [
      { ...source, duration: left },
      {
        ...source,
        id,
        start: time,
        duration: tidyTime(endOf(c) - time),
        offset: tidyTime((c.offset ?? 0) + left),
      },
    ];
  });
  return changed ? next : (clips as TimelineClipData[]);
}
export function deleteClips(
  clips: readonly TimelineClipData[],
  tracks: readonly TimelineTrackData[],
  ids: ReadonlySet<string>,
  ripple: boolean,
) {
  const removed = clips.filter(
    (c) => ids.has(c.id) && !tracks.find((t) => t.id === c.track)?.locked,
  );
  if (!removed.length) return clips as TimelineClipData[];
  const removedIds = new Set(removed.map((c) => c.id)),
    ranges = new Map<string, Array<[number, number]>>();
  for (const c of removed) {
    const list = ranges.get(c.track) ?? [];
    list.push([c.start, endOf(c)]);
    ranges.set(c.track, list);
  }
  for (const [track, list] of ranges) {
    const merged: Array<[number, number]> = [];
    for (const range of list.sort((a, b) => a[0] - b[0])) {
      const prev = merged.at(-1);
      if (prev && range[0] <= prev[1]) prev[1] = Math.max(prev[1], range[1]);
      else merged.push(range);
    }
    ranges.set(track, merged);
  }
  return clips
    .filter((c) => !removedIds.has(c.id))
    .map((c) => {
      if (!ripple) return c;
      const shift = (ranges.get(c.track) ?? []).reduce(
        (d, [a, b]) => d + Math.max(0, Math.min(c.start, b) - a),
        0,
      );
      return shift ? { ...c, start: tidyTime(c.start - shift) } : c;
    });
}
/** Sorted intervals plus prefix maximum ends: skips every clip strictly before viewport. */
export function buildClipIndex(clips: readonly TimelineClipData[]) {
  const index = new Map<string, { clips: TimelineClipData[]; ends: number[] }>();
  for (const c of clips) {
    let row = index.get(c.track);
    if (!row) {
      row = { clips: [], ends: [] };
      index.set(c.track, row);
    }
    row.clips.push(c);
  }
  for (const row of index.values()) {
    row.clips.sort((a, b) => a.start - b.start);
    let end = -Infinity;
    row.ends = row.clips.map((c) => (end = Math.max(end, endOf(c))));
  }
  return index;
}
export function visibleClips(
  row: ReturnType<typeof buildClipIndex> extends Map<string, infer T> ? T : never,
  start: number,
  end: number,
) {
  let l = 0,
    r = row.clips.length;
  while (l < r) {
    const m = (l + r) >>> 1;
    if (row.ends[m]! < start) l = m + 1;
    else r = m;
  }
  const found: TimelineClipData[] = [];
  for (let i = l; i < row.clips.length && row.clips[i]!.start <= end; i++) {
    const c = row.clips[i]!;
    if (endOf(c) >= start) found.push(c);
  }
  return found;
}
