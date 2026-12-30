"use client";
import "./tile-library.css";
import * as React from "react";
import { Check } from "lucide-react";

/** Pictures to choose from. Tab goes in once, then the arrows, Home and End go from one to another as they are seen. */
export function TileLibrary({
  className,
  onKeyDown,
  onFocus,
  ...props
}: React.ComponentProps<"div">) {
  const box = React.useRef<HTMLDivElement>(null);
  const tiles = () => [
    ...(box.current?.querySelectorAll<HTMLElement>('[data-slot="tile"]:not(:disabled)') ?? []),
  ];
  /** The one where Tab stops: the last with the focus, the chosen one, or the first. */
  const stop = (wanted?: HTMLElement) => {
    const all = tiles();
    const one =
      wanted ??
      all.find((tile) => tile.contains(document.activeElement)) ??
      all.find((tile) => tile.getAttribute("aria-pressed") === "true") ??
      all[0];
    for (const tile of all) tile.tabIndex = tile === one ? 0 : -1;
  };
  React.useLayoutEffect(() => stop());

  return (
    <div
      role="group"
      {...props}
      ref={box}
      data-slot="tile-library"
      className={className}
      onFocus={(event) => {
        onFocus?.(event);
        const tile = (event.target as HTMLElement).closest<HTMLElement>('[data-slot="tile"]');
        if (tile) stop(tile);
      }}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
        const all = tiles();
        const at = all.findIndex((tile) => tile === document.activeElement);
        if (at < 0) return;
        const top = all[0]?.offsetTop ?? 0;
        const second = all.findIndex((tile) => tile.offsetTop > top);
        const row = second < 0 ? all.length : second;
        const ahead = getComputedStyle(event.currentTarget).direction === "rtl" ? -1 : 1;
        const next = {
          ArrowLeft: at - ahead,
          ArrowRight: at + ahead,
          ArrowUp: at - row,
          ArrowDown: at + row,
          Home: 0,
          End: all.length - 1,
        }[event.key];
        if (next === undefined) return;
        event.preventDefault();
        all[next]?.focus();
      }}
    />
  );
}

export type TileProps = Omit<React.ComponentProps<"button">, "children" | "name"> & {
  name: React.ReactNode;
  /** Under the name, when it alone does not say enough. */
  detail?: React.ReactNode;
  /** An image, a canvas or any drawing. Without it, the place stays. */
  image?: React.ReactNode;
  badge?: React.ReactNode;
  selected?: boolean;
};

export function Tile({
  name,
  detail,
  image,
  badge,
  selected = false,
  className,
  ...props
}: TileProps) {
  return (
    <button type="button" {...props} data-slot="tile" aria-pressed={selected} className={className}>
      <span data-slot="tile-frame">
        <span data-slot="tile-image">{image}</span>
        {badge && <span data-slot="tile-badge">{badge}</span>}
        <span data-slot="tile-check" aria-hidden="true">
          <Check />
        </span>
      </span>
      <span data-slot="tile-name">{name}</span>
      {detail && <span data-slot="tile-detail">{detail}</span>}
    </button>
  );
}
