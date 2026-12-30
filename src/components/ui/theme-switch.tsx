"use client";
import "./theme-switch.css";
import * as React from "react";
import { Moon, Sun } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";

export type Theme = "light" | "dark";

const KEY = "theme";
const DARK = "(prefers-color-scheme: dark)";
const listeners = new Set<() => void>();

/** For an inline script in the head, so that the page does not start in the other theme. */
export const themeScript = (storageKey = KEY) =>
  `(()=>{let t;try{t=localStorage.getItem(${JSON.stringify(storageKey)})}catch{}document.documentElement.classList.toggle("dark",t?t==="dark":matchMedia("${DARK}").matches)})()`;

function chosen(storageKey: string): Theme | null {
  try {
    const theme = localStorage.getItem(storageKey);
    return theme === "light" || theme === "dark" ? theme : null;
  } catch {
    return null;
  }
}
const shown = (): Theme => (document.documentElement.classList.contains("dark") ? "dark" : "light");
function show(theme: Theme) {
  document.documentElement.classList.toggle("dark", theme === "dark");
  for (const listener of listeners) listener();
}

/** The theme of the system until someone chooses one. It lives in the `dark` class of the page. */
export function useTheme(storageKey = KEY) {
  const subscribe = React.useCallback(
    (listener: () => void) => {
      const system = window.matchMedia(DARK);
      const follow = () => show(chosen(storageKey) ?? (system.matches ? "dark" : "light"));
      const other = (event: StorageEvent) => {
        if (event.key === storageKey) follow();
      };
      listeners.add(listener);
      system.addEventListener("change", follow);
      window.addEventListener("storage", other);
      follow();
      return () => {
        listeners.delete(listener);
        system.removeEventListener("change", follow);
        window.removeEventListener("storage", other);
      };
    },
    [storageKey],
  );
  const theme = React.useSyncExternalStore(subscribe, shown, (): Theme => "light");
  const setTheme = (next: Theme) => {
    try {
      localStorage.setItem(storageKey, next);
    } catch {
      // Private windows: it lasts as long as the page.
    }
    show(next);
  };
  return [theme, setTheme] as const;
}

export type ThemeSwitchProps = Omit<ButtonProps, "children" | "asChild"> & {
  storageKey?: string;
  lightLabel?: string;
  darkLabel?: string;
};

export function ThemeSwitch({
  storageKey,
  lightLabel = "Use the light theme",
  darkLabel = "Use the dark theme",
  variant = "ghost",
  size = "icon",
  onClick,
  ...props
}: ThemeSwitchProps) {
  const [theme, setTheme] = useTheme(storageKey);
  const label = theme === "dark" ? lightLabel : darkLabel;
  return (
    <Button
      aria-label={label}
      title={label}
      {...props}
      variant={variant}
      size={size}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) setTheme(theme === "dark" ? "light" : "dark");
      }}
    >
      {/* The class of the page decides, so the prerendered one is right too. */}
      <span data-slot="theme-switch-icon" aria-hidden="true">
        <Sun />
        <Moon />
      </span>
    </Button>
  );
}
