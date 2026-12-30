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

/** The keys that are down while the sheet is open, as they are written in a shortcut. */
const Pressed = React.createContext<ReadonlySet<string>>(new Set());
const NAMES: Record<string, string> = { Control: "Ctrl", Meta: "Cmd", " ": "Space", Escape: "Esc" };
const nameOf = (key: string) => NAMES[key] ?? (key.length === 1 ? key.toUpperCase() : key);
const isDown = (pressed: ReadonlySet<string>, key: string, mac: boolean) =>
  pressed.has(nameOf(key === "Mod" ? (mac ? "Meta" : "Control") : key));
/** The plus key, on its own or at the end, is not a separator. */
const split = (keys: string) => keys.split(/\+(?!$)/);

/** The keys of a shortcut, each one on its own. */
export function Shortcut({ keys }: { keys: string }) {
  const mac = React.useSyncExternalStore(never, isMac, () => false);
  const pressed = React.useContext(Pressed);
  return (
    <span data-slot="shortcut">
      {split(keys).map((key, at) => (
        <kbd key={at} data-pressed={isDown(pressed, key, mac) || undefined}>
          {SIGNS[key] ?? (mac ? MAC[key] : key === "Mod" ? "Ctrl" : null) ?? key}
        </kbd>
      ))}
    </span>
  );
}

/** Every shortcut of the app at a glance. Press one while it is open and its keys go down, without doing it. */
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
  const [pressed, setPressed] = React.useState<ReadonlySet<string>>(() => new Set());
  /** By the key itself: what it writes is another thing when Shift goes up first. */
  const down = React.useRef(new Map<string, string>());
  const letGo = () => {
    down.current.clear();
    setPressed((now) => (now.size ? new Set() : now));
  };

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
      onBlur={(event) => {
        if (!event.relatedTarget) letGo();
      }}
      onClose={() => {
        letGo();
        if (latest.current.open) onOpenChange(false);
      }}
      onClick={(event) => {
        // Its inside is covered by its own content: this is the backdrop.
        if (event.target === event.currentTarget) onOpenChange(false);
      }}
      onKeyDown={(event) => {
        // The key that closes it is for the page.
        if (event.key === hotkey) return;
        // To look at them, not to use them: the app must not take these. The browser closes it with Escape.
        event.stopPropagation();
        down.current.set(event.code, nameOf(event.key));
        const all = new Set(down.current.values());
        // One of the list must not reach the browser either. The others, such as copy, still work.
        const listed = groups
          .flatMap((group) => group.shortcuts.flatMap(({ keys }) => keys))
          .map(split)
          .some(
            (keys) => keys.length === all.size && keys.every((key) => isDown(all, key, isMac())),
          );
        if (listed && (event.ctrlKey || event.metaKey || event.altKey)) event.preventDefault();
        if (!event.repeat) setPressed(all);
      }}
      onKeyUp={(event) => {
        // A Mac says nothing of a key that goes up while Cmd is down.
        if (event.key === "Meta") return letGo();
        down.current.delete(event.code);
        setPressed(new Set(down.current.values()));
      }}
    >
      <div data-slot="shortcut-sheet-body">
        <header>
          <h2 id={id}>{title}</h2>
          <button type="button" aria-label={closeLabel} onClick={() => onOpenChange(false)}>
            <X aria-hidden="true" />
          </button>
        </header>
        <Pressed value={pressed}>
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
        </Pressed>
      </div>
    </dialog>
  );
}
