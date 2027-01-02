"use client";
import "./heatmap.css";
import * as React from "react";
import { usePointTip } from "@/lib/point-tip";
import { useRove } from "@/hooks/use-rove";

export interface HeatmapCell {
  id: string;
  /** What it is: "Monday 5 May". */
  label: string;
  value: number;
}
export type HeatmapProps = Omit<React.ComponentProps<"div">, "children" | "onSelect"> & {
  label: string;
  /** From top to bottom and then the next column. */
  cells: readonly HeatmapCell[];
  rows?: number;
  /** The value of the strongest color. Without it, one that leaves the few largest out. */
  max?: number;
  /** Names under the columns, as the months. */
  columns?: readonly { at: number; label: string }[];
  formatValue?: (value: number) => string;
  onSelect?: (cell: HeatmapCell) => void;
  color?: string;
};

/** One square for each day. The stronger its color, the larger its value. */
export function Heatmap({
  label,
  cells,
  rows = 7,
  max,
  columns = [],
  formatValue = String,
  onSelect,
  color,
  style,
  ...props
}: HeatmapProps) {
  const { bind, tip } = usePointTip();
  const rove = useRove(cells.length, cells.length - 1, rows, 1);
  const values = cells
    .map((cell) => cell.value)
    .filter((value) => value > 0)
    .sort((a, b) => a - b);
  const top = max ?? (values[Math.floor(values.length * 0.93)] || 1);
  const width = Math.ceil(cells.length / rows) || 1;
  const Cell = onSelect ? "button" : "span";
  return (
    <div
      {...props}
      data-slot="heatmap"
      style={
        { "--heat-rows": rows, ...(color && { "--heat": color }), ...style } as React.CSSProperties
      }
    >
      <div
        role="group"
        aria-label={label}
        data-slot="heatmap-cells"
        onKeyDown={onSelect && rove.onKeyDown}
      >
        {cells.map((cell, index) => {
          const over = bind(`${cell.label}\n${formatValue(cell.value)}`);
          const move = onSelect && rove.item(index);
          return (
            <Cell
              key={cell.id}
              {...(onSelect
                ? { type: "button" as const, onClick: () => onSelect(cell) }
                : { role: "img" })}
              aria-label={`${cell.label}: ${formatValue(cell.value)}`}
              data-slot="heatmap-cell"
              {...move}
              {...over}
              onFocus={(event: React.FocusEvent<HTMLElement>) => {
                move?.onFocus();
                over.onFocus(event);
              }}
              style={
                {
                  "--share": `${cell.value > 0 ? Math.round(14 + Math.min(1, cell.value / top) * 86) : 0}%`,
                } as React.CSSProperties
              }
            />
          );
        })}
      </div>
      {columns.length > 0 && (
        <div aria-hidden="true" data-slot="heatmap-names">
          {columns.map((column) => (
            <span key={column.at} style={{ insetInlineStart: `${(column.at / width) * 100}%` }}>
              {column.label}
            </span>
          ))}
        </div>
      )}
      {tip}
    </div>
  );
}
