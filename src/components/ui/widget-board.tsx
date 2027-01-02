"use client";
import "./widget-board.css";
import * as React from "react";
import { GripVertical, MoveHorizontal, X } from "lucide-react";
import { useTravel } from "@/hooks/use-travel";
import { DataEmpty } from "@/lib/data-state";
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
  /** Said after a change of width, in columns of twelve. */
  resized: (name: string, size: number) => string;
};
const LABELS: WidgetBoardLabels = {
  move: (name) => `Move ${name} with the arrows`,
  resize: (name) => `Change the width of ${name}`,
  remove: (name) => `Remove ${name}`,
  moved: (name, place, total) => `${name}: ${place} of ${total}`,
  resized: (name, size) => `${name}: ${size} of 12`,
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
  /** What to say when there are no cards. */
  empty?: React.ReactNode;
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
  frame: number;
}

const scrollerOf = (node: Element | null): Element | null =>
  !node
    ? document.scrollingElement
    : node.scrollHeight > node.clientHeight + 1 &&
        /auto|scroll/.test(getComputedStyle(node).overflowY)
      ? node
      : scrollerOf(node.parentElement);

/** How near the edge the hand has to be to scroll, in pixels. */
const EDGE = 60;

/** Cards on twelve columns. The one in the hand follows the pointer and the others make room. */
export function WidgetBoard({
  items,
  onItemsChange,
  editing = false,
  sizesOf = () => [4, 6, 8, 12],
  nameOf,
  renderItem,
  labels,
  empty,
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
    cancelAnimationFrame(hand.frame);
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

  const move = (event: PointerEvent) => {
    const hand = held.current;
    if (!hand || event.pointerId !== hand.pointer) return;
    hand.x = event.clientX;
    hand.y = event.clientY;
    cancelAnimationFrame(hand.frame);
    glide();
    reach();
  };
  /** Near an edge it scrolls for as long as the hand is there, faster the nearer it is. */
  const glide = () => {
    const hand = held.current;
    const scroller = scrollerOf(grid.current);
    if (!hand || !scroller) return;
    const page = scroller === document.scrollingElement;
    const box = scroller.getBoundingClientRect();
    const top = page ? 0 : Math.max(0, box.top);
    const bottom = page ? innerHeight : Math.min(innerHeight, box.bottom);
    const past = Math.max(0, hand.y - bottom + EDGE) - Math.max(0, top + EDGE - hand.y);
    if (!past) return;
    const before = scroller.scrollTop;
    scroller.scrollTop += Math.sign(past) * Math.ceil((Math.min(EDGE, Math.abs(past)) / EDGE) * 14);
    if (scroller.scrollTop === before) return;
    follow();
    hand.frame = requestAnimationFrame(() => latest.current.glide());
  };
  const reach = () => {
    const hand = held.current;
    if (!hand) return;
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
  // The frames of a scroll outlive the render that started them.
  const latest = React.useRef({ glide, move, release });
  useIsomorphicLayoutEffect(() => {
    latest.current = {
      move,
      release,
      glide: () => {
        glide();
        reach();
      },
    };
  });
  // The card in the hand can go to another place in the page, and with that it loses the pointer.
  React.useEffect(() => {
    if (!editing) return;
    const go = (event: PointerEvent) => latest.current.move(event);
    const drop = (event: PointerEvent) => {
      if (event.pointerId === held.current?.pointer)
        latest.current.release(event.type === "pointerup");
    };
    addEventListener("pointermove", go);
    addEventListener("pointerup", drop);
    addEventListener("pointercancel", drop);
    return () => {
      removeEventListener("pointermove", go);
      removeEventListener("pointerup", drop);
      removeEventListener("pointercancel", drop);
    };
  }, [editing]);
  useIsomorphicLayoutEffect(() => {
    if (!editing || reduce) return;
    const controls = grid.current?.querySelectorAll('[data-slot="widget-tools"] > button') ?? [];
    const motions = [...controls].map((button) =>
      button.animate?.([{ opacity: 0, scale: 0.94 }, {}], {
        duration: 180,
        easing: "cubic-bezier(0.16, 1, 0.3, 1)",
      }),
    );
    return () => motions.forEach((motion) => motion?.cancel());
  }, [editing, reduce]);
  React.useEffect(
    () => () => {
      if (held.current) cancelAnimationFrame(held.current.frame);
    },
    [],
  );

  return (
    <div {...props} data-slot="widget-board" data-editing={editing || undefined}>
      <div ref={grid} data-slot="widget-board-grid" tabIndex={-1}>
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
                  (event.target as Element).closest("button:not([data-move])") ||
                  // A finger on the card scrolls the page. It takes the card by its handle.
                  (event.pointerType === "touch" &&
                    !(event.target as Element).closest("[data-move]"))
                )
                  return;
                const node = event.currentTarget;
                const box = node.getBoundingClientRect();
                for (const motion of node.getAnimations())
                  if (motion.id === "travel") motion.cancel();
                held.current = {
                  id: item.id,
                  node,
                  pointer: event.pointerId,
                  dx: event.clientX - box.left,
                  dy: event.clientY - box.top,
                  x: event.clientX,
                  y: event.clientY,
                  over: null,
                  frame: 0,
                };
                node.dataset.held = "";
                follow();
              }}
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
                      const side =
                        getComputedStyle(event.currentTarget).direction === "rtl" ? -1 : 1;
                      const to = {
                        ArrowUp: index - 1,
                        ArrowDown: index + 1,
                        ArrowLeft: index - side,
                        ArrowRight: index + side,
                        Home: 0,
                        End: shown.length - 1,
                      }[event.key];
                      if (to === undefined) return;
                      event.preventDefault();
                      if (to === index || to < 0 || to >= shown.length) return;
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
                        say(words.resized(name, size));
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
                        // Without the one that is still fading.
                        const left = grid.current?.querySelectorAll<HTMLElement>(
                          '[data-slot="widget"]:not([inert]) [data-remove]',
                        );
                        (left?.[Math.min(index, left.length - 1)] ?? grid.current)?.focus();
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
      {!shown.length && empty !== undefined && <DataEmpty>{empty}</DataEmpty>}
      <span role="status" className="sr-only">
        {said}
      </span>
    </div>
  );
}
