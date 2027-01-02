"use client";
import "./undo-history.css";
import * as React from "react";
import { Redo2, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLatest } from "@/hooks/use-latest";

interface Step<Value> {
  value: Value;
  /** What was done to get here: "Move layer". */
  label?: string;
  group?: string;
}
interface History<Value> {
  steps: readonly Step<Value>[];
  at: number;
}
export interface StepOptions {
  label?: string;
  /** Changes in a row with the same group are one step. */
  group?: string;
}

/** The same data: numbers and texts in the same places of plain objects and lists. Anything else only if it is the same one. */
function alike(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) return true;
  if (typeof left !== "object" || typeof right !== "object" || !left || !right) return false;
  const kind = Object.getPrototypeOf(left);
  if (
    kind !== Object.getPrototypeOf(right) ||
    (kind !== Object.prototype && kind !== Array.prototype)
  )
    return false;
  const keys = Object.keys(left);
  return (
    keys.length === Object.keys(right).length &&
    keys.every(
      (key) =>
        Object.hasOwn(right, key) &&
        alike((left as Record<string, unknown>)[key], (right as Record<string, unknown>)[key]),
    )
  );
}

/** A value with its past. Set it once for each thing done, or give the changes of one gesture the same group. */
export function useUndoHistory<Value>(initial: Value | (() => Value), limit = 100) {
  const [{ steps, at }, setHistory] = React.useState<History<Value>>(() => ({
    steps: [{ value: initial instanceof Function ? initial() : initial }],
    at: 0,
  }));
  const [actions] = React.useState(() => ({
    set(next: Value | ((now: Value) => Value), { label, group }: StepOptions = {}) {
      setHistory((now) => {
        const last = now.steps[now.at]!;
        const value = next instanceof Function ? next(last.value) : next;
        if (alike(value, last.value)) return now;
        const joins =
          group !== undefined && group === last.group && now.at === now.steps.length - 1;
        const past = now.steps.slice(
          joins ? 0 : Math.max(0, now.at + 2 - limit),
          now.at + (joins ? 0 : 1),
        );
        // A gesture that ends where it started, as a drag that Escape cancels, leaves no step.
        if (joins && past.length && alike(value, past.at(-1)!.value))
          return { steps: past, at: past.length - 1 };
        return { steps: [...past, { value, label, group }], at: past.length };
      });
    },
    /** What comes next is another step, even with the same group. */
    settle() {
      setHistory((now) =>
        now.steps[now.at]!.group === undefined
          ? now
          : {
              ...now,
              steps: now.steps.map((step, index) =>
                index === now.at ? { ...step, group: undefined } : step,
              ),
            },
      );
    },
    undo: () => setHistory((now) => (now.at > 0 ? { ...now, at: now.at - 1 } : now)),
    redo: () =>
      setHistory((now) => (now.at < now.steps.length - 1 ? { ...now, at: now.at + 1 } : now)),
    /** Another document: nothing to undo. */
    reset: (value: Value) => setHistory({ steps: [{ value }], at: 0 }),
  }));
  return {
    ...actions,
    value: steps[at]!.value,
    canUndo: at > 0,
    canRedo: at < steps.length - 1,
    /** What each one would undo or redo. */
    undoLabel: steps[at]!.label,
    redoLabel: steps[at + 1]?.label,
  };
}

export interface UndoActions {
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  undoLabel?: string;
  redoLabel?: string;
}

/** The arrow turns the way it goes, from the button or from the keyboard. */
function turn(button: HTMLButtonElement | null, degrees: number) {
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  button
    ?.querySelector("svg")
    ?.animate?.(
      [{ rotate: "0deg" }, { rotate: `${degrees}deg`, offset: 0.35 }, { rotate: "0deg" }],
      {
        duration: 260,
        easing: "ease-out",
      },
    );
}

/** Ctrl Z, and Ctrl Shift Z or Ctrl Y. Text fields keep their own. */
export function useUndoShortcuts(history: UndoActions, enabled = true) {
  const latest = useLatest(history);
  React.useEffect(() => {
    if (!enabled) return;
    const press = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || !(event.ctrlKey || event.metaKey)) return;
      const key = event.key.toLowerCase();
      const redo = (key === "z" && event.shiftKey) || (key === "y" && !event.shiftKey);
      if (key !== "z" && !redo) return;
      if (
        event.target instanceof HTMLElement &&
        (event.target.isContentEditable ||
          event.target.closest("input:not([type='range']):not([type='checkbox']), textarea"))
      )
        return;
      event.preventDefault();
      const { undo, redo: again, canUndo, canRedo } = latest.current;
      if (redo) {
        if (canRedo) again();
      } else if (canUndo) undo();
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, [enabled, latest]);
}

export type UndoHistoryProps = Omit<React.ComponentProps<"div">, "children"> & {
  history: UndoActions;
  undoText?: string;
  redoText?: string;
  shortcuts?: boolean;
};

export function UndoHistory({
  history,
  undoText = "Undo",
  redoText = "Redo",
  shortcuts = true,
  className,
  ...props
}: UndoHistoryProps) {
  const back = React.useRef<HTMLButtonElement>(null);
  const forth = React.useRef<HTMLButtonElement>(null);
  const goBack = () => {
    turn(back.current, -32);
    history.undo();
  };
  const goForth = () => {
    turn(forth.current, 32);
    history.redo();
  };
  useUndoShortcuts({ ...history, undo: goBack, redo: goForth }, shortcuts);
  const name = (text: string, label?: string) => (label ? `${text}: ${label}` : text);
  const undo = name(undoText, history.canUndo ? history.undoLabel : undefined);
  const redo = name(redoText, history.canRedo ? history.redoLabel : undefined);
  return (
    <div role="group" {...props} data-slot="undo-history" className={className}>
      <Button
        ref={back}
        variant="ghost"
        size="icon-sm"
        aria-label={undo}
        title={undo}
        aria-keyshortcuts="Control+Z"
        aria-disabled={!history.canUndo}
        onClick={goBack}
      >
        <Undo2 aria-hidden="true" />
      </Button>
      <Button
        ref={forth}
        variant="ghost"
        size="icon-sm"
        aria-label={redo}
        title={redo}
        aria-keyshortcuts="Control+Shift+Z"
        aria-disabled={!history.canRedo}
        onClick={goForth}
      >
        <Redo2 aria-hidden="true" />
      </Button>
    </div>
  );
}
