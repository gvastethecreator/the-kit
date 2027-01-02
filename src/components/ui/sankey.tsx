"use client";
import "./sankey.css";
import * as React from "react";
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
export type SankeyProps = Omit<React.ComponentProps<"div">, "children" | "onSelect"> & {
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
  height?: number;
};

const GAP = 8;
const LINE = 22;

interface Placed extends SankeyNode {
  y: number;
  size: number;
  /** Where its name goes: it moves away from the one above. */
  at: number;
}

function place(nodes: readonly SankeyNode[], whole: number, height: number): Placed[] {
  const room = height - GAP * (nodes.length - 1) - 4;
  let y = 2;
  const placed = nodes.map((node) => {
    const size = Math.max(1.5, (node.value / whole) * room);
    const spot = { ...node, y, size, at: 0 };
    y += size + GAP;
    return spot;
  });
  const spare = Math.max(0, (height - y + GAP) / 2);
  let last = -LINE;
  for (const node of placed) {
    node.y += spare;
    node.at = Math.max(node.y + node.size / 2, last + LINE);
    last = node.at;
  }
  let limit = height - LINE / 2;
  for (const node of [...placed].reverse()) {
    node.at = Math.min(node.at, limit);
    limit = node.at - LINE;
  }
  return placed;
}

/** Ribbons from where something comes to where it goes, as wide as their value. */
export function Sankey({
  label,
  sources,
  targets,
  formatValue = String,
  formatShort = formatValue,
  formatShare = (share) => `${Math.round(share * 100)}%`,
  onSelect,
  height = 336,
  style,
  ...props
}: SankeyProps) {
  const [lit, light] = React.useState<string>();
  const { bind, hide, tip } = usePointTip();
  const sum = (nodes: readonly SankeyNode[]) => nodes.reduce((all, node) => all + node.value, 0);
  const whole = Math.max(sum(sources), sum(targets)) || 1;
  const sides = { source: place(sources, whole, height), target: place(targets, whole, height) };
  const inner = height * 0.566;
  const top = (height - inner) / 2;

  const ribbon = (node: Placed, side: "source" | "target", at: number) => {
    const size = (node.value / whole) * inner;
    const [x0, y0, h0, x1, y1, h1] =
      side === "source"
        ? [1.2, node.y, node.size, 41, at, size]
        : [43, at, size, 98.8, node.y, node.size];
    const middle = (x0 + x1) / 2;
    const key = `${side}-${node.id}`;
    const over = bind(
      `${node.label}\n${formatValue(node.value)} · ${formatShare(node.value / (sum(side === "source" ? sources : targets) || 1))}`,
    );
    return (
      <path
        key={key}
        data-slot="sankey-ribbon"
        data-lit={lit === key || undefined}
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
    <ul data-slot="sankey-labels">
      {sides[side].map((node) => {
        const key = `${side}-${node.id}`;
        const body = (
          <>
            {node.icon && (
              <span aria-hidden="true" style={{ color: node.color }}>
                {node.icon}
              </span>
            )}
            <span data-slot="sankey-name">{node.label}</span>
            <span data-slot="sankey-value">{formatShort(node.value)}</span>
          </>
        );
        const shared = {
          "data-slot": "sankey-label",
          "data-lit": lit === key || undefined,
          style: { top: node.at },
          onPointerEnter: () => light(key),
          onPointerLeave: () => light(undefined),
        };
        return (
          <li key={key}>
            {onSelect && !node.fixed ? (
              <button
                type="button"
                {...shared}
                onFocus={() => light(key)}
                onBlur={() => light(undefined)}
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
      data-slot="sankey-node"
      style={{ background: color, top: at, height: size, left }}
    />
  );
  return (
    <div
      {...props}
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
          {bar("middle", "var(--muted)", top, inner, "calc(42% - 2.5px)")}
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
