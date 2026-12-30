"use client";
import "./theme-switch.css";
import * as React from "react";
import { Button, type ButtonProps } from "@/components/ui/button";

export type Theme = "light" | "dark";

const KEY = "theme";
const DARK = "(prefers-color-scheme: dark)";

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
const show = (theme: Theme) =>
  void document.documentElement.classList.toggle("dark", theme === "dark");

/** The theme of the system until someone chooses one. It lives in the `dark` class of the page. */
export function useTheme(storageKey = KEY) {
  const subscribe = React.useCallback(
    (listener: () => void) => {
      const system = window.matchMedia(DARK);
      const follow = () => show(chosen(storageKey) ?? (system.matches ? "dark" : "light"));
      const other = (event: StorageEvent) => {
        if (event.key === storageKey) follow();
      };
      // Whoever changes the page, all of its switches know.
      const page = new MutationObserver(listener);
      page.observe(document.documentElement, { attributeFilter: ["class"] });
      system.addEventListener("change", follow);
      window.addEventListener("storage", other);
      follow();
      return () => {
        page.disconnect();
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

/** The sun and the moon are the same disc: the rays go in and a shadow covers part of it. */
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
  const cut = React.useId();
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
      <svg data-slot="theme-switch-icon" viewBox="0 0 24 24" aria-hidden="true">
        <mask id={cut}>
          <rect width="24" height="24" fill="#fff" />
          <circle data-part="shadow" cx="12" cy="12" r="7.6" fill="#000" />
        </mask>
        <circle data-part="disc" cx="12" cy="12" r="9" mask={`url(#${cut})`} />
        <path
          data-part="rays"
          d="M12 1.8v2.4M12 19.8v2.4M1.8 12h2.4M19.8 12h2.4M4.8 4.8l1.7 1.7M17.5 17.5l1.7 1.7M4.8 19.2l1.7-1.7M17.5 6.5l1.7-1.7"
        />
      </svg>
    </Button>
  );
}
