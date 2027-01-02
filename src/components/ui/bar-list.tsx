"use client";
import "./bar-list.css";
import * as React from "react";
import { useTravel } from "@/hooks/use-travel";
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
export type BarListProps = Omit<React.ComponentProps<"ul">, "children" | "onSelect"> & {
  /** What the list is about. */
  label: string;
  items: readonly BarListItem[];
  formatValue?: (value: number) => string;
  /** The value of a full bar. Without it, the largest one. */
  max?: number;
  /** Makes a button of each row. */
  onSelect?: (item: BarListItem) => void;
};

/** Rows from more to less, each with a bar. When the order changes, every row goes to its new place. */
export function BarList({
  label,
  items,
  formatValue = String,
  max = Math.max(0, ...items.map((item) => item.value)),
  onSelect,
  ...props
}: BarListProps) {
  const list = React.useRef<HTMLUListElement>(null);
  useTravel(list);
  return (
    <ul {...props} ref={list} aria-label={label} data-slot="bar-list">
      {items.map((item) => {
        const body = (
          <>
            {item.icon && (
              <span aria-hidden="true" data-slot="bar-list-icon" style={{ color: item.color }}>
                {item.icon}
              </span>
            )}
            <span data-slot="bar-list-label">{item.label}</span>
            <SwapText data-slot="bar-list-value">{formatValue(item.value)}</SwapText>
            <span aria-hidden="true" data-slot="bar-list-bar">
              <i
                style={{
                  width: `${Math.max(0, Math.min(1, max > 0 ? item.value / max : 0)) * 100}%`,
                  background: item.color,
                }}
              />
            </span>
          </>
        );
        const row = { "data-slot": "bar-list-row", title: item.hint };
        return (
          <li key={item.id} data-travel={item.id}>
            {item.href ? (
              <a {...row} href={item.href}>
                {body}
              </a>
            ) : onSelect ? (
              <button {...row} type="button" onClick={() => onSelect(item)}>
                {body}
              </button>
            ) : (
              <div {...row}>{body}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
