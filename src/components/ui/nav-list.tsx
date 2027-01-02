"use client";
import { SwapText } from "./swap-text";
import "./nav-list.css";
import * as React from "react";
import { usePointTip } from "@/lib/point-tip";

const Nav = React.createContext<{
  collapsed: boolean;
  bind: ReturnType<typeof usePointTip>["bind"];
} | null>(null);

/** The rows of a side menu. Collapsed, they keep the icon, and the name comes out to the side. */
export function NavList({
  collapsed = false,
  children,
  ...props
}: React.ComponentProps<"div"> & { collapsed?: boolean }) {
  const { bind, tip } = usePointTip();
  return (
    <div {...props} data-slot="nav-list" data-collapsed={collapsed || undefined}>
      <Nav.Provider value={{ collapsed, bind }}>{children}</Nav.Provider>
      {tip}
    </div>
  );
}

export function NavSection({
  title,
  children,
  ...props
}: Omit<React.ComponentProps<"ul">, "title"> & { title?: string }) {
  const id = React.useId();
  return (
    <>
      {title && (
        <span id={id} data-slot="nav-title">
          {title}
        </span>
      )}
      <ul {...props} aria-labelledby={title ? id : undefined} data-slot="nav-section">
        {children}
      </ul>
    </>
  );
}

export type NavItemProps = Omit<React.ComponentProps<"a">, "children"> & {
  label: string;
  icon: React.ReactNode;
  /** The color of its icon while it is not the current one. */
  color?: string;
  /** How many wait there. */
  count?: number;
  current?: boolean;
};

export function NavItem({
  label,
  icon,
  color,
  count,
  current,
  href,
  style,
  onPointerEnter,
  onPointerLeave,
  onFocus,
  onBlur,
  ...props
}: NavItemProps) {
  const nav = React.useContext(Nav);
  const over = nav?.bind(count ? `${label} · ${count}` : label, "end");
  // Its name comes out when the row does not show all of it.
  const cut = (row: HTMLElement) => {
    const name = row.querySelector('[data-slot="nav-label"]');
    return nav?.collapsed || (name ? name.scrollWidth > name.clientWidth : false);
  };
  return (
    <li>
      <a
        {...props}
        onPointerEnter={(event) => {
          onPointerEnter?.(event);
          if (cut(event.currentTarget)) over?.onPointerEnter(event);
        }}
        onPointerLeave={(event) => {
          onPointerLeave?.(event);
          over?.onPointerLeave();
        }}
        onFocus={(event) => {
          onFocus?.(event);
          if (cut(event.currentTarget)) over?.onFocus(event);
        }}
        onBlur={(event) => {
          onBlur?.(event);
          over?.onBlur();
        }}
        href={href}
        aria-current={current ? "page" : undefined}
        data-slot="nav-item"
        style={{ ...(color && { "--nav-color": color }), ...style } as React.CSSProperties}
      >
        {icon}
        <span data-slot="nav-label">{label}</span>
        {count ? <SwapText data-slot="nav-count">{String(count)}</SwapText> : null}
      </a>
    </li>
  );
}
