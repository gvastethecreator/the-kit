"use client";
import "./heatmap.css";
import * as React from "react";
import { useRove } from "@/hooks/use-rove";
import { useIsomorphicLayoutEffect, useReducedMotionPreference } from "@/lib/animation/runtime";
import { DataEmpty, type DataStateProps, useDataState } from "@/lib/data-state";
import { usePointTip } from "@/lib/point-tip";

export interface HeatmapCell {
  id: string;
  /** What it is: "Monday 5 May". */
  label: string;
  value: number;
}
export type HeatmapProps = Omit<React.ComponentProps<"div">, "children" | "onSelect"> &
  DataStateProps & {
    label: string;
    /** From top to bottom and then the next column. */
    cells: readonly HeatmapCell[];
    rows?: number;
    /** The value of the strongest color. Without it, one that leaves the few largest out. */
    max?: number;
    /** Names under the columns, as the months. One without room for its text is left out. */
    columns?: readonly { at: number; label: string }[];
    formatValue?: (value: number) => string;
    onSelect?: (cell: HeatmapCell) => void;
    color?: string;
  };

interface Shade {
  share: number;
  delta: number;
}

const SHAPE: readonly HeatmapCell[] = Array.from({ length: 126 }, (_, index) => ({
  id: `shape-${index}`,
  label: "",
  value: 0,
}));

/**
 * One square for each day. The stronger its color, the larger its value. When they do not fit they
 * scroll, and the last ones are seen first.
 */
export function Heatmap({
  label,
  cells,
  rows = 7,
  max,
  columns = [],
  formatValue = String,
  onSelect,
  color,
  loading,
  empty,
  style,
  ...props
}: HeatmapProps) {
  const { bind, tip } = usePointTip();
  const { waiting, shown, state } = useDataState(cells, loading, SHAPE);
  const rove = useRove(shown.length, shown.length - 1, rows, 1);
  const strip = React.useRef<HTMLDivElement>(null);
  useIsomorphicLayoutEffect(() => {
    const box = strip.current;
    if (box)
      box.scrollLeft =
        getComputedStyle(box).direction === "rtl" ? -box.scrollWidth : box.scrollWidth;
  }, [shown.length]);
  const reduce = useReducedMotionPreference();
  const top = React.useMemo(() => {
    if (max && max > 0) return max;
    const values = shown
      .map((cell) => cell.value)
      .filter((value) => value > 0)
      .sort((a, b) => a - b);
    return values[Math.floor(values.length * 0.93)] ?? 1;
  }, [shown, max]);
  const grid = React.useRef<HTMLDivElement>(null);
  const paint = React.useRef<HTMLCanvasElement>(null);
  const history = React.useRef(new Map<string, Shade>());
  const clock = React.useRef<Animation | undefined>(undefined);
  const draw = React.useRef<() => void>(() => {});
  const shares = React.useMemo(
    () => shown.map(({ value }) => (value > 0 ? Math.round(14 + Math.min(1, value / top) * 86) : 0)),
    [shown, top],
  );
  // One clock for the grid. Only cells whose shade changes have a distance to travel.
  useIsomorphicLayoutEffect(() => {
    const box = grid.current;
    const old = history.current;
    if (
      !reduce &&
      box &&
      old.size === shown.length &&
      shown.every(({ id }, i) => old.get(id)?.share === shares[i])
    )
      return;
    const rest = 1 - (clock.current?.effect?.getComputedTiming().progress ?? 1);
    clock.current?.cancel();
    const next = new Map<string, Shade>();
    history.current = next;
    if (!box || waiting) return;
    let changed = false;
    const paintOnCanvas = !waiting && !matchMedia("(forced-colors: active)").matches;
    const cells = box.querySelectorAll<HTMLElement>("[data-slot=heatmap-cell]");
    shown.forEach(({ id }, i) => {
      const share = shares[i]!;
      const last = old.get(id);
      const delta = last && !reduce ? last.share + last.delta * rest - share : 0;
      next.set(id, { share, delta });
      if (paintOnCanvas) return;
      const cell = cells[i]!;
      if (delta) {
        cell.style.setProperty("--heat-shift", `calc(${delta}% * var(--heat-rest))`);
        changed = true;
      } else if (last?.delta) cell.style.removeProperty("--heat-shift");
    });
    if (paintOnCanvas) changed = [...next.values()].some((shade) => shade.delta);
    if (changed) {
      const clockNode = paintOnCanvas ? paint.current : box;
      clock.current = clockNode?.animate?.([{ "--heat-rest": "1" }, { "--heat-rest": "0" }], {
        duration: 260,
        easing: "cubic-bezier(0.16, 1, 0.3, 1)",
      });
    }
    draw.current();
  }, [shown, shares, reduce, waiting]);
  useIsomorphicLayoutEffect(() => {
    const box = grid.current;
    const canvas = paint.current;
    if (!box || !canvas || waiting) {
      draw.current = () => {};
      return;
    }
    const probe = document.createElement("span");
    probe.style.cssText = "position:absolute;visibility:hidden;pointer-events:none";
    box.append(probe);
    const palette: string[] = [];
    const spots: { x: number; y: number; w: number; h: number }[] = [];
    const rebuild = () => {
      palette.length = 0;
      for (let share = 0; share <= 100; share++) {
        probe.style.background = `color-mix(in oklab, var(--heat-tint) ${share}%, var(--heat-base))`;
        palette[share] = getComputedStyle(probe).backgroundColor;
      }
    };
    const measure = () => {
      spots.length = 0;
      for (const cell of box.querySelectorAll<HTMLElement>("[data-slot=heatmap-cell]"))
        spots.push({ x: cell.offsetLeft, y: cell.offsetTop, w: cell.offsetWidth, h: cell.offsetHeight });
    };
    const paintNow = () => {
      const ratio = Math.max(1, window.devicePixelRatio || 1);
      const width = box.clientWidth;
      const height = box.clientHeight;
      if (!width || !height) return;
      if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
      }
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      if (!palette.length) rebuild();
      if (spots.length !== shown.length) measure();
      const progress = clock.current?.effect?.getComputedTiming().progress;
      const rest =
        clock.current?.playState === "running" && progress != null
          ? 1 - progress
          : Number.parseFloat(getComputedStyle(canvas).getPropertyValue("--heat-rest")) || 0;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, width, height);
      spots.forEach((spot, i) => {
        const last = history.current.get(shown[i]?.id ?? "");
        const share = Math.max(
          0,
          Math.min(100, (shares[i] ?? 0) + (last?.delta ?? 0) * rest),
        );
        const r = Math.min(3, spot.w / 2, spot.h / 2);
        ctx.fillStyle = palette[Math.round(share)] ?? palette[0]!;
        ctx.beginPath();
        ctx.roundRect(spot.x, spot.y, spot.w, spot.h, r);
        ctx.fill();
      });
    };
    rebuild();
    measure();
    draw.current = paintNow;
    paintNow();
    let frame = 0;
    const tick = () => {
      paintNow();
      if (clock.current && clock.current.playState === "running") frame = requestAnimationFrame(tick);
    };
    const start = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(tick);
    };
    const observer = new ResizeObserver(() => {
      rebuild();
      measure();
      paintNow();
    });
    observer.observe(box);
    clock.current?.addEventListener?.("finish", paintNow);
    start();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      probe.remove();
    };
  }, [shown, shares, waiting]);
  if (!shown.length && empty !== undefined) return <DataEmpty>{empty}</DataEmpty>;
  const width = Math.ceil(shown.length / rows) || 1;
  const Cell = onSelect && !waiting ? "button" : "span";
  return (
    <div
      {...props}
      {...state}
      data-slot="heatmap"
      style={
        {
          "--heat-rows": rows,
          "--heat-columns": width,
          ...(color && { "--heat": color }),
          ...style,
        } as React.CSSProperties
      }
    >
      <div ref={strip} data-slot="heatmap-strip">
        <div
          ref={grid}
          role="group"
          aria-label={label}
          data-slot="heatmap-cells"
          data-drawn={!waiting || undefined}
          onKeyDown={waiting ? undefined : rove.onKeyDown}
        >
          {!waiting && <canvas ref={paint} aria-hidden="true" data-slot="heatmap-paint" />}
          {shown.map((cell, index) => {
            if (waiting) return <span key={cell.id} data-slot="heatmap-cell" />;
            const value = formatValue(cell.value);
            const over = bind(`${cell.label}\n${value}`);
            const share = shares[index]!;
            const move = rove.item(index);
            return (
              <Cell
                key={cell.id}
                {...(onSelect
                  ? { type: "button" as const, onClick: () => onSelect(cell) }
                  : { role: "img" })}
                aria-label={`${cell.label}: ${value}`}
                data-slot="heatmap-cell"
                {...move}
                {...over}
                onFocus={(event: React.FocusEvent<HTMLElement>) => {
                  move.onFocus();
                  over.onFocus(event);
                }}
                style={{ "--share": `${share}%` } as React.CSSProperties}
              />
            );
          })}
        </div>
        {columns.length > 0 && !waiting && (
          <div aria-hidden="true" data-slot="heatmap-names">
            {columns
              // The next one would be over it.
              .filter((column, index) => (columns[index + 1]?.at ?? Infinity) - column.at > 2)
              .map((column) => (
                <span
                  key={column.at}
                  // At the end it goes to the left, so it is not cut.
                  data-last={width - column.at < 3 || undefined}
                  style={
                    width - column.at < 3
                      ? { insetInlineEnd: 0 }
                      : { insetInlineStart: `${(column.at / width) * 100}%` }
                  }
                >
                  {column.label}
                </span>
              ))}
          </div>
        )}
      </div>
      {tip}
    </div>
  );
}
