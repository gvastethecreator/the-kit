"use client";
import "./card-stack.css";
import * as React from "react";
import { DataEmpty, type DataStateProps } from "@/lib/data-state";

export interface CardStackItem {
  id: string;
  /** Its name, for a card that shows no text. */
  label?: string;
  color?: string;
  /** The color of what is written. Without it, black or white, the one that reads on its color. */
  ink?: string;
}
export type CardStackProps<Item extends CardStackItem> = Omit<
  React.ComponentProps<"div">,
  "children" | "onSelect"
> &
  DataStateProps & {
    label: string;
    items: readonly Item[];
    value: string | undefined;
    onValueChange: (id: string) => void;
    renderCard: (item: Item, open: boolean) => React.ReactNode;
    /** How much of a covered card is seen, in pixels: the room of its name. */
    peek?: number;
    /** The width of a card over its height. */
    ratio?: number;
  };

/** Cards one over the other. The chosen one is whole and the others show their top. */
export function CardStack<Item extends CardStackItem>({
  label,
  items,
  value,
  onValueChange,
  renderCard,
  peek = 54,
  ratio = 1.586,
  loading,
  empty,
  style,
  ...props
}: CardStackProps<Item>) {
  const waiting = loading && !items.length;
  if (!items.length && !waiting) return empty === undefined ? null : <DataEmpty>{empty}</DataEmpty>;
  const open = Math.max(
    0,
    items.findIndex((item) => item.id === value),
  );
  const gap = open < items.length - 1 ? "10px" : "0px";
  return (
    <div
      {...props}
      role="group"
      aria-label={label}
      aria-busy={loading || undefined}
      data-state={waiting ? "waiting" : loading ? "loading" : undefined}
      data-slot="card-stack"
      onKeyDown={(event) => {
        props.onKeyDown?.(event);
        const step = { ArrowDown: 1, ArrowUp: -1, Home: -items.length, End: items.length }[
          event.key
        ];
        if (!step || event.defaultPrevented) return;
        const cards = [
          ...event.currentTarget.querySelectorAll<HTMLElement>('[data-slot="card-stack-card"]'),
        ];
        const at = cards.indexOf(event.target as HTMLElement);
        if (at < 0) return;
        event.preventDefault();
        cards[Math.max(0, Math.min(cards.length - 1, at + step))]?.focus();
      }}
      style={
        {
          "--card-ratio": ratio,
          "--stack-peek": `${peek}px`,
          "--stack-peeks": Math.max(0, items.length - 1),
          "--stack-gap": gap,
          ...style,
        } as React.CSSProperties
      }
    >
      <div data-slot="card-stack-cards">
        {waiting && <span data-slot="card-stack-card" />}
        {items.map((item, index) => (
          <button
            key={item.id}
            type="button"
            aria-label={item.label}
            aria-pressed={index === open}
            data-tinted={(item.color && !item.ink) || undefined}
            // Only the one below another gets its shadow.
            data-over={(index > 0 && index !== open + 1) || undefined}
            data-slot="card-stack-card"
            style={
              {
                "--card-peeks": index > open ? index - 1 : index,
                "--card-opens": index > open ? `calc(var(--card-height) + ${gap})` : "0px",
                ...(item.color && { "--card-color": item.color }),
                ...(item.ink && { "--card-ink": item.ink }),
              } as React.CSSProperties
            }
            onClick={() => onValueChange(item.id)}
          >
            {renderCard(item, index === open)}
          </button>
        ))}
      </div>
    </div>
  );
}
