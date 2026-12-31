const STEPS = [0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1800, 3600];
/** Room for a label, in pixels. */
const LABEL = 88;
const PARTS = 5;

export interface Tick {
  at: number;
  label?: string;
}

/** Seconds between two labels. */
export const tickEvery = (scale: number) =>
  STEPS.find((step) => step * scale >= LABEL) ?? STEPS.at(-1)!;

/** Marks for a ruler: a label as often as there is room for it, and four small ones in between. Only those in view. */
export function ticks(seconds: number, scale: number, from = 0, to = seconds): Tick[] {
  if (!(seconds > 0) || !(scale > 0)) return [];
  const every = tickEvery(scale);
  const last = Math.floor((Math.min(to, seconds) / every) * PARTS + 1e-6);
  // The label of one that is just out still shows its end.
  const first = Math.max(0, Math.floor(from / every) * PARTS);
  return Array.from({ length: Math.max(0, last - first + 1) }, (_, index) => {
    const at = ((first + index) / PARTS) * every;
    return (first + index) % PARTS === 0 ? { at, label: shortTime(at) } : { at };
  });
}

const two = (value: number) => String(value).padStart(2, "0");

/** "0.25", "4" or "1:05". */
export function shortTime(seconds: number) {
  const value = Number(seconds.toFixed(2));
  return value < 60 ? String(value) : `${Math.floor(value / 60)}:${two(Math.round(value % 60))}`;
}

/** Minutes, seconds and frames: "00:01:12". Without frames, hundredths: "00:01.50". */
export function timecode(seconds: number, fps?: number) {
  const units = fps ? Math.round(seconds * fps) : Math.round(seconds * 100);
  const whole = Math.floor(units / (fps ?? 100));
  return `${two(Math.floor(whole / 60))}:${two(whole % 60)}${fps ? ":" : "."}${two(units % (fps ?? 100))}`;
}
