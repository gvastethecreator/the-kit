"use client";
import "./treemap.css";
import * as React from "react";
import { usePointTip } from "@/lib/point-tip";

export interface TreemapItem {
  id: string;
  label: string;
  value: number;
  color: string;
  icon?: React.ReactNode;
}
export type TreemapProps = Omit<React.ComponentProps<"div">, "children" | "onSelect"> & {
  label: string;
  /** From the largest to the smallest. */
  items: readonly TreemapItem[];
  formatValue?: (value: number) => string;
  formatShare?: (share: number) => string;
  onSelect?: (item: TreemapItem) => void;
  /** Its width over its height, to draw tiles close to a square. */
  ratio?: number;
};
interface Tile extends TreemapItem {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Fills the box row by row, and starts another one when the tiles would get longer. */
function pack(items: readonly TreemapItem[], ratio: number): Tile[] {
  const total = items.reduce((all, item) => all + item.value, 0) || 1;
  const rest = items
    .filter((item) => item.value > 0)
    .map((item) => ({ ...item, size: (item.value / total) * 10000 }));
  const tiles: Tile[] = [];
  let [x, y, width, height] = [0, 0, 100, 100];
  while (rest.length) {
    const side = Math.min(width * ratio, height);
    const row: typeof rest = [];
    let area = 0;
    let best = Infinity;
    while (rest.length) {
      const next = area + rest[0]!.size * ratio;
      const worst = Math.max(
        ...[...row, rest[0]!].map((item) => {
          const size = item.size * ratio;
          return Math.max((side * side * size) / next ** 2, next ** 2 / (side * side * size));
        }),
      );
      if (worst > best) break;
      best = worst;
      area = next;
      row.push(rest.shift()!);
    }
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
  ...props
}: TreemapProps) {
  const { bind, tip } = usePointTip();
  const total = items.reduce((all, item) => all + item.value, 0) || 1;
  const Tile = onSelect ? "button" : "div";
  return (
    <div {...props} role="group" aria-label={label} data-slot="treemap">
      {pack(items, ratio).map((tile) => {
        const share = formatShare(tile.value / total);
        const named = tile.width > 17 && tile.height > 13;
        return (
          <Tile
            key={tile.id}
            {...(onSelect && { type: "button" as const, onClick: () => onSelect(tile) })}
            {...bind(`${tile.label}\n${formatValue(tile.value)} · ${share}`)}
            {...(!onSelect && { role: "img" })}
            aria-label={`${tile.label}: ${formatValue(tile.value)}, ${share}`}
            data-slot="treemap-tile"
            style={
              {
                "--tile": tile.color,
                inset: `calc(${tile.y}% + 1px) calc(${100 - tile.x - tile.width}% + 1px) calc(${100 - tile.y - tile.height}% + 1px) calc(${tile.x}% + 1px)`,
              } as React.CSSProperties
            }
          >
            {(named || (tile.width > 6 && tile.height > 9)) && (
              <span data-slot="treemap-name">
                {tile.icon && <span style={{ color: tile.color }}>{tile.icon}</span>}
                {(named || !tile.icon) && <span>{tile.label}</span>}
              </span>
            )}
            {named && tile.height > 20 && <span data-slot="treemap-share">{share}</span>}
          </Tile>
        );
      })}
      {tip}
    </div>
  );
}
