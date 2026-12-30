"use client";
import "./shortcut-sheet.css";
import * as React from "react";
import { X } from "lucide-react";
import { useLatest } from "@/hooks/use-latest";

export interface Shortcut {
  label: React.ReactNode;
  /** "Mod+Shift+Z". Mod is Cmd on a Mac and Ctrl elsewhere. A list gives other ways to do the same. */
  keys: string | readonly string[];
}
export interface ShortcutGroup {
  title: string;
  shortcuts: readonly Shortcut[];
}
export type ShortcutSheetProps = Omit<
  React.ComponentProps<"dialog">,
  "children" | "open" | "ref" | "title"
> & {
  title: string;
  groups: readonly ShortcutGroup[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The key that opens and closes it from anywhere but a text field. Null for none. */
  hotkey?: string | null;
  closeLabel?: string;
};

const never = () => () => {};
const isMac = () => /mac|iphone|ipad/i.test(navigator.platform);
const SIGNS: Record<string, string> = {
  ArrowUp: "↑",
  ArrowDown: "↓",
  ArrowLeft: "←",
  ArrowRight: "→",
};
const MAC: Record<string, string> = { Mod: "⌘", Ctrl: "⌃", Alt: "⌥", Shift: "⇧" };
const WRITING = 'input:not([type="range"], [type="checkbox"], [type="radio"]), textarea, select';

/** The keys of a shortcut, each one on its own. */
export function Shortcut({ keys }: { keys: string }) {
  const mac = React.useSyncExternalStore(never, isMac, () => false);
  return (
    <span data-slot="shortcut">
      {/* The plus key, on its own or at the end, is not a separator. */}
      {keys.split(/\+(?!$)/).map((key, at) => (
        <kbd key={at}>{SIGNS[key] ?? (mac ? MAC[key] : key === "Mod" ? "Ctrl" : null) ?? key}</kbd>
      ))}
    </span>
  );
}

/** Every shortcut of the app at a glance. */
export function ShortcutSheet({
  title,
  groups,
  open,
  onOpenChange,
  hotkey = "?",
  closeLabel = "Close",
  className,
  ...props
}: ShortcutSheetProps) {
  const id = React.useId();
  const dialog = React.useRef<HTMLDialogElement>(null);
  const latest = useLatest({ open, onOpenChange });

  React.useEffect(() => {
    const node = dialog.current;
    if (!node || node.open === open) return;
    if (open) node.showModal();
    else node.close();
  }, [open]);

  React.useEffect(() => {
    if (!hotkey) return;
    const press = (event: KeyboardEvent) => {
      if (event.key !== hotkey || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.defaultPrevented || event.repeat) return;
      const at = event.target instanceof HTMLElement ? event.target : null;
      if (at && (at.matches(WRITING) || at.isContentEditable)) return;
      event.preventDefault();
      latest.current.onOpenChange(!latest.current.open);
    };
    addEventListener("keydown", press);
    return () => removeEventListener("keydown", press);
  }, [hotkey, latest]);

  return (
    <dialog
      {...props}
      ref={dialog}
      aria-labelledby={id}
      data-slot="shortcut-sheet"
      className={className}
      onClose={() => {
        if (latest.current.open) onOpenChange(false);
      }}
      onClick={(event) => {
        // Its inside is covered by its own content: this is the backdrop.
        if (event.target === event.currentTarget) onOpenChange(false);
      }}
      onKeyDown={(event) => {
        // The browser closes it. The app must not take the same key.
        if (event.key === "Escape") event.stopPropagation();
      }}
    >
      <div data-slot="shortcut-sheet-body">
        <header>
          <h2 id={id}>{title}</h2>
          <button type="button" aria-label={closeLabel} onClick={() => onOpenChange(false)}>
            <X aria-hidden="true" />
          </button>
        </header>
        <div data-slot="shortcut-sheet-groups">
          {groups.map((group) => (
            <section key={group.title}>
              <h3>{group.title}</h3>
              <dl>
                {group.shortcuts.map(({ label, keys }, at) => (
                  <div key={at}>
                    <dt>{label}</dt>
                    <dd>
                      {(typeof keys === "string" ? [keys] : keys).map((each) => (
                        <Shortcut key={each} keys={each} />
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </div>
    </dialog>
  );
}
