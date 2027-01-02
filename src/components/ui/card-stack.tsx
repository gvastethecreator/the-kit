"use client";
import "./card-stack.css";
import * as React from "react";

export interface CardStackItem {
  id: string;
  /** Its name for a screen reader. */
  label: string;
  color?: string;
  ink?: string;
}
export type CardStackProps<Item extends CardStackItem> = Omit<
  React.ComponentProps<"div">,
  "children" | "onSelect"
> & {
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
  style,
  ...props
}: CardStackProps<Item>) {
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
      data-slot="card-stack"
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
        {items.map((item, index) => (
          <button
            key={item.id}
            type="button"
            aria-label={item.label}
            aria-pressed={index === open}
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
