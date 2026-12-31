import * as React from "react";

export interface HistoryEntry<T> {
  label: string;
  before: T;
  after: T;
}
interface HistoryState<T> {
  /** Follows a drag. */
  live: T;
  /** The last one that was kept. */
  present: T;
  past: readonly HistoryEntry<T>[];
  future: readonly HistoryEntry<T>[];
}
type HistoryAction<T> =
  | { type: "set" | "reset"; value: T }
  | { type: "commit"; label: string; value: T; limit: number }
  | { type: "undo" | "redo" };

const start = <T>(value: T): HistoryState<T> => ({
  live: value,
  present: value,
  past: [],
  future: [],
});

function reduce<T>(state: HistoryState<T>, action: HistoryAction<T>): HistoryState<T> {
  switch (action.type) {
    case "set":
      return Object.is(state.live, action.value) ? state : { ...state, live: action.value };
    case "reset":
      return start(action.value);
    case "commit": {
      const { label, value, limit } = action;
      if (Object.is(state.present, value)) return { ...state, live: value };
      const entry = { label, before: state.present, after: value };
      return {
        live: value,
        present: value,
        past: [...state.past, entry].slice(-limit),
        future: [],
      };
    }
    case "undo": {
      const entry = state.past.at(-1);
      if (!entry) return state;
      return {
        live: entry.before,
        present: entry.before,
        past: state.past.slice(0, -1),
        future: [entry, ...state.future],
      };
    }
    case "redo": {
      const entry = state.future[0];
      if (!entry) return state;
      return {
        live: entry.after,
        present: entry.after,
        past: [...state.past, entry],
        future: state.future.slice(1),
      };
    }
  }
}

/** Undo and redo for a document that lives in a piece. `set` follows a drag, and `commit` keeps one step of it. */
export function useHistoryState<T>(initial: T, limit = 100) {
  const [state, dispatch] = React.useReducer(
    reduce as (state: HistoryState<T>, action: HistoryAction<T>) => HistoryState<T>,
    initial,
    start<T>,
  );
  const [actions] = React.useState(() => ({
    set: (value: T) => dispatch({ type: "set", value }),
    reset: (value: T) => dispatch({ type: "reset", value }),
    commit: (label: string, value: T) => dispatch({ type: "commit", label, value, limit }),
    undo: () => dispatch({ type: "undo" }),
    redo: () => dispatch({ type: "redo" }),
  }));
  return { ...actions, value: state.live, past: state.past, future: state.future };
}
