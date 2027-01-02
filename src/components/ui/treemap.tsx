"use client";
import { SwapText } from "./swap-text";
import "./treemap.css";
import * as React from "react";
import { useMorph } from "@/hooks/use-morph";
import { useRove } from "@/hooks/use-rove";
import { useIsomorphicLayoutEffect } from "@/lib/animation/runtime";
import { DataEmpty, type DataStateProps, useDataState } from "@/lib/data-state";
import { usePointTip } from "@/lib/point-tip";

export interface TreemapItem {
  id: string;
  label: string;
  value: number;
  color: string;
  icon?: React.ReactNode;
}
export type TreemapProps = Omit<React.ComponentProps<"div">, "children" | "onSelect"> &
  DataStateProps & {
    label: string;
    /** What is zero or less has no tile. */
    items: readonly TreemapItem[];
    formatValue?: (value: number) => string;
    formatShare?: (share: number) => string;
    onSelect?: (item: TreemapItem) => void;
    /** Its width over its height before it is measured, as on a server. */
    ratio?: number;
  };
interface Tile extends TreemapItem {
  x: number;
  y: number;
  width: number;
  height: number;
}

const MOVES = { '[data-slot="treemap-tile"]': ["inset"] };
const SHAPE: readonly TreemapItem[] = [8, 6, 4, 3, 2, 1].map((value, index) => ({
  id: `shape-${index}`,
  label: "",
  value,
  color: "var(--slot)",
}));

/** Fills the box row by row, and starts another one when the tiles would get longer. */
function pack(items: readonly TreemapItem[], ratio: number): Tile[] {
  const total = items.reduce((all, item) => all + item.value, 0) || 1;
  const rest = items.map((item) => ({ ...item, size: (item.value / total) * 10000 }));
  const tiles: Tile[] = [];
  let [x, y, width, height] = [0, 0, 100, 100];
  let from = 0;
  while (from < rest.length) {
    const side = Math.min(width * ratio, height);
    const worst = (area: number, size: number) =>
      Math.max((side * side * size) / area ** 2, area ** 2 / (side * side * size));
    const largest = rest[from]!.size * ratio;
    let to = from;
    let area = 0;
    let best = Infinity;
    while (to < rest.length) {
      const size = rest[to]!.size * ratio;
      // They come from the largest to the smallest, so only the two ends can be the longest tile.
      const now = Math.max(worst(area + size, largest), worst(area + size, size));
      if (now > best) break;
      best = now;
      area += size;
      to++;
    }
    const row = rest.slice(from, to);
    from = to;
    const size = row.reduce((all, item) => all + item.size, 0);
    const lying = width * ratio < height;
    const thick = size / (lying ? width : height);
    let at = 0;
    for (const item of row) {
      const long = item.size / thick;
      tiles.push(
        lying
          ? { ...item, x: x + at, y, width: long, height: thick }
          : { ...item, x, y: y + at, width: thick, height: long },
      );
      at += long;
    }
    if (lying) {
      y += thick;
      height -= thick;
    } else {
      x += thick;
      width -= thick;
    }
  }
  return tiles;
}

/** Tiles whose area is their value. The small ones keep the icon and say the rest on hover. */
export function Treemap({
  label,
  items,
  formatValue = String,
  formatShare = (share) => `${Math.round(share * 100)}%`,
  onSelect,
  ratio = 1.7,
  loading,
  empty,
  ...props
}: TreemapProps) {
  const { bind, tip } = usePointTip();
  const real = React.useMemo(
    () => items.filter((item) => item.value > 0).sort((a, b) => b.value - a.value),
    [items],
  );
  const { waiting, shown, state } = useDataState(real, loading, SHAPE);
  const rove = useRove(shown.length, 0, 1, 1);
  const box = React.useRef<HTMLDivElement>(null);
  // The shape it has, so the tiles are close to a square at any width. Steps of a tenth are enough.
  const [shape, measure] = React.useState<number>();
  const none = !shown.length;
  useIsomorphicLayoutEffect(() => {
    const node = box.current;
    if (!node) return;
    const look = () => {
      if (node.clientWidth && node.clientHeight)
        measure(Math.max(0.1, Math.round((node.clientWidth / node.clientHeight) * 10) / 10));
    };
    look();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(look);
    observer.observe(node);
    return () => observer.disconnect();
  }, [none]);
  useMorph(box, MOVES, shape);
  if (none && empty !== undefined) return <DataEmpty>{empty}</DataEmpty>;
  const total = shown.reduce((all, item) => all + item.value, 0) || 1;
  const Tile = onSelect && !waiting ? "button" : "div";
  return (
    <div
      {...props}
      {...state}
      ref={box}
      role="group"
      aria-label={label}
      data-slot="treemap"
      onKeyDown={(event) => {
        props.onKeyDown?.(event);
        if (!event.defaultPrevented && !waiting) rove.onKeyDown(event);
      }}
    >
      {pack(shown, shape ?? ratio).map((tile, index) => {
        const share = formatShare(tile.value / total);
        const over = bind(`${tile.label}\n${formatValue(tile.value)} · ${share}`);
        const move = rove.item(index);
        return (
          <Tile
            key={tile.id}
            data-morph={tile.id}
            {...(waiting
              ? { "aria-hidden": true }
              : {
                  ...(onSelect
                    ? { type: "button" as const, onClick: () => onSelect(tile) }
                    : { role: "img" }),
                  ...move,
                  ...over,
                  onFocus: (event: React.FocusEvent) => {
                    move.onFocus();
                    over.onFocus(event);
                  },
                  "aria-label": `${tile.label} ${share}, ${formatValue(tile.value)}`,
                })}
            data-slot="treemap-tile"
            style={
              {
                "--tile": tile.color,
                inset: `calc(${tile.y}% + 1px) calc(${100 - tile.x - tile.width}% + 1px) calc(${100 - tile.y - tile.height}% + 1px) calc(${tile.x}% + 1px)`,
              } as React.CSSProperties
            }
          >
            {!waiting && (
              <span data-slot="treemap-body">
                <span data-slot="treemap-name">
                  {tile.icon && <span style={{ color: tile.color }}>{tile.icon}</span>}
                  <span data-slot="treemap-label">{tile.label}</span>
                </span>{" "}
                <SwapText data-slot="treemap-share">{share}</SwapText>
              </span>
            )}
          </Tile>
        );
      })}
      {tip}
    </div>
  );
}
