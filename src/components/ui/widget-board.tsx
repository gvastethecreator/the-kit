"use client";
import "./widget-board.css";
import * as React from "react";
import { GripVertical, MoveHorizontal, X } from "lucide-react";
import { useTravel } from "@/hooks/use-travel";
import { useIsomorphicLayoutEffect, useReducedMotionPreference } from "@/lib/animation/runtime";

export interface WidgetBoardItem {
  id: string;
  /** How many of the twelve columns it takes. */
  size: number;
}
export type WidgetBoardLabels = {
  move: (name: string) => string;
  resize: (name: string) => string;
  remove: (name: string) => string;
  /** Said after a move with the keyboard. */
  moved: (name: string, place: number, total: number) => string;
};
const LABELS: WidgetBoardLabels = {
  move: (name) => `Move ${name} with the arrows`,
  resize: (name) => `Change the width of ${name}`,
  remove: (name) => `Remove ${name}`,
  moved: (name, place, total) => `${name}: ${place} of ${total}`,
};
export type WidgetBoardProps = Omit<React.ComponentProps<"div">, "children"> & {
  items: readonly WidgetBoardItem[];
  /** Once for each change. A drag is one change, when it ends. */
  onItemsChange?: (items: WidgetBoardItem[]) => void;
  /** To move, widen and remove. What is inside does not answer meanwhile. */
  editing?: boolean;
  /** The widths it goes through. With only one there is no button. */
  sizesOf?: (item: WidgetBoardItem) => readonly number[];
  nameOf: (item: WidgetBoardItem) => string;
  renderItem: (item: WidgetBoardItem) => React.ReactNode;
  labels?: Partial<WidgetBoardLabels>;
};
interface Held {
  id: string;
  node: HTMLElement;
  pointer: number;
  /** Where the hand took it, from its corner. */
  dx: number;
  dy: number;
  x: number;
  y: number;
  over: string | null;
}

const scrollerOf = (node: Element | null): Element | null =>
  !node ||
  (node.scrollHeight > node.clientHeight + 1 &&
    /auto|scroll/.test(getComputedStyle(node).overflowY))
    ? node
    : scrollerOf(node.parentElement);

/** Cards on twelve columns. The one in the hand follows the pointer and the others make room. */
export function WidgetBoard({
  items,
  onItemsChange,
  editing = false,
  sizesOf = () => [4, 6, 8, 12],
  nameOf,
  renderItem,
  labels,
  ...props
}: WidgetBoardProps) {
  const words = { ...LABELS, ...labels };
  const grid = React.useRef<HTMLDivElement>(null);
  const held = React.useRef<Held | null>(null);
  const reduce = useReducedMotionPreference();
  const [order, setOrder] = React.useState<readonly string[] | null>(null);
  const [said, say] = React.useState("");
  const shown = order
    ? order.flatMap((id) => items.find((item) => item.id === id) ?? [])
    : [...items];
  useTravel(grid, { resize: true });

  const follow = () => {
    const hand = held.current;
    if (!hand) return;
    hand.node.style.transform = "none";
    const box = hand.node.getBoundingClientRect();
    hand.node.style.transform = `translate(${hand.x - hand.dx - box.left}px, ${hand.y - hand.dy - box.top}px)`;
  };
  // The others moved, so its place changed under the hand.
  useIsomorphicLayoutEffect(follow);

  const release = (keep: boolean) => {
    const hand = held.current;
    if (!hand) return;
    held.current = null;
    const at = hand.node.style.transform;
    hand.node.style.transform = "";
    delete hand.node.dataset.held;
    if (!reduce)
      hand.node.animate?.([{ transform: at }, { transform: "none" }], {
        id: "travel",
        duration: 300,
        easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
      });
    setOrder(null);
    if (keep && shown.some((item, index) => item.id !== items[index]?.id)) onItemsChange?.(shown);
  };
  React.useEffect(() => {
    if (!editing) return;
    const cancel = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !held.current) return;
      event.preventDefault();
      event.stopPropagation();
      release(false);
    };
    addEventListener("keydown", cancel, true);
    return () => removeEventListener("keydown", cancel, true);
  });

  const move = (event: React.PointerEvent) => {
    const hand = held.current;
    if (!hand || event.pointerId !== hand.pointer) return;
    hand.x = event.clientX;
    hand.y = event.clientY;
    const scroller = scrollerOf(grid.current);
    const box = scroller?.getBoundingClientRect();
    if (scroller && box) {
      if (hand.y > box.bottom - 60) scroller.scrollTop += 14;
      if (hand.y < box.top + 60) scroller.scrollTop -= 14;
    }
    follow();
    const over =
      document
        .elementsFromPoint(hand.x, hand.y)
        .map((node) => node.closest<HTMLElement>('[data-slot="widget"]')?.dataset.travel)
        .find((id) => id && id !== hand.id) ?? null;
    if (over === hand.over) return;
    hand.over = over;
    if (!over) return;
    const ids = shown.map((item) => item.id);
    const to = ids.indexOf(over);
    if (to < 0) return;
    ids.splice(ids.indexOf(hand.id), 1);
    ids.splice(to, 0, hand.id);
    setOrder(ids);
  };
  const change = (next: WidgetBoardItem[]) => onItemsChange?.(next);

  return (
    <div {...props} data-slot="widget-board" data-editing={editing || undefined}>
      <div ref={grid} data-slot="widget-board-grid">
        {shown.map((item, index) => {
          const name = nameOf(item);
          const sizes = sizesOf(item);
          return (
            <div
              key={item.id}
              data-slot="widget"
              data-travel={item.id}
              data-narrow={item.size <= 6 || undefined}
              style={{ "--widget-size": item.size } as React.CSSProperties}
              onPointerDown={(event) => {
                if (
                  !editing ||
                  event.button ||
                  (event.target as Element).closest("button:not([data-move])")
                )
                  return;
                const node = event.currentTarget;
                const box = node.getBoundingClientRect();
                held.current = {
                  id: item.id,
                  node,
                  pointer: event.pointerId,
                  dx: event.clientX - box.left,
                  dy: event.clientY - box.top,
                  x: event.clientX,
                  y: event.clientY,
                  over: null,
                };
                node.dataset.held = "";
                node.setPointerCapture?.(event.pointerId);
              }}
              onPointerMove={move}
              onPointerUp={() => release(true)}
              onPointerCancel={() => release(false)}
            >
              <div data-slot="widget-body" inert={editing}>
                {renderItem(item)}
              </div>
              {editing && (
                <div data-slot="widget-tools">
                  <button
                    type="button"
                    data-move=""
                    aria-label={words.move(name)}
                    title={words.move(name)}
                    onKeyDown={(event) => {
                      const step = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[
                        event.key
                      ];
                      const to = index + (step ?? 0);
                      if (!step) return;
                      event.preventDefault();
                      if (to < 0 || to >= shown.length) return;
                      const next = [...shown];
                      next.splice(index, 1);
                      next.splice(to, 0, item);
                      change(next);
                      say(words.moved(name, to + 1, shown.length));
                      const button = event.currentTarget;
                      requestAnimationFrame(() => button.focus());
                    }}
                  >
                    <GripVertical aria-hidden="true" />
                  </button>
                  {sizes.length > 1 && (
                    <button
                      type="button"
                      aria-label={words.resize(name)}
                      title={words.resize(name)}
                      onClick={() => {
                        const size = sizes[(sizes.indexOf(item.size) + 1) % sizes.length]!;
                        change(shown.map((one) => (one.id === item.id ? { ...one, size } : one)));
                      }}
                    >
                      <MoveHorizontal aria-hidden="true" />
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label={words.remove(name)}
                    title={words.remove(name)}
                    data-remove=""
                    onClick={() => {
                      change(shown.filter((one) => one.id !== item.id));
                      // The focus goes on to the one that takes its place.
                      requestAnimationFrame(() => {
                        const left = grid.current?.querySelectorAll<HTMLElement>("[data-remove]");
                        left?.[Math.min(index, left.length - 1)]?.focus();
                      });
                    }}
                  >
                    <X aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <span role="status" className="sr-only">
        {said}
      </span>
    </div>
  );
}
