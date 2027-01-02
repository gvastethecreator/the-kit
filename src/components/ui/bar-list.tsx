"use client";
import "./bar-list.css";
import * as React from "react";
import { useMorph } from "@/hooks/use-morph";
import { useTravel } from "@/hooks/use-travel";
import { DataEmpty, type DataStateProps, useDataState } from "@/lib/data-state";
import { usePointTip } from "@/lib/point-tip";
import { SwapText } from "./swap-text";

export interface BarListItem {
  id: string;
  label: string;
  value: number;
  icon?: React.ReactNode;
  color?: string;
  /** More about it, on hover. */
  hint?: string;
  href?: string;
}
export type BarListProps = Omit<React.ComponentProps<"ul">, "children" | "onSelect"> &
  DataStateProps & {
    /** What the list is about. */
    label: string;
    items: readonly BarListItem[];
    formatValue?: (value: number) => string;
    /** The value of a full bar. Without it, the largest one. */
    max?: number;
    /** Makes a button of each row. */
    onSelect?: (item: BarListItem) => void;
  };

const MOVES = { i: ["width", "marginInlineStart"] };
const SHAPE: readonly BarListItem[] = [1, 0.72, 0.5, 0.34, 0.2].map((value, index) => ({
  id: `shape-${index}`,
  label: "",
  value,
}));

/**
 * Rows from more to less, each with a bar. When the order changes, every row goes to its new place.
 * With values below zero, every bar starts at the zero and theirs goes the other way.
 */
export function BarList({
  label,
  items,
  formatValue = String,
  max,
  onSelect,
  loading,
  empty,
  ...props
}: BarListProps) {
  const list = React.useRef<HTMLUListElement>(null);
  const { bind, tip } = usePointTip();
  const { waiting, shown, state } = useDataState(items, loading, SHAPE);
  useTravel(list);
  useMorph(list, MOVES, undefined, { fade: false });
  if (!shown.length && empty !== undefined) return <DataEmpty>{empty}</DataEmpty>;
  const top = Math.max(0, waiting ? 1 : (max ?? Math.max(0, ...shown.map((item) => item.value))));
  const low = Math.min(0, ...shown.map((item) => item.value));
  const room = top - low || 1;
  const zero = (-low / room) * 100;
  return (
    <>
      <ul {...props} {...state} ref={list} aria-label={label} data-slot="bar-list">
        {shown.map((item) => {
          const size = (Math.min(Math.abs(item.value), item.value < 0 ? -low : top) / room) * 100;
          const body = (
            <>
              {item.icon && (
                <span aria-hidden="true" data-slot="bar-list-icon" style={{ color: item.color }}>
                  {item.icon}
                </span>
              )}
              <span data-slot="bar-list-label">{item.label}</span>
              <SwapText data-slot="bar-list-value">
                {waiting ? "" : formatValue(item.value)}
              </SwapText>
              <span aria-hidden="true" data-slot="bar-list-bar">
                <i
                  data-morph={item.id}
                  data-none={!size || undefined}
                  style={{
                    width: `${size}%`,
                    marginInlineStart:
                      low < 0 ? `${item.value < 0 ? zero - size : zero}%` : undefined,
                    background: item.color,
                  }}
                />
              </span>
            </>
          );
          const over = bind(item.hint ? `${item.label}\n${item.hint}` : item.label);
          const row = {
            "data-slot": "bar-list-row",
            ...over,
            // A name that is whole needs no label.
            onPointerEnter: (event: React.PointerEvent<HTMLElement>) => {
              const name = event.currentTarget.querySelector('[data-slot="bar-list-label"]');
              if (item.hint || (name && name.scrollWidth > name.clientWidth))
                over.onPointerEnter(event);
            },
          };
          return (
            <li key={item.id} data-travel={item.id} aria-hidden={waiting || undefined}>
              {item.href ? (
                <a {...row} href={item.href} aria-description={item.hint}>
                  {body}
                </a>
              ) : onSelect && !waiting ? (
                <button
                  {...row}
                  type="button"
                  aria-description={item.hint}
                  onClick={() => onSelect(item)}
                >
                  {body}
                </button>
              ) : (
                <div {...row}>
                  {body}
                  {item.hint && <span className="sr-only">{item.hint}</span>}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {tip}
    </>
  );
}
