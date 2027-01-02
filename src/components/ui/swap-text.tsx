"use client";
import "./swap-text.css";
import * as React from "react";
import { useIsomorphicLayoutEffect, useReducedMotionPreference } from "@/lib/animation/runtime";

const EASING = "cubic-bezier(0.16, 1, 0.3, 1)";

interface Word {
  text: string;
  key: number;
  /** The word it replaces. It leaves while this one enters. */
  was?: string;
  fresh?: boolean;
}

const partsOf = (text: string) => text.split(/(\s+)/);
const wordsOf = (text: string) => text.split(/\s+/).filter(Boolean);

/** Which old word each new one is, or -1. The same words in the same order, as many as possible. */
function pair(old: readonly string[], now: readonly string[]) {
  const found = now.map(() => -1);
  if (old.length * now.length > 40_000)
    return found.map((_, index) => (now[index] === old[index] ? index : -1));
  const best = Array.from({ length: old.length + 1 }, () => new Uint16Array(now.length + 1));
  for (let a = old.length - 1; a >= 0; a--)
    for (let b = now.length - 1; b >= 0; b--)
      best[a]![b] =
        old[a] === now[b] ? best[a + 1]![b + 1]! + 1 : Math.max(best[a + 1]![b]!, best[a]![b + 1]!);
  for (let a = 0, b = 0; a < old.length && b < now.length;)
    if (old[a] === now[b]) found[b++] = a++;
    else if (best[a + 1]![b]! >= best[a]![b + 1]!) a++;
    else b++;
  return found;
}

function follow(old: readonly Word[], text: string, turn: number): Word[] {
  const now = wordsOf(text);
  const pairs = pair(
    old.map((word) => word.text),
    now,
  );
  // The next old word that nobody has taken: what was in that place.
  let next = 0;
  return now.map((word, index) => {
    const same = pairs[index]!;
    if (same >= 0) {
      next = same + 1;
      return { text: word, key: old[same]!.key };
    }
    const limit = pairs.slice(index).find((at) => at >= 0) ?? old.length;
    const was = next < limit ? old[next++]!.text : undefined;
    return { text: word, key: turn * 10_000 + index, was, fresh: true };
  });
}

// Compare amounts from the units column. Keep adjacent changes together so that
// an entire new amount costs one animation, even in a long list.
function digits(text: string, was: string) {
  const change = (value: string, old?: string, key = 0) => (
    <span key={key} data-new="" data-was={old || undefined}>
      <span>{value}</span>
    </span>
  );
  const length = Math.max(text.length, was.length);
  const start = length - text.length;
  const previous = length - was.length;
  const same = (i: number) => text[i - start] === was[i - previous];
  const runs: React.ReactNode[] = [];
  for (let i = 0; i < length;) {
    let end = i + 1;
    while (end < length && same(end) === same(i)) end++;
    const part = text.slice(Math.max(0, i - start), Math.max(0, end - start));
    const old = was.slice(Math.max(0, i - previous), Math.max(0, end - previous));
    runs.push(same(i) ? part : change(part, old, i));
    i = end;
  }
  return runs;
}

/** A text that changes only the words that are different. The others stay, and move over if they have to. */
export function SwapText({
  children,
  ...props
}: Omit<React.ComponentProps<"span">, "children"> & { children: string }) {
  const reduce = useReducedMotionPreference();
  const [shown, show] = React.useState(() => ({
    text: children,
    turn: 0,
    words: wordsOf(children).map((text, key): Word => ({ text, key })),
  }));
  let now = shown;
  if (children !== shown.text) {
    const turn = shown.turn + 1;
    now = { text: children, turn, words: follow(shown.words, children, turn) };
  }
  // Turning motion back on must not replay the last replacement.
  if (reduce && now.words.some((word) => word.fresh)) {
    now = { ...now, words: now.words.map(({ text, key }) => ({ text, key })) };
  }
  if (now !== shown) {
    show(now);
  }

  const marks = React.useRef(new Map<number, HTMLElement>());
  const motions = React.useRef(new Map<number, Animation>());
  const room = React.useRef<number>(undefined);
  const before = React.useRef<Map<number, [number, number]>>(undefined);
  useIsomorphicLayoutEffect(() => {
    const old = before.current;
    const at = new Map<number, [number, number]>();
    before.current = at;
    for (const [key, mark] of marks.current) {
      if (reduce) {
        motions.current.get(key)?.cancel();
        motions.current.delete(key);
        continue;
      }
      at.set(key, [mark.offsetLeft, mark.offsetTop]);
    }
    const width = marks.current.values().next().value?.offsetParent?.clientWidth;
    const resized = width !== room.current;
    room.current = width;
    if (!old || reduce || resized) return;
    for (const [key, [left, top]] of at) {
      const last = old.get(key);
      if (!last || (last[0] === left && last[1] === top)) continue;
      const mark = marks.current.get(key)!;
      if (!mark.animate) continue;
      const running = motions.current.get(key);
      const active =
        running?.playState === "running" || running?.playState === "paused" ? running : undefined;
      const ahead = active ? new DOMMatrix(getComputedStyle(mark).transform) : undefined;
      const x = last[0] - left + (ahead?.m41 ?? 0);
      const y = last[1] - top + (ahead?.m42 ?? 0);
      active?.cancel();
      const motion = mark.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: "none" }], {
        id: "swap",
        duration: 260,
        easing: EASING,
      });
      motions.current.set(key, motion);
    }
  }, [now.turn, reduce]);

  let index = 0;
  return (
    // Each word is a box, so the text has to say its own direction to keep their order.
    <span dir="auto" data-slot="swap-text" {...props}>
      {partsOf(now.text).map((part) => {
        if (!part.trim()) return part;
        const word = now.words[index++]!;
        const was = word.was;
        const numeric = !!was && /\d/.test(part) && /\d/.test(was) && !/\p{L}/u.test(part + was);
        const split = was && numeric && [...part].some((c, i) => c === was.at(i - part.length));
        return (
          <span
            // Another key is another element, and that is what makes it come in.
            key={word.key}
            ref={(mark) => {
              if (!mark) return;
              marks.current.set(word.key, mark);
              return () => void marks.current.delete(word.key);
            }}
            data-slot="swap-text-part"
            data-new={word.fresh && !split ? "" : undefined}
            data-was={split ? undefined : was}
          >
            {split && was ? digits(part, was) : <span>{part}</span>}
          </span>
        );
      })}
    </span>
  );
}
