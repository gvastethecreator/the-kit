"use client";
import "./sidebar.css";
import * as React from "react";
import { Sheet, SheetContent, SheetTitle } from "./sheet";
const State = React.createContext<{
  open: boolean;
  toggle: () => void;
  mobile: boolean;
  id: string;
  moved: boolean;
  close: () => void;
} | null>(null);
export function useSidebar() {
  const state = React.useContext(State);
  if (!state) throw Error("Wrap Sidebar and SidebarTrigger with SidebarProvider");
  return state;
}
export function SidebarProvider({
  children,
  defaultOpen = true,
  onOpenChange,
}: React.PropsWithChildren<{
  defaultOpen?: boolean;
  /** To remember it. A phone does not count: there it always starts closed. */
  onOpenChange?: (open: boolean) => void;
}>) {
  const [wide, expand] = React.useState(defaultOpen),
    [narrow, show] = React.useState(false),
    [mobile, set] = React.useState(false),
    [moved, move] = React.useState(false);
  const id = React.useId();
  React.useEffect(() => {
    const query = matchMedia("(max-width: 48rem)");
    function update() {
      set(query.matches);
      show(false);
    }
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return (
    <State.Provider
      value={{
        id,
        mobile,
        moved,
        open: mobile ? narrow : wide,
        close: () => show(false),
        toggle: () => {
          move(true);
          if (mobile) show(!narrow);
          else {
            expand(!wide);
            onOpenChange?.(!wide);
          }
        },
      }}
    >
      <div data-slot="sidebar-layout" data-moved={moved || undefined}>
        {children}
      </div>
    </State.Provider>
  );
}
export function SidebarTrigger({ children, ...p }: React.ComponentProps<"button">) {
  const { id, open, toggle } = useSidebar();
  return (
    <button
      type="button"
      data-slot="sidebar-trigger"
      aria-controls={open ? id : undefined}
      aria-expanded={open}
      {...p}
      onClick={(e) => {
        p.onClick?.(e);
        if (!e.defaultPrevented) toggle();
      }}
    >
      {children}
    </button>
  );
}
export function Sidebar({
  label,
  collapsible = "hide",
  children,
}: React.PropsWithChildren<{
  label: string;
  /** What closing it does: it goes away, or it keeps a strip for the icons. A phone always hides it. */
  collapsible?: "hide" | "icons";
}>) {
  const { id, open, mobile, close } = useSidebar();
  const strip = collapsible === "icons" && !mobile;
  const body = (
    <nav
      data-slot="sidebar"
      id={id}
      hidden={!open && !strip}
      data-collapsible={collapsible}
      data-collapsed={(!open && strip) || undefined}
      aria-label={label}
      onClick={(e) => {
        if (e.target instanceof Element && e.target.closest("a")) close();
      }}
    >
      {children}
    </nav>
  );
  if (!mobile) return body;
  return (
    <Sheet
      side="left"
      open={open}
      onOpenChange={(next) => {
        if (!next) close();
      }}
    >
      <SheetContent>
        <SheetTitle>{label}</SheetTitle>
        {body}
      </SheetContent>
    </Sheet>
  );
}
export const SidebarHeader = (p: React.ComponentProps<"div">) => (
  <div data-slot="sidebar-header" {...p} />
);
export const SidebarContent = (p: React.ComponentProps<"div">) => (
  <div data-slot="sidebar-content" {...p} />
);
export const SidebarFooter = (p: React.ComponentProps<"div">) => (
  <div data-slot="sidebar-footer" {...p} />
);
export const SidebarInset = (p: React.ComponentProps<"div">) => (
  <div data-slot="sidebar-inset" {...p} />
);
