"use client";
import { SwapText } from "./swap-text";
import "./sankey.css";
import * as React from "react";
import { useMorph } from "@/hooks/use-morph";
import { useIsomorphicLayoutEffect } from "@/lib/animation/runtime";
import { DataEmpty, type DataStateProps, useDataState } from "@/lib/data-state";
import { usePointTip } from "@/lib/point-tip";

export interface SankeyNode {
  id: string;
  label: string;
  value: number;
  color: string;
  icon?: React.ReactNode;
  /** It stands for several: it cannot be chosen. */
  fixed?: boolean;
}
export type SankeyProps = Omit<React.ComponentProps<"div">, "children" | "onSelect"> &
  DataStateProps & {
    label: string;
    /** Where it comes from, from top to bottom. */
    sources: readonly SankeyNode[];
    /** Where it goes. */
    targets: readonly SankeyNode[];
    formatValue?: (value: number) => string;
    /** A shorter value for the names at the sides. */
    formatShort?: (value: number) => string;
    formatShare?: (share: number) => string;
    onSelect?: (node: SankeyNode, side: "source" | "target") => void;
    /** It grows when the names do not fit. */
    height?: number;
  };

const MOVES = {
  path: ["d"],
  '[data-slot="sankey-node"]': ["top", "height"],
  li: ["top"],
};
const GAP = 8;
/** The height of a name in one line. */
const LINE = 24;
const SHAPE: readonly (readonly SankeyNode[])[] = [
  [6, 2],
  [3, 2, 1.4, 0.9, 0.7],
].map((values, side) =>
  values.map((value, index) => ({
    id: `shape-${side}-${index}`,
    label: "",
    value,
    color: "var(--slot)",
    fixed: true,
  })),
);

interface Placed extends SankeyNode {
  y: number;
  size: number;
}

const sum = (nodes: readonly SankeyNode[]) => nodes.reduce((all, node) => all + node.value, 0);

type Tall = (node: SankeyNode) => number;
/** Each bar has at least the height of its name, so the two are always side by side. */
const slot = (node: SankeyNode, scale: number, tall: Tall) =>
  Math.max(node.value * scale + GAP, tall(node));
const need = (nodes: readonly SankeyNode[], scale: number, tall: Tall) =>
  nodes.reduce((all, node) => all + slot(node, scale, tall), 0);

function place(nodes: readonly SankeyNode[], scale: number, height: number, tall: Tall): Placed[] {
  let top = (height - need(nodes, scale, tall)) / 2;
  return nodes.map((node) => {
    const room = slot(node, scale, tall);
    const size = Math.max(1.5, node.value * scale);
    const y = top + (room - size) / 2;
    top += room;
    return { ...node, y, size };
  });
}
/**
 * How tall each name is: a long one takes several lines. `room` changes when the place or the
 * letter did, and not the data.
 */
function useLines(box: React.RefObject<HTMLElement | null>, names: string) {
  const [lines, setLines] = React.useState<{ room: number; of: Record<string, number> }>();
  useIsomorphicLayoutEffect(() => {
    const labels = [
      ...(box.current?.querySelectorAll<HTMLElement>('[data-slot="sankey-label"]') ?? []),
    ];
    const measure = (step: number) =>
      setLines((old) => {
        const of = Object.fromEntries(
          labels.map((node) => [node.parentElement!.dataset.morph!, node.offsetHeight || LINE]),
        );
        const same = old && Object.keys(of).every((key) => old.of[key] === of[key]);
        return same ? old : { room: (old?.room ?? 0) + step, of };
      });
    measure(0);
    const observer = new ResizeObserver(() => measure(1));
    for (const node of labels) observer.observe(node);
    return () => observer.disconnect();
  }, [box, names]);
  return lines;
}
/** Ribbons from where something comes to where it goes, as wide as their value. What is zero or less has none. */
export function Sankey({
  label,
  sources,
  targets,
  formatValue = String,
  formatShort = formatValue,
  formatShare = (share) => `${Math.round(share * 100)}%`,
  onSelect,
  height: wanted = 336,
  loading,
  empty,
  style,
  ...props
}: SankeyProps) {
  const [chosen, light] = React.useState<string>();
  const { bind, hide, tip } = usePointTip();
  const box = React.useRef<HTMLDivElement>(null);
  const fromNodes = React.useMemo(() => sources.filter((node) => node.value > 0), [sources]);
  const toNodes = React.useMemo(() => targets.filter((node) => node.value > 0), [targets]);
  const from = useDataState(fromNodes, loading && !targets.length, SHAPE[0]!);
  const to = useDataState(toNodes, loading && !sources.length, SHAPE[1]!);
  const waiting = from.waiting || to.waiting;
  const keyOf = (node: SankeyNode, side: "source" | "target") => `${side}-${node.id}`;
  const lines = useLines(
    box,
    [
      ...from.shown.map((node) => keyOf(node, "source")),
      ...to.shown.map((node) => keyOf(node, "target")),
    ].join("\n"),
  );
  useMorph(box, MOVES, `${waiting} ${lines?.room}`);
  if (!from.shown.length && !to.shown.length)
    return empty === undefined ? null : <DataEmpty>{empty}</DataEmpty>;
  const tall =
    (side: "source" | "target"): Tall =>
    (node) =>
      lines?.of[keyOf(node, side)] ?? LINE;
  const needed = (scale: number) =>
    Math.max(need(from.shown, scale, tall("source")), need(to.shown, scale, tall("target")));
  const whole = Math.max(sum(from.shown), sum(to.shown));
  // The bars are as tall as they can. It grows before they take less than 0.6 of what was asked.
  let scale = (wanted * 0.6) / whole;
  const height = Math.max(wanted, needed(scale));
  for (let step = height / whole - scale; step * whole > 0.1; step /= 2)
    if (needed(scale + step) <= height) scale += step;
  const sides = {
    source: place(from.shown, scale, height, tall("source")),
    target: place(to.shown, scale, height, tall("target")),
  };
  const inner = whole * scale * 0.59;
  const top = (height - inner) / 2;
  // The chosen one can leave while it is lit.
  const lit = (["source", "target"] as const).some((side) =>
    sides[side].some((node) => keyOf(node, side) === chosen),
  )
    ? chosen
    : undefined;
  const say = (node: Placed, side: "source" | "target") =>
    `${node.label}\n${formatValue(node.value)} · ${formatShare(node.value / sum(sides[side]))}`;

  const ribbon = (node: Placed, side: "source" | "target", at: number) => {
    const size = (node.value / whole) * inner;
    // Both ends go below the bars.
    const [x0, y0, h0, x1, y1, h1] =
      side === "source"
        ? [0, node.y, node.size, 42, at, size]
        : [42, at, size, 100, node.y, node.size];
    const middle = (x0 + x1) / 2;
    const key = keyOf(node, side);
    const over = bind(say(node, side));
    return (
      <path
        key={key}
        data-morph={key}
        data-slot="sankey-ribbon"
        data-lit={lit === key || undefined}
        data-open={(onSelect && !node.fixed) || undefined}
        fill={node.color}
        d={`M${x0} ${y0}C${middle} ${y0} ${middle} ${y1} ${x1} ${y1}L${x1} ${y1 + h1}C${middle} ${y1 + h1} ${middle} ${y0 + h0} ${x0} ${y0 + h0}Z`}
        onPointerEnter={(event) => {
          light(key);
          over.onPointerEnter(event);
        }}
        onPointerLeave={() => {
          light(undefined);
          hide();
        }}
        onClick={node.fixed ? undefined : () => onSelect?.(node, side)}
      />
    );
  };
  const ribbons = (side: "source" | "target") => {
    let at = top;
    return sides[side].map((node) => {
      const path = ribbon(node, side, at);
      at += (node.value / whole) * inner;
      return path;
    });
  };
  const names = (side: "source" | "target") => (
    <ul data-slot="sankey-labels" data-side={side} aria-hidden={waiting || undefined}>
      {sides[side].map((node) => {
        const key = keyOf(node, side);
        const over = bind(say(node, side));
        const body = (
          <>
            {node.icon && (
              <span aria-hidden="true" data-slot="sankey-icon" style={{ color: node.color }}>
                {node.icon}
              </span>
            )}
            <span data-slot="sankey-text">
              <span data-slot="sankey-name">{node.label}</span>{" "}
              <SwapText data-slot="sankey-value">{waiting ? "" : formatShort(node.value)}</SwapText>
            </span>
          </>
        );
        const shared = {
          ...over,
          "data-slot": "sankey-label",
          "data-lit": lit === key || undefined,
          onPointerEnter: (event: React.PointerEvent<HTMLElement>) => {
            light(key);
            over.onPointerEnter(event);
          },
          onPointerLeave: () => {
            light(undefined);
            hide();
          },
        };
        return (
          <li key={key} data-morph={key} style={{ top: node.y + node.size / 2 }}>
            {onSelect && !node.fixed ? (
              <button
                type="button"
                {...shared}
                onFocus={(event) => {
                  light(key);
                  over.onFocus(event);
                }}
                onBlur={() => {
                  light(undefined);
                  hide();
                }}
                onClick={() => onSelect(node, side)}
              >
                {body}
              </button>
            ) : (
              <span {...shared}>{body}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
  const bar = (key: string, color: string, at: number, size: number, left: string) => (
    <i
      key={key}
      data-morph={key}
      data-slot="sankey-node"
      style={{ background: color, top: at, height: size, left }}
    />
  );
  return (
    <div
      {...props}
      {...(waiting
        ? (from.waiting ? from : to).state
        : { "aria-busy": loading || undefined, "data-state": loading ? "loading" : undefined })}
      ref={box}
      role="group"
      aria-label={label}
      data-slot="sankey"
      data-lit={lit ? "" : undefined}
      style={{ "--sankey-height": `${height}px`, ...style } as React.CSSProperties}
    >
      <div data-slot="sankey-body">
        {names("source")}
        <div data-slot="sankey-drawing" aria-hidden="true">
          <svg viewBox={`0 0 100 ${height}`} preserveAspectRatio="none">
            {ribbons("source")}
            {ribbons("target")}
          </svg>
          {sides.source.map((node) => bar(`s-${node.id}`, node.color, node.y, node.size, "0"))}
          {bar("middle", waiting ? "var(--slot)" : "var(--muted)", top, inner, "calc(42% - 2.5px)")}
          {sides.target.map((node) =>
            bar(`t-${node.id}`, node.color, node.y, node.size, "calc(100% - 5px)"),
          )}
        </div>
        {names("target")}
      </div>
      {tip}
    </div>
  );
}
